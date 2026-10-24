"""
load_pois.py -- Fetch critical POIs from OpenStreetMap and load into PostGIS.

Run once (or re-run to refresh):
    python load_pois.py

What it does:
  1. Seeds the 99 curated Kerala high-risk facilities (hospitals, trauma bases,
     fire stations, schools, colleges, anganwadis) covering all 14 districts.
  2. Queries the OpenStreetMap Overpass API for real nearby POIs:
       - Hospitals & Clinics
       - Schools & Colleges
       - Kindergartens & Anganwadis
       - Fire stations & Ambulance stations
       - Bus stations & Transit hubs
  3. Bounding boxes cover key pilot urban regions (Kochi urban core, Thrissur,
     Thiruvananthapuram) with options for custom coordinates.
  4. Deduplicates POIs and loads them into the `pois` table in PostGIS with
     WGS84 Point geometries.
  5. Creates a GiST spatial index on geometry plus B-tree indexes on amenity
     and emergency columns.

After running, the /context endpoint automatically uses real ST_DWithin spatial
queries on the PostGIS database instead of in-memory fallbacks.
"""

import sys
import time
import argparse
import requests
import geopandas as gpd
from shapely.geometry import Point
from sqlalchemy import create_engine, text

# Ensure stdout handles UTF-8 on Windows cp1252 console
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")

# -- Config -------------------------------------------------------------------
DB_URL = "postgresql+psycopg2://nn_user:nn_pass@localhost:5432/nagar_nivaran"

# Bounding boxes for all 14 Kerala District Urban Centers & Arterial Hubs
AREAS = {
    "kasaragod": {
        "name": "Kasaragod District (Kasaragod Urban & Vidyanagar)",
        "district": "Kasaragod",
        "bbox": (12.46, 74.94, 12.56, 75.04),
    },
    "kannur": {
        "name": "Kannur District (Kannur City, Thana & South Bazaar)",
        "district": "Kannur",
        "bbox": (11.83, 75.33, 11.92, 75.42),
    },
    "wayanad": {
        "name": "Wayanad District (Kalpetta & Kainatty)",
        "district": "Wayanad",
        "bbox": (11.57, 76.04, 11.66, 76.14),
    },
    "kozhikode": {
        "name": "Kozhikode District (Kozhikode City, Medical College & Mavoor Rd)",
        "district": "Kozhikode",
        "bbox": (11.21, 75.73, 11.31, 75.87),
    },
    "malappuram": {
        "name": "Malappuram District (Malappuram Town & Civil Station)",
        "district": "Malappuram",
        "bbox": (11.02, 76.03, 11.11, 76.11),
    },
    "palakkad": {
        "name": "Palakkad District (Palakkad Town & Robinson Road)",
        "district": "Palakkad",
        "bbox": (10.74, 76.61, 10.82, 76.69),
    },
    "thrissur": {
        "name": "Thrissur District (Thrissur City, Swaraj Round & Punkunnam)",
        "district": "Thrissur",
        "bbox": (10.48, 76.16, 10.58, 76.26),
    },
    "ernakulam": {
        "name": "Ernakulam District (Kochi City, Kalamassery, Edapally, Panampilly)",
        "district": "Ernakulam",
        "bbox": (9.90, 76.24, 10.10, 76.42),
    },
    "idukki": {
        "name": "Idukki District (Thodupuzha & Mangattukavala)",
        "district": "Idukki",
        "bbox": (9.86, 76.68, 9.94, 76.76),
    },
    "kottayam": {
        "name": "Kottayam District (Kottayam Town & Thirunakkara)",
        "district": "Kottayam",
        "bbox": (9.55, 76.49, 9.63, 76.57),
    },
    "alappuzha": {
        "name": "Alappuzha District (Alappuzha City & Mullakkal)",
        "district": "Alappuzha",
        "bbox": (9.46, 76.30, 9.54, 76.38),
    },
    "pathanamthitta": {
        "name": "Pathanamthitta District (Pathanamthitta Town & Ring Road)",
        "district": "Pathanamthitta",
        "bbox": (9.23, 76.75, 9.31, 76.83),
    },
    "kollam": {
        "name": "Kollam District (Kollam City, Chinnakada & Kadappakada)",
        "district": "Kollam",
        "bbox": (8.85, 76.55, 8.94, 76.65),
    },
    "thiruvananthapuram": {
        "name": "Thiruvananthapuram District (Capital City Corridor, Pattom & MCH)",
        "district": "Thiruvananthapuram",
        "bbox": (8.46, 76.90, 8.56, 77.00),
    },
}

OVERPASS_ENDPOINTS = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
    "https://overpass.private.coffee/api/interpreter",
]

AMENITY_TAGS = [
    "hospital", "clinic", "school", "college",
    "kindergarten", "fire_station", "bus_station",
]

TIMEOUT = 60  # seconds per request


# -- Overpass helpers ---------------------------------------------------------

def _build_query(bbox):
    s, w, n, e = bbox
    bb = f"{s},{w},{n},{e}"
    tags_regex = "|".join(AMENITY_TAGS)
    return (
        f"[out:json][timeout:{TIMEOUT}];\n"
        f"(\n"
        f'  node["amenity"~"{tags_regex}"]({bb});\n'
        f'  way["amenity"~"{tags_regex}"]({bb});\n'
        f'  node["emergency"="ambulance_station"]({bb});\n'
        f'  way["emergency"="ambulance_station"]({bb});\n'
        f");\n"
        f"out center tags;\n"
    )


def _query_overpass(query):
    """Query Overpass endpoints using POST with proper User-Agent header."""
    headers = {
        "User-Agent": "NagarNivaranGIS/1.0 (Spatial POI Loader; contact: support@nagarnivaran.gov.in)",
    }
    last_err = None

    for i, endpoint in enumerate(OVERPASS_ENDPOINTS):
        if i > 0:
            wait = 3 * i
            print(f"  Waiting {wait}s before fallback endpoint...")
            time.sleep(wait)
        try:
            print(f"  >> Querying: {endpoint}")
            resp = requests.post(
                endpoint,
                data={"data": query},
                headers=headers,
                timeout=TIMEOUT + 15,
            )
            if resp.status_code == 200:
                elements = resp.json().get("elements", [])
                print(f"  [OK] OK: Received {len(elements)} elements")
                return elements
            else:
                print(f"  FAIL: HTTP {resp.status_code}")
                last_err = f"HTTP {resp.status_code}: {resp.text[:120]}"
        except Exception as e:
            print(f"  FAIL: {type(e).__name__}: {str(e)[:120]}")
            last_err = e

    print(f"  Warning: All Overpass endpoints failed ({last_err})")
    return []


def _to_point(el):
    if el.get("type") == "node":
        lat, lon = el.get("lat"), el.get("lon")
    else:  # way / relation -> use center
        c = el.get("center", {})
        lat, lon = c.get("lat"), c.get("lon")
    if lat is not None and lon is not None:
        return Point(float(lon), float(lat))
    return None


def fetch_osm_pois_for_bbox(bbox, area_name="Area", district=None):
    print(f"\n--- Fetching OSM POIs for {area_name} {bbox} ---")
    query = _build_query(bbox)
    elements = _query_overpass(query)
    rows = []
    for el in elements:
        geom = _to_point(el)
        if geom is None:
            continue
        tags = el.get("tags", {})
        amenity = tags.get("amenity")
        emergency = tags.get("emergency")
        if not amenity and not emergency:
            continue

        name = tags.get("name:en") or tags.get("name") or tags.get("name:ml")
        if not name:
            # Generate descriptive placeholder if nameless
            name = f"Unnamed {amenity or emergency}".replace("_", " ").title()

        is_emerg = (amenity in ("hospital", "clinic", "fire_station", "ambulance_station")
                    or emergency == "ambulance_station")

        category = "emergency" if is_emerg else ("public_transit" if amenity == "bus_station" else "education_child_safety")
        rationale = (
            "Emergency & Lifesaving Route: delays cost lives; ambulances hit hardest by potholes"
            if is_emerg
            else ("Public Transit Corridor: high pedestrian and commuter density"
                  if amenity == "bus_station"
                  else "Child & Student Safety: heavy concentration of kids, students & two-wheelers at peak hours")
        )

        rows.append({
            "osm_id": f"osm_{el.get('type')}_{el.get('id')}",
            "name": str(name)[:250],
            "amenity": str(amenity or "ambulance_station")[:60],
            "emergency": str(emergency or "")[:60] if emergency else None,
            "category": category,
            "rationale": rationale,
            "district": district,
            "geometry": geom,
        })
    return rows


def get_embedded_pois():
    """Load the 99 curated Kerala high-risk places across all 14 districts."""
    try:
        from main import KERALA_HIGH_RISK_POIS
    except Exception as e:
        print(f"Could not import KERALA_HIGH_RISK_POIS from main: {e}")
        return []

    rows = []
    for i, p in enumerate(KERALA_HIGH_RISK_POIS):
        ptype = p.get("type", "hospital")
        is_emerg = ptype in ("hospital", "clinic", "ambulance_station", "fire_station")
        category = p.get("category") or ("emergency" if is_emerg else "education_child_safety")
        rationale = p.get("rationale") or (
            "Emergency & Lifesaving Route: delays cost lives; ambulances hit hardest by potholes"
            if is_emerg
            else "Child & Student Safety: heavy concentration of kids, students & two-wheelers at peak hours"
        )
        geom = Point(float(p["lon"]), float(p["lat"]))
        rows.append({
            "osm_id": f"embedded_{i+1}",
            "name": p["name"],
            "amenity": ptype if ptype != "ambulance_station" else "clinic",
            "emergency": "ambulance_station" if ptype == "ambulance_station" else None,
            "category": category,
            "rationale": rationale,
            "district": p.get("district"),
            "geometry": geom,
        })
    return rows


def main():
    parser = argparse.ArgumentParser(description="Load real POIs from OpenStreetMap & curated sources into PostGIS.")
    parser.add_argument("--skip-osm", action="store_true", help="Only load embedded POIs without hitting Overpass API")
    parser.add_argument("--districts", type=str, help="Comma-separated district names to fetch (e.g. malappuram,palakkad,idukki)")
    parser.add_argument("--append", action="store_true", help="Merge and append with existing pois in PostGIS")
    args = parser.parse_args()

    print("================================================================")
    print("Nagar Nivaran GIS - Real POI Database Loader")
    print("Connecting to PostGIS:", DB_URL)
    print("================================================================")

    engine = create_engine(DB_URL)
    all_rows = []

    # If appending to existing database
    if args.append:
        try:
            existing_gdf = gpd.read_postgis("SELECT * FROM pois", engine, geom_col="geometry")
            print(f"Loaded {len(existing_gdf)} existing POIs from PostGIS table `pois`.")
            for _, row in existing_gdf.iterrows():
                all_rows.append(row.to_dict())
        except Exception as e:
            print(f"Note: Could not read existing pois table ({e}), loading fresh.")

    if not args.append:
        # 1. First, load the 99 curated Kerala high-risk POIs
        embedded_rows = get_embedded_pois()
        print(f"Loaded {len(embedded_rows)} embedded Kerala high-risk POIs across 14 districts.")
        all_rows.extend(embedded_rows)

    # 2. Fetch real OSM POIs unless skipped
    if not args.skip_osm:
        target_areas = AREAS
        if args.districts:
            selected = [d.strip().lower() for d in args.districts.split(",")]
            target_areas = {
                k: v for k, v in AREAS.items()
                if k.lower() in selected or (v.get("district") and v.get("district").lower() in selected)
            }
            print(f"Filtered target areas to: {list(target_areas.keys())}")

        for key, info in target_areas.items():
            osm_rows = fetch_osm_pois_for_bbox(info["bbox"], area_name=info["name"], district=info.get("district"))
            print(f"  Got {len(osm_rows)} POIs from OSM for {info['name']}")
            all_rows.extend(osm_rows)

    if not all_rows:
        print("No POIs found to load. Aborting.")
        return

    # 3. Deduplicate POIs by approximate coordinate rounding (within ~10m) + amenity
    seen = set()
    deduped_rows = []
    for r in all_rows:
        pt = r["geometry"]
        key = (round(pt.y, 4), round(pt.x, 4), r["amenity"])
        if key not in seen:
            seen.add(key)
            deduped_rows.append(r)

    print(f"\nTotal POIs after deduplication: {len(deduped_rows)} (from {len(all_rows)} raw records)")

    gdf = gpd.GeoDataFrame(deduped_rows, crs="EPSG:4326")

    print("\nPOI Type Breakdown:")
    for k, v in gdf["amenity"].value_counts().items():
        print(f"  {k:<25} {v:>5}")

    print("\nCategory Breakdown:")
    for k, v in gdf["category"].value_counts().items():
        print(f"  {k:<25} {v:>5}")

    # 4. Write to PostGIS
    print(f"\nWriting {len(gdf)} POIs into PostGIS table `pois`...")
    engine = create_engine(DB_URL)

    cols = ["osm_id", "name", "amenity", "emergency", "category", "rationale", "district", "geometry"]
    gdf[cols].to_postgis("pois", engine, if_exists="replace", index=False)

    # 5. Create spatial & attribute indexes
    with engine.begin() as conn:
        print("Creating spatial GiST index on geometry...")
        conn.execute(text(
            "CREATE INDEX IF NOT EXISTS idx_pois_geom ON pois USING GIST (geometry);"
        ))
        print("Creating index on amenity...")
        conn.execute(text(
            "CREATE INDEX IF NOT EXISTS idx_pois_amenity ON pois (amenity);"
        ))
        print("Creating index on emergency...")
        conn.execute(text(
            "CREATE INDEX IF NOT EXISTS idx_pois_emergency ON pois (emergency);"
        ))

    print("\n[OK] Successfully built PostGIS `pois` table with spatial GiST indexing!")
    print("  The /context endpoint will now execute real PostGIS spatial queries (ST_DWithin).")


if __name__ == "__main__":
    main()
