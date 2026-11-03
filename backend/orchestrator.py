import json
from datetime import datetime, timedelta, timezone
from typing import Optional, Dict, Any, Tuple
import httpx

try:
    from .config import CV_URL, GIS_URL, RAG_URL, MOCK_ENGINES
except ImportError:
    from config import CV_URL, GIS_URL, RAG_URL, MOCK_ENGINES

ROAD_OWNER_MAP = {
    "nhai": "NHAI",
    "national highway": "NHAI",
    "national highways authority of india": "NHAI",
    "pwd": "PWD",
    "kerala pwd": "PWD",
    "public works department": "PWD",
    "state highway": "PWD",
    "lsgd": "LSGD",
    "local self government": "LSGD",
    "corporation": "LSGD",
    "municipality": "LSGD",
    "panchayat": "LSGD",
    "kseb": "KSEB",
    "kwa": "KWA",
    "ddma": "DDMA",
}

AGENCY_NORMALIZATION = {
    "pwd": "PWD",
    "pwd roads": "PWD",
    "lsgd": "LSGD",
    "kmc": "LSGD",
    "cochin corporation": "LSGD",
    "kochi municipal corporation": "LSGD",
    "thrissur corporation": "LSGD",
    "kseb": "KSEB",
    "kwa": "KWA",
    "ddma": "DDMA",
    "nhai": "NHAI",
}

def normalize_agency(raw: Optional[str]) -> str:
    if not raw:
        return "UNASSIGNED"
    clean = raw.strip().lower()
    for key, val in AGENCY_NORMALIZATION.items():
        if key in clean:
            return val
    return raw.strip().upper()

def get_base_severity(score: Optional[float]) -> str:
    if score is None:
        return "medium"
    if score < 0.33:
        return "low"
    elif score < 0.66:
        return "medium"
    else:
        return "high"

async def call_cv_service(image_bytes: bytes, filename: str, content_type: str) -> Dict[str, Any]:
    if MOCK_ENGINES:
        return {
            "issue_type": "Pothole",
            "confidence": 0.88,
            "severity_score": 0.72,
            "boxes": [{"box": [120, 80, 410, 390], "label": "Pothole", "confidence": 0.88}],
            "status": "success",
        }
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.post(
                f"{CV_URL}/detect",
                files={"file": (filename, image_bytes, content_type)},
            )
            if resp.status_code == 200:
                data = resp.json()
                return data
            return {"error": f"CV returned HTTP {resp.status_code}"}
    except Exception as e:
        return {"error": f"CV offline: {type(e).__name__}"}

async def call_gis_service(lat: float, lng: float) -> Dict[str, Any]:
    if MOCK_ENGINES:
        return {
            "ward_id": "Ward 24",
            "district": "Ernakulam",
            "road_name": "MG Road",
            "road_owner": "PWD",
            "snap_distance_m": 4.2,
            "nearby_critical": [{"type": "hospital", "name": "General Hospital", "distance_m": 140.0}],
        }
    gis_res = {}
    try:
        async with httpx.AsyncClient(timeout=6.0) as client:
            # 1. Jurisdiction / ward
            locate_resp = await client.post(f"{GIS_URL}/locate", json={"lat": lat, "lon": lng})
            if locate_resp.status_code == 200:
                gis_res.update(locate_resp.json())

            # 2. Road snapping & owner
            snap_resp = await client.post(f"{GIS_URL}/snap-road", json={"lat": lat, "lon": lng})
            if snap_resp.status_code == 200:
                snap_data = snap_resp.json()
                gis_res["road_name"] = snap_data.get("road_name")
                gis_res["road_owner"] = snap_data.get("road_owner") or snap_data.get("jurisdiction")
                gis_res["snap_distance_m"] = snap_data.get("distance_m")

            # 3. Context / Critical institutions
            ctx_resp = await client.post(f"{GIS_URL}/context", json={"lat": lat, "lon": lng})
            if ctx_resp.status_code == 200:
                ctx_data = ctx_resp.json()
                gis_res["nearby_critical"] = ctx_data.get("poi_nearby", [])
    except Exception as e:
        gis_res["error"] = f"GIS offline: {type(e).__name__}"
    return gis_res

async def call_rag_service(query: str, issue_type: str) -> Dict[str, Any]:
    if MOCK_ENGINES:
        return {
            "agency": "PWD",
            "legal_basis": "Kerala Highway Protection Act & PWD Maintenance Manual",
            "legal_source": "Act No. 12 of 1999, Section 14",
            "sla_days": 3,
            "confidence": 0.91,
        }
    try:
        async with httpx.AsyncClient(timeout=8.0) as client:
            resp = await client.post(
                f"{RAG_URL}/route",
                json={
                    "query": query,
                    "issue_type": issue_type.lower().replace(" ", ""),
                    "k": 5,
                },
            )
            if resp.status_code == 200:
                return resp.json()
            return {"error": f"RAG returned HTTP {resp.status_code}"}
    except Exception as e:
        return {"error": f"RAG offline: {type(e).__name__}"}

async def call_verify_repair(before_bytes: bytes, after_bytes: bytes) -> Dict[str, Any]:
    if MOCK_ENGINES:
        return {
            "verified": True,
            "repair_likelihood": 0.89,
            "message": "High visual repair similarity and damage occlusion confirmed.",
        }
    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            resp = await client.post(
                f"{CV_URL}/verify-repair",
                files={
                    "before_file": ("before.jpg", before_bytes, "image/jpeg"),
                    "after_file": ("after.jpg", after_bytes, "image/jpeg"),
                },
            )
            if resp.status_code == 200:
                return resp.json()
            return {"error": f"CV verify returned HTTP {resp.status_code}"}
    except Exception as e:
        return {"error": f"CV verify offline: {type(e).__name__}"}

def evaluate_routing_and_severity(
    cv: Dict[str, Any],
    gis: Dict[str, Any],
    rag: Dict[str, Any],
    issue_type: str,
) -> Dict[str, Any]:
    """
    Applies Section 5 Specification Rules:
      1. Map road_owner to agency.
      2. Compare with RAG agency. If differ -> status = conflict_review, routing_reason = conflict.
      3. If GIS failed -> RAG agency alone, routing_reason = rag_only, status = needs_review.
      4. If CV confidence < 0.5 -> status = needs_review.
      5. Hospital/School within 200m -> final_severity = critical.
    """
    status = "submitted"
    assigned_agency = "UNASSIGNED"
    routing_reason = None
    gis_failed = bool(gis.get("error"))
    rag_failed = bool(rag.get("error"))
    cv_failed = bool(cv.get("error"))

    # 1. Road owner agency lookup
    road_owner_raw = str(gis.get("road_owner") or "").strip().lower()
    gis_agency = None
    for k, v in ROAD_OWNER_MAP.items():
        if k in road_owner_raw:
            gis_agency = v
            break

    rag_agency = normalize_agency(
        rag.get("department_type")
        or rag.get("agency")
        or rag.get("responsible_agency")
        or rag.get("department")
        or rag.get("authority")
    )

    if not gis_failed and gis_agency:
        routing_reason = f"road_owner ({gis.get('road_owner')})"
        if not rag_failed and rag_agency and rag_agency != "UNASSIGNED":
            if gis_agency == rag_agency:
                assigned_agency = gis_agency
                status = "verified"
            else:
                assigned_agency = gis_agency
                status = "conflict_review"
                routing_reason = f"conflict (GIS: {gis_agency} vs RAG: {rag_agency})"
        else:
            assigned_agency = gis_agency
            status = "verified"
    elif not rag_failed and rag_agency != "UNASSIGNED":
        assigned_agency = rag_agency
        routing_reason = "rag_only"
        status = "needs_review"
    else:
        assigned_agency = "UNASSIGNED"
        routing_reason = "undetermined"
        status = "needs_review"

    # CV confidence check
    cv_conf = cv.get("confidence") or cv.get("score")
    if cv_conf is not None and float(cv_conf) < 0.5:
        status = "needs_review"

    # Engine down resilience check
    if cv_failed or gis_failed or rag_failed:
        status = "needs_review"

    # Severity evaluation
    cv_severity_score = cv.get("severity_score")
    base_sev = get_base_severity(cv_severity_score)
    final_sev = base_sev
    severity_reason = f"CV severity score: {cv_severity_score:.2f}" if cv_severity_score is not None else "Default baseline"

    # Proximity check (hospital / school within 200m)
    nearby_pois = gis.get("nearby_critical") or []
    for poi in nearby_pois:
        poi_type = str(poi.get("type", "")).lower()
        dist = poi.get("distance_m", 9999.0)
        if ("hospital" in poi_type or "school" in poi_type) and dist <= 200.0:
            final_sev = "critical"
            name = poi.get("name") or poi_type.capitalize()
            severity_reason = f"{name} within {dist:.0f}m"
            break

    # SLA calculation
    sla_days = rag.get("sla_days") or 7
    sla_deadline = datetime.now(timezone.utc) + timedelta(days=sla_days)

    return {
        "assigned_agency": assigned_agency,
        "routing_reason": routing_reason,
        "status": status,
        "base_severity": base_sev,
        "final_severity": final_sev,
        "severity_reason": severity_reason,
        "sla_days": sla_days,
        "sla_deadline": sla_deadline,
    }
