from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from uuid import UUID
from typing import Optional

from app.core.database import get_db
from app.core.security import get_current_user, require_manager
from app.models.user import User, Project
from app.models.project import (
    Task, Attendance, StockMovement, ExtraCost,
    Invoice, Payment, Payroll,
)

router = APIRouter()


@router.get("/dashboard")
async def dashboard(
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    proj_q = await db.execute(
        select(Project.status, func.count(Project.id).label("cnt"))
        .group_by(Project.status)
    )
    project_stats = {row.status: row.cnt for row in proj_q.fetchall()}

    inv_q = await db.execute(select(func.coalesce(func.sum(Invoice.total_amount), 0)))
    total_invoiced = float(inv_q.scalar())

    pay_q = await db.execute(select(func.coalesce(func.sum(Payment.amount), 0)))
    total_paid = float(pay_q.scalar())

    mat_q = await db.execute(
        select(func.coalesce(func.sum(StockMovement.total_price), 0))
        .where(StockMovement.move_type == "out")
        .where(StockMovement.status == "approved")
    )
    total_material_cost = float(mat_q.scalar())

    labor_q = await db.execute(
        select(func.coalesce(func.sum(Payroll.gross_salary), 0))
        .where(Payroll.status.in_(["confirmed", "paid"]))
    )
    total_labor_cost = float(labor_q.scalar())

    pending_tasks_q = await db.execute(
        select(func.count(Task.id)).where(Task.status == "pending")
    )
    pending_tasks = pending_tasks_q.scalar()

    pending_movements_q = await db.execute(
        select(func.count(StockMovement.id)).where(StockMovement.status == "pending")
    )
    pending_movements = pending_movements_q.scalar()

    pending_extra_q = await db.execute(
        select(func.count(ExtraCost.id)).where(ExtraCost.status == "pending")
    )
    pending_extra = pending_extra_q.scalar()

    return {
        "projects": {
            "active": project_stats.get("active", 0),
            "planning": project_stats.get("planning", 0),
            "done": project_stats.get("done", 0),
            "cancelled": project_stats.get("cancelled", 0),
            "total": sum(project_stats.values()),
        },
        "financials": {
            "total_invoiced": total_invoiced,
            "total_paid": total_paid,
            "remaining_unpaid": total_invoiced - total_paid,
            "total_material_cost": total_material_cost,
            "total_labor_cost": total_labor_cost,
        },
        "pending_approvals": {
            "stock_movements": pending_movements,
            "extra_costs": pending_extra,
            "tasks": pending_tasks,
        },
    }


@router.get("/project/{project_id}/cost")
async def project_cost_report(
    project_id: UUID,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_manager),
):
    project_q = await db.execute(select(Project).where(Project.id == project_id))
    project = project_q.scalar_one_or_none()
    if not project:
        raise HTTPException(status_code=404, detail="Không tìm thấy")

    mat_detail = await db.execute(
        select(
            StockMovement.move_type,
            func.coalesce(func.sum(StockMovement.total_price), 0).label("total"),
            func.count(StockMovement.id).label("cnt"),
        )
        .where(StockMovement.project_id == project_id)
        .where(StockMovement.status == "approved")
        .group_by(StockMovement.move_type)
    )

    extra_detail = await db.execute(
        select(
            ExtraCost.category,
            func.coalesce(func.sum(ExtraCost.amount), 0).label("total"),
        )
        .where(ExtraCost.project_id == project_id)
        .where(ExtraCost.status == "approved")
        .group_by(ExtraCost.category)
    )

    payroll_detail = await db.execute(
        select(
            Payroll.month,
            Payroll.year,
            func.coalesce(func.sum(Payroll.gross_salary), 0).label("total_salary"),
            func.count(Payroll.id).label("worker_count"),
        )
        .where(Payroll.project_id == project_id)
        .where(Payroll.status.in_(["confirmed", "paid"]))
        .group_by(Payroll.month, Payroll.year)
        .order_by(Payroll.year, Payroll.month)
    )

    return {
        "project": {
            "id": str(project.id),
            "code": project.code,
            "name": project.name,
            "contract_value": float(project.contract_value),
            "status": project.status,
        },
        "material_by_type": [
            {"move_type": r.move_type, "total": float(r.total), "count": r.cnt}
            for r in mat_detail.fetchall()
        ],
        "extra_by_category": [
            {"category": r.category, "total": float(r.total)}
            for r in extra_detail.fetchall()
        ],
        "payroll_by_month": [
            {
                "month": r.month,
                "year": r.year,
                "total_salary": float(r.total_salary),
                "worker_count": r.worker_count,
            }
            for r in payroll_detail.fetchall()
        ],
    }


@router.get("/attendance/monthly")
async def monthly_attendance_report(
    month: int = Query(...),
    year: int = Query(...),
    project_id: Optional[UUID] = Query(None),
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    q = (
        select(
            Attendance.worker_id,
            Attendance.project_id,
            func.count(Attendance.id).label("days"),
            func.coalesce(func.sum(Attendance.hours), 0).label("hours"),
        )
        .where(func.extract("month", Attendance.work_date) == month)
        .where(func.extract("year", Attendance.work_date) == year)
        .where(Attendance.status == "present")
        .group_by(Attendance.worker_id, Attendance.project_id)
    )
    if project_id:
        q = q.where(Attendance.project_id == project_id)
    result = await db.execute(q)
    return [
        {
            "worker_id": str(r.worker_id),
            "project_id": str(r.project_id),
            "days": r.days,
            "hours": float(r.hours),
        }
        for r in result.fetchall()
    ]
