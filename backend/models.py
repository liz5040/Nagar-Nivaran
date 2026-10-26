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


class Report(Base):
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
    location_source = Column(String(32), default="manual_pin")  # gps, manual_pin
    ward_id = Column(String(64), nullable=True)
    district = Column(String(64), nullable=True)
    road_name = Column(String(256), nullable=True)
    road_owner = Column(String(64), nullable=True)
    snap_distance_m = Column(Float, nullable=True)

    # CV result
    issue_type = Column(String(64), nullable=False, default="Pothole")
    cv_confidence = Column(Float, nullable=True)
    cv_severity_score = Column(Float, nullable=True)
    cv_boxes = Column(Text, nullable=True)  # JSON formatted boxes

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
    base_severity = Column(String(32), default="medium")  # low, medium, high, critical
    final_severity = Column(String(32), default="medium")  # low, medium, high, critical
    severity_reason = Column(String(256), nullable=True)
    status = Column(String(32), default="submitted", index=True)  # submitted, verified, assigned, in_progress, resolved, reopened, needs_review, conflict_review, duplicate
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
    work_orders = relationship("WorkOrder", back_populates="report", cascade="all, delete-orphan")
    audit_logs = relationship("AuditLog", back_populates="report", cascade="all, delete-orphan")


class WorkOrder(Base):
    __tablename__ = "work_orders"

    id = Column(String(64), primary_key=True, default=gen_uuid)
    report_id = Column(String(64), ForeignKey("reports.id"), nullable=False, index=True)
    contractor_name = Column(String(128), nullable=False)
    estimated_cost = Column(Float, default=0.0)
    deadline = Column(DateTime, nullable=True)
    progress_status = Column(String(32), default="issued")  # issued, in_progress, completed, cancelled
    created_by = Column(String(128), nullable=True)
    created_at = Column(DateTime, default=utc_now)
    updated_at = Column(DateTime, default=utc_now, onupdate=utc_now)

    report = relationship("Report", back_populates="work_orders")


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id = Column(Integer, primary_key=True, autoincrement=True)
    report_id = Column(String(64), ForeignKey("reports.id"), nullable=False, index=True)
    at = Column(DateTime, default=utc_now)
    actor_id = Column(String(64), nullable=False)
    actor_role = Column(String(32), nullable=False)
    action = Column(String(64), nullable=False)
    from_value = Column(String(256), nullable=True)
    to_value = Column(String(256), nullable=True)
    note = Column(Text, nullable=True)

    report = relationship("Report", back_populates="audit_logs")


class Notification(Base):
    __tablename__ = "notifications"

    id = Column(Integer, primary_key=True, autoincrement=True)
    report_id = Column(String(64), nullable=False, index=True)
    at = Column(DateTime, default=utc_now)
    channel = Column(String(32), default="simulated")
    message = Column(Text, nullable=False)
