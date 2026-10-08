import geopandas as gpd
from sqlalchemy import create_engine, text

DB_URL = "postgresql+psycopg2://nn_user:nn_pass@localhost:5432/nagar_nivaran"
FILE_PATH = "data/kerala_lsg_data.geojson"

engine = create_engine(DB_URL)

gdf = gpd.read_file(FILE_PATH)
if gdf.crs is None:
    gdf = gdf.set_crs(epsg=4326)
gdf = gdf.to_crs(epsg=4326)

gdf = gdf.rename(columns={
    "local_auth": "body_type",
    "LSGI_Code": "lsgi_code",
    "District": "district",
})
keep = ["name", "name_ml", "body_type", "lsgi_code", "district", "geometry"]
gdf = gdf[[c for c in keep if c in gdf.columns]]

gdf.to_postgis("local_bodies", engine, if_exists="replace", index=False)

with engine.begin() as conn:
    conn.execute(text(
        "CREATE INDEX IF NOT EXISTS idx_lb_geom ON local_bodies USING GIST (geometry);"
    ))

print("Loaded", len(gdf), "rows")
print(gdf["body_type"].value_counts())