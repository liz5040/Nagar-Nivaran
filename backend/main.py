"""
backend/main.py  –  Nagar Nivaran Orchestrator API
====================================================
Single entry‑point for the frontend.  Internally fans out to:
  • CV Service  (http://localhost:8002) – YOLO pothole detection
  • GIS Service (http://localhost:8003) – jurisdiction / ward lookup
  • RAG Service (http://localhost:8000) – statutory legal routing

The frontend only needs to talk to this one service on port 8001.
"""

import io
import httpx
from fastapi import FastAPI, File, UploadFile, HTTPException, Form
from fastapi.middleware.cors import CORSMiddleware
from PIL import Image, UnidentifiedImageError
from typing import Optional

# ── Service URLs ──────────────────────────────────────────────────────────────
CV_URL  = "http://localhost:8002"
GIS_URL = "http://localhost:8003"
RAG_URL = "http://localhost:8000"

# ── App ───────────────────────────────────────────────────────────────────────
app = FastAPI(title="Nagar Nivaran – Orchestrator API", version="2.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Health ────────────────────────────────────────────────────────────────────
@app.get("/")
def root():
    return {"message": "Nagar Nivaran Orchestrator is running"}


@app.get("/health")
async def health():
    """Ping all downstream services and report their status."""
    statuses = {}
    async with httpx.AsyncClient(timeout=3.0) as client:
        for name, url in [("cv", CV_URL), ("gis", GIS_URL), ("rag", RAG_URL)]:
            try:
                r = await client.get(f"{url}/health")
                statuses[name] = "ok" if r.status_code == 200 else f"http-{r.status_code}"
            except Exception as e:
                statuses[name] = f"offline ({type(e).__name__})"
    return {"status": "ok", "services": statuses}


# ── Main orchestrated endpoint ────────────────────────────────────────────────
@app.post("/report")
async def create_report(
    file: UploadFile = File(...),
    lat: Optional[float] = Form(None),
    lon: Optional[float] = Form(None),
    issue_type: Optional[str] = Form(None),
    description: Optional[str] = Form(""),
):
    """
    Full Nagar Nivaran report pipeline:
      1. Validate the uploaded image.
      2. Call CV service  → get detection result (detected, severity, confidence).
      3. Call GIS service → get jurisdiction (local body, ward, agency).
      4. Call RAG service → get legal routing (authority, action plan, citations).
      5. Return a single unified JSON with all results.
    """

    # 1. Validate image ────────────────────────────────────────────────────────
    allowed_types = {"image/jpeg", "image/png", "image/jpg", "image/webp"}
    if file.content_type not in allowed_types:
        raise HTTPException(status_code=400, detail="Please upload a JPG, PNG, or WEBP image.")

    image_bytes = await file.read()
    if not image_bytes:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")

    try:
        Image.open(io.BytesIO(image_bytes)).convert("RGB")
    except (UnidentifiedImageError, OSError):
        raise HTTPException(status_code=400, detail="Invalid image file.")

    async with httpx.AsyncClient(timeout=30.0) as client:

        # 2. CV Detection ──────────────────────────────────────────────────────
        cv_result = {}
        try:
            cv_resp = await client.post(
                f"{CV_URL}/detect",
                files={"file": (file.filename, image_bytes, file.content_type)},
            )
            if cv_resp.status_code == 200:
                cv_result = cv_resp.json()
            else:
                cv_result = {"error": f"CV service returned HTTP {cv_resp.status_code}"}
        except Exception as e:
            cv_result = {"error": f"CV service unreachable: {type(e).__name__}"}

        # If CV auto-detected an issue type, prefer it
        detected_issue = (
            cv_result.get("issue_type")
            or issue_type
            or "Pothole"
        )

        # 3. GIS Jurisdiction ──────────────────────────────────────────────────
        gis_result = {}
        if lat is not None and lon is not None:
            try:
                gis_resp = await client.post(
                    f"{GIS_URL}/locate",
                    json={"lat": lat, "lon": lon},
                )
                if gis_resp.status_code == 200:
                    gis_result = gis_resp.json()
                else:
                    gis_result = {"error": f"GIS service returned HTTP {gis_resp.status_code}"}
            except Exception as e:
                gis_result = {"error": f"GIS service unreachable: {type(e).__name__}"}

        # 4. RAG Legal Routing ─────────────────────────────────────────────────
        rag_result = {}
        try:
            rag_resp = await client.post(
                f"{RAG_URL}/route",
                json={
                    "query": description or f"Civic issue regarding {detected_issue}",
                    "issue_type": detected_issue.lower().replace(" ", ""),
                    "k": 5,
                },
            )
            if rag_resp.status_code == 200:
                rag_result = rag_resp.json()
            else:
                rag_result = {"error": f"RAG service returned HTTP {rag_resp.status_code}"}
        except Exception as e:
            rag_result = {"error": f"RAG service unreachable: {type(e).__name__}"}

    # 5. Unified response ──────────────────────────────────────────────────────
    return {
        "status": "received",
        "issue_type": detected_issue,
        "description": description,
        "location": {"lat": lat, "lon": lon},
        "cv": cv_result,
        "gis": gis_result,
        "rag": rag_result,
    }


# ── Legacy /detect endpoint (keep existing frontend calls working) ─────────────
@app.post("/detect")
async def detect_legacy(file: UploadFile = File(...)):
    """
    Backwards‑compatible endpoint.  Proxies straight to the CV service.
    """
    image_bytes = await file.read()
    async with httpx.AsyncClient(timeout=30.0) as client:
        try:
            r = await client.post(
                f"{CV_URL}/detect",
                files={"file": (file.filename, image_bytes, file.content_type)},
            )
            return r.json()
        except Exception as e:
            raise HTTPException(status_code=503, detail=f"CV service unreachable: {e}")
