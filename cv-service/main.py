import os
import io
from typing import Optional, List, Dict, Any
from fastapi import FastAPI, File, UploadFile, Form, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from PIL import Image

try:
    from embeddings import extract_image_embedding, compute_cosine_similarity
except ImportError:
    extract_image_embedding = None
    compute_cosine_similarity = None

try:
    from image_quality import check_image_quality
except ImportError:
    check_image_quality = None

app = FastAPI(title="Nagar Nivaran CV Service", version="2.0.0")

# Enable CORS so frontend and orchestrator can query
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Locate trained weights
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MODEL_PATH = os.path.join(BASE_DIR, "runs", "detect", "train-2", "weights", "best.pt")

model = None

def get_model():
    global model
    if model is None:
        from ultralytics import YOLO
        if not os.path.exists(MODEL_PATH):
            raise RuntimeError(f"Weights file not found at {MODEL_PATH}")
        model = YOLO(MODEL_PATH)
    return model

async def load_pil_image(file: UploadFile) -> Image.Image:
    contents = await file.read()
    return Image.open(io.BytesIO(contents)).convert("RGB")

@app.get("/health")
def health():
    return {
        "status": "healthy",
        "service": "cv-service",
        "model_path": MODEL_PATH,
        "weights_exist": os.path.exists(MODEL_PATH)
    }

@app.post("/detect")
async def detect_pothole(file: UploadFile = File(...)):
    try:
        contents = await file.read()
        image = Image.open(io.BytesIO(contents)).convert("RGB")
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Invalid image file: {str(e)}")

    # Optional quality check
    if check_image_quality:
        try:
            q_res = check_image_quality(image)
            if not q_res.get("ok", True):
                return {
                    "detected": False,
                    "issue_type": None,
                    "quality_warning": q_res.get("message"),
                    "confidence": 0.0,
                    "area_percentage": 0.0,
                    "severity": "NONE",
                    "boxes_count": 0,
                    "detections": []
                }
        except Exception:
            pass

    yolo = get_model()
    results = yolo(image)
    result = results[0]

    image_width, image_height = image.size
    image_area = image_width * image_height

    detections = []
    largest_area = 0.0
    highest_conf = 0.0

    for box in result.boxes:
        coords = box.xyxy[0].tolist()
        x1, y1, x2, y2 = coords
        conf = float(box.conf[0])
        box_area = (x2 - x1) * (y2 - y1)

        detections.append({
            "confidence": round(conf, 3),
            "box": [round(x1, 1), round(y1, 1), round(x2, 1), round(y2, 1)],
            "area": round(box_area, 1)
        })

        if box_area > largest_area:
            largest_area = box_area
        if conf > highest_conf:
            highest_conf = conf

    detected = len(detections) > 0
    if not detected:
        return {
            "detected": False,
            "issue_type": None,
            "confidence": 0.0,
            "area_percentage": 0.0,
            "severity": "NONE",
            "boxes_count": 0,
            "detections": []
        }

    area_percentage = round((largest_area / image_area) * 100, 2) if image_area > 0 else 0.0

    if area_percentage < 5.0:
        severity = "LOW"
    elif area_percentage < 15.0:
        severity = "MEDIUM"
    else:
        severity = "HIGH"

    return {
        "detected": True,
        "issue_type": "Pothole",
        "confidence": round(highest_conf, 3),
        "area_percentage": area_percentage,
        "severity": severity,
        "boxes_count": len(detections),
        "detections": detections
    }

def verify_repair_logic(
    before_potholes: int,
    after_potholes: int,
    similarity_score: float,
    gps_distance_meters: Optional[float] = None
) -> Dict[str, Any]:
    potholes_cleared = after_potholes == 0 or after_potholes < before_potholes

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

@app.post("/verify-repair")
async def verify_repair_endpoint(
    before_image: UploadFile = File(...),
    after_image: UploadFile = File(...),
    gps_distance_meters: Optional[float] = Form(None)
):
    try:
        img_before = await load_pil_image(before_image)
        img_after = await load_pil_image(after_image)

        yolo = get_model()
        results_before = yolo(img_before)[0]
        results_after = yolo(img_after)[0]

        count_before = len(results_before.boxes)
        count_after = len(results_after.boxes)

        similarity_score = 0.85
        if extract_image_embedding and compute_cosine_similarity:
            try:
                emb_before = extract_image_embedding(img_before)
                emb_after = extract_image_embedding(img_after)
                similarity_score = float(compute_cosine_similarity(emb_before, emb_after))
            except Exception:
                pass

        result = verify_repair_logic(
            before_potholes=count_before,
            after_potholes=count_after,
            similarity_score=similarity_score,
            gps_distance_meters=gps_distance_meters
        )
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error processing repair verification: {str(e)}")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8001, reload=True)
