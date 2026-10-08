"""
load_roads.py — Download and load the Ernakulam road network into PostGIS.

Run once (or re-run to refresh):
    python load_roads.py

What it does:
  1. Downloads all driveable road edges from OpenStreetMap for
     Ernakulam district via osmnx (uses local Overpass cache when warm).
  2. Assigns an `agency_owner` to every segment based on the OSM `highway`
     tag and the presence of Kerala route-ref prefixes (NH / SH / MDR):
       - NHAI   → national highways   (ref starts with NH / SH)
       - PWD    → state / major-district roads (SH / MDR / primary)
       - Local  → secondary, tertiary, residential, unclassified, etc.
  3. Writes a `road_segments` table to the PostGIS DB with:
       id, osm_id, name, highway_type, agency_owner, ref, geometry (LineString 4326)
  4. Creates a GiST spatial index on `geometry`.
"""

import osmnx as ox
import geopandas as gpd
from sqlalchemy import create_engine, text

DB_URL = "postgresql+psycopg2://nn_user:nn_pass@localhost:5432/nagar_nivaran"
PLACE = "Ernakulam district, Kerala, India"

# ── Overpass mirror (same settings as download_local_bodies.py) ──────────────
ox.settings.overpass_url = "https://overpass.kumi.systems/api"
ox.settings.overpass_endpoint = "https://overpass.kumi.systems/api"
ox.settings.timeout = 300
ox.settings.use_cache = True

# Highway types we care about (driveable roads only)
KEEP_HIGHWAY_TYPES = {
    "motorway", "trunk", "primary", "secondary", "tertiary",
    "residential", "unclassified", "road",
    "motorway_link", "trunk_link", "primary_link", "secondary_link", "tertiary_link",
}


def infer_agency(row) -> str:
    """Assign a responsible agency based on highway type and route ref."""
    ref = str(row.get("ref", "") or "").upper()
    hw = str(row.get("highway", "") or "").lower()

    # National Highways → NHAI
    if hw in ("motorway", "motorway_link", "trunk", "trunk_link"):
        return "NHAI"
    if any(ref.startswith(prefix) for prefix in ("NH",)):
        return "NHAI"

    # State Highways & Major District Roads → Kerala PWD
    if hw in ("primary", "primary_link"):
        return "Kerala PWD"
    if any(ref.startswith(prefix) for prefix in ("SH", "MDR", "KL")):
        return "Kerala PWD"

    # Everything else → Local Body / ULB
    return "Local Body"


def main():
    print(f"Downloading road network for: {PLACE}")
    print("(Using Overpass cache if warm — first run may take a few minutes)")

    G = ox.graph_from_place(PLACE, network_type="drive", retain_all=False)
    _, gdf = ox.graph_to_gdfs(G, nodes=False, edges=True)

    # Reset multi-index (u, v, key) to plain columns
    gdf = gdf.reset_index()

    print(f"Raw edges: {len(gdf)}")

    # ── Normalise the highway column (may be a list for dual-tagged edges) ───
    def first_val(v):
        return v[0] if isinstance(v, list) else v

    gdf["highway_type"] = gdf["highway"].apply(first_val)
    gdf = gdf[gdf["highway_type"].isin(KEEP_HIGHWAY_TYPES)].copy()
    print(f"After filtering to driveable types: {len(gdf)}")

    # ── Normalise ref ─────────────────────────────────────────────────────────
    gdf["ref"] = gdf["ref"].apply(first_val) if "ref" in gdf.columns else None
    gdf["name"] = gdf["name"].apply(first_val) if "name" in gdf.columns else None
    gdf["osm_id"] = gdf["osmid"].apply(first_val) if "osmid" in gdf.columns else None

    # ── Agency ownership ──────────────────────────────────────────────────────
    gdf["agency_owner"] = gdf.apply(infer_agency, axis=1)

    # ── Keep only what we need ────────────────────────────────────────────────
    keep = ["osm_id", "name", "highway_type", "ref", "agency_owner", "geometry"]
    for col in keep:
        if col not in gdf.columns:
            gdf[col] = None
    gdf = gdf[keep]

    # Ensure geometry is LineString / MultiLineString in EPSG:4326
    gdf = gdf.to_crs(epsg=4326)

    # Explode MultiLineStrings so every row is a simple LineString
    gdf = gdf.explode(index_parts=False).reset_index(drop=True)
    print(f"Final segments (after explode): {len(gdf)}")

    # ── Write to PostGIS ──────────────────────────────────────────────────────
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
