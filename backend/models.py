import uuid
from datetime import datetime, timezone
from sqlalchemy import Column, String, Integer, Float, Boolean, DateTime, Text, ForeignKey
from sqlalchemy.orm import relationship

try:
    from .database import Base
except ImportError:
    from database import Base

def gen_uuid() -> str:
    return str(uuid.uuid4())

def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id = Column(String(64), primary_key=True, default=gen_uuid)
    role = Column(String(32), nullable=False)  # citizen, officer, super_admin
    agency = Column(String(32), nullable=True)  # NHAI, PWD, LSGD, KSEB, KWA, DDMA, UNASSIGNED
    ward_ids = Column(Text, nullable=True)  # JSON list of wards or comma-separated
    district = Column(String(64), nullable=True)
    name = Column(String(128), nullable=False)
    email = Column(String(128), unique=True, index=True, nullable=True)
    password_hash = Column(String(256), nullable=True)
    is_demo = Column(Boolean, default=False)
    created_at = Column(DateTime, default=utc_now)


# ─────────────────────────────────────────────────────────────────────────────
# Central Spine: Issue and Status History
# ─────────────────────────────────────────────────────────────────────────────

class Issue(Base):
    """
    The central spine entity for Nagar Nivaran.
    Every civic problem (pothole, water leak, garbage dump, streetlight failure,
    broken footpath, drainage overflow) is an Issue with full spatial,
    administrative, AI classification, SLA, and lifecycle tracking.
    """
    __tablename__ = "issues"

    # Identity
    id = Column(String(64), primary_key=True, default=gen_uuid)
    title = Column(String(256), nullable=False)
    description = Column(Text, nullable=True)
    category = Column(String(64), nullable=True, default="Roads & Public Infrastructure")
    issue_type = Column(String(64), nullable=False, default="Pothole")
    created_at = Column(DateTime, default=utc_now, index=True)
    updated_at = Column(DateTime, default=utc_now, onupdate=utc_now)

    # Reporter / Citizen
    reporter_id = Column(String(64), nullable=True, index=True)
    reporter_name = Column(String(128), nullable=True)
    reporter_phone = Column(String(32), nullable=True, index=True)
    citizen_phone = Column(String(32), nullable=True, index=True)

    # Location & Administrative Jurisdiction (GIS)
    lat = Column(Float, nullable=True)
    lng = Column(Float, nullable=True)
    location_accuracy_m = Column(Float, nullable=True)
    location_source = Column(String(32), default="gps")  # gps, photo_exif, manual_pin, map_pin_drag
    address = Column(Text, nullable=True)
    ward = Column(String(64), nullable=True)
    ward_id = Column(String(64), nullable=True)
    district = Column(String(64), nullable=True, index=True)
    local_body = Column(String(128), nullable=True)
    road_name = Column(String(256), nullable=True)
    road_owner = Column(String(64), nullable=True)
    snap_distance_m = Column(Float, nullable=True)
    is_high_risk_zone = Column(Boolean, default=False)
    nearest_poi = Column(Text, nullable=True)

    # AI Engine Outputs (CV & RAG)
    cv_confidence = Column(Float, nullable=True)
    cv_severity_score = Column(Float, nullable=True)
    cv_boxes = Column(Text, nullable=True)  # JSON bounding boxes
    rag_mandate_agency = Column(String(64), nullable=True)
    legal_basis = Column(Text, nullable=True)
    legal_source = Column(String(256), nullable=True)
    sla_days = Column(Integer, nullable=True)
    sla_deadline = Column(DateTime, nullable=True)
    rag_confidence = Column(Float, nullable=True)
    engine_versions = Column(Text, nullable=True)

    # Agency Assignment & Lifecycle State
    assigned_agency = Column(String(64), default="UNASSIGNED", index=True)
    assigned_officer_id = Column(String(64), nullable=True)
    assigned_officer_name = Column(String(128), nullable=True)
    routing_reason = Column(String(256), nullable=True)
    priority = Column(String(32), default="medium")  # low, medium, high, critical
    base_severity = Column(String(32), default="medium")
    final_severity = Column(String(32), default="medium")
    severity_reason = Column(String(256), nullable=True)

    # Status State Machine:
    # submitted -> verified -> assigned -> in_progress -> resolved -> citizen_confirmed (or reopened) -> closed
    status = Column(String(32), default="submitted", index=True)
    duplicate_of = Column(String(64), nullable=True)
    reopen_count = Column(Integer, default=0)
    reopen_reason = Column(Text, nullable=True)

    # Media & Repair Verification
    image_url = Column(String(512), nullable=True)
    after_image_url = Column(String(512), nullable=True)
    after_lat = Column(Float, nullable=True)
    after_lng = Column(Float, nullable=True)
    repair_likelihood = Column(Float, nullable=True)
    cv_repair_verified = Column(Boolean, default=False)
    resolved_by = Column(String(128), nullable=True)
    resolved_at = Column(DateTime, nullable=True)
    citizen_confirmed = Column(Boolean, default=False)
    citizen_rating = Column(Integer, nullable=True)
    citizen_feedback = Column(Text, nullable=True)

    # Relationships
    status_history = relationship(
        "IssueStatusHistory",
        back_populates="issue",
        cascade="all, delete-orphan",
        order_by="IssueStatusHistory.created_at.asc()",
    )
    work_orders = relationship(
        "WorkOrder",
        back_populates="issue",
        cascade="all, delete-orphan",
        foreign_keys="WorkOrder.issue_id",
    )
    audit_logs = relationship(
        "AuditLog",
        back_populates="issue",
        cascade="all, delete-orphan",
        foreign_keys="AuditLog.issue_id",
    )


class IssueStatusHistory(Base):
    """
    Status history log for an Issue.
    Every status change (submitted, verified, assigned, in_progress,
    resolved, reopened, citizen_confirmed, closed, rejected) appends an immutable
    audit trail entry with actor details, action taken, remarks, and metadata.
    """
    __tablename__ = "issue_status_history"

    id = Column(Integer, primary_key=True, autoincrement=True)
    issue_id = Column(String(64), ForeignKey("issues.id"), nullable=False, index=True)
    from_status = Column(String(32), nullable=True)  # None upon issue intake
    to_status = Column(String(32), nullable=False)
    actor_id = Column(String(64), nullable=False, default="system")
    actor_name = Column(String(128), nullable=True)
    actor_role = Column(String(32), nullable=False, default="system")  # citizen, officer, system, ai_engine, contractor, super_admin
    agency = Column(String(32), nullable=True)  # PWD, LSGD, KWA, KSEB, NHAI
    action = Column(String(64), nullable=False)  # created, triaged, assigned, work_order_issued, in_progress, resolved, cv_verified, citizen_confirmed, reopened, closed, rejected
    remarks = Column(Text, nullable=True)
    metadata_json = Column(Text, nullable=True)  # Optional JSON payload with transition telemetry
    created_at = Column(DateTime, default=utc_now, index=True)

    issue = relationship("Issue", back_populates="status_history")


# ─────────────────────────────────────────────────────────────────────────────
# Compatibility: Existing Report Model
# ─────────────────────────────────────────────────────────────────────────────

class Report(Base):
    """
    Legacy report table mapping for existing client endpoints.
    Shares identical fields with Issue for unified cross-compatibility.
    """
    __tablename__ = "reports"

    # Identity
    id = Column(String(64), primary_key=True, default=gen_uuid)
    created_at = Column(DateTime, default=utc_now, index=True)
    updated_at = Column(DateTime, default=utc_now, onupdate=utc_now)
    reporter_id = Column(String(64), nullable=True)
    title = Column(String(256), nullable=False)
    description = Column(Text, nullable=True)

    # Location
    lat = Column(Float, nullable=True)
    lng = Column(Float, nullable=True)
    location_accuracy_m = Column(Float, nullable=True)
    location_source = Column(String(32), default="manual_pin")
    ward_id = Column(String(64), nullable=True)
    district = Column(String(64), nullable=True)
    road_name = Column(String(256), nullable=True)
    road_owner = Column(String(64), nullable=True)
    snap_distance_m = Column(Float, nullable=True)

    # CV result
    issue_type = Column(String(64), nullable=False, default="Pothole")
    cv_confidence = Column(Float, nullable=True)
    cv_severity_score = Column(Float, nullable=True)
    cv_boxes = Column(Text, nullable=True)

    # RAG result
    rag_mandate_agency = Column(String(64), nullable=True)
    legal_basis = Column(Text, nullable=True)
    legal_source = Column(String(256), nullable=True)
    sla_days = Column(Integer, nullable=True)
    sla_deadline = Column(DateTime, nullable=True)
    rag_confidence = Column(Float, nullable=True)

    # Decision
    assigned_agency = Column(String(64), default="UNASSIGNED", index=True)
    routing_reason = Column(String(128), nullable=True)
    base_severity = Column(String(32), default="medium")
    final_severity = Column(String(32), default="medium")
    severity_reason = Column(String(256), nullable=True)
    status = Column(String(32), default="submitted", index=True)
    duplicate_of = Column(String(64), nullable=True)

    # Media
    image_url = Column(String(512), nullable=True)
    after_image_url = Column(String(512), nullable=True)
    after_lat = Column(Float, nullable=True)
    after_lng = Column(Float, nullable=True)

    # Repair verification
    repair_likelihood = Column(Float, nullable=True)
    resolved_by = Column(String(128), nullable=True)
    resolved_at = Column(DateTime, nullable=True)

    # Citizen
    citizen_phone = Column(String(32), nullable=True, index=True)

    # Metadata
    engine_versions = Column(Text, nullable=True)

    # Relationships
    work_orders = relationship("WorkOrder", back_populates="report", cascade="all, delete-orphan", foreign_keys="WorkOrder.report_id")
    audit_logs = relationship("AuditLog", back_populates="report", cascade="all, delete-orphan", foreign_keys="AuditLog.report_id")


class WorkOrder(Base):
    __tablename__ = "work_orders"

    id = Column(String(64), primary_key=True, default=gen_uuid)
    report_id = Column(String(64), ForeignKey("reports.id"), nullable=True, index=True)
    issue_id = Column(String(64), ForeignKey("issues.id"), nullable=True, index=True)
    contractor_name = Column(String(128), nullable=False)
    estimated_cost = Column(Float, default=0.0)
    deadline = Column(DateTime, nullable=True)
    progress_status = Column(String(32), default="issued")  # issued, in_progress, completed, cancelled
    created_by = Column(String(128), nullable=True)
    created_at = Column(DateTime, default=utc_now)
    updated_at = Column(DateTime, default=utc_now, onupdate=utc_now)

    report = relationship("Report", back_populates="work_orders", foreign_keys=[report_id])
    issue = relationship("Issue", back_populates="work_orders", foreign_keys=[issue_id])


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id = Column(Integer, primary_key=True, autoincrement=True)
    report_id = Column(String(64), ForeignKey("reports.id"), nullable=True, index=True)
    issue_id = Column(String(64), ForeignKey("issues.id"), nullable=True, index=True)
    at = Column(DateTime, default=utc_now)
    actor_id = Column(String(64), nullable=False)
    actor_role = Column(String(32), nullable=False)
    action = Column(String(64), nullable=False)
    from_value = Column(String(256), nullable=True)
    to_value = Column(String(256), nullable=True)
    note = Column(Text, nullable=True)

    report = relationship("Report", back_populates="audit_logs", foreign_keys=[report_id])
    issue = relationship("Issue", back_populates="audit_logs", foreign_keys=[issue_id])


class Notification(Base):
    __tablename__ = "notifications"

    id = Column(Integer, primary_key=True, autoincrement=True)
    report_id = Column(String(64), nullable=True, index=True)
    issue_id = Column(String(64), nullable=True, index=True)
    at = Column(DateTime, default=utc_now)
    channel = Column(String(32), default="simulated")
    message = Column(Text, nullable=False)
