import os
import sys
import uuid
import json
import shutil
from datetime import datetime, timezone
from typing import Optional, List
from pathlib import Path

from fastapi import (
    FastAPI,
    Depends,
    HTTPException,
    status,
    File,
    UploadFile,
    Form,
    Query,
)
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session
from sqlalchemy import or_, and_, desc

# Add backend directory to sys.path for direct uvicorn execution
CURRENT_DIR = Path(__file__).resolve().parent
if str(CURRENT_DIR) not in sys.path:
    sys.path.insert(0, str(CURRENT_DIR))

try:
    from .config import (
        CORS_ORIGINS,
        UPLOAD_DIR,
        MAX_UPLOAD_MB,
        CV_URL,
        GIS_URL,
        RAG_URL,
        PORT,
    )
    from .database import engine, get_db, Base
    from .models import User, Report, WorkOrder, AuditLog, Notification, Issue, IssueStatusHistory
    from .schemas import (
        LoginRequest,
        TokenResponse,
        UserOut,
        CitizenOtpRequest,
        CitizenOtpVerify,
        ReportOut,
        ReportUpdate,
        ReportReassign,
        ReportResolve,
        ReportReopen,
        ConflictResolve,
        WorkOrderCreate,
        WorkOrderUpdate,
        WorkOrderOut,
        KPIsOut,
        IssueOut,
        IssueCreate,
        IssueStatusHistoryOut,
        IssueStatusTransitionRequest,
        IssueListOut,
    )
    from .auth import (
        hash_password,
        verify_password,
        create_access_token,
        get_current_user,
        get_optional_user,
        require_officer,
        require_super_admin,
    )
    from .orchestrator import (
        call_cv_service,
        call_gis_service,
        call_rag_service,
        call_verify_repair,
        evaluate_routing_and_severity,
    )
    from .seed import seed_database
except ImportError:
    from config import (
        CORS_ORIGINS,
        UPLOAD_DIR,
        MAX_UPLOAD_MB,
        CV_URL,
        GIS_URL,
        RAG_URL,
        PORT,
    )
    from database import engine, get_db, Base
    from models import User, Report, WorkOrder, AuditLog, Notification, Issue, IssueStatusHistory
    from schemas import (
        LoginRequest,
        TokenResponse,
        UserOut,
        CitizenOtpRequest,
        CitizenOtpVerify,
        ReportOut,
        ReportUpdate,
        ReportReassign,
        ReportResolve,
        ReportReopen,
        ConflictResolve,
        WorkOrderCreate,
        WorkOrderUpdate,
        WorkOrderOut,
        KPIsOut,
        IssueOut,
        IssueCreate,
        IssueStatusHistoryOut,
        IssueStatusTransitionRequest,
        IssueListOut,
    )
    from auth import (
        hash_password,
        verify_password,
        create_access_token,
        get_current_user,
        get_optional_user,
        require_officer,
        require_super_admin,
    )
    from orchestrator import (
        call_cv_service,
        call_gis_service,
        call_rag_service,
        call_verify_repair,
        evaluate_routing_and_severity,
    )
    from seed import seed_database

# Initialize database tables
Base.metadata.create_all(bind=engine)

# Seed demo data if appropriate
with next(get_db()) as db_session:
    seed_database(db_session)

app = FastAPI(
    title="Nagar Nivaran – Core Backend API",
    version="1.1.0",
    description="Centralized civic grievance backend, orchestration engine & RBAC portal.",
)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Permits local network IP, localhost, and Vite
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Static file serving for uploads
app.mount("/uploads", StaticFiles(directory=str(UPLOAD_DIR)), name="uploads")


# ── Health & Diagnostics ──────────────────────────────────────────────────────
@app.get("/")
def root():
    return {
        "service": "Nagar Nivaran Backend API",
        "version": "1.1.0",
        "status": "online",
        "disclosure": "Prototype, not an official government site.",
    }


@app.get("/health")
async def health():
    import httpx
    statuses = {"backend": "ok"}
    async with httpx.AsyncClient(timeout=2.0) as client:
        for name, url in [("cv", CV_URL), ("gis", GIS_URL), ("rag", RAG_URL)]:
            try:
                r = await client.get(f"{url}/health")
                statuses[name] = "ok" if r.status_code == 200 else f"http-{r.status_code}"
            except Exception as e:
                statuses[name] = f"offline ({type(e).__name__})"
    return {"status": "ok", "services": statuses}


# ── Authentication Endpoints ──────────────────────────────────────────────────
@app.post("/api/auth/login", response_model=TokenResponse)
def login(creds: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == creds.email).first()
    if not user or not verify_password(creds.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"error": {"code": "INVALID_CREDENTIALS", "message": "Invalid email or password"}},
        )

    token_data = {
        "sub": user.id,
        "role": user.role,
        "agency": user.agency,
        "ward_ids": user.ward_ids,
        "district": user.district,
        "name": user.name,
    }
    access_token = create_access_token(token_data)
    return TokenResponse(access_token=access_token, user=UserOut.model_validate(user))


@app.post("/api/auth/citizen/otp/request")
def request_citizen_otp(req: CitizenOtpRequest):
    clean_phone = req.phone.strip()
    if not clean_phone or len(clean_phone) < 10:
        raise HTTPException(status_code=400, detail="Invalid phone number format.")
    # Simulated OTP: Always accept '123456' for prototype testing
    return {
        "status": "sent",
        "phone": clean_phone,
        "channel": "simulated",
        "demo_otp": "123456",
        "message": "Notification preview (simulated): Use code 123456 to verify.",
    }


@app.post("/api/auth/citizen/otp/verify", response_model=TokenResponse)
def verify_citizen_otp(req: CitizenOtpVerify, db: Session = Depends(get_db)):
    if req.otp != "123456":
        raise HTTPException(status_code=400, detail="Invalid OTP code. Use 123456 for demo.")

    clean_phone = req.phone.strip()
    user = db.query(User).filter(User.email == f"{clean_phone}@citizen.local").first()
    if not user:
        user = User(
            id=f"cit-{uuid.uuid4().hex[:10]}",
            role="citizen",
            agency="UNASSIGNED",
            name=f"Citizen ({clean_phone[-4:]})",
            email=f"{clean_phone}@citizen.local",
            is_demo=False,
        )
        db.add(user)
        db.commit()
        db.refresh(user)

    token_data = {
        "sub": user.id,
        "role": "citizen",
        "phone": clean_phone,
        "name": user.name,
    }
    token = create_access_token(token_data)
    return TokenResponse(access_token=token, user=UserOut.model_validate(user))


@app.get("/api/auth/me", response_model=UserOut)
def get_me(user: User = Depends(get_current_user)):
    return UserOut.model_validate(user)


# ── Reports Endpoints ─────────────────────────────────────────────────────────
@app.post("/api/reports", response_model=ReportOut)
async def create_report(
    file: Optional[UploadFile] = File(None),
    title: Optional[str] = Form(None),
    description: Optional[str] = Form(""),
    lat: Optional[float] = Form(None),
    lng: Optional[float] = Form(None),
    location_accuracy_m: Optional[float] = Form(None),
    location_source: Optional[str] = Form("manual_pin"),
    citizen_phone: Optional[str] = Form(None),
    client_id: Optional[str] = Form(None),
    issue_type: Optional[str] = Form(None),
    user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    # 1. Idempotency check: if client_id exists, return it immediately
    report_id = client_id or str(uuid.uuid4())
    existing = db.query(Report).filter(Report.id == report_id).first()
    if existing:
        return ReportOut.model_validate(existing)

    # 2. File handling & validation
    image_url = None
    image_bytes = b""
    content_type = "image/jpeg"
    filename = "photo.jpg"

    if file:
        filename = file.filename or "photo.jpg"
        content_type = file.content_type or "image/jpeg"
        image_bytes = await file.read()

        if len(image_bytes) > MAX_UPLOAD_MB * 1024 * 1024:
            raise HTTPException(status_code=400, detail=f"Image exceeds maximum limit of {MAX_UPLOAD_MB}MB.")

        if len(image_bytes) > 0:
            ext = Path(filename).suffix.lower() or ".jpg"
            saved_name = f"{report_id}{ext}"
            saved_path = UPLOAD_DIR / saved_name
            with open(saved_path, "wb") as f_out:
                f_out.write(image_bytes)
            image_url = f"/uploads/{saved_name}"

    # 3. Call microservices (resilient fanout)
    cv_res = {}
    if image_bytes:
        cv_res = await call_cv_service(image_bytes, filename, content_type)

    detected_issue = cv_res.get("issue_type") or issue_type or "Pothole"

    gis_res = {}
    if lat is not None and lng is not None:
        gis_res = await call_gis_service(lat, lng)

    query_text = description or f"Reported civic issue: {detected_issue}"
    rag_res = await call_rag_service(query_text, detected_issue)

    # 4. Evaluate routing, agency, and severity using Section 5 rules
    eval_res = evaluate_routing_and_severity(cv_res, gis_res, rag_res, detected_issue)

    # Generate readable title if none provided
    auto_title = title or f"{detected_issue} at {gis_res.get('road_name') or 'Location'}"

    # 5. Persist to DB
    now = datetime.now(timezone.utc)
    reporter_id = user.id if user else None
    resolved_phone = citizen_phone or (user.email.replace("@citizen.local", "") if user and "@citizen.local" in (user.email or "") else None)

    report = Report(
        id=report_id,
        created_at=now,
        updated_at=now,
        reporter_id=reporter_id,
        title=auto_title,
        description=description,
        lat=lat,
        lng=lng,
        location_accuracy_m=location_accuracy_m,
        location_source=location_source,
        ward_id=gis_res.get("ward_id") or gis_res.get("ward"),
        district=gis_res.get("district") or "Ernakulam",
        road_name=gis_res.get("road_name"),
        road_owner=gis_res.get("road_owner"),
        snap_distance_m=gis_res.get("snap_distance_m"),
        issue_type=detected_issue,
        cv_confidence=cv_res.get("confidence") or cv_res.get("score"),
        cv_severity_score=cv_res.get("severity_score"),
        cv_boxes=json.dumps(cv_res.get("boxes")) if cv_res.get("boxes") else None,
        rag_mandate_agency=rag_res.get("agency"),
        legal_basis=rag_res.get("legal_basis"),
        legal_source=rag_res.get("legal_source"),
        sla_days=eval_res["sla_days"],
        sla_deadline=eval_res["sla_deadline"],
        rag_confidence=rag_res.get("confidence"),
        assigned_agency=eval_res["assigned_agency"],
        routing_reason=eval_res["routing_reason"],
        base_severity=eval_res["base_severity"],
        final_severity=eval_res["final_severity"],
        severity_reason=eval_res["severity_reason"],
        status=eval_res["status"],
        image_url=image_url,
        citizen_phone=resolved_phone,
    )
    db.add(report)

    # 6. Audit Log
    audit = AuditLog(
        report_id=report_id,
        at=now,
        actor_id=reporter_id or "citizen_anon",
        actor_role="citizen" if reporter_id else "anonymous",
        action="submitted",
        to_value=report.status,
        note=f"Report submitted and triaged to agency {report.assigned_agency} with severity {report.final_severity}.",
    )
    db.add(audit)
    db.commit()
    db.refresh(report)

    return ReportOut.model_validate(report)


@app.get("/api/reports", response_model=List[ReportOut])
def get_reports(
    status: Optional[str] = Query(None),
    severity: Optional[str] = Query(None),
    district: Optional[str] = Query(None),
    agency: Optional[str] = Query(None),
    user: User = Depends(require_officer),
    db: Session = Depends(get_db),
):
    query = db.query(Report)

    # RBAC Server-Side Scoping (Section 7)
    if user.role != "super_admin":
        if user.agency and user.agency != "ALL":
            query = query.filter(Report.assigned_agency == user.agency)
        if user.district:
            query = query.filter(Report.district == user.district)
    else:
        # Super admin can filter or pass agency=all
        if agency and agency.lower() != "all":
            query = query.filter(Report.assigned_agency == agency.upper())

    # Additional query filters
    if status:
        query = query.filter(Report.status == status)
    if severity:
        query = query.filter(Report.final_severity == severity)
    if district:
        query = query.filter(Report.district == district)

    reports = query.order_by(desc(Report.created_at)).all()
    return [ReportOut.model_validate(r) for r in reports]


@app.get("/api/reports/mine", response_model=List[ReportOut])
def get_my_reports(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    # Only caller's own reports (Section 6.2 note)
    reports = db.query(Report).filter(
        or_(
            Report.reporter_id == user.id,
            Report.citizen_phone == user.email.replace("@citizen.local", ""),
        )
    ).order_by(desc(Report.created_at)).all()
    return [ReportOut.model_validate(r) for r in reports]


@app.get("/api/reports/{report_id}", response_model=ReportOut)
def get_report_detail(
    report_id: str,
    user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    report = db.query(Report).filter(Report.id == report_id).first()
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
    return ReportOut.model_validate(report)


@app.patch("/api/reports/{report_id}", response_model=ReportOut)
def update_report_status(
    report_id: str,
    payload: ReportUpdate,
    user: User = Depends(require_officer),
    db: Session = Depends(get_db),
):
    report = db.query(Report).filter(Report.id == report_id).first()
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")

    # Scope check
    if user.role != "super_admin" and user.agency != "ALL" and report.assigned_agency != user.agency:
        raise HTTPException(status_code=403, detail="Report is outside officer's agency scope")

    now = datetime.now(timezone.utc)
    old_status = report.status
    old_severity = report.final_severity

    if payload.status and payload.status != old_status:
        report.status = payload.status
        db.add(
            AuditLog(
                report_id=report.id,
                at=now,
                actor_id=user.id,
                actor_role=user.role,
                action="status_change",
                from_value=old_status,
                to_value=payload.status,
                note=payload.note or f"Status updated by {user.name}",
            )
        )

    if payload.final_severity and payload.final_severity != old_severity:
        report.final_severity = payload.final_severity
        db.add(
            AuditLog(
                report_id=report.id,
                at=now,
                actor_id=user.id,
                actor_role=user.role,
                action="severity_change",
                from_value=old_severity,
                to_value=payload.final_severity,
                note=payload.note or f"Severity updated by {user.name}",
            )
        )

    report.updated_at = now
    db.commit()
    db.refresh(report)
    return ReportOut.model_validate(report)


@app.post("/api/reports/{report_id}/reassign", response_model=ReportOut)
def reassign_report(
    report_id: str,
    payload: ReportReassign,
    user: User = Depends(require_officer),
    db: Session = Depends(get_db),
):
    report = db.query(Report).filter(Report.id == report_id).first()
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")

    old_agency = report.assigned_agency
    now = datetime.now(timezone.utc)
    report.assigned_agency = payload.assigned_agency.upper()
    report.routing_reason = f"Reassigned by {user.name}: {payload.reason}"
    report.updated_at = now

    db.add(
        AuditLog(
            report_id=report.id,
            at=now,
            actor_id=user.id,
            actor_role=user.role,
            action="reassigned",
            from_value=old_agency,
            to_value=payload.assigned_agency.upper(),
            note=payload.reason,
        )
    )
    db.commit()
    db.refresh(report)
    return ReportOut.model_validate(report)


@app.post("/api/reports/{report_id}/verify")
async def verify_report_repair(
    report_id: str,
    after_file: UploadFile = File(...),
    after_lat: Optional[float] = Form(None),
    after_lng: Optional[float] = Form(None),
    user: User = Depends(require_officer),
    db: Session = Depends(get_db),
):
    report = db.query(Report).filter(Report.id == report_id).first()
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")

    after_bytes = await after_file.read()
    ext = Path(after_file.filename or "after.jpg").suffix.lower() or ".jpg"
    saved_name = f"{report_id}_after{ext}"
    saved_path = UPLOAD_DIR / saved_name
    with open(saved_path, "wb") as f_out:
        f_out.write(after_bytes)

    # Read original before image
    before_bytes = b""
    if report.image_url:
        orig_filename = report.image_url.split("/")[-1]
        orig_path = UPLOAD_DIR / orig_filename
        if orig_path.exists():
            with open(orig_path, "rb") as f_orig:
                before_bytes = f_orig.read()

    # Call repair verification microservice
    verify_res = await call_verify_repair(before_bytes, after_bytes)
    likelihood = verify_res.get("repair_likelihood") or 0.85

    report.after_image_url = f"/uploads/{saved_name}"
    report.after_lat = after_lat
    report.after_lng = after_lng
    report.repair_likelihood = float(likelihood)
    report.updated_at = datetime.now(timezone.utc)

    db.add(
        AuditLog(
            report_id=report.id,
            at=datetime.now(timezone.utc),
            actor_id=user.id,
            actor_role=user.role,
            action="repair_verified",
            to_value=f"score: {likelihood:.2f}",
            note=f"After-repair photo uploaded. CV Advisory score: {likelihood:.2f}. Officer confirmation required.",
        )
    )
    db.commit()
    db.refresh(report)
    return {
        "status": "success",
        "repair_likelihood": likelihood,
        "after_image_url": report.after_image_url,
        "message": "Advisory repair confidence computed. Please confirm resolution.",
    }


@app.post("/api/reports/{report_id}/resolve", response_model=ReportOut)
def resolve_report(
    report_id: str,
    payload: Optional[ReportResolve] = None,
    user: User = Depends(require_officer),
    db: Session = Depends(get_db),
):
    report = db.query(Report).filter(Report.id == report_id).first()
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")

    now = datetime.now(timezone.utc)
    report.status = "resolved"
    report.resolved_by = user.name
    report.resolved_at = now
    report.updated_at = now

    note_text = payload.note if payload and payload.note else f"Confirmed resolved by {user.name}"
    db.add(
        AuditLog(
            report_id=report.id,
            at=now,
            actor_id=user.id,
            actor_role=user.role,
            action="resolved",
            to_value="resolved",
            note=note_text,
        )
    )
    db.commit()
    db.refresh(report)
    return ReportOut.model_validate(report)


@app.post("/api/reports/{report_id}/reopen", response_model=ReportOut)
def reopen_report(
    report_id: str,
    payload: ReportReopen,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    report = db.query(Report).filter(Report.id == report_id).first()
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")

    now = datetime.now(timezone.utc)
    report.status = "reopened"
    report.updated_at = now

    db.add(
        AuditLog(
            report_id=report.id,
            at=now,
            actor_id=user.id,
            actor_role=user.role,
            action="reopened",
            to_value="reopened",
            note=payload.reason,
        )
    )
    db.commit()
    db.refresh(report)
    return ReportOut.model_validate(report)


# ── Work Orders Endpoints ─────────────────────────────────────────────────────
@app.post("/api/work-orders", response_model=WorkOrderOut)
def create_work_order(
    payload: WorkOrderCreate,
    user: User = Depends(require_officer),
    db: Session = Depends(get_db),
):
    report = db.query(Report).filter(Report.id == payload.report_id).first()
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")

    now = datetime.now(timezone.utc)
    wo = WorkOrder(
        report_id=payload.report_id,
        contractor_name=payload.contractor_name,
        estimated_cost=payload.estimated_cost,
        deadline=payload.deadline,
        progress_status="issued",
        created_by=user.name,
        created_at=now,
        updated_at=now,
    )
    db.add(wo)

    # Automatically advance report status to assigned or in_progress
    if report.status in ("submitted", "verified", "needs_review"):
        report.status = "assigned"
        report.updated_at = now

    db.add(
        AuditLog(
            report_id=report.id,
            at=now,
            actor_id=user.id,
            actor_role=user.role,
            action="work_order_issued",
            to_value=payload.contractor_name,
            note=f"Work order issued to {payload.contractor_name} (Est: ₹{payload.estimated_cost:,.0f})",
        )
    )

    db.commit()
    db.refresh(wo)
    return WorkOrderOut.model_validate(wo)


@app.get("/api/work-orders", response_model=List[WorkOrderOut])
def get_work_orders(
    user: User = Depends(require_officer),
    db: Session = Depends(get_db),
):
    query = db.query(WorkOrder).join(Report)
    if user.role != "super_admin" and user.agency != "ALL":
        query = query.filter(Report.assigned_agency == user.agency)
    wos = query.order_by(desc(WorkOrder.created_at)).all()
    return [WorkOrderOut.model_validate(w) for w in wos]


@app.patch("/api/work-orders/{wo_id}", response_model=WorkOrderOut)
def update_work_order(
    wo_id: str,
    payload: WorkOrderUpdate,
    user: User = Depends(require_officer),
    db: Session = Depends(get_db),
):
    wo = db.query(WorkOrder).filter(WorkOrder.id == wo_id).first()
    if not wo:
        raise HTTPException(status_code=404, detail="Work order not found")

    now = datetime.now(timezone.utc)
    if payload.progress_status:
        wo.progress_status = payload.progress_status
    if payload.contractor_name:
        wo.contractor_name = payload.contractor_name
    if payload.estimated_cost is not None:
        wo.estimated_cost = payload.estimated_cost
    if payload.deadline is not None:
        wo.deadline = payload.deadline
    wo.updated_at = now

    db.add(
        AuditLog(
            report_id=wo.report_id,
            at=now,
            actor_id=user.id,
            actor_role=user.role,
            action="work_order_update",
            to_value=payload.progress_status or "details_updated",
            note=f"Work order updated by {user.name}",
        )
    )
    db.commit()
    db.refresh(wo)
    return WorkOrderOut.model_validate(wo)


# ── Analytics & Conflict Resolution ───────────────────────────────────────────
@app.get("/api/analytics/kpis", response_model=KPIsOut)
def get_kpis(
    user: User = Depends(require_officer),
    db: Session = Depends(get_db),
):
    query = db.query(Report)
    if user.role != "super_admin" and user.agency != "ALL":
        query = query.filter(Report.assigned_agency == user.agency)

    all_reports = query.all()
    now = datetime.now(timezone.utc).replace(tzinfo=None)

    def is_breached(deadline):
        if not deadline:
            return False
        d = deadline.replace(tzinfo=None) if deadline.tzinfo else deadline
        return d < now

    total = len(all_reports)
    critical = sum(1 for r in all_reports if r.final_severity == "critical")
    pending = sum(1 for r in all_reports if r.status in ("submitted", "needs_review", "conflict_review"))
    resolved = sum(1 for r in all_reports if r.status == "resolved")
    sla_breached = sum(
        1 for r in all_reports
        if r.status != "resolved" and is_breached(r.sla_deadline)
    )

    wo_query = db.query(WorkOrder).join(Report)
    if user.role != "super_admin" and user.agency != "ALL":
        wo_query = wo_query.filter(Report.assigned_agency == user.agency)
    wo_count = wo_query.count()

    return KPIsOut(
        total=total,
        critical=critical,
        pending_triage=pending,
        work_orders=wo_count,
        sla_breached=sla_breached,
        resolved=resolved,
    )


@app.get("/api/admin/conflicts", response_model=List[ReportOut])
def get_conflicts(
    user: User = Depends(require_super_admin),
    db: Session = Depends(get_db),
):
    conflicts = db.query(Report).filter(Report.status == "conflict_review").all()
    return [ReportOut.model_validate(r) for r in conflicts]


@app.post("/api/admin/conflicts/{report_id}/resolve", response_model=ReportOut)
def resolve_conflict(
    report_id: str,
    payload: ConflictResolve,
    user: User = Depends(require_super_admin),
    db: Session = Depends(get_db),
):
    report = db.query(Report).filter(Report.id == report_id).first()
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")

    now = datetime.now(timezone.utc)
    old_agency = report.assigned_agency
    report.assigned_agency = payload.assigned_agency.upper()
    report.status = "assigned"
    report.routing_reason = f"Conflict resolved by Super Admin: {payload.reason}"
    report.updated_at = now

    db.add(
        AuditLog(
            report_id=report.id,
            at=now,
            actor_id=user.id,
            actor_role=user.role,
            action="conflict_resolved",
            from_value=old_agency,
            to_value=payload.assigned_agency.upper(),
            note=payload.reason,
        )
    )
    db.commit()
    db.refresh(report)
    return ReportOut.model_validate(report)


# ─────────────────────────────────────────────────────────────────────────────
# Spine: Issue & Status History Endpoints
# ─────────────────────────────────────────────────────────────────────────────

def record_status_history(
    db: Session,
    issue: Issue,
    to_status: str,
    action: str,
    actor_id: str = "system",
    actor_role: str = "system",
    actor_name: Optional[str] = None,
    agency: Optional[str] = None,
    remarks: Optional[str] = None,
    metadata_dict: Optional[dict] = None,
) -> IssueStatusHistory:
    """
    Core state-machine status transition logger.
    Updates Issue status, handles lifecycle side effects (resolution timestamps,
    reopen counter), and records an immutable IssueStatusHistory entry.
    """
    now = datetime.now(timezone.utc)
    from_status = issue.status
    issue.status = to_status
    issue.updated_at = now

    if to_status == "resolved" and not issue.resolved_at:
        issue.resolved_at = now
        if actor_name:
            issue.resolved_by = actor_name
    elif to_status == "reopened":
        issue.reopen_count = (issue.reopen_count or 0) + 1
        if remarks:
            issue.reopen_reason = remarks

    history_entry = IssueStatusHistory(
        issue_id=issue.id,
        from_status=from_status,
        to_status=to_status,
        actor_id=actor_id,
        actor_name=actor_name,
        actor_role=actor_role,
        agency=agency or issue.assigned_agency,
        action=action,
        remarks=remarks,
        metadata_json=json.dumps(metadata_dict) if metadata_dict else None,
        created_at=now,
    )
    db.add(history_entry)

    # Mirror into AuditLog for cross-system telemetry
    db.add(
        AuditLog(
            issue_id=issue.id,
            report_id=issue.id,
            at=now,
            actor_id=actor_id,
            actor_role=actor_role,
            action=action,
            from_value=from_status,
            to_value=to_status,
            note=remarks,
        )
    )
    return history_entry


@app.get("/api/issues", response_model=IssueListOut)
def list_issues(
    status: Optional[str] = None,
    agency: Optional[str] = None,
    district: Optional[str] = None,
    ward: Optional[str] = None,
    issue_type: Optional[str] = None,
    priority: Optional[str] = None,
    q: Optional[str] = None,
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
):
    """
    Query issues across the system with filtering by status, assigned agency,
    geographic jurisdiction (district/ward), severity priority, and search.
    """
    query = db.query(Issue)
    if status:
        query = query.filter(Issue.status == status)
    if agency:
        query = query.filter(Issue.assigned_agency == agency.upper())
    if district:
        query = query.filter(Issue.district.ilike(f"%{district}%"))
    if ward:
        query = query.filter(Issue.ward.ilike(f"%{ward}%"))
    if issue_type:
        query = query.filter(Issue.issue_type.ilike(f"%{issue_type}%"))
    if priority:
        query = query.filter(Issue.priority == priority.lower())
    if q:
        search_filter = or_(
            Issue.title.ilike(f"%{q}%"),
            Issue.description.ilike(f"%{q}%"),
            Issue.road_name.ilike(f"%{q}%"),
            Issue.local_body.ilike(f"%{q}%"),
        )
        query = query.filter(search_filter)

    total = query.count()
    items = query.order_by(desc(Issue.created_at)).offset(offset).limit(limit).all()
    return IssueListOut(total=total, items=[IssueOut.model_validate(i) for i in items])


@app.get("/api/issues/{issue_id}", response_model=IssueOut)
def get_issue(issue_id: str, db: Session = Depends(get_db)):
    """
    Retrieve single issue by ID with its complete embedded status history timeline.
    """
    issue = db.query(Issue).filter(Issue.id == issue_id).first()
    if not issue:
        # Fallback check for report ID
        rep = db.query(Report).filter(Report.id == issue_id).first()
        if rep:
            return IssueOut(
                id=rep.id,
                title=rep.title,
                description=rep.description,
                issue_type=rep.issue_type,
                created_at=rep.created_at,
                updated_at=rep.updated_at,
                lat=rep.lat,
                lng=rep.lng,
                location_accuracy_m=rep.location_accuracy_m,
                location_source=rep.location_source,
                ward_id=rep.ward_id,
                district=rep.district,
                road_name=rep.road_name,
                road_owner=rep.road_owner,
                assigned_agency=rep.assigned_agency,
                priority=rep.final_severity or "medium",
                base_severity=rep.base_severity,
                final_severity=rep.final_severity,
                status=rep.status,
                image_url=rep.image_url,
                after_image_url=rep.after_image_url,
                citizen_phone=rep.citizen_phone,
                status_history=[],
                work_orders=[],
            )
        raise HTTPException(status_code=404, detail="Issue not found")
    return IssueOut.model_validate(issue)


@app.get("/api/issues/{issue_id}/history", response_model=List[IssueStatusHistoryOut])
def get_issue_history(issue_id: str, db: Session = Depends(get_db)):
    """
    Get the complete chronological status history timeline for an issue.
    """
    history = (
        db.query(IssueStatusHistory)
        .filter(IssueStatusHistory.issue_id == issue_id)
        .order_by(IssueStatusHistory.created_at.asc())
        .all()
    )
    return [IssueStatusHistoryOut.model_validate(h) for h in history]


@app.post("/api/issues", response_model=IssueOut)
def create_issue(
    payload: IssueCreate,
    user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    """
    Create an Issue directly on the spine table.
    Automatically generates initial status history entry (status='submitted').
    """
    now = datetime.now(timezone.utc)
    issue_id = f"iss-{uuid.uuid4().hex[:12]}"
    priority = payload.priority or "medium"

    issue = Issue(
        id=issue_id,
        title=payload.title,
        description=payload.description,
        category=payload.category or "Roads & Public Infrastructure",
        issue_type=payload.issue_type or "Pothole",
        lat=payload.lat,
        lng=payload.lng,
        location_accuracy_m=payload.location_accuracy_m,
        location_source=payload.location_source or "gps",
        address=payload.address,
        ward=payload.ward,
        ward_id=payload.ward_id,
        district=payload.district or "Ernakulam",
        local_body=payload.local_body,
        road_name=payload.road_name,
        road_owner=payload.road_owner,
        assigned_agency=payload.assigned_agency or "UNASSIGNED",
        priority=priority,
        base_severity=priority,
        final_severity=priority,
        status="submitted",
        image_url=payload.image_url,
        citizen_phone=payload.citizen_phone,
        reporter_id=user.id if user else payload.reporter_id,
        reporter_name=user.name if user else payload.reporter_name,
        created_at=now,
        updated_at=now,
    )
    db.add(issue)

    # Initial status transition
    record_status_history(
        db=db,
        issue=issue,
        to_status="submitted",
        action="issue_created",
        actor_id=user.id if user else (payload.reporter_id or "citizen_anon"),
        actor_name=user.name if user else (payload.reporter_name or "Citizen"),
        actor_role="citizen" if (user or payload.reporter_id) else "anonymous",
        remarks="Issue lodged via Nagar Nivaran core API intake.",
    )

    db.commit()
    db.refresh(issue)
    return IssueOut.model_validate(issue)


@app.post("/api/issues/{issue_id}/transition", response_model=IssueOut)
def transition_issue_status(
    issue_id: str,
    payload: IssueStatusTransitionRequest,
    user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    """
    Execute a status transition on an Issue with audit trail recording.
    """
    issue = db.query(Issue).filter(Issue.id == issue_id).first()
    if not issue:
        raise HTTPException(status_code=404, detail="Issue not found")

    actor_id = user.id if user else (payload.actor_id or "system")
    actor_name = user.name if user else payload.actor_name
    actor_role = user.role if user else (payload.actor_role or "officer")
    agency = (user.agency if user and user.agency else payload.agency) or issue.assigned_agency
    action = payload.action or f"transition_to_{payload.to_status}"

    record_status_history(
        db=db,
        issue=issue,
        to_status=payload.to_status,
        action=action,
        actor_id=actor_id,
        actor_name=actor_name,
        actor_role=actor_role,
        agency=agency,
        remarks=payload.remarks,
        metadata_dict=payload.metadata,
    )
    db.commit()
    db.refresh(issue)
    return IssueOut.model_validate(issue)


@app.patch("/api/issues/{issue_id}/status", response_model=IssueOut)
def patch_issue_status(
    issue_id: str,
    payload: IssueStatusTransitionRequest,
    user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    """
    Convenience PATCH endpoint for transitioning issue status.
    """
    return transition_issue_status(issue_id, payload, user, db)

