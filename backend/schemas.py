from datetime import datetime
from typing import Optional, List, Any
from pydantic import BaseModel, Field

# ── Auth & Users ──────────────────────────────────────────────
class LoginRequest(BaseModel):
    email: str
    password: str

class UserOut(BaseModel):
    id: str
    role: str
    agency: Optional[str] = None
    ward_ids: Optional[str] = None
    district: Optional[str] = None
    name: str
    email: Optional[str] = None
    is_demo: bool = False

    class Config:
        from_attributes = True

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut

class CitizenOtpRequest(BaseModel):
    phone: str

class CitizenOtpVerify(BaseModel):
    phone: str
    otp: str

# ── Audit Log ────────────────────────────────────────────────
class AuditLogOut(BaseModel):
    id: int
    report_id: str
    at: datetime
    actor_id: str
    actor_role: str
    action: str
    from_value: Optional[str] = None
    to_value: Optional[str] = None
    note: Optional[str] = None

    class Config:
        from_attributes = True

# ── Work Orders ──────────────────────────────────────────────
class WorkOrderCreate(BaseModel):
    report_id: str
    contractor_name: str
    estimated_cost: float = 0.0
    deadline: Optional[datetime] = None

class WorkOrderUpdate(BaseModel):
    progress_status: Optional[str] = None
    contractor_name: Optional[str] = None
    estimated_cost: Optional[float] = None
    deadline: Optional[datetime] = None

class WorkOrderOut(BaseModel):
    id: str
    report_id: str
    contractor_name: str
    estimated_cost: float
    deadline: Optional[datetime] = None
    progress_status: str
    created_by: Optional[str] = None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True

# ── Reports ──────────────────────────────────────────────────
class ReportOut(BaseModel):
    id: str
    created_at: datetime
    updated_at: datetime
    reporter_id: Optional[str] = None
    title: str
    description: Optional[str] = None

    lat: Optional[float] = None
    lng: Optional[float] = None
    location_accuracy_m: Optional[float] = None
    location_source: Optional[str] = None
    ward_id: Optional[str] = None
    district: Optional[str] = None
    road_name: Optional[str] = None
    road_owner: Optional[str] = None
    snap_distance_m: Optional[float] = None

    issue_type: str
    cv_confidence: Optional[float] = None
    cv_severity_score: Optional[float] = None
    cv_boxes: Optional[str] = None

    rag_mandate_agency: Optional[str] = None
    legal_basis: Optional[str] = None
    legal_source: Optional[str] = None
    sla_days: Optional[int] = None
    sla_deadline: Optional[datetime] = None
    rag_confidence: Optional[float] = None

    assigned_agency: str
    routing_reason: Optional[str] = None
    base_severity: str
    final_severity: str
    severity_reason: Optional[str] = None
    status: str
    duplicate_of: Optional[str] = None

    image_url: Optional[str] = None
    after_image_url: Optional[str] = None
    after_lat: Optional[float] = None
    after_lng: Optional[float] = None
    repair_likelihood: Optional[float] = None
    resolved_by: Optional[str] = None
    resolved_at: Optional[datetime] = None
    citizen_phone: Optional[str] = None
    engine_versions: Optional[str] = None

    audit_logs: List[AuditLogOut] = []
    work_orders: List[WorkOrderOut] = []

    class Config:
        from_attributes = True

class ReportUpdate(BaseModel):
    status: Optional[str] = None
    final_severity: Optional[str] = None
    assigned_agency: Optional[str] = None
    note: Optional[str] = None

class ReportReassign(BaseModel):
    assigned_agency: str
    reason: str

class ReportResolve(BaseModel):
    note: Optional[str] = None

class ReportReopen(BaseModel):
    reason: str

class ConflictResolve(BaseModel):
    assigned_agency: str
    reason: str

# ── Analytics ────────────────────────────────────────────────
class KPIsOut(BaseModel):
    total: int
    critical: int
    pending_triage: int
    work_orders: int
    sla_breached: int
    resolved: int


# ── Issue Spine & Status History ─────────────────────────────
class IssueStatusHistoryOut(BaseModel):
    id: int
    issue_id: str
    from_status: Optional[str] = None
    to_status: str
    actor_id: str
    actor_name: Optional[str] = None
    actor_role: str
    agency: Optional[str] = None
    action: str
    remarks: Optional[str] = None
    metadata_json: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True


class IssueStatusTransitionRequest(BaseModel):
    to_status: str
    actor_id: Optional[str] = "system"
    actor_name: Optional[str] = None
    actor_role: Optional[str] = "officer"
    agency: Optional[str] = None
    action: Optional[str] = None
    remarks: Optional[str] = None
    metadata: Optional[dict] = None


class IssueCreate(BaseModel):
    title: str
    description: Optional[str] = None
    category: Optional[str] = "Roads & Public Infrastructure"
    issue_type: str = "Pothole"
    lat: Optional[float] = None
    lng: Optional[float] = None
    location_accuracy_m: Optional[float] = None
    location_source: Optional[str] = "gps"
    address: Optional[str] = None
    ward: Optional[str] = None
    ward_id: Optional[str] = None
    district: Optional[str] = None
    local_body: Optional[str] = None
    road_name: Optional[str] = None
    road_owner: Optional[str] = None
    assigned_agency: Optional[str] = "UNASSIGNED"
    priority: Optional[str] = "medium"
    image_url: Optional[str] = None
    citizen_phone: Optional[str] = None
    reporter_id: Optional[str] = None
    reporter_name: Optional[str] = None


class IssueOut(BaseModel):
    id: str
    title: str
    description: Optional[str] = None
    category: Optional[str] = None
    issue_type: str
    created_at: datetime
    updated_at: datetime

    reporter_id: Optional[str] = None
    reporter_name: Optional[str] = None
    reporter_phone: Optional[str] = None
    citizen_phone: Optional[str] = None

    lat: Optional[float] = None
    lng: Optional[float] = None
    location_accuracy_m: Optional[float] = None
    location_source: Optional[str] = None
    address: Optional[str] = None
    ward: Optional[str] = None
    ward_id: Optional[str] = None
    district: Optional[str] = None
    local_body: Optional[str] = None
    road_name: Optional[str] = None
    road_owner: Optional[str] = None
    snap_distance_m: Optional[float] = None
    is_high_risk_zone: bool = False
    nearest_poi: Optional[str] = None

    cv_confidence: Optional[float] = None
    cv_severity_score: Optional[float] = None
    cv_boxes: Optional[str] = None
    rag_mandate_agency: Optional[str] = None
    legal_basis: Optional[str] = None
    legal_source: Optional[str] = None
    sla_days: Optional[int] = None
    sla_deadline: Optional[datetime] = None
    rag_confidence: Optional[float] = None
    engine_versions: Optional[str] = None

    assigned_agency: str
    assigned_officer_id: Optional[str] = None
    assigned_officer_name: Optional[str] = None
    routing_reason: Optional[str] = None
    priority: str
    base_severity: str
    final_severity: str
    severity_reason: Optional[str] = None

    status: str
    duplicate_of: Optional[str] = None
    reopen_count: int = 0
    reopen_reason: Optional[str] = None

    image_url: Optional[str] = None
    after_image_url: Optional[str] = None
    after_lat: Optional[float] = None
    after_lng: Optional[float] = None
    repair_likelihood: Optional[float] = None
    cv_repair_verified: bool = False
    resolved_by: Optional[str] = None
    resolved_at: Optional[datetime] = None
    citizen_confirmed: bool = False
    citizen_rating: Optional[int] = None
    citizen_feedback: Optional[str] = None

    status_history: List[IssueStatusHistoryOut] = []
    work_orders: List[WorkOrderOut] = []

    class Config:
        from_attributes = True


class IssueListOut(BaseModel):
    total: int
    items: List[IssueOut]

