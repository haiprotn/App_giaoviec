import uuid
from datetime import datetime, timezone
from sqlalchemy import (
    Column, String, Boolean, Enum, Text,
    Numeric, Integer, DateTime, Date, Time,
    ForeignKey, func
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship

from app.core.database import Base


def utcnow():
    return datetime.now(timezone.utc)


# ─── USERS ────────────────────────────────────────────────────────────────────
class User(Base):
    __tablename__ = "users"

    id            = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    full_name     = Column(String(200), nullable=False)
    phone         = Column(String(20), unique=True, nullable=False)
    email         = Column(String(200), unique=True, nullable=True)
    password_hash = Column(Text, nullable=False)
    role          = Column(Enum("admin", "manager", "staff", name="user_role"), default="staff")
    is_active     = Column(Boolean, default=True)
    created_at    = Column(DateTime(timezone=True), default=utcnow)

    worker    = relationship("Worker", back_populates="user", uselist=False)
    projects  = relationship("Project", back_populates="created_by_user")


# ─── WORKERS ──────────────────────────────────────────────────────────────────
class Worker(Base):
    __tablename__ = "workers"

    id           = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id      = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=True)
    code         = Column(String(20), unique=True, nullable=False)   # NV-001
    full_name    = Column(String(200), nullable=False)
    phone        = Column(String(20), unique=True, nullable=False)
    id_card      = Column(String(20), nullable=True)
    worker_type  = Column(
        Enum("fulltime", "parttime", "contractor", name="worker_type"),
        default="fulltime"
    )
    daily_rate   = Column(Numeric(12, 0), default=0)                 # VND/ngày
    bank_account = Column(String(50), nullable=True)
    bank_name    = Column(String(100), nullable=True)
    is_active    = Column(Boolean, default=True)
    created_at   = Column(DateTime(timezone=True), default=utcnow)

    user        = relationship("User", back_populates="worker")
    attendances = relationship("Attendance", back_populates="worker")
    tasks       = relationship("Task", back_populates="assigned_worker")
    payrolls    = relationship("Payroll", back_populates="worker")


# ─── PROJECTS ─────────────────────────────────────────────────────────────────
class Project(Base):
    __tablename__ = "projects"

    id               = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    created_by       = Column(UUID(as_uuid=True), ForeignKey("users.id"))
    customer_id      = Column(UUID(as_uuid=True), ForeignKey("customers.id"), nullable=True)
    category_id      = Column(UUID(as_uuid=True), ForeignKey("project_categories.id"), nullable=True)
    code             = Column(String(30), unique=True, nullable=False)
    name             = Column(String(300), nullable=False)
    job_type         = Column(
        Enum("construction", "service", name="job_type"),
        default="construction", nullable=False
    )
    service_category = Column(
        Enum("camera", "network", "electrical", "plumbing", "ac", "other",
             name="service_category"),
        nullable=True
    )
    address          = Column(Text, nullable=True)
    client_name      = Column(String(200), nullable=True)
    client_phone     = Column(String(20), nullable=True)
    contract_value   = Column(Numeric(15, 0), default=0)
    budget_labor     = Column(Numeric(15, 0), default=0)
    budget_material  = Column(Numeric(15, 0), default=0)
    budget_other     = Column(Numeric(15, 0), default=0)
    status           = Column(
        Enum("planning", "active", "done", "cancelled", name="project_status"),
        default="planning"
    )
    start_date       = Column(Date, nullable=True)
    end_date         = Column(Date, nullable=True)
    notes            = Column(Text, nullable=True)
    created_at       = Column(DateTime(timezone=True), default=utcnow)
    updated_at       = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)

    created_by_user  = relationship("User", back_populates="projects")
    customer         = relationship("Customer", back_populates="projects")
    category         = relationship("ProjectCategory", back_populates="projects")
    tasks            = relationship("Task", back_populates="project")
    attendances      = relationship("Attendance", back_populates="project")
    stock_movements  = relationship("StockMovement", back_populates="project")
    payrolls         = relationship("Payroll", back_populates="project")
    extra_costs      = relationship("ExtraCost", back_populates="project")
    invoices         = relationship("Invoice", back_populates="project")
