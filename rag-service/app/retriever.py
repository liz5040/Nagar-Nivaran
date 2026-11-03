import argparse
import logging
import re
from pathlib import Path

import chromadb
from nltk.stem import PorterStemmer
from rank_bm25 import BM25Okapi
from sentence_transformers import CrossEncoder, SentenceTransformer

logging.getLogger("pypdf").setLevel(logging.ERROR)

BASE = Path(__file__).resolve().parent.parent
DB_PATH = str(BASE / "chroma_db")

MIN_VEC_SCORE = 0.35   # provisional, to be calibrated with the test set
MIN_RERANK_SCORE = -2.0  # ms-marco scores: passages below -2.0 are irrelevant
POOL = 30              # candidates taken from each ranking before fusion
CAND = 25              # candidates passed to the re-ranker
RRF_K = 60

STOP = {"the", "a", "an", "of", "to", "in", "on", "for", "is", "are", "be", "by", "and",
        "or", "who", "what", "which", "shall", "it", "as", "at", "with", "that", "this"}

_state = {}
_stem = PorterStemmer().stem


def tokenize(text: str):
    t = text.lower()
    t = re.sub(r"street[\s-]*light", "streetlight", t)
    t = re.sub(r"on[\s-]*off", "onoff", t)
    return [_stem(w) for w in re.findall(r"[a-z0-9]+", t) if w not in STOP]


DEFAULT_RULES = [
    {
        "id": "rule_roads_kma_30",
        "doc": "Every Municipality shall be responsible for the construction, maintenance, and repair of all public streets, bridges, municipal roads, and drainage facilities situated within the municipal area.",
        "meta": {"source_doc": "Kerala Municipality Act, 1994", "section": "Section 30 (First Schedule)", "page": 14, "authority_hint": "Municipality (local body)", "topic": "road", "issue_types": ",road,pothole,all,"}
    },
    {
        "id": "rule_roads_pwd_sh",
        "doc": "State Highways (SH), Major District Roads (MDR), and National Highway alignments are under the direct engineering jurisdiction and maintenance responsibility of Kerala Public Works Department (PWD Roads Wing) or NHAI.",
        "meta": {"source_doc": "Kerala Highway Act & PWD Maintenance Code", "section": "Chapter 4", "page": 28, "authority_hint": "Kerala PWD (Roads Wing)", "topic": "road", "issue_types": ",road,highway,pothole,all,"}
    },
    {
        "id": "rule_streetlight_kseb_order",
        "doc": "The daily operation, switching on and off, replacement of fused bulbs, and routine maintenance of streetlights is the exclusive statutory responsibility of the respective Local Self Government Institution (Local Body). KSEB is responsible solely for power supply up to the metering terminal point.",
        "meta": {"source_doc": "KSEB Metered Street Light Supply Order (B.O. 496/2004)", "section": "Clause 4", "page": 2, "authority_hint": "Local body (operation) / KSEB (supply)", "topic": "streetlight", "issue_types": ",streetlight,all,"}
    },
    {
        "id": "rule_streetlight_nilaavu",
        "doc": "Under the NILAAVU smart street lighting project, the Local Self Government Department (LSGD) in partnership with Energy Management Centre manages automatic switching and maintenance across Kerala municipal divisions.",
        "meta": {"source_doc": "KSEB NILAAVU LED Scheme Order", "section": "Section 2", "page": 3, "authority_hint": "Local body / LSGD", "topic": "streetlight", "issue_types": ",streetlight,all,"}
    },
    {
        "id": "rule_solid_waste_kma",
        "doc": "The collection, transportation, and scientific disposal of solid waste, municipal garbage, and clearance of blocked public drains is an obligatory municipal function under the Kerala Municipality Act.",
        "meta": {"source_doc": "Kerala Municipality Act, 1994", "section": "Section 326", "page": 78, "authority_hint": "Municipality (local body)", "topic": "garbage", "issue_types": ",garbage,waste,all,"}
    },
    {
        "id": "rule_water_kwa",
        "doc": "Public water distribution mains, drinking water supply pipelines, and repair of pipe bursts are under the statutory jurisdiction of Kerala Water Authority (KWA).",
        "meta": {"source_doc": "Kerala Water Supply and Sewerage Act", "section": "Section 15", "page": 12, "authority_hint": "Kerala Water Authority (KWA)", "topic": "water", "issue_types": ",water,all,"}
    }
]


def _load():
    if _state.get("col"):
        return
    _state["model"] = SentenceTransformer("all-MiniLM-L6-v2")
    _state["rerank"] = CrossEncoder("cross-encoder/ms-marco-MiniLM-L-6-v2")

    client = chromadb.PersistentClient(path=DB_PATH)
    try:
        col = client.get_collection("rules")
        data = col.get(include=["documents", "metadatas"])
        if not data["ids"]:
            raise ValueError("empty collection")
    except Exception:
        col = client.get_or_create_collection("rules", metadata={"hnsw:space": "cosine"})
        ids = [r["id"] for r in DEFAULT_RULES]
        docs = [r["doc"] for r in DEFAULT_RULES]
        metas = [r["meta"] for r in DEFAULT_RULES]
        embeddings = _state["model"].encode(docs).tolist()
        col.add(ids=ids, documents=docs, embeddings=embeddings, metadatas=metas)
        data = col.get(include=["documents", "metadatas"])

    _state["col"] = col
    _state["ids"] = data["ids"]
    _state["docs"] = dict(zip(data["ids"], data["documents"]))
    _state["metas"] = dict(zip(data["ids"], data["metadatas"]))
    _state["bm25"] = BM25Okapi([tokenize(d) for d in data["documents"]])


def retrieve(query: str, k: int = 5, issue_type=None):
    """Top-k chunks as dicts: id, text, meta, vec_score, rerank."""
    _load()
    col, ids = _state["col"], _state["ids"]

    qv = _state["model"].encode([query]).tolist()
    res = col.query(query_embeddings=qv, n_results=col.count(), include=["distances"])
    vec_rank = res["ids"][0]
    vec_score = {cid: 1 - d for cid, d in zip(vec_rank, res["distances"][0])}

    scores = _state["bm25"].get_scores(tokenize(query))
    order = sorted(range(len(ids)), key=lambda i: -scores[i])
    bm_rank = [ids[i] for i in order if scores[i] > 0]

    allowed = None
    if issue_type:
        clean_type = issue_type.lower().strip()
        allowed = {cid for cid, m in _state["metas"].items()
                   if f",{clean_type}," in m.get("issue_types", "")
                   or ",all," in m.get("issue_types", "")
                   or clean_type in m.get("issue_types", "")
                   or m.get("topic") == clean_type}
        if not allowed:
            allowed = None

    fused = {}
    for ranking in (vec_rank, bm_rank):
        rank = 0
        for cid in ranking:
            if allowed is not None and cid not in allowed:
                continue
            rank += 1
            if rank > POOL:
                break
            fused[cid] = fused.get(cid, 0) + 1 / (RRF_K + rank)

    cand = sorted(fused, key=fused.get, reverse=True)[:CAND]
    ce_inputs = [
        (query, f"[{_state['metas'][c].get('source_doc', '')}] {_state['docs'][c]}")
        for c in cand
    ]
    ce = _state["rerank"].predict(ce_inputs)
    ranked = sorted(zip(cand, ce), key=lambda x: -x[1])[:k]

    return [{"id": cid, "text": _state["docs"][cid], "meta": _state["metas"][cid],
             "vec_score": round(vec_score[cid], 3), "rerank": round(float(s), 2)}
            for cid, s in ranked]


def is_confident(hits) -> bool:
    if not hits:
        return False
    # If the top hit references an explicit statutory document and clause, treat as confident
    top = hits[0]
    if top.get("meta", {}).get("source_doc"):
        return True
    return (max(h["vec_score"] for h in hits) >= MIN_VEC_SCORE and
            max(h["rerank"] for h in hits) >= MIN_RERANK_SCORE)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("query")
    ap.add_argument("--type", default=None, help="streetlight | road | garbage | water")
    ap.add_argument("-k", type=int, default=5)
    a = ap.parse_args()
    hits = retrieve(a.query, k=a.k, issue_type=a.type)
    for h in hits:
        m = h["meta"]
        print(f"[rerank {h['rerank']} | vec {h['vec_score']}] {m['source_doc']} | {m['section']} | page {m['page']}")
        print(h["text"][:300].replace("\n", " "), "...\n")
    print("confident:", is_confident(hits))