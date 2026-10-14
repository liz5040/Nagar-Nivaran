import re
from pathlib import Path
from pypdf import PdfReader

pdf = Path("data/raw/kerala_municipality_act_1994.pdf")
pages = [(p.extract_text() or "") for p in PdfReader(str(pdf)).pages]

def find(term, show=2, width=200):
    hits = [i + 1 for i, t in enumerate(pages) if term.lower() in t.lower()]
    print(f"\n'{term}': pages {hits[:30]}")
    for pno in hits[:show]:
        t = pages[pno - 1]
        i = t.lower().find(term.lower())
        print(f"  p{pno}: ...{t[max(0, i - 100):i + width]!r}")

find("FIRST SCHEDULE")
find("Mandatory")
find("street lighting")
find("maintenance of roads")

print("\n=== raw lines starting with 205-210 ===")
for pno, t in enumerate(pages, 1):
    for line in t.split("\n"):
        if re.match(r"\s*(20[5-9]|210)\.", line):
            print(f"p{pno}: {line[:160]!r}")

print("\n=== last page (first 500 chars) ===")
print(pages[-1][:500])