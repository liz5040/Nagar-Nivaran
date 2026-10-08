import json
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)

print("=" * 80)
print("TESTING FASTAPI MICROSERVICE ENDPOINTS")
print("=" * 80)

# 1. Health check
res_health = client.get("/health")
print(f"GET /health: {res_health.status_code}")
print(json.dumps(res_health.json(), indent=2))

# 2. POST /route for on-off switch
payload = {
    "query": "who operates the streetlight on-off switch",
    "issue_type": "streetlight",
    "k": 5
}
res_route = client.post("/route", json=payload)
print(f"\nPOST /route: {res_route.status_code}")
print(json.dumps(res_route.json(), indent=2))

# 3. POST /route for highway pothole (unknown)
payload_pothole = {
    "query": "who maintains potholes on a state highway",
    "issue_type": "road",
    "k": 5
}
res_pothole = client.post("/route", json=payload_pothole)
print(f"\nPOST /route (State Highway): {res_pothole.status_code}")
print(json.dumps(res_pothole.json(), indent=2))
