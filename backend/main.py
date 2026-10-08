from fastapi import FastAPI, File, UploadFile, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from ultralytics import YOLO
from PIL import Image, UnidentifiedImageError
import io

app = FastAPI(title="Nagar Nivaran AI API")

# Allow React frontend to communicate with FastAPI
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Load trained YOLO11 model
model = YOLO(
    r"C:\Nagar Nivaran\runs\detect\train-2\weights\best.pt"
)


@app.get("/")
def home():
    return {
        "message": "Nagar Nivaran AI API is running"
    }


@app.post("/detect")
async def detect(file: UploadFile = File(...)):

    # Check that a file was uploaded
    if not file:
        raise HTTPException(
            status_code=400,
            detail="No file was uploaded."
        )

    # Check file type
    allowed_types = [
        "image/jpeg",
        "image/png",
        "image/jpg",
        "image/webp"
    ]

    if file.content_type not in allowed_types:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid file type: {file.content_type}. Please upload JPG, JPEG, PNG, or WEBP."
        )

    # Read uploaded file
    image_bytes = await file.read()

    if not image_bytes:
        raise HTTPException(
            status_code=400,
            detail="The uploaded file is empty."
        )

    # Convert uploaded bytes into an image
    try:
        image = Image.open(io.BytesIO(image_bytes)).convert("RGB")
    except UnidentifiedImageError:
        raise HTTPException(
            status_code=400,
            detail="The uploaded file is not a valid image. Please select a JPG, JPEG, PNG, or WEBP image."
        )

    # Run YOLO detection
    results = model(image)
    result = results[0]

    detections = []

    for box in result.boxes:

        x1, y1, x2, y2 = box.xyxy[0].tolist()

        confidence = float(box.conf[0])
        class_id = int(box.cls[0])

        detections.append({
            "class": model.names[class_id],
            "confidence": round(confidence, 4),
            "box": {
                "x1": round(x1, 2),
                "y1": round(y1, 2),
                "x2": round(x2, 2),
                "y2": round(y2, 2)
            }
        })

    return {
        "issue": "pothole",
        "count": len(detections),
        "detections": detections
    }