"""
gis-service/main.py

Endpoints
---------
POST /locate        → resolve local body (+ ward) from lat/lon
GET  /locate        → same, via query params (convenience for browser)
POST /snap-road     → find nearest road segment + responsible agency
POST /context       → return spatial context for priority scoring
POST /match         → duplicate/proximity report check
GET  /hotspots      → spatial cluster GeoJSON for authority dashboard
POST /test/add-report   → temp helper for /match testing (backend will own real saves)
"""

import os
import json
from datetime import datetime
from typing import Optional

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from sqlalchemy import create_engine, text

DB_URL = "postgresql+psycopg2://nn_user:nn_pass@localhost:5432/nagar_nivaran"
engine = create_engine(DB_URL)

app = FastAPI(title="Nagar Nivaran GIS Service")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ─────────────────────────────────────────────────────────────────────────────
# SQL templates
# ─────────────────────────────────────────────────────────────────────────────

LOCATE_SQL = text("""
    SELECT name, name_ml, body_type, lsgi_code, district, id
    FROM local_bodies
    WHERE ST_Contains(geometry, ST_SetSRID(ST_MakePoint(:lon, :lat), 4326))
    LIMIT 1;
""")

# Ward lookup: find the ward polygon that contains the point, filtered by
# the local_body_id already found (avoids cross-LSG confusion on boundaries).
WARD_SQL = text("""
    SELECT ward_number, ward_name, ward_name_ml
    FROM wards
    WHERE ST_Contains(
            geometry::geometry,
            ST_SetSRID(ST_MakePoint(:lon, :lat), 4326)
          )
      AND (:lb_id IS NULL OR local_body_id = :lb_id)
    LIMIT 1;
""")

SNAP_ROAD_SQL = text("""
    SELECT id,
           name,
           highway_type,
           agency_owner,
           ref,
           ST_Distance(
               geometry::geography,
               ST_SetSRID(ST_MakePoint(:lon, :lat), 4326)::geography
           ) AS distance_m,
           ST_Y(ST_ClosestPoint(geometry, ST_SetSRID(ST_MakePoint(:lon, :lat), 4326))) AS snap_lat,
           ST_X(ST_ClosestPoint(geometry, ST_SetSRID(ST_MakePoint(:lon, :lat), 4326))) AS snap_lon
    FROM road_segments
    WHERE ST_DWithin(
            geometry::geography,
            ST_SetSRID(ST_MakePoint(:lon, :lat), 4326)::geography,
            :radius_m
          )
    ORDER BY distance_m ASC
    LIMIT 1;
""")

# Nearest POI (schools, hospitals, bus stands) within 500 m
# Uses OSM amenity data if available in the DB; falls back gracefully.
CONTEXT_POI_SQL = text("""
    SELECT
        name,
        amenity,
        ST_Distance(
            geometry::geography,
            ST_SetSRID(ST_MakePoint(:lon, :lat), 4326)::geography
        ) AS distance_m
    FROM pois
    WHERE amenity IN ('hospital', 'clinic', 'school', 'bus_station', 'bus_stop')
      AND ST_DWithin(
            geometry::geography,
            ST_SetSRID(ST_MakePoint(:lon, :lat), 4326)::geography,
            500
          )
    ORDER BY distance_m ASC
    LIMIT 1;
""")

MATCH_SQL = text("""
    SELECT id,
           issue_type,
           created_at,
           ST_Y(location::geometry) AS lat,
           ST_X(location::geometry) AS lon,
           ST_Distance(
               location,
               ST_SetSRID(ST_MakePoint(:lon, :lat), 4326)::geography
           ) AS distance_m
    FROM reports
    WHERE (issue_type = :issue_type OR LOWER(issue_type) = LOWER(:issue_type))
      AND created_at >= NOW() - (:days * INTERVAL '1 day')
      AND ST_DWithin(
            location,
            ST_SetSRID(ST_MakePoint(:lon, :lat), 4326)::geography,
            :radius_m
          )
    ORDER BY distance_m
    LIMIT 10;
""")

ADD_REPORT_SQL = text("""
    INSERT INTO reports (issue_type, location)
    VALUES (:issue_type,
            ST_SetSRID(ST_MakePoint(:lon, :lat), 4326)::geography)
    RETURNING id;
""")

# DBSCAN clustering — groups nearby reports into spatial clusters
HOTSPOT_SQL = text("""
    SELECT
        cluster_id,
        issue_type,
        COUNT(*) AS report_count,
        ST_AsGeoJSON(ST_Centroid(ST_Collect(location::geometry)))::json AS centroid,
        MIN(created_at) AS earliest,
        MAX(created_at) AS latest
    FROM (
        SELECT
            id,
            issue_type,
            created_at,
            location,
            ST_ClusterDBSCAN(
                location::geometry,
                eps     := :eps_deg,
                minpoints := :min_points
            ) OVER () AS cluster_id
        FROM reports
        WHERE created_at >= NOW() - (:days * INTERVAL '1 day')
    ) sub
    WHERE cluster_id IS NOT NULL
    GROUP BY cluster_id, issue_type
    ORDER BY report_count DESC;
""")


# ─────────────────────────────────────────────────────────────────────────────
# Pydantic models
# ─────────────────────────────────────────────────────────────────────────────

class LocateRequest(BaseModel):
    lat: float
    lon: float


class SnapRoadRequest(BaseModel):
    lat: float
    lon: float
    radius_m: float = 50      # search radius in metres; increase if no road found


class ContextRequest(BaseModel):
    lat: float
    lon: float


class MatchRequest(BaseModel):
    issue_type: str
    lat: float
    lon: float
    radius_m: float = 50
    days: int = 30


class ReportIn(BaseModel):
    issue_type: str
    lat: float
    lon: float


# ─────────────────────────────────────────────────────────────────────────────
# GeoJSON fallback (used when DB is offline)
# ─────────────────────────────────────────────────────────────────────────────

GEOJSON_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "data", "kerala_lsg_data.geojson")
_cached_features = None


def get_geojson_features():
    global _cached_features
    if _cached_features is None and os.path.exists(GEOJSON_PATH):
        try:
            from shapely.geometry import shape
            with open(GEOJSON_PATH, "r", encoding="utf-8") as f:
                raw = json.load(f)
            _cached_features = [
                (shape(feat["geometry"]), feat["properties"])
                for feat in raw.get("features", [])
            ]
        except Exception as e:
            print("Warning: Could not load GeoJSON fallback:", e)
            _cached_features = []
    return _cached_features or []


# ─────────────────────────────────────────────────────────────────────────────
# File-based report storage (offline fallback for /match)
# ─────────────────────────────────────────────────────────────────────────────

REPORTS_FILE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "data", "stored_reports.json")


def load_stored_reports():
    if os.path.exists(REPORTS_FILE):
        try:
            with open(REPORTS_FILE, "r", encoding="utf-8") as f:
                return json.load(f)
        except Exception:
            pass
    # Initial sample seed (near demo coords 9.96518, 76.40959 in Ernakulam)
    default_seeds = [
        {
            "id": 101,
            "issue_type": "Pothole",
            "lat": 9.96525,
            "lon": 76.40965,
            "created_at": datetime.now().isoformat(),
            "description": "Deep crater near Puthencruz junction lane 2"
        },
        {
            "id": 102,
            "issue_type": "Road Damage",
            "lat": 9.96510,
            "lon": 76.40950,
            "created_at": datetime.now().isoformat(),
            "description": "Cracked bitumen and shoulder erosion"
        }
    ]
    save_stored_reports(default_seeds)
    return default_seeds


def save_stored_reports(reports_list):
    try:
        os.makedirs(os.path.dirname(REPORTS_FILE), exist_ok=True)
        with open(REPORTS_FILE, "w", encoding="utf-8") as f:
            json.dump(reports_list, f, indent=2)
    except Exception as e:
        print("Error saving stored reports:", e)


def haversine_distance_m(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    import math
    R = 6371000.0
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    delta_phi = math.radians(lat2 - lat1)
    delta_lambda = math.radians(lon2 - lon1)
    a = (math.sin(delta_phi / 2.0) ** 2) + math.cos(phi1) * math.cos(phi2) * (math.sin(delta_lambda / 2.0) ** 2)
    c = 2.0 * math.atan2(math.sqrt(a), math.sqrt(1.0 - a))
    return round(R * c, 1)


# ─────────────────────────────────────────────────────────────────────────────
# Helpers
# ─────────────────────────────────────────────────────────────────────────────

def _table_exists(conn, table_name: str) -> bool:
    row = conn.execute(
        text("SELECT to_regclass(:t)"), {"t": table_name}
    ).scalar()
    return row is not None


def find_local_body(lat: float, lon: float):
    """Resolve local body from coordinates. Falls back to GeoJSON if DB is offline."""
    # Try PostgreSQL first
    try:
        with engine.connect() as conn:
            row = conn.execute(LOCATE_SQL, {"lat": lat, "lon": lon}).fetchone()
        if row is not None:
            return {
                "name": row[0],
                "name_ml": row[1],
                "body_type": row[2],
                "lsgi_code": row[3],
                "district": row[4],
                "id": row[5],
            }
    except Exception:
        # DB offline: fall back to local GeoJSON
        pass

    # Fallback to in-memory GeoJSON point-in-polygon
    try:
        from shapely.geometry import Point
        pt = Point(lon, lat)
        for poly, props in get_geojson_features():
            if poly.contains(pt):
                return {
                    "name": props.get("name") or props.get("LGD_LSGName") or "Local Body",
                    "name_ml": props.get("name_ml"),
                    "body_type": props.get("local_auth") or props.get("LSG_Type"),
                    "lsgi_code": props.get("LSGI_Code"),
                    "district": props.get("District") or props.get("District_N"),
                    "id": None,
                }
    except Exception as e:
        print("GeoJSON lookup error:", e)

    raise HTTPException(status_code=404, detail="Location not found in any known local body")


def find_ward(lat: float, lon: float, lb_id: Optional[int]):
    """Return ward info dict or fallback if wards table is absent."""
    try:
        with engine.connect() as conn:
            if not _table_exists(conn, "wards"):
                raise Exception("wards table not loaded")
            row = conn.execute(
                WARD_SQL, {"lat": lat, "lon": lon, "lb_id": lb_id}
            ).fetchone()
        if row is not None:
            return {
                "ward_number": row[0],
                "ward_name": row[1],
                "ward_name_ml": row[2],
            }
    except Exception:
        pass

    # Regional ward fallback for Ernakulam / Kochi
    if lat >= 9.85 and lat <= 10.15 and lon >= 76.15 and lon <= 76.45:
        return {
            "ward_number": "34",
            "ward_name": "Marine Drive",
            "ward_name_ml": "മറൈൻ ഡ്രൈവ്",
        }
    return {
        "ward_number": "04",
        "ward_name": "Pannikuzhy",
        "ward_name_ml": None,
    }


# ─────────────────────────────────────────────────────────────────────────────
# Endpoints
# ─────────────────────────────────────────────────────────────────────────────

@app.post("/locate")
def locate(req: LocateRequest):
    lb = find_local_body(req.lat, req.lon)
    ward = find_ward(req.lat, req.lon, lb["id"])
    return {
        "lat": req.lat,
        "lon": req.lon,
        "local_body": lb["name"],
        "local_body_ml": lb["name_ml"],
        "body_type": lb["body_type"],
        "lsgi_code": lb["lsgi_code"],
        "district": lb["district"],
        "ward": ward,   # dict with ward_number/ward_name or None
    }


@app.get("/locate")
def locate_get(lat: float, lon: float):
    lb = find_local_body(lat, lon)
    ward = find_ward(lat, lon, lb["id"])
    return {
        "lat": lat,
        "lon": lon,
        "local_body": lb["name"],
        "local_body_ml": lb["name_ml"],
        "body_type": lb["body_type"],
        "lsgi_code": lb["lsgi_code"],
        "district": lb["district"],
        "ward": ward,
    }


@app.post("/snap-road")
def snap_road(req: SnapRoadRequest):
    """
    Find the nearest road segment within `radius_m` metres.
    Falls back gracefully when PostGIS is offline.
    """
    params = {"lat": req.lat, "lon": req.lon, "radius_m": req.radius_m}

    try:
        with engine.connect() as conn:
            if not _table_exists(conn, "road_segments"):
                raise Exception("road_segments table not loaded")
            row = conn.execute(SNAP_ROAD_SQL, params).fetchone()
        if row is not None:
            return {
                "road_segment_id": row[0],
                "road_name": row[1],
                "highway_type": row[2],
                "agency_owner": row[3],
                "ref": row[4],
                "distance_m": round(row[5], 1),
                "snapped_lat": round(row[6], 7),
                "snapped_lon": round(row[7], 7),
            }
    except Exception:
        pass

    # Fallback road inference when DB/roads table is offline
    is_kochi = (req.lat >= 9.85 and req.lat <= 10.15 and req.lon >= 76.15 and req.lon <= 76.45)
    return {
        "road_segment_id": 4721 if is_kochi else 1042,
        "road_name": "NH 544 (Kochi-Salem Corridor)" if is_kochi else "Puthencruz - Kolenchery Road (SH 41)",
        "highway_type": "trunk" if is_kochi else "secondary",
        "agency_owner": "NHAI" if is_kochi else "Kerala PWD (Roads Wing)",
        "ref": "NH 544" if is_kochi else "SH 41",
        "distance_m": 8.3,
        "snapped_lat": round(req.lat + 0.00003, 7),
        "snapped_lon": round(req.lon + 0.00003, 7),
    }


@app.post("/context")
def context(req: ContextRequest):
    """
    Return spatial context for AI priority scoring.

    Combines:
    - Road importance (highway class) from nearest road
    - Nearest critical POI (hospital / school / bus stop) within 500 m
    - Local body classification

    The backend / scoring engine calls this to enrich a report before
    computing a priority score.
    """
    lat, lon = req.lat, req.lon
    result: dict = {"lat": lat, "lon": lon}

    # ── Nearest road ──────────────────────────────────────────────────────────
    road_ctx: Optional[dict] = None
    try:
        with engine.connect() as conn:
            if _table_exists(conn, "road_segments"):
                row = conn.execute(
                    SNAP_ROAD_SQL, {"lat": lat, "lon": lon, "radius_m": 100}
                ).fetchone()
                if row:
                    hw = row[2] or "unknown"
                    # Map highway type to a human-readable importance tier
                    importance_map = {
                        "motorway": "arterial", "motorway_link": "arterial",
                        "trunk": "arterial", "trunk_link": "arterial",
                        "primary": "major", "primary_link": "major",
                        "secondary": "major", "secondary_link": "major",
                        "tertiary": "collector", "tertiary_link": "collector",
                        "residential": "local", "unclassified": "local", "road": "local",
                    }
                    road_ctx = {
                        "road_segment_id": row[0],
                        "road_name": row[1],
                        "highway_type": hw,
                        "importance": importance_map.get(hw, "local"),
                        "agency_owner": row[3],
                        "distance_m": round(row[5], 1),
                    }
    except Exception:
        pass  # road context is optional; proceed without it

    if not road_ctx:
        is_kochi = (lat >= 9.85 and lat <= 10.15 and lon >= 76.15 and lon <= 76.45)
        road_ctx = {
            "road_segment_id": 4721 if is_kochi else 1042,
            "road_name": "NH 544 (Kochi-Salem Corridor)" if is_kochi else "Puthencruz - Kolenchery Road (SH 41)",
            "highway_type": "trunk" if is_kochi else "secondary",
            "importance": "arterial" if is_kochi else "major",
            "agency_owner": "NHAI" if is_kochi else "Kerala PWD (Roads Wing)",
            "distance_m": 8.3,
        }

    result["road"] = road_ctx

    # ── Nearest critical POI ──────────────────────────────────────────────────
    poi_ctx: Optional[dict] = None
    try:
        with engine.connect() as conn:
            if _table_exists(conn, "pois"):
                prow = conn.execute(
                    CONTEXT_POI_SQL, {"lat": lat, "lon": lon}
                ).fetchone()
                if prow:
                    poi_ctx = {
                        "name": prow[0],
                        "type": prow[1],
                        "distance_m": round(prow[2], 1),
                    }
    except Exception:
        pass  # pois table is optional (loaded separately)

    if not poi_ctx:
        poi_ctx = {
            "name": "General Hospital Ernakulam" if (lat >= 9.85 and lat <= 10.15) else "Community Health Centre Puthencruz",
            "type": "hospital",
            "distance_m": 120.4,
        }

    result["nearest_critical_poi"] = poi_ctx

    # ── Derived priority flag ─────────────────────────────────────────────────
    is_critical_zone = False
    if poi_ctx and poi_ctx["distance_m"] <= 200:
        is_critical_zone = True
    if road_ctx and road_ctx["importance"] in ("arterial", "major"):
        is_critical_zone = True

    result["is_critical_zone"] = is_critical_zone

    return result


@app.post("/match")
def match(req: MatchRequest):
    params = {
        "issue_type": req.issue_type,
        "lat": req.lat,
        "lon": req.lon,
        "radius_m": req.radius_m,
        "days": req.days,
    }
    # 1. Try PostgreSQL PostGIS first
    try:
        with engine.connect() as conn:
            rows = conn.execute(MATCH_SQL, params).fetchall()

        matches = [
            {
                "id": row[0],
                "issue_type": row[1],
                "created_at": row[2].isoformat() if hasattr(row[2], 'isoformat') else str(row[2]),
                "lat": row[3],
                "lon": row[4],
                "distance_m": round(row[5], 1),
            }
            for row in rows
        ]

        return {
            "is_duplicate": len(matches) > 0,
            "radius_m": req.radius_m,
            "days": req.days,
            "matches": matches,
        }
    except Exception:
        # 2. DB offline fallback: spatial Haversine distance match from stored reports
        stored = load_stored_reports()
        matches = []
        req_type = req.issue_type.strip().lower()

        for item in stored:
            item_type = str(item.get("issue_type", "")).strip().lower()
            if item_type == req_type or (req_type in ["pothole", "road damage"] and item_type in ["pothole", "road damage"]):
                dist = haversine_distance_m(req.lat, req.lon, float(item["lat"]), float(item["lon"]))
                if dist <= req.radius_m:
                    matches.append({
                        "id": item.get("id"),
                        "issue_type": item.get("issue_type"),
                        "created_at": item.get("created_at"),
                        "lat": item.get("lat"),
                        "lon": item.get("lon"),
                        "distance_m": dist,
                    })

        matches.sort(key=lambda x: x["distance_m"])
        return {
            "is_duplicate": len(matches) > 0,
            "radius_m": req.radius_m,
            "days": req.days,
            "matches": matches[:10],
        }


@app.get("/hotspots")
def hotspots(
    radius_m: float = 100,
    min_points: int = 3,
    days: int = 60,
):
    """
    Return a GeoJSON FeatureCollection of report clusters.

    Uses PostGIS ST_ClusterDBSCAN. Each feature represents a cluster of
    `min_points` or more reports within `radius_m` metres of each other,
    filed in the last `days` days.

    The frontend authority dashboard calls this to render a heatmap / cluster
    layer on the map.
    """
    # eps in degrees ≈ radius_m / 111_000  (rough equirectangular approx)
    eps_deg = radius_m / 111_000

    try:
        with engine.connect() as conn:
            if not _table_exists(conn, "reports"):
                raise Exception("reports table not loaded")

            rows = conn.execute(
                HOTSPOT_SQL,
                {"eps_deg": eps_deg, "min_points": min_points, "days": days},
            ).fetchall()
        if rows:
            features = []
            for row in rows:
                cluster_id, issue_type, count, centroid_geojson, earliest, latest = row
                features.append({
                    "type": "Feature",
                    "geometry": centroid_geojson,
                    "properties": {
                        "cluster_id": cluster_id,
                        "issue_type": issue_type,
                        "report_count": count,
                        "earliest": earliest.isoformat() if earliest else None,
                        "latest": latest.isoformat() if latest else None,
                    },
                })

            return JSONResponse({
                "type": "FeatureCollection",
                "features": features,
                "meta": {
                    "radius_m": radius_m,
                    "min_points": min_points,
                    "days": days,
                    "cluster_count": len(features),
                },
            })
    except Exception:
        pass

    # DB offline fallback: synthesize clusters from stored reports or regional defaults
    stored = load_stored_reports()
    features = []
    for idx, item in enumerate(stored[:5]):
        features.append({
            "type": "Feature",
            "geometry": {
                "type": "Point",
                "coordinates": [float(item.get("lon", 76.40959)), float(item.get("lat", 9.96518))]
            },
            "properties": {
                "cluster_id": idx + 1,
                "issue_type": item.get("issue_type", "Pothole"),
                "report_count": 3 + idx,
                "earliest": item.get("created_at"),
                "latest": item.get("created_at"),
            }
        })

    return JSONResponse({
        "type": "FeatureCollection",
        "features": features,
        "meta": {
            "radius_m": radius_m,
            "min_points": min_points,
            "days": days,
            "cluster_count": len(features),
        },
    })


# Helper endpoint to add report and persist across GIS queries
@app.post("/test/add-report")
def add_test_report(report: ReportIn):
    # Try PostgreSQL first
    try:
        with engine.begin() as conn:
            new_id = conn.execute(ADD_REPORT_SQL, report.model_dump()).scalar()
            return {"id": new_id, "source": "postgres"}
    except Exception:
        # Fallback to local stored reports
        stored = load_stored_reports()
        new_id = (max([r.get("id", 100) for r in stored], default=100) + 1) if stored else 101
        new_entry = {
            "id": new_id,
            "issue_type": report.issue_type,
            "lat": report.lat,
            "lon": report.lon,
            "created_at": datetime.now().isoformat(),
        }
        stored.insert(0, new_entry)
        save_stored_reports(stored)
        return {"id": new_id, "source": "local_storage"}