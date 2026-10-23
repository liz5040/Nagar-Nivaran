# gis-service (port 8003)

Resolves GPS coordinates into jurisdictional context (local body, ward, road,
responsible agency) and provides duplicate detection and spatial clustering
for the Nagar Nivaran platform.

---

## Quick start

```
# 1. Start the database
docker compose up -d

# 2. Create / activate the Python environment
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt

# 3. Load spatial data (run in order)
python load_boundaries.py   # Kerala LSGD polygons  → local_bodies
python load_roads.py        # OSM road network      → road_segments  (takes ~2 min first run)
python load_wards.py        # OSM ward polygons     → wards          (graceful if empty)
python load_pois.py         # Real OSM & emergency POIs → pois       (GiST indexed)
python setup_reports.py     # test reports table    → reports

# 4. Start the service
uvicorn main:app --port 8003 --reload
```

Interactive docs: http://localhost:8003/docs

> **Note** `road_segments` and `wards` tables are checked for existence at
> runtime. The service starts even if the loaders have not been run yet;
> affected endpoints return a clear 503 / null rather than crashing.

---

## Endpoints

### POST /locate
Resolve a lat/lon to a local government body and ward.

**Request**
```json
{"lat": 9.9312, "lon": 76.2673}
```

**Response**
```json
{
  "lat": 9.9312,
  "lon": 76.2673,
  "local_body": "Kochi",
  "local_body_ml": "കൊച്ചി",
  "body_type": "municipal_corporation",
  "lsgi_code": "C07003",
  "district": "Ernakulam",
  "ward": {
    "ward_number": "34",
    "ward_name": "Marine Drive",
    "ward_name_ml": null
  }
}
```
`ward` is `null` when the point falls outside any loaded ward polygon.
Returns **404** if the point is outside all known Kerala LSGDs.

---

### POST /snap-road
Find the nearest road segment and its responsible agency.

**Request**
```json
{"lat": 10.1148, "lon": 76.4786, "radius_m": 50}
```

**Response**
```json
{
  "road_segment_id": 4721,
  "road_name": "NH 544",
  "highway_type": "trunk",
  "agency_owner": "NHAI",
  "ref": "NH 544",
  "distance_m": 8.3,
  "snapped_lat": 10.114823,
  "snapped_lon": 76.478612
}
```
Returns **404** if no road is within `radius_m`. Retry with a larger radius.
Returns **503** if `load_roads.py` has not been run yet.

---

### POST /context
Return spatial context used by the backend priority-scoring engine.

**Request**
```json
{"lat": 10.1148, "lon": 76.4786}
```

**Response**
```json
{
  "lat": 10.1148,
  "lon": 76.4786,
  "road": {
    "road_segment_id": 4721,
    "road_name": "NH 544",
    "highway_type": "trunk",
    "importance": "arterial",
    "agency_owner": "NHAI",
    "distance_m": 8.3
  },
  "nearest_critical_poi": {
    "name": "General Hospital Ernakulam",
    "type": "hospital",
    "distance_m": 120.4
  },
  "is_critical_zone": true
}
```
`road` and `nearest_critical_poi` are `null` if tables are not loaded or
nothing is within search range. `is_critical_zone` is `true` when a
hospital/school is within 200 m **or** the road is primary/arterial.

---

### POST /match
Duplicate / proximity check — same issue type within radius and time window.

**Request** (`radius_m` defaults to 50, `days` to 30)
```json
{"issue_type": "pothole", "lat": 10.1148, "lon": 76.4786, "radius_m": 50, "days": 30}
```

**Response**
```json
{
  "is_duplicate": true,
  "radius_m": 50,
  "days": 30,
  "matches": [
    {"id": 1, "issue_type": "pothole", "created_at": "2026-10-08T03:37:14+00:00",
     "lat": 10.1148, "lon": 76.4786, "distance_m": 16.6}
  ]
}
```

---

### GET /hotspots
Return a GeoJSON FeatureCollection of spatially-clustered report hotspots
(uses PostGIS `ST_ClusterDBSCAN`). Consumed by the authority dashboard map.

**Query params** (all optional)
| Param | Default | Meaning |
|---|---|---|
| `radius_m` | 100 | DBSCAN eps — cluster radius in metres |
| `min_points` | 3 | Minimum reports to form a cluster |
| `days` | 60 | Look-back window |

**Response** — GeoJSON FeatureCollection
```json
{
  "type": "FeatureCollection",
  "features": [
    {
      "type": "Feature",
      "geometry": {"type": "Point", "coordinates": [76.4786, 10.1148]},
      "properties": {
        "cluster_id": 0,
        "issue_type": "pothole",
        "report_count": 5,
        "earliest": "2026-09-10T08:00:00+00:00",
        "latest": "2026-10-07T14:30:00+00:00"
      }
    }
  ],
  "meta": {"radius_m": 100, "min_points": 3, "days": 60, "cluster_count": 1}
}
```

---

## Database tables

| Table | Loaded by | Purpose |
|---|---|---|
| `local_bodies` | `load_boundaries.py` | Kerala LSGD polygons (municipality, corporation, panchayat) |
| `road_segments` | `load_roads.py` | OSM road centre-lines with agency ownership |
| `wards` | `load_wards.py` | Ward polygons (OSM admin_level 9/10) |
| `reports` | `setup_reports.py` | Temp report points for duplicate testing |
| `pois` | `load_pois.py` | Real OSM & high-risk POIs — hospital, clinic, school, fire/ambulance station |

---

### POST /test/add-report *(temp helper)*
Insert a test report point for `/match` testing only. The backend will own
real saves in production.
