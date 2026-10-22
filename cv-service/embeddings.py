import io
import torch
import numpy as np
from PIL import Image
from transformers import CLIPProcessor, CLIPModel

MODEL_NAME = "openai/clip-vit-base-patch32"
DEVICE = "cuda" if torch.cuda.is_available() else "cpu"

_model = None
_processor = None

def get_clip_model():
    """Lazy loader for CLIP model to avoid slow startup imports."""
    global _model, _processor
    if _model is None or _processor is None:
        _model = CLIPModel.from_pretrained(MODEL_NAME).to(DEVICE)
        _processor = CLIPProcessor.from_pretrained(MODEL_NAME)
    return _model, _processor

def extract_image_embedding(image: Image.Image) -> list[float]:
    """
    Extracts an L2-normalized 512-dimensional vector embedding for a PIL image.
    Normalized vectors allow cosine similarity to be computed via dot product.
    """
    model, processor = get_clip_model()
    
    inputs = processor(images=image.convert("RGB"), return_tensors="pt").to(DEVICE)
    
    with torch.no_grad():
        outputs = model.get_image_features(**inputs)
        
        # Extract pure tensor from output container
        if hasattr(outputs, "image_embeds"):
            features = outputs.image_embeds
        elif hasattr(outputs, "pooler_output"):
            features = outputs.pooler_output
        elif isinstance(outputs, torch.Tensor):
            features = outputs
        else:
            features = outputs[0]
            
        # L2 Normalize tensor
        features = features / features.norm(dim=-1, keepdim=True)
    
    return features.cpu().numpy().flatten().tolist()

def compute_cosine_similarity(vec1: list[float], vec2: list[float]) -> float:
    """Computes cosine similarity score between two normalized embedding vectors."""
    a = np.array(vec1, dtype=np.float32)
    b = np.array(vec2, dtype=np.float32)
    return float(np.dot(a, b))
