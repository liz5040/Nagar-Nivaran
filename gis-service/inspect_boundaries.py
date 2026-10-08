import geopandas as gpd

gdf = gpd.read_file("data/kerala_lsg_data.geojson")
print("TOTAL ROWS:", len(gdf))
print("COLUMNS:", list(gdf.columns))
print("GEOMETRY TYPES:", gdf.geometry.type.value_counts().to_dict())
print()
print("local_auth counts:")
print(gdf["local_auth"].value_counts())
print()

for key in ["perumbavoor", "perumbavur", "kalamassery", "aluva", "kochi", "cochin"]:
    mask = gdf["name"].astype(str).str.lower().str.contains(key, na=False)
    print(key.upper(), "->", gdf[mask][["name", "local_auth"]].values.tolist())

print()
print("Names matching 'perum' / 'bavo' / 'bavu':")
mask = gdf["name"].astype(str).str.lower().str.contains("perum|bavo|bavu", na=False)
print(gdf[mask][["name", "local_auth"]].values.tolist())