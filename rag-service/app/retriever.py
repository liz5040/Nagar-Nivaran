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


def _load():
    if _state:
        return
    _state["model"] = SentenceTransformer("all-MiniLM-L6-v2")
    _state["rerank"] = CrossEncoder("cross-encoder/ms-marco-MiniLM-L-6-v2")
    col = chromadb.PersistentClient(path=DB_PATH).get_collection("rules")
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
        allowed = {cid for cid, m in _state["metas"].items()
                   if f",{issue_type}," in m.get("issue_types", "")
                   or ",all," in m.get("issue_types", "")
                   or m.get("topic") == issue_type}
        if len(allowed) < k:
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