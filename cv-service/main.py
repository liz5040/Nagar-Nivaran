import io
from typing import Optional, List, Dict, Any
from fastapi import FastAPI, UploadFile, File, Form, HTTPException
from PIL import Image
import torch

from embeddings import extract_image_embedding, compute_cosine_similarity
from image_quality import check_image_quality  # Adjust if your function name differs

app = FastAPI(title="Nagar Nivaran CV Service")

# ------------------------------------------------------------------
# Helper: Process Uploaded File to PIL Image
# ------------------------------------------------------------------
async def load_pil_image(file: UploadFile) -> Image.Image:
    contents = await file.read()
    return Image.open(io.BytesIO(contents)).convert("RGB")

# ------------------------------------------------------------------
# Core Verification Logic
# ------------------------------------------------------------------
def verify_repair_logic(
    before_potholes: int,
    after_potholes: int,
    similarity_score: float,
    gps_distance_meters: Optional[float] = None
) -> Dict[str, Any]:
    
    potholes_cleared = after_potholes == 0 or after_potholes < before_potholes

    # Adaptive threshold: 0.50 if GPS is within 15 meters, else 0.60
    if gps_distance_meters is not None and gps_distance_meters <= 15.0:
        required_similarity = 0.50
    else:
        required_similarity = 0.60

    location_matched = similarity_score >= required_similarity

    if potholes_cleared and location_matched:
        status = "VERIFIED"
        reason = "Repair verified: Pothole cleared and location matches."
    elif not location_matched and not potholes_cleared:
        status = "REJECTED"
        reason = "Verification failed: Location mismatch and pothole still present."
    elif not location_matched:
        status = "REJECTED"
        reason = f"Verification failed: Location similarity ({similarity_score:.2f}) below threshold ({required_similarity:.2f})."
    else:
        status = "REJECTED"
        reason = f"Verification failed: Pothole still detected ({after_potholes} detected)."

    return {
        "status": status,
        "verified": status == "VERIFIED",
        "reason": reason,
        "metrics": {
            "potholes_before": before_potholes,
            "potholes_after": after_potholes,
            "potholes_cleared": potholes_cleared,
            "similarity_score": round(similarity_score, 4),
            "required_similarity": required_similarity,
            "location_matched": location_matched,
            "gps_distance_meters": gps_distance_meters
        }
    }

# ------------------------------------------------------------------
# Endpoint: Verify Pothole Repair
# ------------------------------------------------------------------
@app.post("/verify-repair")
async def verify_repair_endpoint(
    before_image: UploadFile = File(...),
    after_image: UploadFile = File(...),
    gps_distance_meters: Optional[float] = Form(None)
):
    try:
        # 1. Load images
        img_before = await load_pil_image(before_image)
        img_after = await load_pil_image(after_image)

        # 2. Run pothole detection on both images
        res_before = await detect_pothole(before_image)
        res_after = await detect_pothole(after_image)

        detections_before = res_before.get("detections", []) if isinstance(res_before, dict) else getattr(res_before, "detections", [])
        detections_after = res_after.get("detections", []) if isinstance(res_after, dict) else getattr(res_after, "detections", [])

        # 3. Extract embeddings and compute location similarity
        emb_before = extract_image_embedding(img_before)
        emb_after = extract_image_embedding(img_after)
        similarity_score = float(compute_cosine_similarity(emb_before, emb_after))

        # 4. Evaluate overall repair status
        result = verify_repair_logic(
            before_potholes=len(detections_before),
            after_potholes=len(detections_after),
            similarity_score=similarity_score,
            gps_distance_meters=gps_distance_meters
        )

        return result

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error processing repair verification: {str(e)}")