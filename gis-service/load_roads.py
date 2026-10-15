"""
load_roads.py — Download and load the road network into PostGIS.

Strategy: Use a bounding box around the Kochi urban pilot area instead
of a full district place-name query. Bbox queries are much faster and
more reliable on public Overpass servers (~30s vs 10+ min for a district).

The bbox covers Kochi city + immediate surroundings (Kalamassery, Edapally,
Aluva, Perumbavoor, Tripunithura) — enough for the pilot phase.

Run once (or re-run to refresh):
    python load_roads.py

Agency ownership logic:
  - NHAI        → motorway, trunk, or ref starts with NH
  - Kerala PWD  → primary or ref starts with SH / MDR
  - Local Body  → everything else (secondary, tertiary, residential…)
"""

import time
import osmnx as ox
import geopandas as gpd
from sqlalchemy import create_engine, text

DB_URL = "postgresql+psycopg2://nn_user:nn_pass@localhost:5432/nagar_nivaran"

# ── Bounding box: Kochi city core (tight urban area for pilot) ───────────────
# Covers: Kochi city, Edapally, Kalamassery, Tripunithura, Maradu
# Tight bbox avoids the 13,876 sub-query problem from a full district bbox
BBOX = (9.90, 76.25, 10.10, 76.42)   # (lat_min, lon_min, lat_max, lon_max)

# Ordered Overpass endpoints (official first, mirrors as fallback)
OVERPASS_ENDPOINTS = [
    "https://overpass-api.de/api",
    "https://overpass.openstreetmap.ru/api",
    "https://overpass.kumi.systems/api",
]

ox.settings.timeout = 180
ox.settings.use_cache = True
# Raise the max query area so osmnx sends ONE request instead of 13,000+
ox.settings.max_query_area_size = 2_500_000_000  # ~2,500 km² in m²

KEEP_HIGHWAY_TYPES = {
    "motorway", "trunk", "primary", "secondary", "tertiary",
    "residential", "unclassified", "road",
    "motorway_link", "trunk_link", "primary_link",
    "secondary_link", "tertiary_link",
}


def infer_agency(row) -> str:
    ref = str(row.get("ref", "") or "").upper()
    hw = str(row.get("highway", "") or "").lower()

    if hw in ("motorway", "motorway_link", "trunk", "trunk_link"):
        return "NHAI"
    if ref.startswith("NH"):
        return "NHAI"
    if hw in ("primary", "primary_link"):
        return "Kerala PWD"
    if any(ref.startswith(p) for p in ("SH", "MDR", "KL")):
        return "Kerala PWD"
    return "Local Body"


def first_val(v):
    return v[0] if isinstance(v, list) else v


def download_with_fallback(bbox):
    """Download road graph using bbox. Try each Overpass endpoint in order."""
    south, west, north, east = bbox
    last_err = None

    for endpoint in OVERPASS_ENDPOINTS:
        try:
            print(f"  >> Trying: {endpoint}")
            ox.settings.overpass_url = endpoint
            ox.settings.overpass_endpoint = endpoint
            G = ox.graph_from_bbox(
                bbox=(north, south, east, west),
                network_type="drive",
                retain_all=False,
            )
            print(f"  OK Success")
            return G
        except Exception as e:
            print(f"  FAIL: {type(e).__name__}: {str(e)[:100]}")
            last_err = e
            time.sleep(3)

    raise RuntimeError(f"All Overpass endpoints failed. Last error: {last_err}")


def main():
    south, west, north, east = BBOX
    print(f"Downloading road network for pilot bbox:")
    print(f"  lat {south}–{north}, lon {west}–{east}")
    print(f"  (Kochi urban area + surroundings)")
    print()

    G = download_with_fallback(BBOX)
    _, gdf = ox.graph_to_gdfs(G, nodes=False, edges=True)
    gdf = gdf.reset_index()

    print(f"Raw edges downloaded: {len(gdf)}")

    # Normalise highway column (may be list for dual-tagged edges)
    gdf["highway_type"] = gdf["highway"].apply(first_val)
    gdf = gdf[gdf["highway_type"].isin(KEEP_HIGHWAY_TYPES)].copy()
    print(f"After filtering to driveable types: {len(gdf)}")

    # Normalise other columns
    for col in ("ref", "name", "osmid"):
        if col in gdf.columns:
            gdf[col] = gdf[col].apply(first_val)
    gdf["osm_id"] = gdf.get("osmid")

    # Agency ownership
    gdf["agency_owner"] = gdf.apply(infer_agency, axis=1)

    # Keep only what we need
    keep = ["osm_id", "name", "highway_type", "ref", "agency_owner", "geometry"]
    for col in keep:
        if col not in gdf.columns:
            gdf[col] = None
    gdf = gdf[keep].to_crs(epsg=4326)

    # Explode MultiLineStrings → simple LineStrings
    gdf = gdf.explode(index_parts=False).reset_index(drop=True)
    print(f"Final segments after explode: {len(gdf)}")

    # Write to PostGIS
    print("\nWriting to PostGIS road_segments table...")
    engine = create_engine(DB_URL)
    gdf.to_postgis("road_segments", engine, if_exists="replace", index=False)

    with engine.begin() as conn:
        conn.execute(text(
            "CREATE INDEX IF NOT EXISTS idx_roads_geom "
            "ON road_segments USING GIST (geometry);"
        ))
        conn.execute(text(
            "CREATE INDEX IF NOT EXISTS idx_roads_agency "
            "ON road_segments (agency_owner);"
        ))

    print("\nAgency distribution:")
    print(gdf["agency_owner"].value_counts().to_string())
    print("\nHighway type distribution:")
    print(gdf["highway_type"].value_counts().to_string())
    print(f"\n✓ Loaded {len(gdf)} road segments into road_segments table")


if __name__ == "__main__":
    main()
