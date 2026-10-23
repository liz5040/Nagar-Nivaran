
import requests
import numpy as np
import csv
from pathlib import Path
from itertools import combinations

FOLDER = Path(r"C:\Nagar Nivaran\cv-service\dataset\test\images")
API_URL = "http://127.0.0.1:8002/embed"
OUTPUT = Path(r"C:\Nagar Nivaran\cv-service\similarity_results.csv")

def get_embedding(path):
    with open(path, "rb") as image:
        response = requests.post(
            API_URL,
            files={"file": (path.name, image)}
        )

    response.raise_for_status()
    data = response.json()

    if "embedding" not in data:
        raise ValueError(f"No embedding returned for {path.name}")

    return np.array(data["embedding"], dtype=float)

def cosine_similarity(a, b):
    denominator = np.linalg.norm(a) * np.linalg.norm(b)

    if denominator == 0:
        return 0.0

    return float(np.dot(a, b) / denominator)

def main():
    images = [
        p for p in FOLDER.iterdir()
        if p.suffix.lower() in {".jpg", ".jpeg", ".png"}
    ]

    if len(images) < 2:
        print("Need at least two images in the folder.")
        return

    print(f"Found {len(images)} images.")
    print("Generating embeddings...")

    embeddings = {}

    for i, path in enumerate(images, start=1):
        try:
            embeddings[path] = get_embedding(path)
            print(f"Processed {i}/{len(images)}: {path.name}")
        except Exception as error:
            print(f"Failed: {path.name}: {error}")

    successful = list(embeddings.keys())
    total_pairs = len(successful) * (len(successful) - 1) // 2

    print(f"\nComparing {total_pairs} image pairs...")

    with open(OUTPUT, "w", newline="", encoding="utf-8") as file:
        writer = csv.writer(file)
        writer.writerow([
            "Image 1",
            "Image 2",
            "Cosine Similarity"
        ])

        for a, b in combinations(successful, 2):
            score = cosine_similarity(
                embeddings[a], embeddings[b]
            )

            writer.writerow([
                a.name,
                b.name,
                round(score, 6)
            ])

    print(f"\nCompleted!")
    print(f"Images processed: {len(successful)}")
    print(f"Pairs compared: {total_pairs}")
    print(f"Results saved to: {OUTPUT}")

if __name__ == "__main__":
    main()
