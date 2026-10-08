import osmnx as ox

PLACE = "Ernakulam district, Kerala, India"
OUT_FILE = "data/ernakulam_admin.geojson"

print("Downloading from OpenStreetMap, this can take a minute or two...")
gdf = ox.features_from_place(PLACE, tags={"boundary": "administrative"})

# keep only polygons (boundaries), drop lines and points
gdf = gdf[gdf.geometry.type.isin(["Polygon", "MultiPolygon"])]

# keep only the columns we need
keep_cols = ["name", "admin_level", "geometry"]
for col in keep_cols:
    if col not in gdf.columns:
        gdf[col] = None
gdf = gdf[keep_cols].reset_index(drop=True)

print("Total polygons:", len(gdf))
print()

# summary: how many polygons at each admin level, with sample names
levels = sorted(gdf["admin_level"].dropna().unique())
for level in levels:
    subset = gdf[gdf["admin_level"] == level]
    sample_names = list(subset["name"].dropna().head(5))
    print("admin_level", level, "->", len(subset), "polygons, e.g.", sample_names)

# check that our two test places exist
for place_name in ["Perumbavoor", "Kochi", "Kochi Municipal Corporation"]:
    found = gdf[gdf["name"].fillna("").str.contains(place_name, case=False)]
    print()
    print("Search '" + place_name + "':", len(found), "match(es)")
    for _, row in found.iterrows():
        print("   ", row["name"], "| level", row["admin_level"])

gdf.to_file(OUT_FILE, driver="GeoJSON")
print()
print("Saved to", OUT_FILE)