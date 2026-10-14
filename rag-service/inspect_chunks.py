import sys
import chromadb

client = chromadb.PersistentClient(path="chroma_db")  # change if your ingest.py uses another path

cols = client.list_collections()
name = cols[0] if isinstance(cols[0], str) else cols[0].name
col = client.get_collection(name)

data = col.get(include=["documents", "metadatas"])
docs, metas = data["documents"], data["metadatas"]

print(f"Collection: {name} | total chunks: {len(docs)}")
print("Metadata keys:", list(metas[0].keys()))

term = sys.argv[1] if len(sys.argv) > 1 else "Roads and bridges"

print(f"\n=== Chunks containing '{term}' ===")
for d, m in zip(docs, metas):
    if term.lower() in d.lower():
        print(f"\n--- {m} | length={len(d)} chars")
        print(d[:1000])

print("\n=== Very short chunks (<120 chars) ===")
short = [(m, d) for d, m in zip(docs, metas) if len(d) < 120]
print(f"count: {len(short)}")
for m, d in short[:15]:
    print(f"{m.get('section')} | {d!r}")