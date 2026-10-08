import osmnx as ox
import geopandas as gpd

# Mirror server (set both names so it works on new and old osmnx)
ox.settings.overpass_url = "https://overpass.kumi.systems/api"
ox.settings.overpass_endpoint = "https://overpass.kumi.systems/api"
ox.settings.timeout = 300

place = "Ernakulam district, Kerala, India"
tags = {"boundary": "administrative", "admin_level": ["7", "8"]}

print("Downloading local-body levels 7-8 from mirror...")
gdf = ox.features_from_place(place, tags=tags)
gdf = gdf.reset_index()

# keep polygons only
gdf = gdf[gdf.geometry.type.isin(["Polygon", "MultiPolygon"])]

keep = [c for c in ["name", "name:en", "admin_level", "geometry"] if c in gdf.columns]
gdf = gdf[keep]

print()
print(gdf["admin_level"].value_counts().sort_index())
print()

name_cols = [c for c in ["name", "name:en"] if c in gdf.columns]
for key in ["perumbavoor", "kalamassery", "aluva", "kochi", "cochin"]:
    mask = gdf[name_cols].astype(str).apply(
        lambda r: key in " ".join(r).lower(), axis=1
    )
    print(key.upper(), "->", gdf[mask][["name", "admin_level"]].values.tolist())

gdf.to_file("data/ernakulam_local_bodies.geojson", driver="GeoJSON")
print()
print("Saved", len(gdf), "rows")