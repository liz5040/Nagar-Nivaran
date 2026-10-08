from datetime import datetime
from typing import Optional

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from sqlalchemy import create_engine, text

DB_URL = "postgresql+psycopg2://nn_user:nn_pass@localhost:5432/nagar_nivaran"
engine = create_engine(DB_URL)

app = FastAPI(title="Nagar Nivaran GIS Service")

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
    WHERE issue_type = :issue_type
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


def find_local_body(lat, lon):
    with engine.connect() as conn:
        row = conn.execute(LOCATE_SQL, {"lat": lat, "lon": lon}).fetchone()

    if row is None:
        raise HTTPException(status_code=404, detail="Location not found in any known local body")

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


@app.post("/locate")
def locate(req: LocateRequest):
    return find_local_body(req.lat, req.lon)


@app.get("/locate")
def locate_get(lat: float, lon: float):
    return find_local_body(lat, lon)


@app.post("/match")
def match(req: MatchRequest):
    params = {
        "issue_type": req.issue_type,
        "lat": req.lat,
        "lon": req.lon,
        "radius_m": req.radius_m,
        "days": req.days,
    }
    with engine.connect() as conn:
        rows = conn.execute(MATCH_SQL, params).fetchall()

    matches = []
    for row in rows:
        matches.append({
            "id": row[0],
            "issue_type": row[1],
            "created_at": row[2].isoformat(),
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


# Temporary helper so you can test /match. The backend will own real saving later.
@app.post("/test/add-report")
def add_test_report(report: ReportIn):
    with engine.begin() as conn:
        new_id = conn.execute(ADD_REPORT_SQL, report.model_dump()).scalar()
    return {"id": new_id}