from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from uuid import UUID
from datetime import datetime, timezone
from typing import Optional

from app.core.database import get_db
from app.core.security import get_current_user, require_manager
from app.models.user import User, Worker
from app.models.project import StockMovement, ExtraCost, Material, Payroll, Attendance
from app.schemas.schemas import (
    StockMovementCreate, StockMovementOut,
    ExtraCostCreate, ExtraCostOut,
    MessageResponse,
)

router = APIRouter()


# ── Stock Movements ───────────────────────────────────────────────────────────

@router.get("/stock-movements", response_model=list[StockMovementOut])
async def list_stock_movements(
    project_id: Optional[UUID] = Query(None),
    material_id: Optional[UUID] = Query(None),
    status: Optional[str] = Query(None),
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    q = select(StockMovement)
    if project_id:
        q = q.where(StockMovement.project_id == project_id)
    if material_id:
        q = q.where(StockMovement.material_id == material_id)
    if status:
        q = q.where(StockMovement.status == status)
    result = await db.execute(q.order_by(StockMovement.moved_date.desc()))
    return result.scalars().all()


@router.post("/stock-movements", response_model=StockMovementOut)
async def create_stock_movement(
    body: StockMovementCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    total_price = body.qty * body.unit_price
    movement = StockMovement(
        **body.model_dump(),
        total_price=total_price,
        created_by=current_user.id,
    )
    db.add(movement)
    await db.flush()
    await db.refresh(movement)
    return movement


@router.patch("/stock-movements/{movement_id}/approve", response_model=MessageResponse)
async def approve_stock_movement(
    movement_id: UUID,
    action: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_manager),
):
    if action not in ("approve", "reject"):
        raise HTTPException(status_code=400, detail="action phải là 'approve' hoặc 'reject'")

    result = await db.execute(select(StockMovement).where(StockMovement.id == movement_id))
    movement = result.scalar_one_or_none()
    if not movement:
        raise HTTPException(status_code=404, detail="Không tìm thấy")
    if movement.status != "pending":
        raise HTTPException(status_code=400, detail="Phiếu đã được xử lý")

    if action == "approve":
        mat_result = await db.execute(select(Material).where(Material.id == movement.material_id))
        material = mat_result.scalar_one_or_none()
        if material:
            if movement.move_type == "in":
                material.stock_qty += movement.qty
            elif movement.move_type == "out":
                if material.stock_qty < movement.qty:
                    raise HTTPException(status_code=400, detail="Tồn kho không đủ")
                material.stock_qty -= movement.qty
            elif movement.move_type == "adjust":
                material.stock_qty += movement.qty

    movement.status = "approved" if action == "approve" else "rejected"
    movement.approved_by = current_user.id
    movement.approved_at = datetime.now(timezone.utc)
    return MessageResponse(message="Đã duyệt" if action == "approve" else "Đã từ chối")


# ── Extra Costs ───────────────────────────────────────────────────────────────

@router.get("/extra", response_model=list[ExtraCostOut])
async def list_extra_costs(
    project_id: Optional[UUID] = Query(None),
    status: Optional[str] = Query(None),
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    q = select(ExtraCost)
    if project_id:
        q = q.where(ExtraCost.project_id == project_id)
    if status:
        q = q.where(ExtraCost.status == status)
    result = await db.execute(q.order_by(ExtraCost.cost_date.desc()))
    return result.scalars().all()


@router.post("/extra", response_model=ExtraCostOut)
async def create_extra_cost(
    body: ExtraCostCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    cost = ExtraCost(**body.model_dump(), created_by=current_user.id)
    db.add(cost)
    await db.flush()
    await db.refresh(cost)
    return cost


@router.patch("/extra/{cost_id}/approve", response_model=MessageResponse)
async def approve_extra_cost(
    cost_id: UUID,
    action: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_manager),
):
    if action not in ("approve", "reject"):
        raise HTTPException(status_code=400, detail="action phải là 'approve' hoặc 'reject'")

    result = await db.execute(select(ExtraCost).where(ExtraCost.id == cost_id))
    cost = result.scalar_one_or_none()
    if not cost:
        raise HTTPException(status_code=404, detail="Không tìm thấy")
    if cost.status != "pending":
        raise HTTPException(status_code=400, detail="Đã được xử lý")

    cost.status = "approved" if action == "approve" else "rejected"
    cost.approved_by = current_user.id
    cost.approved_at = datetime.now(timezone.utc)
    return MessageResponse(message="Đã duyệt" if action == "approve" else "Đã từ chối")


# ── Payroll ───────────────────────────────────────────────────────────────────

@router.get("/payroll")
async def list_payroll(
    project_id: Optional[UUID] = Query(None),
    month: Optional[int] = Query(None),
    year: Optional[int] = Query(None),
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    q = select(Payroll)
    if project_id:
        q = q.where(Payroll.project_id == project_id)
    if month:
        q = q.where(Payroll.month == month)
    if year:
        q = q.where(Payroll.year == year)
    result = await db.execute(q.order_by(Payroll.year.desc(), Payroll.month.desc()))
    rows = result.scalars().all()
    return [
        {
            "id": str(r.id),
            "worker_id": str(r.worker_id),
            "project_id": str(r.project_id),
            "month": r.month,
            "year": r.year,
            "total_days": float(r.total_days),
            "daily_rate": float(r.daily_rate),
            "gross_salary": float(r.gross_salary),
            "advance_paid": float(r.advance_paid),
            "net_salary": float(r.net_salary),
            "status": r.status,
        }
        for r in rows
    ]


@router.post("/payroll/calculate", response_model=MessageResponse)
async def calculate_payroll(
    project_id: UUID,
    month: int,
    year: int,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_manager),
):
    """Tự động tính lương từ bảng chấm công."""
    att_result = await db.execute(
        select(
            Attendance.worker_id,
            func.sum(Attendance.hours).label("total_hours"),
        )
        .where(Attendance.project_id == project_id)
        .where(func.extract("month", Attendance.work_date) == month)
        .where(func.extract("year", Attendance.work_date) == year)
        .where(Attendance.status == "present")
        .group_by(Attendance.worker_id)
    )
    rows = att_result.fetchall()
    if not rows:
        return MessageResponse(message="Không có dữ liệu chấm công")

    count = 0
    for row in rows:
        worker_result = await db.execute(select(Worker).where(Worker.id == row.worker_id))
        worker = worker_result.scalar_one_or_none()
        if not worker:
            continue

        total_days = float(row.total_hours) / 8.0
        gross = total_days * float(worker.daily_rate)

        existing = await db.execute(
            select(Payroll)
            .where(Payroll.worker_id == worker.id)
            .where(Payroll.project_id == project_id)
            .where(Payroll.month == month)
            .where(Payroll.year == year)
        )
        payroll = existing.scalar_one_or_none()

        if payroll:
            payroll.total_days = total_days
            payroll.daily_rate = worker.daily_rate
            payroll.gross_salary = gross
            payroll.net_salary = gross - float(payroll.advance_paid)
        else:
            payroll = Payroll(
                worker_id=worker.id,
                project_id=project_id,
                month=month,
                year=year,
                total_days=total_days,
                daily_rate=worker.daily_rate,
                gross_salary=gross,
                net_salary=gross,
            )
            db.add(payroll)
        count += 1

    return MessageResponse(message=f"Đã tính lương cho {count} công nhân")


@router.patch("/payroll/{payroll_id}/confirm", response_model=MessageResponse)
async def confirm_payroll(
    payroll_id: UUID,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_manager),
):
    result = await db.execute(select(Payroll).where(Payroll.id == payroll_id))
    payroll = result.scalar_one_or_none()
    if not payroll:
        raise HTTPException(status_code=404, detail="Không tìm thấy")
    if payroll.status not in ("draft",):
        raise HTTPException(status_code=400, detail="Chỉ xác nhận bảng lương ở trạng thái draft")
    payroll.status = "confirmed"
    return MessageResponse(message="Đã xác nhận bảng lương")
