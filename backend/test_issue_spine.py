"""
test_issue_spine.py
Verification test suite for Nagar Nivaran Issue Spine and Status History.
"""
import sys
from pathlib import Path

# Add backend directory to sys.path
CURRENT_DIR = Path(__file__).resolve().parent
if str(CURRENT_DIR) not in sys.path:
    sys.path.insert(0, str(CURRENT_DIR))

from fastapi.testclient import TestClient
from main import app

client = TestClient(app)

def run_tests():
    print("=" * 65)
    print("TESTING NAGAR NIVARAN ISSUE SPINE & STATUS HISTORY")
    print("=" * 65)

    # 1. Test GET /api/issues
    print("\n[1] Testing GET /api/issues:")
    r1 = client.get("/api/issues")
    assert r1.status_code == 200, f"GET /api/issues failed: {r1.text}"
    data1 = r1.json()
    print(f"   Total issues found in spine: {data1['total']}")
    assert data1["total"] >= 4
    print("   --> GET /api/issues: PASS")

    # 2. Test GET /api/issues/{id}
    print("\n[2] Testing GET /api/issues/{id}:")
    issue_id = data1["items"][0]["id"]
    r2 = client.get(f"/api/issues/{issue_id}")
    assert r2.status_code == 200, f"GET issue failed: {r2.text}"
    issue = r2.json()
    print(f"   Issue ID: {issue_id}")
    print(f"   Title: {issue['title']}")
    print(f"   Current Status: {issue['status']}")
    print(f"   Status History Count: {len(issue['status_history'])}")
    assert len(issue["status_history"]) > 0
    print("   --> GET /api/issues/{id}: PASS")

    # 3. Test GET /api/issues/{id}/history
    print("\n[3] Testing GET /api/issues/{id}/history timeline:")
    r3 = client.get(f"/api/issues/{issue_id}/history")
    assert r3.status_code == 200
    history = r3.json()
    print(f"   Timeline entries count: {len(history)}")
    for i, h in enumerate(history):
        print(f"     Step {i+1}: {h['from_status']} -> {h['to_status']} | action='{h['action']}' by {h['actor_role']} ({h['actor_name'] or h['actor_id']})")
    assert len(history) > 0
    print("   --> GET /api/issues/{id}/history: PASS")

    # 4. Test POST /api/issues
    print("\n[4] Testing POST /api/issues (Issue Creation with initial status history):")
    create_payload = {
        "title": "Severe Water Pipeline Leakage at MG Road",
        "description": "Main supply pipe ruptured near metro pillar 452 causing water logging",
        "category": "Water & Sewage",
        "issue_type": "Water Pipe Burst",
        "lat": 9.9750,
        "lng": 76.2800,
        "district": "Ernakulam",
        "ward": "Ward 15 (Marine Drive)",
        "local_body": "Kochi Municipal Corporation",
        "road_name": "MG Road",
        "assigned_agency": "KWA",
        "priority": "high",
        "citizen_phone": "+91 98470 12345",
        "reporter_name": "Aishwarya S.",
    }
    r4 = client.post("/api/issues", json=create_payload)
    assert r4.status_code == 200, f"POST /api/issues failed: {r4.text}"
    new_issue = r4.json()
    new_id = new_issue["id"]
    print(f"   Created Issue ID: {new_id}")
    print(f"   Status: {new_issue['status']}")
    print(f"   Status History Count: {len(new_issue['status_history'])}")
    assert new_issue["status"] == "submitted"
    assert len(new_issue["status_history"]) == 1
    assert new_issue["status_history"][0]["action"] == "issue_created"
    assert new_issue["status_history"][0]["to_status"] == "submitted"
    print("   --> POST /api/issues: PASS")

    # 5. Test POST /api/issues/{id}/transition
    print("\n[5] Testing POST /api/issues/{id}/transition (Status State Machine):")
    trans_payload = {
        "to_status": "in_progress",
        "actor_id": "usr-kwa-01",
        "actor_name": "Er. Manoj Nair",
        "actor_role": "officer",
        "agency": "KWA",
        "action": "excavation_started",
        "remarks": "Excavation team dispatched to isolate pipeline fissure",
        "metadata": {"team_size": 4, "equipment": "JCB excavator"},
    }
    r5 = client.post(f"/api/issues/{new_id}/transition", json=trans_payload)
    assert r5.status_code == 200, f"Transition failed: {r5.text}"
    updated_issue = r5.json()
    print(f"   Updated Status: {updated_issue['status']}")
    print(f"   New History Count: {len(updated_issue['status_history'])}")
    assert updated_issue["status"] == "in_progress"
    assert len(updated_issue["status_history"]) == 2
    assert updated_issue["status_history"][1]["action"] == "excavation_started"
    assert updated_issue["status_history"][1]["from_status"] == "submitted"
    assert updated_issue["status_history"][1]["to_status"] == "in_progress"
    print("   --> POST /api/issues/{id}/transition: PASS")

    # 6. Test PATCH /api/issues/{id}/status
    print("\n[6] Testing PATCH /api/issues/{id}/status (Quick status update to resolved):")
    patch_payload = {
        "to_status": "resolved",
        "actor_id": "usr-kwa-01",
        "actor_name": "Er. Manoj Nair",
        "actor_role": "officer",
        "agency": "KWA",
        "action": "pipe_welded_and_pressure_tested",
        "remarks": "Fissure welded, collar joint sealed, and pressure tested successfully.",
    }
    r6 = client.patch(f"/api/issues/{new_id}/status", json=patch_payload)
    assert r6.status_code == 200, f"PATCH failed: {r6.text}"
    resolved_issue = r6.json()
    print(f"   Final Status: {resolved_issue['status']}")
    print(f"   Resolved By: {resolved_issue['resolved_by']}")
    print(f"   Total History Count: {len(resolved_issue['status_history'])}")
    assert resolved_issue["status"] == "resolved"
    assert resolved_issue["resolved_by"] == "Er. Manoj Nair"
    assert len(resolved_issue["status_history"]) == 3
    print("   --> PATCH /api/issues/{id}/status: PASS")

    print("\n" + "=" * 65)
    print("ALL 6 ISSUE SPINE & STATUS HISTORY TESTS PASSED FLAWLESSLY!")
    print("=" * 65)

if __name__ == "__main__":
    run_tests()
