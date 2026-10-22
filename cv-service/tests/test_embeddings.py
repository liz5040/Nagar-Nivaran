import pytest
import numpy as np
from PIL import Image, ImageDraw
from embeddings import extract_image_embedding, compute_cosine_similarity

def create_dummy_image(color=(255, 0, 0), size=(224, 224)) -> Image.Image:
    """Creates a synthetic image with a given solid color."""
    return Image.new("RGB", size, color)

def create_pattern_image(size=(224, 224)) -> Image.Image:
    """Creates a checkered pattern image for structural visual contrast."""
    img = Image.new("RGB", size, (255, 255, 255))
    draw = ImageDraw.Draw(img)
    for x in range(0, size[0], 28):
        for y in range(0, size[1], 28):
            if (x // 28 + y // 28) % 2 == 0:
                draw.rectangle([x, y, x + 28, y + 28], fill=(0, 0, 0))
    return img

def test_embedding_dimensions():
    img = create_dummy_image()
    vec = extract_image_embedding(img)
    
    assert isinstance(vec, list)
    assert len(vec) == 512, "CLIP base model should produce a 512-dim vector"

def test_identical_image_similarity():
    img1 = create_dummy_image(color=(100, 150, 200))
    
    vec1 = extract_image_embedding(img1)
    vec2 = extract_image_embedding(img1)
    
    sim = compute_cosine_similarity(vec1, vec2)
    assert sim == pytest.approx(1.0, abs=1e-4), "Identical images must have similarity ~ 1.0"

def test_different_image_similarity():
    img_solid = create_dummy_image(color=(255, 0, 0))
    img_pattern = create_pattern_image()
    
    vec_solid = extract_image_embedding(img_solid)
    vec_pattern = extract_image_embedding(img_pattern)
    
    sim = compute_cosine_similarity(vec_solid, vec_pattern)
    assert sim < 0.85, f"Visually distinct images should have low similarity score, got {sim}"
