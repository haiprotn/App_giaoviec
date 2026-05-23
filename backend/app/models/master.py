import uuid
from datetime import datetime, timezone
from sqlalchemy import Column, String, Boolean, Text, DateTime, ForeignKey
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship

from app.core.database import Base


def utcnow():
    return datetime.now(timezone.utc)


# ─── CUSTOMERS ────────────────────────────────────────────────────────────────
class Customer(Base):
    __tablename__ = "customers"

    id          = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    code        = Column(String(20), unique=True, nullable=False)   # KH-001
    full_name   = Column(String(200), nullable=False)
    phone       = Column(String(20), unique=True, nullable=True)
    email       = Column(String(200), nullable=True)
    address     = Column(Text, nullable=True)
    tax_code    = Column(String(20), nullable=True)                 # Mã số thuế
    notes       = Column(Text, nullable=True)
    is_active   = Column(Boolean, default=True)
    created_at  = Column(DateTime(timezone=True), default=utcnow)

    projects = relationship("Project", back_populates="customer")


# ─── PROJECT CATEGORIES ───────────────────────────────────────────────────────
class ProjectCategory(Base):
    __tablename__ = "project_categories"

    id          = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name        = Column(String(100), nullable=False)
    job_type    = Column(String(20), nullable=False)   # "construction" | "service"
    color       = Column(String(20), default="#3b82f6")
    description = Column(Text, nullable=True)
    is_active   = Column(Boolean, default=True)
    created_at  = Column(DateTime(timezone=True), default=utcnow)

    projects = relationship("Project", back_populates="category")
