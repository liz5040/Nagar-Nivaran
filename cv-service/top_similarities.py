
import csv
from pathlib import Path

file_path = Path(r"C:\Nagar Nivaran\cv-service\similarity_results.csv")

with open(file_path, newline="", encoding="utf-8") as file:
    rows = list(csv.DictReader(file))

rows.sort(
    key=lambda row: float(row["Cosine Similarity"]),
    reverse=True
)

print("Total pairs:", len(rows))
print("\nTop 15 most similar image pairs:\n")

for i, row in enumerate(rows[:15], start=1):
    print(f"{i}. {row['Image 1']}")
    print(f"   {row['Image 2']}")
    print(f"   Similarity: {row['Cosine Similarity']}\n")
