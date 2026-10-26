"""
test_gis_accuracy.py -- Direct verification of GIS detection accuracy at MITS & POI thresholds.
"""

import sys
import json

# Reconfigure stdout for utf-8 on Windows
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")

from main import (
    locate,
    snap_road,
    context,
    LocateRequest,
    SnapRoadRequest,
    ContextRequest,
    KERALA_HIGH_RISK_POIS,
)

def run_tests():
    print("=" * 65)
    print("TESTING GIS DETECTION & ACCURACY FOR MITS CAMPUS")
    print(f"Total POIs Loaded: {len(KERALA_HIGH_RISK_POIS)}")
    print("Coordinates: 9.96361°N, 76.41131°E (Muthoot Institute of Tech)")
    print("=" * 65)

    # 1. /locate
    print("\n[1] Testing locate() function:")
    req_loc = LocateRequest(
        lat=9.96361,
        lon=76.41131,
        source="browser_gps",
        accuracy_m=12.0
    )
    loc_data = locate(req_loc)
    print("   Local Body:", loc_data.get("local_body"))
    print("   District:", loc_data.get("district"))
    print("   Local Body Source:", loc_data.get("local_body_source"))
    print("   Ward:", loc_data.get("ward_name"))
    print("   Ward Source:", loc_data.get("ward_source"))
    print("   Ward Centroid Distance:", loc_data.get("ward_distance_m"), "m")

    assert "Vadavukode" in loc_data.get("local_body", ""), f"Expected Vadavukode-Puthencruz, got {loc_data.get('local_body')}"
    assert loc_data.get("ward_source") in ("polygon", "centroid_index", "reverse_geocode"), "Expected ward provenance"
    print("   --> locate() PASS")

    # 2. /snap-road
    print("\n[2] Testing snap_road() function:")
    req_road = SnapRoadRequest(
        lat=9.96361,
        lon=76.41131,
        radius_m=100,
        source="browser_gps",
        accuracy_m=12.0
    )
    road_data = snap_road(req_road)
    print("   Road Name:", road_data.get("road_name"))
    print("   OSM Segment ID:", road_data.get("road_segment_id"))
    print("   Agency Owner:", road_data.get("agency_owner"))
    print("   Source:", road_data.get("source"))
    print("   Distance to Road:", road_data.get("distance_m"), "m")

    assert "NH 544" not in road_data.get("road_name", ""), "Should NOT match NH 544 (20km away in Aluva)!"
    assert road_data.get("source") in ("osm_live_snap", "local_suburban_index", "postgis_road_segments")
    print("   --> snap_road() PASS")

    # 3. /context at MITS (Within ~50m of Muthoot Institute)
    print("\n[3] Testing context() at MITS campus:")
    req_ctx = ContextRequest(
        lat=9.96361,
        lon=76.41131,
        source="browser_gps",
        accuracy_m=12.0
    )
    ctx_data = context(req_ctx)
    nearest_poi = ctx_data.get("nearest_critical_poi")
    print("   Critical POI:", nearest_poi.get("name") if nearest_poi else "None")
    print("   POI Type:", nearest_poi.get("type") if nearest_poi else "None")
    print("   POI Distance:", nearest_poi.get("distance_m") if nearest_poi else "None", "m")
    print("   Is High Risk Zone:", ctx_data.get("is_high_risk_zone"))
    print("   Zone Name:", ctx_data.get("zone_name"))

    assert nearest_poi is not None, "Expected MITS campus POI"
    assert "Muthoot" in nearest_poi.get("name", ""), f"Expected Muthoot POI, got: {nearest_poi.get('name')}"
    assert nearest_poi.get("distance_m") < 200, f"Expected MITS distance < 200m, got {nearest_poi.get('distance_m')}m"
    assert "Panampilly" not in nearest_poi.get("name", ""), "CRITICAL: Panampilly Nagar Anganwadi must NOT be returned!"
    print("   --> context() at MITS PASS")

    # 4. /context at Remote Location > 1500m from any POI
    print("\n[4] Testing context() at Remote Location (>1500m threshold test):")
    # Coordinates deep in forest/rural boundary far from POIs
    req_remote = ContextRequest(
        lat=9.8000,
        lon=76.8500,
        source="browser_gps",
        accuracy_m=25.0
    )
    remote_data = context(req_remote)
    remote_poi = remote_data.get("nearest_critical_poi")
    print("   Remote POI:", remote_poi)
    print("   Remote Is High Risk Zone:", remote_data.get("is_high_risk_zone"))
    print("   Remote Zone Name:", remote_data.get("zone_name"))

    assert remote_poi is None, f"Expected no POI beyond 1500m threshold, got: {remote_poi}"
    print("   --> context() 1500m threshold PASS")

    print("\n" + "=" * 65)
    print("ALL 4 GIS ACCURACY & POI THRESHOLD TESTS PASSED PERFECTLY!")
    print("=" * 65)

if __name__ == "__main__":
    run_tests()
