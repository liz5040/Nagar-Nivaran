"""
load_wards.py — Download and load ward boundaries into PostGIS.

Run once (or re-run to refresh):
    python load_wards.py

What it does:
  1. Downloads OSM administrative boundaries at admin_level 9 and 10 for
     Ernakulam district — these map to Ward boundaries in Kerala urban areas.
  2. Spatially joins each ward to a parent local_body from the
     `local_bodies` table (already loaded by load_boundaries.py) so
     every ward carries a `local_body_id` foreign key.
  3. Writes a `wards` table to PostGIS with:
       id, osm_id, ward_number, ward_name, ward_name_ml,
       local_body_id, local_body_name, geometry (Polygon 4326)
  4. Creates a GiST spatial index on `geometry`.

Notes:
  - Ward data is patchy on OSM for many Kerala LSGDs. This script
    loads what is available. The /locate endpoint falls back gracefully
    when ward is NULL for a given point.
  - The script is idempotent: re-running replaces the `wards` table.
"""

import time
import osmnx as ox
import geopandas as gpd
import pandas as pd
from sqlalchemy import create_engine, text

DB_URL = "postgresql+psycopg2://nn_user:nn_pass@localhost:5432/nagar_nivaran"
PLACE = "Ernakulam district, Kerala, India"

OVERPASS_ENDPOINTS = [
    "https://overpass-api.de/api",
    "https://overpass.openstreetmap.ru/api",
    "https://overpass.kumi.systems/api",
]

ox.settings.timeout = 300
ox.settings.use_cache = True


def _features_with_fallback(place: str, tags: dict):
    last_err = None
    for endpoint in OVERPASS_ENDPOINTS:
        try:
            print(f"  >> Trying: {endpoint}")
            ox.settings.overpass_url = endpoint
            ox.settings.overpass_endpoint = endpoint
            gdf = ox.features_from_place(place, tags=tags)
            print(f"  OK Success with: {endpoint}")
            return gdf
        except Exception as e:
            print(f"  FAIL ({endpoint}): {type(e).__name__}: {str(e)[:120]}")
            last_err = e
            time.sleep(3)
    raise RuntimeError(f"All Overpass endpoints failed. Last error: {last_err}")


def main():
    print(f"Downloading ward boundaries (admin_level 9 & 10) for: {PLACE}")

    tags = {
        "boundary": "administrative",
        "admin_level": ["9", "10"],
    }
    gdf = _features_with_fallback(PLACE, tags=tags)
    gdf = gdf.reset_index()

    # Keep only polygon / multipolygon features (ward areas, not centroids)
    gdf = gdf[gdf.geometry.type.isin(["Polygon", "MultiPolygon"])].copy()
    print(f"Raw ward polygons found: {len(gdf)}")

    if len(gdf) == 0:
        print("⚠ No ward polygons found on OSM for this area. Wards table will be empty.")
        print("  The /locate endpoint will still work — ward will remain null.")
        # Create an empty placeholder table so the app doesn't break
        engine = create_engine(DB_URL)
        with engine.begin() as conn:
            conn.execute(text("""
                CREATE TABLE IF NOT EXISTS wards (
                    id SERIAL PRIMARY KEY,
                    osm_id TEXT,
                    ward_number TEXT,
                    ward_name TEXT,
                    ward_name_ml TEXT,
                    local_body_id INTEGER,
                    local_body_name TEXT,
                    geometry GEOMETRY(MultiPolygon, 4326)
                );
                CREATE INDEX IF NOT EXISTS idx_wards_geom ON wards USING GIST (geometry);
            """))
        print("✓ Empty wards table created with correct schema")
        return

    # ── Extract useful fields ─────────────────────────────────────────────────
    def pick(row, *keys):
        for k in keys:
            v = row.get(k)
            if v and str(v).strip() not in ("", "nan", "None"):
                return str(v).strip()
        return None

    rows = []
    for _, r in gdf.iterrows():
        rows.append({
            "osm_id": str(r.get("osmid", "") or ""),
            "ward_number": pick(r, "ref", "local_ref"),
            "ward_name": pick(r, "name", "name:en"),
            "ward_name_ml": pick(r, "name:ml"),
            "geometry": r.geometry,
        })

    result = gpd.GeoDataFrame(rows, crs="EPSG:4326")
    result = result.explode(index_parts=False).reset_index(drop=True)

    # ── Spatial join to local_bodies to get parent LSG unit ──────────────────
    engine = create_engine(DB_URL)
    local_bodies = gpd.read_postgis(
        "SELECT id, name, geometry FROM local_bodies",
        engine,
        geom_col="geometry",
    )
    local_bodies = local_bodies.to_crs(epsg=4326)

    # Use ward centroids for the join (faster + handles slivers)
    ward_centroids = result.copy()
    ward_centroids["geometry"] = result.geometry.centroid

    joined = gpd.sjoin(
        ward_centroids[["ward_name", "geometry"]],
        local_bodies[["id", "name", "geometry"]],
        how="left",
        predicate="within",
    )
    result["local_body_id"] = joined["id"].values
    result["local_body_name"] = joined["name"].values

    # ── Write to PostGIS ──────────────────────────────────────────────────────
    keep = ["osm_id", "ward_number", "ward_name", "ward_name_ml",
            "local_body_id", "local_body_name", "geometry"]
    result = result[keep]

    result.to_postgis("wards", engine, if_exists="replace", index=False)

    with engine.begin() as conn:
        conn.execute(text(
            "CREATE INDEX IF NOT EXISTS idx_wards_geom ON wards USING GIST (geometry);"
        ))
        conn.execute(text(
            "CREATE INDEX IF NOT EXISTS idx_wards_lb_id ON wards (local_body_id);"
        ))

    print(f"\nWards by local body:")
    print(result["local_body_name"].value_counts().head(20).to_string())
    print(f"\n✓ Loaded {len(result)} ward polygons into wards table")


if __name__ == "__main__":
    main()
