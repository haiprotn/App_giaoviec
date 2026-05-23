import uuid
from datetime import datetime, timezone
from sqlalchemy import (
    Column, String, Boolean, Enum, Text,
    Numeric, Integer, DateTime, Date, Time,
    ForeignKey
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship

from app.core.database import Base


def utcnow():
    return datetime.now(timezone.utc)


# ─── TASKS ────────────────────────────────────────────────────────────────────
class Task(Base):
    __tablename__ = "tasks"

    id           = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    project_id   = Column(UUID(as_uuid=True), ForeignKey("projects.id"), nullable=False)
    assigned_to  = Column(UUID(as_uuid=True), ForeignKey("workers.id"), nullable=True)
    created_by   = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    title        = Column(String(300), nullable=False)
    description  = Column(Text, nullable=True)
    status       = Column(
        Enum("pending", "in_progress", "done", "cancelled", name="task_status"),
        default="pending"
    )
    priority     = Column(
        Enum("low", "normal", "high", name="task_priority"),
        default="normal"
    )
    worker_count = Column(Integer, default=1)
    due_date     = Column(Date, nullable=True)
    notes        = Column(Text, nullable=True)
    created_at   = Column(DateTime(timezone=True), default=utcnow)
    updated_at   = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)

    project         = relationship("Project", back_populates="tasks")
    assigned_worker = relationship("Worker", back_populates="tasks")
    attendances     = relationship("Attendance", back_populates="task")
    assignees       = relationship("TaskAssignee", back_populates="task", cascade="all, delete-orphan")
    comments        = relationship("TaskComment", back_populates="task", cascade="all, delete-orphan", order_by="TaskComment.created_at")


# ─── ATTENDANCE ───────────────────────────────────────────────────────────────
class Attendance(Base):
    __tablename__ = "attendance"

    id             = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    worker_id      = Column(UUID(as_uuid=True), ForeignKey("workers.id"), nullable=False)
    project_id     = Column(UUID(as_uuid=True), ForeignKey("projects.id"), nullable=False)
    task_id        = Column(UUID(as_uuid=True), ForeignKey("tasks.id"), nullable=True)
    work_date      = Column(Date, nullable=False)
    shift          = Column(
        Enum("full", "half", "overtime", name="attendance_shift"),
        default="full"
    )
    hours          = Column(Numeric(4, 1), default=8.0)
    checkin_time   = Column(Time, nullable=True)
    checkin_lat    = Column(Numeric(10, 7), nullable=True)
    checkin_lng    = Column(Numeric(10, 7), nullable=True)
    checkin_photo  = Column(String(500), nullable=True)
    checkout_time  = Column(Time, nullable=True)
    checkout_lat   = Column(Numeric(10, 7), nullable=True)
    checkout_lng   = Column(Numeric(10, 7), nullable=True)
    checkout_photo = Column(String(500), nullable=True)
    status         = Column(
        Enum("present", "absent", "leave", name="attendance_status"),
        default="present"
    )
    note           = Column(Text, nullable=True)
    approved_by    = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=True)
    approved_at    = Column(DateTime(timezone=True), nullable=True)
    created_at     = Column(DateTime(timezone=True), default=utcnow)

    worker  = relationship("Worker", back_populates="attendances")
    project = relationship("Project", back_populates="attendances")
    task    = relationship("Task", back_populates="attendances")


# ─── MATERIALS ────────────────────────────────────────────────────────────────
class Material(Base):
    __tablename__ = "materials"

    id          = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    code        = Column(String(30), unique=True, nullable=False)   # VT-001
    name        = Column(String(300), nullable=False)
    unit        = Column(String(20), nullable=False)                # bao, cây, m3, kg
    category    = Column(String(100), nullable=True)                # xi măng, sắt, cát...
    unit_price  = Column(Numeric(12, 0), default=0)
    stock_qty   = Column(Numeric(12, 2), default=0)                 # Tồn kho hiện tại
    min_stock   = Column(Numeric(12, 2), default=0)                 # Cảnh báo tồn thấp
    is_active   = Column(Boolean, default=True)
    created_at  = Column(DateTime(timezone=True), default=utcnow)

    movements = relationship("StockMovement", back_populates="material")


# ─── STOCK MOVEMENTS ──────────────────────────────────────────────────────────
class StockMovement(Base):
    __tablename__ = "stock_movements"

    id          = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    material_id = Column(UUID(as_uuid=True), ForeignKey("materials.id"), nullable=False)
    project_id  = Column(UUID(as_uuid=True), ForeignKey("projects.id"), nullable=False)
    task_id     = Column(UUID(as_uuid=True), ForeignKey("tasks.id"), nullable=True)
    created_by  = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    move_type   = Column(
        Enum("in", "out", "adjust", name="move_type"),
        nullable=False
    )
    qty         = Column(Numeric(12, 2), nullable=False)
    unit_price  = Column(Numeric(12, 0), default=0)
    total_price = Column(Numeric(15, 0), default=0)   # qty × unit_price
    supplier    = Column(String(200), nullable=True)
    receipt_no  = Column(String(100), nullable=True)
    status      = Column(
        Enum("pending", "approved", "rejected", name="movement_status"),
        default="pending"
    )
    approved_by = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=True)
    approved_at = Column(DateTime(timezone=True), nullable=True)
    moved_date  = Column(Date, nullable=False)
    note        = Column(Text, nullable=True)
    created_at  = Column(DateTime(timezone=True), default=utcnow)

    material = relationship("Material", back_populates="movements")
    project  = relationship("Project", back_populates="stock_movements")


# ─── PAYROLL ──────────────────────────────────────────────────────────────────
class Payroll(Base):
    __tablename__ = "payroll"

    id           = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    worker_id    = Column(UUID(as_uuid=True), ForeignKey("workers.id"), nullable=False)
    project_id   = Column(UUID(as_uuid=True), ForeignKey("projects.id"), nullable=False)
    month        = Column(Integer, nullable=False)
    year         = Column(Integer, nullable=False)
    total_days   = Column(Numeric(5, 1), default=0)       # Tổng công
    daily_rate   = Column(Numeric(12, 0), default=0)
    gross_salary = Column(Numeric(15, 0), default=0)      # Lương gộp
    advance_paid = Column(Numeric(15, 0), default=0)      # Đã ứng
    net_salary   = Column(Numeric(15, 0), default=0)      # Còn lại
    status       = Column(
        Enum("draft", "confirmed", "paid", name="payroll_status"),
        default="draft"
    )
    paid_by      = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=True)
    paid_at      = Column(DateTime(timezone=True), nullable=True)
    note         = Column(Text, nullable=True)
    created_at   = Column(DateTime(timezone=True), default=utcnow)

    worker  = relationship("Worker", back_populates="payrolls")
    project = relationship("Project", back_populates="payrolls")


# ─── EXTRA COSTS ──────────────────────────────────────────────────────────────
class ExtraCost(Base):
    __tablename__ = "extra_costs"

    id           = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    project_id   = Column(UUID(as_uuid=True), ForeignKey("projects.id"), nullable=False)
    created_by   = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    title        = Column(String(300), nullable=False)
    category     = Column(
        Enum("machine", "subcontract", "transport", "food", "tool", "other",
             name="extra_cost_category"),
        default="other"
    )
    amount       = Column(Numeric(15, 0), nullable=False)
    cost_date    = Column(Date, nullable=False)
    receipt_photo = Column(String(500), nullable=True)
    status       = Column(
        Enum("pending", "approved", "rejected", name="extra_cost_status"),
        default="pending"
    )
    approved_by  = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=True)
    approved_at  = Column(DateTime(timezone=True), nullable=True)
    note         = Column(Text, nullable=True)
    created_at   = Column(DateTime(timezone=True), default=utcnow)

    project = relationship("Project", back_populates="extra_costs")


# ─── INVOICES ─────────────────────────────────────────────────────────────────
class Invoice(Base):
    __tablename__ = "invoices"

    id             = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    project_id     = Column(UUID(as_uuid=True), ForeignKey("projects.id"), nullable=False)
    created_by     = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    invoice_no     = Column(String(50), unique=True, nullable=False)
    client_name    = Column(String(200), nullable=False)
    payment_round  = Column(Integer, default=1)    # Đợt 1, 2, 3...
    amount         = Column(Numeric(15, 0), nullable=False)
    vat_rate       = Column(Numeric(5, 2), default=10.0)
    vat_amount     = Column(Numeric(15, 0), default=0)
    total_amount   = Column(Numeric(15, 0), nullable=False)
    status         = Column(
        Enum("draft", "sent", "paid", "overdue", name="invoice_status"),
        default="draft"
    )
    issued_date    = Column(Date, nullable=False)
    due_date       = Column(Date, nullable=True)
    note           = Column(Text, nullable=True)
    created_at     = Column(DateTime(timezone=True), default=utcnow)

    project  = relationship("Project", back_populates="invoices")
    payments = relationship("Payment", back_populates="invoice")


# ─── PAYMENTS ─────────────────────────────────────────────────────────────────
class Payment(Base):
    __tablename__ = "payments"

    id           = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    invoice_id   = Column(UUID(as_uuid=True), ForeignKey("invoices.id"), nullable=False)
    project_id   = Column(UUID(as_uuid=True), ForeignKey("projects.id"), nullable=False)
    amount       = Column(Numeric(15, 0), nullable=False)
    method       = Column(
        Enum("cash", "bank", "momo", name="payment_method"),
        default="cash"
    )
    payment_date = Column(Date, nullable=False)
    ref_no       = Column(String(100), nullable=True)
    note         = Column(Text, nullable=True)
    recorded_by  = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    created_at   = Column(DateTime(timezone=True), default=utcnow)

    invoice = relationship("Invoice", back_populates="payments")


# ─── TASK ASSIGNEES ───────────────────────────────────────────────────────────
class TaskAssignee(Base):
    __tablename__ = "task_assignees"

    id         = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    task_id    = Column(UUID(as_uuid=True), ForeignKey("tasks.id", ondelete="CASCADE"), nullable=False)
    worker_id  = Column(UUID(as_uuid=True), ForeignKey("workers.id"), nullable=False)
    role       = Column(Enum("leader", "member", name="assignee_role"), default="member")
    created_at = Column(DateTime(timezone=True), default=utcnow)

    task   = relationship("Task", back_populates="assignees")
    worker = relationship("Worker")


# ─── TASK COMMENTS ────────────────────────────────────────────────────────────
class TaskComment(Base):
    __tablename__ = "task_comments"

    id         = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    task_id    = Column(UUID(as_uuid=True), ForeignKey("tasks.id", ondelete="CASCADE"), nullable=False)
    user_id    = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    content    = Column(Text, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow)

    task = relationship("Task", back_populates="comments")
    user = relationship("User")
