import re
import bisect
import logging
from pathlib import Path

import chromadb
from pypdf import PdfReader
from sentence_transformers import SentenceTransformer

logging.getLogger("pypdf").setLevel(logging.ERROR)   # hides the fontTools spam

BASE = Path(__file__).resolve().parent.parent
RAW = BASE / "data" / "raw"
DB_PATH = str(BASE / "chroma_db")

MIN_CHARS = 40
ALWAYS_SECTIONS = {"30"}   # general clauses that apply to every issue type
MAX_WORDS = 300
OVERLAP = 50

TWELFTH_TITLE = ("Constitution of India, Twelfth Schedule "
                 "(as reproduced in the Kerala Municipality Act PRS copy)")

JOBS = [
    {
        "id": "act",
        "files": ["kerala_municipality_act_1994.pdf"],
        "title": "Kerala Municipality Act, 1994 (PRS copy)",
        "topic": "general", "kind": "act",
        "authority_hint": "Municipality (local body)",
        "ctx": "",
    },
    {
        # p1 + p2 are one continuous order, so they are processed together.
        # Check the order number against the PDF header and fix the title if needed.
        "id": "kseb_metered",
        "files": ["kseb_streetlight_order_2002_p1.pdf", "kseb_streetlight_order_2002_p2.pdf"],
        "title": "KSEB Metered Street Light Supply Order (B.O.(FB) No.496/2004, LSG Kerala wiki)",
        "topic": "streetlight", "kind": "order",
        "authority_hint": "Local body (operation) / KSEB (supply)",
        "ctx": "Street lights in Kerala, KSEB metered supply order, responsibilities of local bodies and KSEB.",
    },
    {
        "id": "nilaavu",
        "files": ["kseb_nilaavu_led_order.pdf"],
        "title": "KSEB NILAAVU LED Street Light Order",
        "topic": "streetlight", "kind": "order",
        "authority_hint": "KSEB / local body",
        "ctx": "Street lights in Kerala, KSEB NILAAVU LED street light scheme order.",
    },
    {
        "id": "cag_roads",
        "files": ["cag_kerala_road_maintenance_2019.pdf"],
        "title": "CAG Performance Audit: Road Maintenance in Kerala (2019)",
        "topic": "roads", "kind": "report",
        "authority_hint": "PWD / local body",
        "ctx": "",
    },
]


# ---------- cleaning / splitting helpers ----------
MALAYALAM_RE = re.compile(r"[\u0D00-\u0D7F\u200c\u200d]+")
WIKI_RE = re.compile(r"<?\s*Panchayat:Repo\d+(?:/vol\d+-page\d+)?|https?://\S+")
PRINT_RE = re.compile(r"\d{1,2}/\d{1,2}/\d{2,4},\s*\d{1,2}:\d{2}\s*[AP]M\s*-\s*Panchayatwiki\s*\d+/\d+|Retrieved from\s*\"?")

def clean(text: str) -> str:
    text = text.replace("\x00", " ")
    text = MALAYALAM_RE.sub(" ", text)
    text = WIKI_RE.sub(" ", text)
    text = PRINT_RE.sub(" ", text)
    text = re.sub(r"-\n(?=[a-z])", "", text)
    text = re.sub(r"\bonoff\b", "on-off", text, flags=re.I)
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


def window_split(text: str, max_words=MAX_WORDS, overlap=OVERLAP):
    words = text.split()
    if len(words) <= max_words:
        return [" ".join(words)] if words else []
    chunks, step = [], max_words - overlap
    for start in range(0, len(words), step):
        piece = words[start:start + max_words]
        if piece:
            chunks.append(" ".join(piece))
        if start + max_words >= len(words):
            break
    return chunks


def windows(pages):
    out = []
    for pno, ptext in enumerate(pages, 1):
        for part in window_split(ptext):
            if len(part) >= MIN_CHARS:
                out.append((part, {"section": "", "page": pno}))
    return out


# ---------- issue type tagging ----------
ISSUE_KEYWORDS = {
    "streetlight": r"street\s*-?\s*lights?|lamp\s*posts?|electric\s+poles?|on-?off switch",
    "road": r"\broads?\b|\bstreets?\b(?!\s*-?\s*lights?)|\bbridges?\b|pothole|highway|footpath",
    "garbage": r"solid waste|garbage|refuse|sanitation|waste management|\bwaste\b",
    "water": r"water supply|drainage|\bdrains?\b|water leak",
}


def issue_types_for(text: str, doc_topic: str) -> str:
    found = [k for k, rx in ISSUE_KEYWORDS.items() if re.search(rx, text, re.I)]
    if doc_topic == "streetlight" and "streetlight" not in found:
        found.append("streetlight")
    if doc_topic == "roads" and "road" not in found:
        found.append("road")
    return "," + ",".join(found) + "," if found else ",general,"


# ---------- Act: sections ----------
HEAD_START = re.compile(r"^\s*(\d{1,3}[A-Z]{0,2})\.\s+(.*)$")
HEAD_BODY = re.compile(r"^(?:\d+\s*\[\s*)?(?P<title>[A-Z\[][^—–]{2,260}?)\s*[—–]")
FOOT_WORDS = re.compile(
    r"substituted|inserted|omitted|added|renumbered|w\.e\.f|Act\s+\d+\s+of|"
    r"Ordinance|Prior to|published in|K\.G", re.I)
FOOT_LINE = re.compile(
    r"^\s*\d{1,3}\s?[A-Z]?\.\s+.{0,250}?"
    r"(substituted|inserted|omitted|added|renumbered|w\.e\.f|Act\s+\d+\s+of\s+\d{4}|Ordinance|Prior to)",
    re.I)
AMEND_START = re.compile(r"\bACT\s+\d+\s+OF\s+\d{4}\b|\(\s*(?:[A-Z]+\s+)?AMENDMENT\s*\)\s*ACT")


def section_key(sec):
    m = re.match(r"(\d+)([A-Z]*)", sec)
    return int(m.group(1)), m.group(2)


def accept(sec, last):
    key = section_key(sec)
    if last is None:
        return key == (1, "")
    return key > last and key[0] - last[0] <= 6


def detect_heading(flat, i):
    pno, line = flat[i]
    m = HEAD_START.match(line)
    if not m:
        return None
    rest = m.group(2)
    for j in (1, 2):                      # titles can wrap onto the next lines
        if i + j < len(flat) and flat[i + j][0] == pno:
            rest += " " + flat[i + j][1].strip()
    m2 = HEAD_BODY.match(rest[:320])
    if not m2 or FOOT_WORDS.search(m2.group("title")):
        return None
    return m.group(1), m2.group("title").strip()


def twelfth_schedule(flat):
    """The PRS copy reproduces the Constitution's Twelfth Schedule near the start."""
    start = next((i for i, (_, ln) in enumerate(flat)
                  if re.match(r"^\s*1\.\s+Urban planning", ln)), None)
    if start is None:
        return [], set()
    items, consumed, expect, cur = [], set(), 1, None
    for j in range(start, len(flat)):
        pno, ln = flat[j]
        s = ln.strip()
        if "STATEMENT OF OBJECTS" in s:
            break
        if s.startswith("*"):             # footnote line inside the list
            consumed.add(j)
            continue
        m = re.match(r"^(\d{1,2})\.\s+(.+)", s)
        if m and int(m.group(1)) == expect:
            cur = [expect, m.group(2).strip(), pno]
            items.append(cur)
            expect += 1
            consumed.add(j)
        elif cur is not None and not cur[1].rstrip().endswith("."):
            cur[1] += " " + s             # wrapped item text
            consumed.add(j)
        else:
            break
    return [tuple(x) for x in items], consumed


def parse_act(pages):
    flat = [(p, ln) for p, t in enumerate(pages, 1) for ln in t.split("\n") if ln.strip()]
    items, consumed = twelfth_schedule(flat)
    blocks, cur, last = [], None, None
    dropped_foot = dropped_pre = 0
    in_foot, last_pno = False, None
    for i, (pno, line) in enumerate(flat):
        if i in consumed:
            continue
        if pno != last_pno:
            in_foot, last_pno = False, pno
        head = detect_heading(flat, i)
        if head and accept(head[0], last):
            if cur:
                blocks.append(cur)
            cur = {"section": head[0], "title": head[1], "page": pno, "lines": [line]}
            last = section_key(head[0])
            in_foot = False
        elif in_foot:
            dropped_foot += 1
        elif FOOT_LINE.match(line):
            in_foot = True
            dropped_foot += 1
        elif cur is not None:
            cur["lines"].append(line)
        else:
            dropped_pre += 1
    if cur:
        blocks.append(cur)
    return blocks, items, dropped_foot, dropped_pre


def split_main_and_amendments(pages):
    for idx, t in enumerate(pages):
        if idx >= 50 and AMEND_START.search(t[:200]):
            return pages[:idx], idx + 1
    return pages, None


def act_chunks(pages):
    blocks, items, dropped_foot, dropped_pre = parse_act(pages)
    chunks = []
    for n, title, pno in items:
        text = (f"Constitution of India (74th Amendment), Twelfth Schedule, item {n} "
                f"(matter on which Municipalities have powers and responsibilities): {title}")
        chunks.append((text, {"section": f"Twelfth Schedule, item {n}", "page": pno,
                              "source_doc": TWELFTH_TITLE}))
    for b in blocks:
        text = " ".join(" ".join(b["lines"]).split())
        if len(text) < MIN_CHARS:
            continue
        for k, part in enumerate(window_split(text)):
            if k > 0:
                part = f"[Section {b['section']}] {part}"
            chunks.append((part, {"section": b["section"], "page": b["page"]}))
    found = {section_key(b["section"])[0] for b in blocks}
    hi = max(found) if found else 0
    missing = [n for n in range(1, hi + 1) if n not in found]
    stats = {
        "sections": len(blocks), "highest": hi, "missing": missing[:60],
        "last_section": blocks[-1]["section"] if blocks else None,
        "last_section_page": blocks[-1]["page"] if blocks else None,
        "twelfth_items": len(items),
        "footnote_lines_dropped": dropped_foot, "lines_before_sec1": dropped_pre,
    }
    return chunks, stats


# ---------- Orders: clauses ----------
CLAUSE_RE = re.compile(r"(?:^|(?<=[.;:])\s)\s*(\d{1,2})\.\s+(?=[A-Z])", re.M)

def sentence_split(text, label, max_words=60):
    """Small chunks so one key sentence is not buried inside a long clause."""
    sents = re.split(r"(?<=[.;])\s+(?=[A-Z0-9])", text)
    out, cur = [], []
    for s in sents:
        if cur and len(" ".join(cur + [s]).split()) > max_words:
            out.append(" ".join(cur))
            cur = []
        cur.append(s)
    if cur:
        out.append(" ".join(cur))
    return [f"{label}: {p}" for p in out]

def order_chunks(pages):
    full, offsets, pos = "", [], 0
    for p in pages:
        offsets.append(pos)
        full += p + "\n"
        pos += len(p) + 1

    def page_of(p):
        return bisect.bisect_right(offsets, p)      # 1-based, across merged files

    mk = re.search(r"\bORDER\b", full)
    if not mk:
        return windows(pages), {"clauses_found": 0, "note": "no ORDER marker, used page windows"}

    body_start = mk.end()                           # text before ORDER is references only
    accepted, last = [], None
    for m in CLAUSE_RE.finditer(full, body_start):
        n = int(m.group(1))
        if last is None:
            if n == 1:
                accepted.append((m.start(), n))
                last = 1
        elif n == last + 1:
            accepted.append((m.start(), n))
            last = n

    bounds = [(body_start, "Order preamble")] + [(p, f"Clause {n}") for p, n in accepted]
    chunks = []
    for i, (start, label) in enumerate(bounds):
        end = bounds[i + 1][0] if i + 1 < len(bounds) else len(full)
        text = " ".join(full[start:end].split())
        if len(text) < MIN_CHARS:
            continue
        for part in sentence_split(text, label):
            chunks.append((part, {"section": label, "page": page_of(start + 1)}))
    return chunks, {"clauses_found": len(accepted)}


# ---------- build ----------
def read_pages(files):
    pages = []
    for f in files:
        reader = PdfReader(str(RAW / f))
        pages += [clean(p.extract_text() or "") for p in reader.pages]
    return pages


def build_chunks(job):
    pages = read_pages(job["files"])
    total_chars = sum(len(p) for p in pages)
    stats = {}
    if job["kind"] == "act":
        main_pages, amend_page = split_main_and_amendments(pages)
        chunks, stats = act_chunks(main_pages)
        stats["amendments_start_page"] = amend_page
        stats["amendment_pages_dropped"] = len(pages) - len(main_pages)
        if stats["sections"] < 150:
            print(f"  ! only {stats['sections']} sections detected, check HEAD_BODY")
    elif job["kind"] == "order":
        chunks, stats = order_chunks(pages)
    else:
        chunks = windows(pages)
    return chunks, len(pages), total_chars, stats


def main():
    model = SentenceTransformer("all-MiniLM-L6-v2")
    client = chromadb.PersistentClient(path=DB_PATH)
    try:
        client.delete_collection("rules")
    except Exception:
        pass
    col = client.create_collection("rules", metadata={"hnsw:space": "cosine"})

    n, n_short = 0, 0
    for job in JOBS:
        absent = [f for f in job["files"] if not (RAW / f).exists()]
        if absent:
            print(f"skip (missing): {', '.join(absent)}")
            continue
        chunks, n_pages, n_chars, stats = build_chunks(job)
        print(f"{job['id']}: {n_pages} pages, {n_chars} chars, {len(chunks)} chunks {stats}")
        if n_chars < 200:
            print("  ! almost no text extracted: this PDF may be a scan and needs OCR")
        if not chunks:
            continue

        texts = [c[0] for c in chunks]
        n_short += sum(1 for t in texts if len(t) < 120)
        embed_texts = [f"{job['ctx']} {t}".strip() for t in texts]   # context is used only for embedding
        embeddings = model.encode(embed_texts, show_progress_bar=False).tolist()
        ids = [f"{job['id']}-{i}" for i in range(len(chunks))]
        metadatas = [{
            "source_doc": c[1].get("source_doc", job["title"]),
            "file": ", ".join(job["files"]),
            "topic": job["topic"],
            "section": c[1]["section"],
            "page": c[1]["page"],
            "issue_types": issue_types_for(c[0], job["topic"])
                           + ("all," if job["kind"] == "act" and c[1]["section"] in ALWAYS_SECTIONS else ""),
            "authority_hint": job["authority_hint"],
        } for c in chunks]
        col.add(ids=ids, documents=texts, embeddings=embeddings, metadatas=metadatas)
        n += len(chunks)

    print(f"\nDone. {n} chunks stored in {DB_PATH} (short chunks <120 chars: {n_short})")


if __name__ == "__main__":
    main()
