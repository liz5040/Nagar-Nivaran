from datetime import datetime
from typing import Optional

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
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

LOCATE_SQL = text("""
    SELECT name, name_ml, body_type, lsgi_code, district
    FROM local_bodies
    WHERE ST_Contains(geometry, ST_SetSRID(ST_MakePoint(:lon, :lat), 4326))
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


class LocateRequest(BaseModel):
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


import os
import json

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

def find_local_body(lat, lon):
    # Try PostgreSQL first
    try:
        with engine.connect() as conn:
            row = conn.execute(LOCATE_SQL, {"lat": lat, "lon": lon}).fetchone()
        if row is not None:
            return {
                "lat": lat,
                "lon": lon,
                "local_body": row[0],
                "local_body_ml": row[1],
                "body_type": row[2],
                "lsgi_code": row[3],
                "district": row[4],
                "ward": None,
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
                    "lat": lat,
                    "lon": lon,
                    "local_body": props.get("name") or props.get("LGD_LSGName") or "Local Body",
                    "local_body_ml": props.get("name_ml"),
                    "body_type": props.get("local_auth") or props.get("LSG_Type"),
                    "lsgi_code": props.get("LSGI_Code"),
                    "district": props.get("District") or props.get("District_N"),
                    "ward": None,
                }
    except Exception as e:
        print("GeoJSON lookup error:", e)

    raise HTTPException(status_code=404, detail="Location not found in any known local body")


@app.post("/locate")
def locate(req: LocateRequest):
    return find_local_body(req.lat, req.lon)


@app.get("/locate")
def locate_get(lat: float, lon: float):
    return find_local_body(lat, lon)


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

        matches = []
        for row in rows:
            matches.append({
                "id": row[0],
                "issue_type": row[1],
                "created_at": row[2].isoformat() if hasattr(row[2], 'isoformat') else str(row[2]),
                "lat": row[3],
                "lon": row[4],
                "distance_m": round(row[5], 1),
            })

        return {
            "is_duplicate": len(matches) > 0,
            "radius_m": req.radius_m,
            "days": req.days,
            "matches": matches,
        }
    except Exception as e:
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