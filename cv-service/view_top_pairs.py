
import csv
from pathlib import Path
from PIL import Image, ImageDraw
import math

folder = Path(r"C:\Nagar Nivaran\cv-service\dataset\test\images")
csv_file = Path(r"C:\Nagar Nivaran\cv-service\similarity_results.csv")
output = Path(r"C:\Nagar Nivaran\cv-service\top_pairs.jpg")

with open(csv_file, newline="", encoding="utf-8") as f:
    rows = list(csv.DictReader(f))

rows.sort(
    key=lambda r: float(r["Cosine Similarity"]),
    reverse=True
)

rows = rows[:10]

thumb_w, thumb_h = 240, 180
row_h = 245
sheet = Image.new("RGB", (thumb_w * 2 + 40, row_h * len(rows)), "white")
draw = ImageDraw.Draw(sheet)

for i, row in enumerate(rows):
    y = i * row_h
    names = [row["Image 1"], row["Image 2"]]

    draw.text((10, y + 5),
              f"Pair {i + 1} | Score: {row['Cosine Similarity']}",
              fill="black")

    for j, name in enumerate(names):
        path = folder / name

        if not path.exists():
            draw.text((10 + j * thumb_w, y + 35),
                      f"Missing: {name}", fill="red")
            continue

        with Image.open(path) as img:
            img = img.convert("RGB")
            img.thumbnail((thumb_w, thumb_h))

        x = 10 + j * thumb_w
        sheet.paste(img, (x, y + 35))
        draw.text((x, y + 35 + thumb_h + 5),
                  name[:32], fill="black")

sheet.save(output)
print("Comparison sheet saved:", output)
