"""
cv-service/main.py

FastAPI Computer Vision microservice for Nagar Nivaran.
Exposes civic issue detection (YOLO11) with a pre-inference
image quality validation gate (blur, darkness, overexposure, resolution).
"""

import os
import io
from typing import Dict, Any
import numpy as np
import cv2
from fastapi import FastAPI, File, UploadFile, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from PIL import Image

try:
    from image_quality import check_image_quality
except ImportError:
    from .image_quality import check_image_quality

app = FastAPI(title="Nagar Nivaran CV Service", version="1.0.0")

# Enable CORS so frontend (localhost:5173 / localhost:4173) can query directly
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
    """Lazily loads the YOLO11 model weights."""
    global model
    if model is None:
        from ultralytics import YOLO
        if not os.path.exists(MODEL_PATH):
            raise RuntimeError(f"Weights file not found at {MODEL_PATH}")
        model = YOLO(MODEL_PATH)
    return model


@app.get("/health")
def health() -> Dict[str, Any]:
    """Health check endpoint indicating model readiness."""
    return {
        "status": "healthy",
        "service": "cv-service",
        "model_path": MODEL_PATH,
        "weights_exist": os.path.exists(MODEL_PATH),
    }


@app.post("/detect")
async def detect_pothole(file: UploadFile = File(...)) -> Dict[str, Any]:
    """
    Accepts an uploaded image file, decodes it into an OpenCV array,
    evaluates quality criteria, and if passed, runs YOLO inference.
    """
    # 1. Read and decode upload into an OpenCV BGR numpy array
    try:
        contents = await file.read()
        nparr = np.frombuffer(contents, np.uint8)
        img_bgr = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
        if img_bgr is None:
            raise ValueError("Failed to decode image data using OpenCV")
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Invalid image file: {str(e)}")

    # 2. Pre-inference image quality gate
    quality = check_image_quality(img_bgr)
    quality_metrics = {
        "blur_score": quality["blur_score"],
        "brightness": quality["brightness"],
    }

    # If image fails quality checks, reject and skip YOLO inference entirely
    if not quality["ok"]:
        return {
            "detected": False,
            "issue_type": None,
            "confidence": 0.0,
            "area_percentage": 0.0,
            "severity": "NONE",
            "boxes_count": 0,
            "quality_rejected": True,
            "reason": quality["reason"],
            "message": quality["message"],
            "quality_metrics": quality_metrics,
            "blur_score": quality["blur_score"],
            "brightness": quality["brightness"],
        }

    # 3. Passed quality checks -> Proceed with YOLO inference
    image = Image.open(io.BytesIO(contents)).convert("RGB")
    yolo = get_model()
    results = yolo(image)
    result = results[0]

    image_width, image_height = image.size
    image_area = image_width * image_height

    detected = len(result.boxes) > 0
    if not detected:
        return {
            "detected": False,
            "issue_type": None,
            "confidence": 0.0,
            "area_percentage": 0.0,
            "severity": "NONE",
            "boxes_count": 0,
            "quality_rejected": False,
            "reason": None,
            "message": quality["message"],
            "quality_metrics": quality_metrics,
            "blur_score": quality["blur_score"],
            "brightness": quality["brightness"],
        }

    largest_area = 0.0
    highest_conf = 0.0

    for box in result.boxes:
        coords = box.xyxy[0].tolist()
        x1, y1, x2, y2 = coords
        conf = float(box.conf[0])
        box_area = (x2 - x1) * (y2 - y1)

        if box_area > largest_area:
            largest_area = box_area
        if conf > highest_conf:
            highest_conf = conf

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
        "boxes_count": len(result.boxes),
        "quality_rejected": False,
        "reason": None,
        "message": quality["message"],
        "quality_metrics": quality_metrics,
        "blur_score": quality["blur_score"],
        "brightness": quality["brightness"],
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8001, reload=True)
