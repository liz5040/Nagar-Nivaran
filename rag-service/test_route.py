import json
from app.route import route_complaint

test_cases = [
    ("who operates the streetlight on-off switch", "streetlight"),
    ("who maintains streetlights", "streetlight"),
    ("duties of the municipality regarding roads", "road"),
    ("who maintains potholes on a state highway", "road"),
]

print("=" * 80)
print("NAGAR-NIVARAN /route ENDPOINT VERIFICATION")
print("=" * 80)

for query, itype in test_cases:
    print(f"\nQUERY: '{query}' [issue_type: {itype}]")
    print("-" * 80)
    res = route_complaint(query, issue_type=itype, k=5)
    print(json.dumps(res, indent=2))
    print("-" * 80)
