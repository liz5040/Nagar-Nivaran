import re
from pypdf import PdfReader

pages = [(p.extract_text() or "") for p in PdfReader("data/raw/kerala_municipality_act_1994.pdf").pages]

targets = [13, 20, 21, 22, 24, 26, 28, 34, 36, 174, 179, 204]
for n in targets:
    pat = re.compile(rf"^\s*{n}[A-Z]?\.\s", re.M)
    shown = 0
    for pno, t in enumerate(pages, 1):
        for m in pat.finditer(t):
            line = t[m.start():m.start() + 170].replace("\n", " | ")
            print(f"[{n}] p{pno}: {line!r}")
            shown += 1
            break
        if shown >= 3:
            break
    if shown == 0:
        print(f"[{n}] no line starts with this number")

print("\n=== pages mentioning amending acts ===")
for pno, t in enumerate(pages, 1):
    if re.search(r"\(\s*(First|Second|Third|Fourth)?\s*Amendment\s*\)\s*Act", t, re.I) and "ACT" in t[:300]:
        print(f"p{pno}: {t[:120]!r}")