from datetime import datetime, timedelta, timezone
from sqlalchemy.orm import Session
try:
    from .models import User, Report, WorkOrder, AuditLog
    from .auth import hash_password
    from .config import DEMO_MODE
except ImportError:
    from models import User, Report, WorkOrder, AuditLog
    from auth import hash_password
    from config import DEMO_MODE

DEMO_USERS = [
    {
        "id": "usr-demo-pwd-01",
        "email": "pwd@nagarnivaran.gov.in",
        "name": "Er. Rajesh Kumar",
        "role": "officer",
        "agency": "PWD",
        "ward_ids": "Ward 20,Ward 24,Ward 28,Ward 30",
        "district": "Ernakulam",
        "password": "password123",
        "is_demo": True,
    },
    {
        "id": "usr-demo-lsgd-01",
        "email": "lsgd@nagarnivaran.gov.in",
        "name": "Dr. Ananya Menon",
        "role": "officer",
        "agency": "LSGD",
        "ward_ids": "Ward 1,Ward 2,Ward 3,Ward 4,Ward 5",
        "district": "Ernakulam",
        "password": "password123",
        "is_demo": True,
    },
    {
        "id": "usr-demo-kseb-01",
        "email": "kseb@nagarnivaran.gov.in",
        "name": "Sri. Thomas Varghese",
        "role": "officer",
        "agency": "KSEB",
        "ward_ids": "Central Circle",
        "district": "Ernakulam",
        "password": "password123",
        "is_demo": True,
    },
    {
        "id": "usr-demo-ddma-01",
        "email": "ddma@nagarnivaran.gov.in",
        "name": "Smt. Latha Nambiar",
        "role": "officer",
        "agency": "DDMA",
        "ward_ids": "District Wide",
        "district": "Ernakulam",
        "password": "password123",
        "is_demo": True,
    },
    {
        "id": "usr-demo-admin-01",
        "email": "admin@nagarnivaran.gov.in",
        "name": "District Collector Admin",
        "role": "super_admin",
        "agency": "ALL",
        "ward_ids": "All Wards",
        "district": "Ernakulam",
        "password": "adminpassword",
        "is_demo": True,
    },
]

DEMO_REPORTS = [
    {
        "id": "rep-demo-001",
        "title": "Severe Pothole Cluster near Medical Center",
        "description": "Deep asphalt failure on main carriageway causing severe hazard for ambulances.",
        "lat": 9.9816,
        "lng": 76.2999,
        "location_accuracy_m": 8.5,
        "location_source": "gps",
        "ward_id": "Ward 24",
        "district": "Ernakulam",
        "road_name": "Banerji Road",
        "road_owner": "PWD",
        "issue_type": "Pothole",
        "cv_confidence": 0.94,
        "cv_severity_score": 0.88,
        "rag_mandate_agency": "PWD",
        "legal_basis": "Kerala Highway Protection Act 1999 Sec 14",
        "legal_source": "PWD Maintenance Manual 2022",
        "sla_days": 2,
        "assigned_agency": "PWD",
        "routing_reason": "road_owner (PWD)",
        "base_severity": "high",
        "final_severity": "critical",
        "severity_reason": "General Hospital within 90m",
        "status": "assigned",
        "citizen_phone": "+91 98470 12345",
    },
    {
        "id": "rep-demo-002",
        "title": "Overflowing Commercial Waste Bin & Litter",
        "description": "Public bin overflowing for 3 days attracting stray animals near market.",
        "lat": 9.9723,
        "lng": 76.2845,
        "location_accuracy_m": 12.0,
        "location_source": "manual_pin",
        "ward_id": "Ward 12",
        "district": "Ernakulam",
        "road_name": "Broadway Market Road",
        "road_owner": "Corporation",
        "issue_type": "Garbage Dump",
        "cv_confidence": 0.89,
        "cv_severity_score": 0.65,
        "rag_mandate_agency": "LSGD",
        "legal_basis": "Kerala Municipality Solid Waste Management Rules 2016",
        "legal_source": "LSGD Circular No. 44/2021",
        "sla_days": 1,
        "assigned_agency": "LSGD",
        "routing_reason": "road_owner (Corporation)",
        "base_severity": "medium",
        "final_severity": "medium",
        "severity_reason": "Commercial hub perimeter",
        "status": "in_progress",
        "citizen_phone": "+91 94471 54321",
    },
    {
        "id": "rep-demo-003",
        "title": "Dangling Overhead High-Tension Cable",
        "description": "Conductor wire snapped after branch fall, dangling at pedestrian height.",
        "lat": 9.9984,
        "lng": 76.3120,
        "location_accuracy_m": 5.0,
        "location_source": "gps",
        "ward_id": "Ward 31",
        "district": "Ernakulam",
        "road_name": "Palarivattom Junction",
        "road_owner": "KSEB",
        "issue_type": "Streetlight / Electrical",
        "cv_confidence": 0.91,
        "cv_severity_score": 0.95,
        "rag_mandate_agency": "KSEB",
        "legal_basis": "Indian Electricity Act 2003 Sec 68",
        "legal_source": "KSEB Safety Manual 2020",
        "sla_days": 1,
        "assigned_agency": "KSEB",
        "routing_reason": "road_owner (KSEB)",
        "base_severity": "critical",
        "final_severity": "critical",
        "severity_reason": "High-voltage electrocution hazard within 10m",
        "status": "in_progress",
        "citizen_phone": "+91 98950 99887",
    },
    {
        "id": "rep-demo-004",
        "title": "Broken Drain Slab & Footpath Cave-in",
        "description": "Pedestrian footway cover collapsed leaving open trench.",
        "lat": 10.0158,
        "lng": 76.3421,
        "location_accuracy_m": 7.0,
        "location_source": "gps",
        "ward_id": "Ward 40",
        "district": "Ernakulam",
        "road_name": "Seaport-Airport Road",
        "road_owner": "PWD",
        "issue_type": "Broken Footpath",
        "cv_confidence": 0.76,
        "cv_severity_score": 0.55,
        "rag_mandate_agency": "LSGD",
        "legal_basis": "Kerala Municipality Act Sec 367",
        "legal_source": "Urban Infrastructure Guideline",
        "sla_days": 5,
        "assigned_agency": "PWD",
        "routing_reason": "conflict (GIS: PWD vs RAG: LSGD)",
        "base_severity": "medium",
        "final_severity": "medium",
        "severity_reason": "CV severity score: 0.55",
        "status": "conflict_review",
        "citizen_phone": "+91 97455 33221",
    },
]

def seed_database(db: Session):
    if not DEMO_MODE:
        return

    # Seed users
    for u in DEMO_USERS:
        existing = db.query(User).filter(User.email == u["email"]).first()
        if not existing:
            user = User(
                id=u["id"],
                email=u["email"],
                name=u["name"],
                role=u["role"],
                agency=u["agency"],
                ward_ids=u["ward_ids"],
                district=u["district"],
                password_hash=hash_password(u["password"]),
                is_demo=True,
            )
            db.add(user)

    # Seed demo reports if none exist
    report_count = db.query(Report).count()
    if report_count == 0:
        now = datetime.now(timezone.utc)
        for r in DEMO_REPORTS:
            rep = Report(
                id=r["id"],
                title=r["title"],
                description=r["description"],
                lat=r["lat"],
                lng=r["lng"],
                location_accuracy_m=r["location_accuracy_m"],
                location_source=r["location_source"],
                ward_id=r["ward_id"],
                district=r["district"],
                road_name=r["road_name"],
                road_owner=r["road_owner"],
                issue_type=r["issue_type"],
                cv_confidence=r["cv_confidence"],
                cv_severity_score=r["cv_severity_score"],
                rag_mandate_agency=r["rag_mandate_agency"],
                legal_basis=r["legal_basis"],
                legal_source=r["legal_source"],
                sla_days=r["sla_days"],
                sla_deadline=now + timedelta(days=r["sla_days"]),
                assigned_agency=r["assigned_agency"],
                routing_reason=r["routing_reason"],
                base_severity=r["base_severity"],
                final_severity=r["final_severity"],
                severity_reason=r["severity_reason"],
                status=r["status"],
                citizen_phone=r["citizen_phone"],
                created_at=now - timedelta(hours=6),
            )
            db.add(rep)

            # Add initial audit log
            audit = AuditLog(
                report_id=r["id"],
                at=now - timedelta(hours=6),
                actor_id="system",
                actor_role="system",
                action="created",
                to_value=r["status"],
                note="Report registered via Nagar Nivaran intake engine.",
            )
            db.add(audit)

            # Add sample work order for assigned report
            if r["id"] == "rep-demo-001":
                wo = WorkOrder(
                    id="wo-demo-001",
                    report_id=r["id"],
                    contractor_name="Kochi Infra Bitumen Works Ltd.",
                    estimated_cost=34000.0,
                    deadline=now + timedelta(days=2),
                    progress_status="issued",
                    created_by="Er. Rajesh Kumar",
                )
                db.add(wo)

    db.commit()
