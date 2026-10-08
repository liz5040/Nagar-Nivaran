import re
import chromadb

col = chromadb.PersistentClient(path="chroma_db").get_collection("rules")
data = col.get(include=["metadatas", "documents"])

found = set()
for m in data["metadatas"]:
    if m["file"] == "kerala_municipality_act_1994.pdf" and re.fullmatch(r"\d+[A-Z]*", m["section"]):
        found.add(int(re.match(r"\d+", m["section"]).group()))

nums = sorted(found)
print("distinct section numbers found:", len(nums), "| highest:", nums[-1])
missing = [n for n in range(1, nums[-1] + 1) if n not in found]
print("missing numbers:", len(missing))
print(missing[:120])