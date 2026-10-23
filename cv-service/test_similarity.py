
import numpy as np
import requests
import sys
from pathlib import Path

URL = "http://127.0.0.1:8002/embed"


def get_embedding(path):
    with open(path, "rb") as image:
        response = requests.post(
            URL,
            files={"file": (Path(path).name, image)}
        )

    if response.status_code != 200:
        print("Status:", response.status_code)
        print("Error:", response.text)
        sys.exit(1)

    data = response.json()

    if "embedding" not in data:
        print("Error: 'embedding' not found in response")
        print("Response:", data)
        sys.exit(1)

    return np.array(data["embedding"], dtype=float)


if len(sys.argv) != 3:
    print('Usage: python test_similarity.py "image1" "image2"')
    sys.exit(1)

a = get_embedding(sys.argv[1])
b = get_embedding(sys.argv[2])

print("Image 1:", Path(sys.argv[1]).name)
print("Image 2:", Path(sys.argv[2]).name)
print("Dimensions:", a.size, b.size)
print("Vectors identical:", np.allclose(a, b))
print("Vector 1 first 5 values:", a[:5])
print("Vector 2 first 5 values:", b[:5])

if a.size != b.size:
    print("Error: Embedding dimensions do not match")
    sys.exit(1)

denominator = np.linalg.norm(a) * np.linalg.norm(b)

if denominator == 0:
    print("Cannot calculate similarity: zero-length vector")
else:
    score = np.dot(a, b) / denominator
    print("Cosine similarity:", round(float(score), 6))
