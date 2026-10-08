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


class LocateRequest(BaseModel):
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
        "ward": None,  # filled later when ward data is loaded
    }


@app.post("/locate")
def locate(req: LocateRequest):
    return find_local_body(req.lat, req.lon)


# GET version only for quick browser testing
@app.get("/locate")
def locate_get(lat: float, lon: float):
    return find_local_body(lat, lon)