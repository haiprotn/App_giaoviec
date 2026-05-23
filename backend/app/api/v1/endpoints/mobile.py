"""Mobile-specific endpoints — dùng cho React Native app."""
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, and_
from uuid import UUID
from datetime import date
from typing import Optional

from app.core.database import get_db
from app.core.security import get_current_user, verify_password, create_access_token, create_refresh_token
from app.models.user import User, Worker, Project
from app.models.project import Task, TaskAssignee, Attendance, Payroll, StockMovement, Material
from app.schemas.schemas import LoginRequest, TokenResponse, MessageResponse

router = APIRouter()


@router.post("/login", response_model=TokenResponse)
async def mobile_login(body: LoginRequest, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(User).where(User.phone == body.phone))
    user = result.scalar_one_or_none()
    if not user or not verify_password(body.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Số điện thoại hoặc mật khẩu không đúng")
    if not user.is_active:
        raise HTTPException(status_code=403, detail="Tài khoản đã bị khoá")
    return TokenResponse(
        access_token=create_access_token(str(user.id), user.role),
        refresh_token=create_refresh_token(str(user.id)),
    )


@router.get("/me")
async def mobile_me(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    worker_r = await db.execute(select(Worker).where(Worker.user_id == current_user.id))
    worker = worker_r.scalar_one_or_none()
    return {
        "id":        str(current_user.id),
        "full_name": current_user.full_name,
        "phone":     current_user.phone,
        "role":      current_user.role,
        "worker":    {
            "id":         str(worker.id),
            "code":       worker.code,
            "daily_rate": float(worker.daily_rate),
        } if worker else None,
    }


@router.get("/tasks/today")
async def tasks_today(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    worker_r = await db.execute(select(Worker).where(Worker.user_id == current_user.id))
    worker = worker_r.scalar_one_or_none()
    if not worker:
        return []

    today = date.today()
    tasks: list[Task] = []

    # Task giao trực tiếp, chưa done, due hôm nay hoặc quá hạn
    r1 = await db.execute(
        select(Task).where(and_(
            Task.assigned_to == worker.id,
            Task.status.in_(["pending", "in_progress"]),
        ))
    )
    tasks = list(r1.scalars())

    # Task qua assignees
    r2 = await db.execute(
        select(Task)
        .join(TaskAssignee, TaskAssignee.task_id == Task.id)
        .where(and_(
            TaskAssignee.worker_id == worker.id,
            Task.status.in_(["pending", "in_progress"]),
        ))
    )
    seen = {t.id for t in tasks}
    for t in r2.scalars():
        if t.id not in seen:
            tasks.append(t)

    if not tasks:
        return []

    # Batch load projects (1 query thay vì N queries)
    project_ids = {t.project_id for t in tasks}
    proj_r = await db.execute(select(Project).where(Project.id.in_(project_ids)))
    project_map = {p.id: p for p in proj_r.scalars()}

    return [
        {
            "id":          str(t.id),
            "title":       t.title,
            "description": t.description,
            "status":      t.status,
            "priority":    t.priority,
            "due_date":    str(t.due_date) if t.due_date else None,
            "notes":       t.notes,
            "project": {
                "id":       str(p.id),
                "code":     p.code,
                "name":     p.name,
                "address":  p.address,
                "job_type": p.job_type,
            } if (p := project_map.get(t.project_id)) else None,
        }
        for t in tasks
    ]


@router.patch("/tasks/{task_id}/status", response_model=MessageResponse)
async def update_task_status(
    task_id:    UUID,
    new_status: str,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    valid = {"pending", "in_progress", "done", "cancelled"}
    if new_status not in valid:
        raise HTTPException(status_code=400, detail="Trạng thái không hợp lệ")
    result = await db.execute(select(Task).where(Task.id == task_id))
    task = result.scalar_one_or_none()
    if not task:
        raise HTTPException(status_code=404, detail="Không tìm thấy")
    task.status = new_status
    return MessageResponse(message=f"Đã cập nhật: {new_status}")


@router.get("/salary/current")
async def salary_current(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    from datetime import datetime
    worker_r = await db.execute(select(Worker).where(Worker.user_id == current_user.id))
    worker = worker_r.scalar_one_or_none()
    if not worker:
        raise HTTPException(status_code=400, detail="Không tìm thấy hồ sơ công nhân")

    now = datetime.now()
    month, year = now.month, now.year

    # Payroll records tháng này
    payrolls_r = await db.execute(
        select(Payroll).where(and_(
            Payroll.worker_id == worker.id,
            Payroll.month == month,
            Payroll.year  == year,
        ))
    )
    payrolls = payrolls_r.scalars().all()

    # Chấm công tháng này
    att_r = await db.execute(
        select(
            func.count(Attendance.id).label("days"),
            func.sum(Attendance.hours).label("hours"),
        )
        .where(and_(
            Attendance.worker_id == worker.id,
            func.extract("month", Attendance.work_date) == month,
            func.extract("year",  Attendance.work_date) == year,
            Attendance.status == "present",
        ))
    )
    att_row = att_r.one()

    total_gross    = sum(float(p.gross_salary)  for p in payrolls)
    total_advance  = sum(float(p.advance_paid)  for p in payrolls)
    total_net      = sum(float(p.net_salary)    for p in payrolls)

    return {
        "month":       month,
        "year":        year,
        "worker_code": worker.code,
        "daily_rate":  float(worker.daily_rate),
        "days_worked": att_row.days or 0,
        "hours_worked":float(att_row.hours or 0),
        "gross_salary":total_gross,
        "advance_paid":total_advance,
        "net_salary":  total_net,
        "payrolls": [
            {
                "id":           str(p.id),
                "project_id":   str(p.project_id),
                "total_days":   float(p.total_days),
                "gross_salary": float(p.gross_salary),
                "net_salary":   float(p.net_salary),
                "status":       p.status,
            }
            for p in payrolls
        ],
    }


@router.get("/salary/history")
async def salary_history(
    months: int = Query(6, ge=1, le=24),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    from datetime import datetime
    worker_r = await db.execute(select(Worker).where(Worker.user_id == current_user.id))
    worker = worker_r.scalar_one_or_none()
    if not worker:
        raise HTTPException(status_code=400, detail="Không tìm thấy hồ sơ công nhân")

    now = datetime.now()
    result_r = await db.execute(
        select(
            Payroll.month, Payroll.year,
            func.sum(Payroll.gross_salary).label("gross"),
            func.sum(Payroll.net_salary).label("net"),
            func.sum(Payroll.advance_paid).label("advance"),
        )
        .where(Payroll.worker_id == worker.id)
        .group_by(Payroll.month, Payroll.year)
        .order_by(Payroll.year.desc(), Payroll.month.desc())
        .limit(months)
    )
    return [
        {"month": r.month, "year": r.year,
         "gross": float(r.gross or 0), "net": float(r.net or 0),
         "advance": float(r.advance or 0)}
        for r in result_r.fetchall()
    ]


@router.post("/materials/use", response_model=MessageResponse)
async def log_material_use(
    material_id: UUID,
    project_id:  UUID,
    qty:         float,
    task_id:     Optional[UUID] = None,
    note:        Optional[str] = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    from decimal import Decimal
    from app.models.project import StockMovement
    mat_r = await db.execute(select(Material).where(Material.id == material_id))
    mat = mat_r.scalar_one_or_none()
    if not mat:
        raise HTTPException(status_code=404, detail="Vật tư không tồn tại")

    total = Decimal(str(qty)) * mat.unit_price
    movement = StockMovement(
        material_id = material_id,
        project_id  = project_id,
        task_id     = task_id,
        created_by  = current_user.id,
        move_type   = "out",
        qty         = Decimal(str(qty)),
        unit_price  = mat.unit_price,
        total_price = total,
        moved_date  = date.today(),
        status      = "pending",
        note        = note,
    )
    db.add(movement)
    return MessageResponse(message="Đã ghi vật tư sử dụng (chờ duyệt)")
