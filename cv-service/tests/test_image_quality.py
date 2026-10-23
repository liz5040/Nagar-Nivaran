"""
cv-service/tests/test_image_quality.py

Pytest unit tests for the CV image quality gate.
Tests sharp, blurred, dark, overexposed, and tiny images generated programmatically.
"""

import io
import sys
import os
import pytest
import numpy as np
import cv2
from fastapi.testclient import TestClient

# Ensure cv-service is on sys.path
CURRENT_DIR = os.path.dirname(os.path.abspath(__file__))
SERVICE_DIR = os.path.dirname(CURRENT_DIR)
if SERVICE_DIR not in sys.path:
    sys.path.insert(0, SERVICE_DIR)

from image_quality import check_image_quality, QualityThresholds
from main import app


@pytest.fixture
def sample_sharp_image():
    """Generates a high-contrast 640x640 checkerboard pattern with sharp edges."""
    img = np.zeros((640, 640, 3), dtype=np.uint8)
    for i in range(0, 640, 32):
        for j in range(0, 640, 32):
            val = 200 if ((i // 32) + (j // 32)) % 2 == 0 else 80
            img[i:i + 32, j:j + 32] = val
    return img


def test_sharp_image_passes(sample_sharp_image):
    """Normal sharp image passes the quality gate."""
    res = check_image_quality(sample_sharp_image)
    assert res["ok"] is True
    assert res["reason"] is None
    assert res["blur_score"] >= 100.0
    assert 40.0 <= res["brightness"] <= 230.0


def test_blurred_image_rejected(sample_sharp_image):
    """Gaussian-blurred copy is rejected as blurry."""
    blurred = cv2.GaussianBlur(sample_sharp_image, (51, 51), 15)
    res = check_image_quality(blurred)
    assert res["ok"] is False
    assert res["reason"] == "blurry"
    assert res["blur_score"] < 100.0


def test_dark_image_rejected(sample_sharp_image):
    """Darkened copy (brightness < 40) is rejected as too_dark."""
    dark = (sample_sharp_image * 0.1).astype(np.uint8)
    res = check_image_quality(dark)
    assert res["ok"] is False
    assert res["reason"] == "too_dark"
    assert res["brightness"] < 40.0


def test_overexposed_image_rejected(sample_sharp_image):
    """Overexposed image (brightness > 230) is rejected as overexposed."""
    bright = np.full((640, 640, 3), 245, dtype=np.uint8)
    res = check_image_quality(bright)
    assert res["ok"] is False
    assert res["reason"] == "overexposed"
    assert res["brightness"] > 230.0


def test_tiny_image_rejected(sample_sharp_image):
    """Tiny image (shorter side < 320 px) is rejected as too_small."""
    tiny = cv2.resize(sample_sharp_image, (200, 200))
    res = check_image_quality(tiny)
    assert res["ok"] is False
    assert res["reason"] == "too_small"


def test_api_rejection_skips_yolo(sample_sharp_image):
    """API skips YOLO and returns quality_rejected=True when image is blurry."""
    blurred = cv2.GaussianBlur(sample_sharp_image, (51, 51), 15)
    _, encoded = cv2.imencode(".jpg", blurred)

    client = TestClient(app)
    response = client.post(
        "/detect",
        files={"file": ("blurred.jpg", io.BytesIO(encoded.tobytes()), "image/jpeg")}
    )

    assert response.status_code == 200
    data = response.json()
    assert data["quality_rejected"] is True
    assert data["reason"] == "blurry"
    assert data["detected"] is False
    assert "quality_metrics" in data
    assert "blur_score" in data
    assert "brightness" in data


def test_api_accepts_sharp_image(sample_sharp_image):
    """API accepts sharp image and includes quality metrics alongside detection fields."""
    _, encoded = cv2.imencode(".jpg", sample_sharp_image)

    client = TestClient(app)
    response = client.post(
        "/detect",
        files={"file": ("sharp.jpg", io.BytesIO(encoded.tobytes()), "image/jpeg")}
    )

    assert response.status_code == 200
    data = response.json()
    assert data["quality_rejected"] is False
    assert data["reason"] is None
    assert "detected" in data
    assert "severity" in data
    assert "confidence" in data
    assert "quality_metrics" in data