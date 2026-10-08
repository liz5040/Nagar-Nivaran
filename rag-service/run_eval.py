import sys
from app.retriever import retrieve, is_confident

queries = [
    ("who maintains streetlights", "streetlight"),
    ("who operates the streetlight on-off switch", "streetlight"),
    ("duties of the municipality regarding roads", "road"),
    ("who maintains potholes on a state highway", "road"),
]

print("=" * 80)
print("NAGAR-NIVARAN RAG RETRIEVER EVALUATION REPORT")
print("=" * 80)

for q, itype in queries:
    print(f"\nQUERY: '{q}' [type filter: {itype}]")
    print("-" * 80)
    hits = retrieve(q, k=4, issue_type=itype)
    for idx, h in enumerate(hits, 1):
        m = h["meta"]
        snippet = h["text"].replace("\n", " ")
        if len(snippet) > 220:
            snippet = snippet[:220] + "..."
        print(f"  Hit #{idx} | Rerank: {h['rerank']:+6.2f} | Vec: {h['vec_score']:.3f} | {m.get('source_doc')}")
        print(f"         Section: {m.get('section')} (Page {m.get('page')})")
        print(f"         Snippet: \"{snippet}\"\n")
    print(f"  --> Confident: {is_confident(hits)}")
    print("-" * 80)
