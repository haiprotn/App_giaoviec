from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime, date, time
from decimal import Decimal
from uuid import UUID
from enum import Enum


# ─── ENUMS ────────────────────────────────────────────────────────────────────
class UserRole(str, Enum):
    admin   = "admin"
    manager = "manager"
    staff   = "staff"

class WorkerType(str, Enum):
    fulltime   = "fulltime"
    parttime   = "parttime"
    contractor = "contractor"

class ProjectStatus(str, Enum):
    planning  = "planning"
    active    = "active"
    done      = "done"
    cancelled = "cancelled"

class TaskStatus(str, Enum):
    pending     = "pending"
    in_progress = "in_progress"
    done        = "done"
    cancelled   = "cancelled"

class AttendanceShift(str, Enum):
    full     = "full"
    half     = "half"
    overtime = "overtime"

class AttendanceStatus(str, Enum):
    present = "present"
    absent  = "absent"
    leave   = "leave"

class MoveType(str, Enum):
    in_     = "in"
    out     = "out"
    adjust  = "adjust"

class ApprovalStatus(str, Enum):
    pending  = "pending"
    approved = "approved"
    rejected = "rejected"

class ExtraCostCategory(str, Enum):
    machine     = "machine"
    subcontract = "subcontract"
    transport   = "transport"
    food        = "food"
    tool        = "tool"
    other       = "other"


# ─── AUTH ─────────────────────────────────────────────────────────────────────
class LoginRequest(BaseModel):
    phone:    str
    password: str

class TokenResponse(BaseModel):
    access_token:  str
    refresh_token: str
    token_type:    str = "bearer"

class RefreshRequest(BaseModel):
    refresh_token: str


# ─── USER ─────────────────────────────────────────────────────────────────────
class UserCreate(BaseModel):
    full_name: str
    phone:     str
    email:     Optional[str] = None
    password:  str
    role:      UserRole = UserRole.staff

class UserOut(BaseModel):
    id:         UUID
    full_name:  str
    phone:      str
    email:      Optional[str]
    role:       UserRole
    is_active:  bool
    created_at: datetime
    model_config = {"from_attributes": True}


# ─── CUSTOMER ─────────────────────────────────────────────────────────────────
class CustomerCreate(BaseModel):
    full_name: str
    phone:     Optional[str] = None
    email:     Optional[str] = None
    address:   Optional[str] = None
    tax_code:  Optional[str] = None
    notes:     Optional[str] = None

class CustomerUpdate(BaseModel):
    full_name: Optional[str] = None
    phone:     Optional[str] = None
    email:     Optional[str] = None
    address:   Optional[str] = None
    tax_code:  Optional[str] = None
    notes:     Optional[str] = None
    is_active: Optional[bool] = None

class CustomerOut(BaseModel):
    id:        UUID
    code:      str
    full_name: str
    phone:     Optional[str]
    email:     Optional[str]
    address:   Optional[str]
    tax_code:  Optional[str]
    notes:     Optional[str]
    is_active: bool
    created_at: datetime
    model_config = {"from_attributes": True}


# ─── PROJECT CATEGORY ─────────────────────────────────────────────────────────
class ProjectCategoryCreate(BaseModel):
    name:        str
    job_type:    str   # "construction" | "service"
    color:       str = "#3b82f6"
    description: Optional[str] = None

class ProjectCategoryOut(BaseModel):
    id:          UUID
    name:        str
    job_type:    str
    color:       str
    description: Optional[str]
    is_active:   bool
    model_config = {"from_attributes": True}


# ─── WORKER ───────────────────────────────────────────────────────────────────
class WorkerCreate(BaseModel):
    full_name:   str
    phone:       str
    id_card:     Optional[str] = None
    worker_type: WorkerType = WorkerType.fulltime
    daily_rate:  Decimal = Decimal("400000")
    bank_account: Optional[str] = None
    bank_name:   Optional[str] = None

class WorkerUpdate(BaseModel):
    full_name:    Optional[str] = None
    phone:        Optional[str] = None
    id_card:      Optional[str] = None
    worker_type:  Optional[WorkerType] = None
    daily_rate:   Optional[Decimal] = None
    bank_account: Optional[str] = None
    bank_name:    Optional[str] = None

class WorkerOut(BaseModel):
    id:          UUID
    code:        str
    full_name:   str
    phone:       str
    worker_type: WorkerType
    daily_rate:  Decimal
    is_active:   bool
    created_at:  datetime
    model_config = {"from_attributes": True}


# ─── PROJECT ──────────────────────────────────────────────────────────────────
class JobType(str, Enum):
    construction = "construction"
    service      = "service"

class ServiceCategory(str, Enum):
    camera      = "camera"
    network     = "network"
    electrical  = "electrical"
    plumbing    = "plumbing"
    ac          = "ac"
    other       = "other"

class ProjectCreate(BaseModel):
    name:             str
    job_type:         JobType = JobType.construction
    service_category: Optional[ServiceCategory] = None
    customer_id:      Optional[UUID] = None
    category_id:      Optional[UUID] = None
    address:          Optional[str] = None
    client_name:      Optional[str] = None
    client_phone:     Optional[str] = None
    contract_value:   Decimal = Decimal("0")
    budget_labor:     Decimal = Decimal("0")
    budget_material:  Decimal = Decimal("0")
    budget_other:     Decimal = Decimal("0")
    start_date:       Optional[date] = None
    end_date:         Optional[date] = None
    notes:            Optional[str] = None

class ProjectUpdate(BaseModel):
    name:             Optional[str] = None
    service_category: Optional[ServiceCategory] = None
    customer_id:      Optional[UUID] = None
    category_id:      Optional[UUID] = None
    address:          Optional[str] = None
    client_name:      Optional[str] = None
    client_phone:     Optional[str] = None
    contract_value:   Optional[Decimal] = None
    budget_labor:     Optional[Decimal] = None
    budget_material:  Optional[Decimal] = None
    budget_other:     Optional[Decimal] = None
    start_date:       Optional[date] = None
    end_date:         Optional[date] = None
    notes:            Optional[str] = None

class ProjectOut(BaseModel):
    id:               UUID
    code:             str
    name:             str
    job_type:         JobType
    service_category: Optional[ServiceCategory]
    customer_id:      Optional[UUID]
    category_id:      Optional[UUID]
    address:          Optional[str]
    client_name:      Optional[str]
    client_phone:     Optional[str]
    contract_value:   Decimal
    budget_labor:     Decimal
    budget_material:  Decimal
    budget_other:     Decimal
    status:           ProjectStatus
    start_date:       Optional[date]
    end_date:         Optional[date]
    notes:            Optional[str]
    created_at:       datetime
    model_config = {"from_attributes": True}

class ProjectCostSummary(BaseModel):
    project_id:       UUID
    project_name:     str
    contract_value:   Decimal
    budget_total:     Decimal
    actual_labor:     Decimal
    actual_material:  Decimal
    actual_extra:     Decimal
    actual_total:     Decimal
    total_invoiced:   Decimal
    total_paid:       Decimal
    remaining_unpaid: Decimal
    profit_estimate:  Decimal
    profit_rate:      float


# ─── TASK ─────────────────────────────────────────────────────────────────────
class TaskCreate(BaseModel):
    project_id:   UUID
    assigned_to:  Optional[UUID] = None
    title:        str
    description:  Optional[str] = None
    priority:     str = "normal"
    worker_count: int = 1
    due_date:     Optional[date] = None
    notes:        Optional[str] = None

class TaskAssigneeIn(BaseModel):
    worker_id: UUID
    role:      str = "member"

class TaskAssigneeOut(BaseModel):
    worker_id:   UUID
    worker_code: str
    worker_name: str
    role:        str

class TaskOut(BaseModel):
    id:           UUID
    project_id:   UUID
    assigned_to:  Optional[UUID]
    title:        str
    description:  Optional[str]
    status:       TaskStatus
    priority:     str
    worker_count: int
    due_date:     Optional[date]
    notes:        Optional[str]
    created_at:   datetime
    model_config = {"from_attributes": True}

class TaskDetailOut(TaskOut):
    assignees: List[TaskAssigneeOut] = []


# ─── ATTENDANCE ───────────────────────────────────────────────────────────────
class AttendanceCreate(BaseModel):
    worker_id:    UUID
    project_id:   UUID
    task_id:      Optional[UUID] = None
    work_date:    date
    shift:        AttendanceShift = AttendanceShift.full
    hours:        Decimal = Decimal("8.0")
    checkin_time: Optional[time] = None
    checkin_lat:  Optional[Decimal] = None
    checkin_lng:  Optional[Decimal] = None
    checkin_photo: Optional[str] = None
    status:       AttendanceStatus = AttendanceStatus.present
    note:         Optional[str] = None

class CheckinRequest(BaseModel):
    project_id: UUID
    task_id:    Optional[UUID] = None
    lat:        Decimal
    lng:        Decimal
    photo:      Optional[str] = None

class CheckoutRequest(BaseModel):
    attendance_id: UUID
    lat:           Decimal
    lng:           Decimal
    photo:         Optional[str] = None

class BulkWorkerStatus(BaseModel):
    worker_id: UUID
    status:    AttendanceStatus = AttendanceStatus.present
    shift:     AttendanceShift  = AttendanceShift.full
    note:      Optional[str]    = None

class BulkAttendanceRequest(BaseModel):
    date:            date
    project_id:      UUID
    worker_statuses: List[BulkWorkerStatus]
    note:            Optional[str] = None

class BulkAttendanceResult(BaseModel):
    created: int
    skipped: int
    errors:  int

class AttendanceOut(BaseModel):
    id:            UUID
    worker_id:     UUID
    project_id:    UUID
    work_date:     date
    shift:         AttendanceShift
    hours:         Decimal
    status:        AttendanceStatus
    checkin_photo: Optional[str]
    created_at:    datetime
    model_config = {"from_attributes": True}


# ─── MATERIAL ─────────────────────────────────────────────────────────────────
class MaterialCreate(BaseModel):
    name:       str
    unit:       str
    category:   Optional[str] = None
    unit_price: Decimal = Decimal("0")
    min_stock:  Decimal = Decimal("0")

class MaterialUpdate(BaseModel):
    name:       Optional[str] = None
    unit:       Optional[str] = None
    category:   Optional[str] = None
    unit_price: Optional[Decimal] = None
    min_stock:  Optional[Decimal] = None

class MaterialOut(BaseModel):
    id:         UUID
    code:       str
    name:       str
    unit:       str
    category:   Optional[str]
    unit_price: Decimal
    stock_qty:  Decimal
    min_stock:  Decimal
    is_active:  bool
    model_config = {"from_attributes": True}


# ─── STOCK MOVEMENT ───────────────────────────────────────────────────────────
class StockMovementCreate(BaseModel):
    material_id: UUID
    project_id:  UUID
    task_id:     Optional[UUID] = None
    move_type:   MoveType
    qty:         Decimal
    unit_price:  Decimal = Decimal("0")
    supplier:    Optional[str] = None
    receipt_no:  Optional[str] = None
    moved_date:  date
    note:        Optional[str] = None

class StockMovementOut(BaseModel):
    id:          UUID
    material_id: UUID
    project_id:  UUID
    move_type:   MoveType
    qty:         Decimal
    unit_price:  Decimal
    total_price: Decimal
    status:      ApprovalStatus
    moved_date:  date
    created_at:  datetime
    model_config = {"from_attributes": True}


# ─── EXTRA COST ───────────────────────────────────────────────────────────────
class ExtraCostCreate(BaseModel):
    project_id:    UUID
    title:         str
    category:      ExtraCostCategory = ExtraCostCategory.other
    amount:        Decimal
    cost_date:     date
    receipt_photo: Optional[str] = None
    note:          Optional[str] = None

class ExtraCostOut(BaseModel):
    id:         UUID
    project_id: UUID
    title:      str
    category:   ExtraCostCategory
    amount:     Decimal
    status:     ApprovalStatus
    cost_date:  date
    created_at: datetime
    model_config = {"from_attributes": True}


# ─── INVOICE ──────────────────────────────────────────────────────────────────
class InvoiceCreate(BaseModel):
    project_id:    UUID
    client_name:   str
    payment_round: int = 1
    amount:        Decimal
    vat_rate:      Decimal = Decimal("10.0")
    issued_date:   date
    due_date:      Optional[date] = None
    note:          Optional[str] = None

class InvoiceOut(BaseModel):
    id:            UUID
    invoice_no:    str
    project_id:    UUID
    client_name:   str
    payment_round: int
    amount:        Decimal
    vat_amount:    Decimal
    total_amount:  Decimal
    status:        str
    issued_date:   date
    due_date:      Optional[date]
    created_at:    datetime
    model_config = {"from_attributes": True}


# ─── PAYMENT ──────────────────────────────────────────────────────────────────
class PaymentCreate(BaseModel):
    invoice_id:   UUID
    project_id:   UUID
    amount:       Decimal
    method:       str = "cash"
    payment_date: date
    ref_no:       Optional[str] = None
    note:         Optional[str] = None

class PaymentOut(BaseModel):
    id:           UUID
    invoice_id:   UUID
    amount:       Decimal
    method:       str
    payment_date: date
    created_at:   datetime
    model_config = {"from_attributes": True}


# ─── QUICK SERVICE ────────────────────────────────────────────────────────────
class WorkerAssignment(BaseModel):
    worker_id: UUID
    role:      str = "member"

class QuickServiceCreate(BaseModel):
    title:            str
    job_type:         JobType = JobType.service
    service_category: Optional[ServiceCategory] = None
    category_id:      Optional[UUID] = None
    customer_id:      Optional[UUID] = None
    address:          Optional[str] = None
    description:      Optional[str] = None
    price:            Optional[Decimal] = None
    work_date:        date
    create_attendance: bool = True
    workers:          List[WorkerAssignment] = []

class QuickServiceOut(BaseModel):
    project_id:   UUID
    project_code: str
    task_id:      UUID
    task_title:   str
    worker_count: int


# ─── TODAY REPORT ─────────────────────────────────────────────────────────────
class TodayJob(BaseModel):
    project_id:       UUID
    project_code:     str
    project_name:     str
    job_type:         str
    service_category: Optional[str]
    customer_name:    Optional[str]
    address:          Optional[str]
    task_id:          UUID
    task_title:       str
    task_status:      str
    worker_names:     List[str]
    contract_value:   Decimal


# ─── TASK COMMENT ─────────────────────────────────────────────────────────────
class TaskCommentCreate(BaseModel):
    content: str

class TaskCommentOut(BaseModel):
    id:         UUID
    task_id:    UUID
    user_id:    UUID
    content:    str
    created_at: datetime
    user_name:  Optional[str] = None
    model_config = {"from_attributes": True}


# ─── COMMON ───────────────────────────────────────────────────────────────────
class PaginatedResponse(BaseModel):
    items: List
    total: int
    page:  int
    limit: int
    pages: int

class MessageResponse(BaseModel):
    message: str
    success: bool = True
