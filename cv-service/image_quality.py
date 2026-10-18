"""
cv-service/image_quality.py
Image quality gate for Nagar Nivaran CV pipeline.
"""
import os
from dataclasses import dataclass
from typing import Optional, Union, Dict, Any
import numpy as np
import cv2
from PIL import Image

@dataclass
class QualityThresholds:
    blur_threshold: float = float(os.getenv("CV_BLUR_THRESHOLD", "100.0"))
    dark_threshold: float = float(os.getenv("CV_DARK_THRESHOLD", "40.0"))
    overexposure_threshold: float = float(os.getenv("CV_OVEREXPOSURE_THRESHOLD", "230.0"))
    min_dimension: int = int(os.getenv("CV_MIN_DIMENSION", "320"))

DEFAULT_THRESHOLDS = QualityThresholds()

def to_bgr_array(image: Union[np.ndarray, bytes, Image.Image]) -> np.ndarray:
    if isinstance(image, bytes):
        nparr = np.frombuffer(image, np.uint8)
        bgr = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
        if bgr is None:
            raise ValueError("Failed to decode image bytes with OpenCV")
        return bgr
    if isinstance(image, Image.Image):
        rgb = np.array(image)
        if rgb.ndim == 2:
            return cv2.cvtColor(rgb, cv2.COLOR_GRAY2BGR)
        if rgb.ndim == 3 and rgb.shape[2] == 4:
            return cv2.cvtColor(rgb, cv2.COLOR_RGBA2BGR)
        if rgb.ndim == 3 and rgb.shape[2] == 3:
            return cv2.cvtColor(rgb, cv2.COLOR_RGB2BGR)
        raise ValueError(f"Unexpected PIL Image array shape: {rgb.shape}")
    if isinstance(image, np.ndarray):
        if image.ndim == 2:
            return cv2.cvtColor(image, cv2.COLOR_GRAY2BGR)
        if image.ndim == 3 and image.shape[2] in (3, 4):
            return image if image.shape[2] == 3 else cv2.cvtColor(image, cv2.COLOR_BGRA2BGR)
        raise ValueError(f"Unexpected numpy image shape: {image.shape}")
    raise TypeError(f"Unsupported image type: {type(image)}")

def check_image_quality(
    image: Union[np.ndarray, bytes, Image.Image],
    thresholds: Optional[QualityThresholds] = None,
) -> Dict[str, Any]:
    cfg = thresholds or DEFAULT_THRESHOLDS
    try:
        bgr = to_bgr_array(image)
    except Exception as e:
        return {
            "ok": False,
            "reason": "invalid_image",
            "blur_score": 0.0,
            "brightness": 0.0,
            "message": f"Could not read image: {str(e)}",
        }

    h, w = bgr.shape[:2]
    shorter_side = min(h, w)
    gray = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)
    brightness = float(np.mean(gray))
    laplacian_var = float(cv2.Laplacian(gray, cv2.CV_64F).var())
    blur_score = round(laplacian_var, 2)
    brightness_rounded = round(brightness, 2)

    if shorter_side < cfg.min_dimension:
        return {
            "ok": False,
            "reason": "too_small",
            "blur_score": blur_score,
            "brightness": brightness_rounded,
            "message": f"Photo is too small ({w}x{h} px). Minimum shorter side is {cfg.min_dimension} px. Please upload a higher-resolution photo.",
        }

    if brightness < cfg.dark_threshold:
        return {
            "ok": False,
            "reason": "too_dark",
            "blur_score": blur_score,
            "brightness": brightness_rounded,
            "message": "Photo is too dark. Please retake the photo in daylight or with better lighting.",
        }

    if brightness > cfg.overexposure_threshold:
        return {
            "ok": False,
            "reason": "overexposed",
            "blur_score": blur_score,
            "brightness": brightness_rounded,
            "message": "Photo is overexposed. Please avoid direct glare or bright flash.",
        }

    if blur_score < cfg.blur_threshold:
        return {
            "ok": False,
            "reason": "blurry",
            "blur_score": blur_score,
            "brightness": brightness_rounded,
            "message": "Photo is too blurry. Please hold your camera steady and retake it.",
        }

    return {
        "ok": True,
        "reason": None,
        "blur_score": blur_score,
        "brightness": brightness_rounded,
        "message": "Photo quality is sufficient for AI analysis.",
    }
