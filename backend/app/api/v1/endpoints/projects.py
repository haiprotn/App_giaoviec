from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, cast, Integer, and_
from sqlalchemy.orm import selectinload
from uuid import UUID
from datetime import datetime, date, timezone
from decimal import Decimal

from app.core.database import get_db
from app.core.security import get_current_user, require_manager
from app.models.user import User, Project, Worker
from app.models.project import (
    Payroll, StockMovement, ExtraCost, Invoice, Payment,
    Task, TaskAssignee, Attendance,
)
from app.models.master import Customer
from app.schemas.schemas import (
    ProjectCreate, ProjectUpdate, ProjectOut, ProjectCostSummary,
    QuickServiceCreate, QuickServiceOut, TodayJob,
    MessageResponse,
)

router = APIRouter()


async def _next_project_code(db: AsyncSession, job_type: str = "construction") -> str:
    year = datetime.now().year
    prefix = f"{'DV' if job_type == 'service' else 'CT'}-{year}-"
    pattern = f"^{prefix}\\d+$"
    prefix_len = len(prefix) + 1  # substr is 1-indexed
    result = await db.execute(
        select(func.max(cast(func.substr(Project.code, prefix_len), Integer)))
        .where(Project.code.op("~")(pattern))
    )
    current_max = result.scalar() or 0
    return f"{prefix}{current_max + 1:03d}"


@router.get("", response_model=list[ProjectOut])
async def list_projects(
    status: str | None = Query(None),
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    q = select(Project)
    if status:
        q = q.where(Project.status == status)
    q = q.order_by(Project.created_at.desc())
    result = await db.execute(q)
    return result.scalars().all()


@router.post("", response_model=ProjectOut)
async def create_project(
    body: ProjectCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_manager),
):
    code = await _next_project_code(db, body.job_type)

    project = Project(**body.model_dump(), code=code, created_by=current_user.id)
    db.add(project)
    await db.flush()
    await db.refresh(project)
    return project


@router.get("/{project_id}", response_model=ProjectOut)
async def get_project(
    project_id: UUID,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    result = await db.execute(select(Project).where(Project.id == project_id))
    project = result.scalar_one_or_none()
    if not project:
        raise HTTPException(status_code=404, detail="Công trình không tồn tại")
    return project


@router.patch("/{project_id}", response_model=ProjectOut)
async def update_project(
    project_id: UUID,
    body: ProjectUpdate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_manager),
):
    result = await db.execute(select(Project).where(Project.id == project_id))
    project = result.scalar_one_or_none()
    if not project:
        raise HTTPException(status_code=404, detail="Không tìm thấy")
    for k, v in body.model_dump(exclude_unset=True).items():
        setattr(project, k, v)
    await db.flush()
    await db.refresh(project)
    return project


_VALID_PROJECT_STATUSES = {"planning", "active", "done", "cancelled"}


@router.patch("/{project_id}/status", response_model=MessageResponse)
async def update_status(
    project_id: UUID,
    new_status: str,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_manager),
):
    if new_status not in _VALID_PROJECT_STATUSES:
        raise HTTPException(
            status_code=400,
            detail=f"Trạng thái không hợp lệ. Dùng: {_VALID_PROJECT_STATUSES}",
        )
    result = await db.execute(select(Project).where(Project.id == project_id))
    project = result.scalar_one_or_none()
    if not project:
        raise HTTPException(status_code=404, detail="Không tìm thấy")
    project.status = new_status
    return MessageResponse(message=f"Cập nhật trạng thái thành {new_status}")


@router.get("/{project_id}/cost-summary", response_model=ProjectCostSummary)
async def cost_summary(
    project_id: UUID,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    result = await db.execute(select(Project).where(Project.id == project_id))
    project = result.scalar_one_or_none()
    if not project:
        raise HTTPException(status_code=404, detail="Không tìm thấy")

    # Tổng lương đã chi (payroll confirmed/paid)
    labor_q = await db.execute(
        select(func.coalesce(func.sum(Payroll.gross_salary), 0))
        .where(Payroll.project_id == project_id)
        .where(Payroll.status.in_(["confirmed", "paid"]))
    )
    actual_labor = labor_q.scalar()

    # Tổng vật tư đã xuất (approved)
    mat_q = await db.execute(
        select(func.coalesce(func.sum(StockMovement.total_price), 0))
        .where(StockMovement.project_id == project_id)
        .where(StockMovement.move_type == "out")
        .where(StockMovement.status == "approved")
    )
    actual_material = mat_q.scalar()

    # Chi phí phát sinh (approved)
    extra_q = await db.execute(
        select(func.coalesce(func.sum(ExtraCost.amount), 0))
        .where(ExtraCost.project_id == project_id)
        .where(ExtraCost.status == "approved")
    )
    actual_extra = extra_q.scalar()

    # Tổng xuất hóa đơn
    inv_q = await db.execute(
        select(func.coalesce(func.sum(Invoice.total_amount), 0))
        .where(Invoice.project_id == project_id)
    )
    total_invoiced = inv_q.scalar()

    # Tổng đã thu
    pay_q = await db.execute(
        select(func.coalesce(func.sum(Payment.amount), 0))
        .where(Payment.project_id == project_id)
    )
    total_paid = pay_q.scalar()

    actual_total = actual_labor + actual_material + actual_extra
    budget_total = project.budget_labor + project.budget_material + project.budget_other
    profit_estimate = project.contract_value - actual_total
    profit_rate = float(profit_estimate / project.contract_value * 100) if project.contract_value else 0

    return ProjectCostSummary(
        project_id=project.id,
        project_name=project.name,
        contract_value=project.contract_value,
        budget_total=budget_total,
        actual_labor=actual_labor,
        actual_material=actual_material,
        actual_extra=actual_extra,
        actual_total=actual_total,
        total_invoiced=total_invoiced,
        total_paid=total_paid,
        remaining_unpaid=total_invoiced - total_paid,
        profit_estimate=profit_estimate,
        profit_rate=round(profit_rate, 2),
    )


# ── Quick Service ─────────────────────────────────────────────────────────────

@router.post("/quick", response_model=QuickServiceOut)
async def quick_service(
    body: QuickServiceCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_manager),
):
    """Tạo nhanh: Project + Task + Phân công + Chấm công trong 1 bước."""

    # 1. Tạo Project
    code = await _next_project_code(db, body.job_type)
    project = Project(
        code=code,
        name=body.title,
        job_type=body.job_type,
        service_category=body.service_category,
        category_id=body.category_id,
        customer_id=body.customer_id,
        address=body.address,
        contract_value=body.price or Decimal("0"),
        status="active",
        start_date=body.work_date,
        created_by=current_user.id,
    )
    db.add(project)
    await db.flush()

    # 2. Tạo Task
    task = Task(
        project_id=project.id,
        title=body.title,
        description=body.description,
        status="in_progress",
        priority="normal",
        due_date=body.work_date,
        worker_count=len(body.workers) or 1,
        created_by=current_user.id,
    )
    db.add(task)
    await db.flush()

    # 3. Phân công + Chấm công
    for wa in body.workers:
        db.add(TaskAssignee(task_id=task.id, worker_id=wa.worker_id, role=wa.role))
        if wa.role == "leader":
            task.assigned_to = wa.worker_id

        if body.create_attendance:
            # Kiểm tra chưa chấm công cho ngày + project này
            dup = await db.execute(
                select(Attendance).where(and_(
                    Attendance.worker_id  == wa.worker_id,
                    Attendance.project_id == project.id,
                    Attendance.work_date  == body.work_date,
                ))
            )
            if not dup.scalar_one_or_none():
                db.add(Attendance(
                    worker_id=wa.worker_id,
                    project_id=project.id,
                    task_id=task.id,
                    work_date=body.work_date,
                    shift="full",
                    hours=Decimal("8"),
                    status="present",
                ))

    await db.flush()
    return QuickServiceOut(
        project_id=project.id,
        project_code=project.code,
        task_id=task.id,
        task_title=task.title,
        worker_count=len(body.workers),
    )


# ── Today jobs ────────────────────────────────────────────────────────────────

@router.get("/today", response_model=list[TodayJob])
async def today_jobs(
    work_date: date = Query(default=None),
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    """Tất cả công việc trong ngày — O(3) queries, không N+1."""
    target = work_date or date.today()

    # Query 1: tasks due hôm nay + JOIN project (1 query)
    q1 = await db.execute(
        select(Task, Project)
        .join(Project, Task.project_id == Project.id)
        .where(
            Task.status.in_(["pending", "in_progress"]),
            Task.due_date == target,
        )
        .order_by(Task.created_at)
    )
    pairs_from_due = q1.all()

    # Query 2: tasks có chấm công hôm nay + JOIN project (1 query)
    q2 = await db.execute(
        select(Task, Project)
        .join(Project, Task.project_id == Project.id)
        .join(Attendance, and_(
            Attendance.task_id == Task.id,
            Attendance.work_date == target,
        ))
        .order_by(Task.created_at)
    )
    pairs_from_att = q2.all()

    # Gộp + loại trùng
    seen: set = set()
    task_project_pairs: list[tuple[Task, Project]] = []
    for task, project in list(pairs_from_due) + list(pairs_from_att):
        if task.id not in seen:
            seen.add(task.id)
            task_project_pairs.append((task, project))

    if not task_project_pairs:
        return []

    # Query 3a: batch load customers (1 query)
    customer_ids = {p.customer_id for _, p in task_project_pairs if p.customer_id}
    customer_map: dict = {}
    if customer_ids:
        cust_r = await db.execute(select(Customer).where(Customer.id.in_(customer_ids)))
        customer_map = {c.id: c.full_name for c in cust_r.scalars()}

    # Query 3b: batch load assignees (1 query)
    task_ids = [t.id for t, _ in task_project_pairs]
    assignees_r = await db.execute(
        select(TaskAssignee, Worker)
        .join(Worker, TaskAssignee.worker_id == Worker.id)
        .where(TaskAssignee.task_id.in_(task_ids))
    )
    assignees_map: dict = {}
    for ta, w in assignees_r.all():
        assignees_map.setdefault(ta.task_id, []).append(w.full_name)

    return [
        TodayJob(
            project_id=project.id,
            project_code=project.code,
            project_name=project.name,
            job_type=project.job_type,
            service_category=project.service_category,
            customer_name=customer_map.get(project.customer_id, project.client_name),
            address=project.address,
            task_id=task.id,
            task_title=task.title,
            task_status=task.status,
            worker_names=assignees_map.get(task.id, []),
            contract_value=project.contract_value,
        )
        for task, project in task_project_pairs
    ]
