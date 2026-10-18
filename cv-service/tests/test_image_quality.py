import os
import cv2
import numpy as np

# Configurable thresholds via environment variables (with default fallbacks)
BLUR_THRESHOLD = float(os.getenv("QUALITY_BLUR_THRESHOLD", "100.0"))
DARK_THRESHOLD = float(os.getenv("QUALITY_DARK_THRESHOLD", "40.0"))
BRIGHT_THRESHOLD = float(os.getenv("QUALITY_BRIGHT_THRESHOLD", "230.0"))
MIN_DIMENSION_PX = int(os.getenv("QUALITY_MIN_DIMENSION_PX", "320"))


def check_image_quality(image: np.ndarray) -> dict:
    """
    Checks the quality of an input BGR image array against pre-defined thresholds.
    
    Returns a dictionary containing:
    - ok (bool): True if image passes all checks, False otherwise.
    - reason (str | None): Reason for rejection ("too_small", "blurry", "too_dark", "overexposed", or None).
    - blur_score (float): Variance of Laplacian score.
    - brightness (float): Mean intensity of grayscale image.
    - message (str): User-friendly message explaining the status.
    """
    if image is None or not isinstance(image, np.ndarray):
        raise ValueError("Invalid image input provided.")

    height, width = image.shape[:2]
    min_side = min(height, width)

    # 1. Dimension Check
    if min_side < MIN_DIMENSION_PX:
        return {
            "ok": False,
            "reason": "too_small",
            "blur_score": 0.0,
            "brightness": 0.0,
            "message": f"Photo resolution is too small. Minimum dimension is {MIN_DIMENSION_PX}px."
        }

    # Convert BGR image to grayscale for quality evaluation
    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)

    # 2. Blur Check (Variance of Laplacian)
    blur_score = float(cv2.Laplacian(gray, cv2.CV_64F).var())
    if blur_score < BLUR_THRESHOLD:
        return {
            "ok": False,
            "reason": "blurry",
            "blur_score": blur_score,
            "brightness": float(np.mean(gray)),
            "message": "Photo is too blurry. Please retake a sharper photo."
        }

    # 3. Brightness Checks
    brightness = float(np.mean(gray))
    if brightness < DARK_THRESHOLD:
        return {
            "ok": False,
            "reason": "too_dark",
            "blur_score": blur_score,
            "brightness": brightness,
            "message": "Photo is too dark. Please take the photo in better lighting."
        }

    if brightness > BRIGHT_THRESHOLD:
        return {
            "ok": False,
            "reason": "overexposed",
            "blur_score": blur_score,
            "brightness": brightness,
            "message": "Photo is overexposed or too bright. Please retake it."
        }

    return {
        "ok": True,
        "reason": None,
        "blur_score": blur_score,
        "brightness": brightness,
        "message": "Photo quality is sufficient."
    }