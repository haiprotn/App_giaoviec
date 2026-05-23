from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, and_
from uuid import UUID
from datetime import date, datetime, timezone, timedelta
from typing import Optional
from decimal import Decimal
import math

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.user import User, Worker
from app.models.project import Attendance
from app.schemas.schemas import (
    AttendanceCreate, AttendanceOut,
    CheckinRequest, CheckoutRequest,
    BulkAttendanceRequest, BulkAttendanceResult,
    MessageResponse,
)

router = APIRouter()

_CHECKIN_RADIUS_M = 500  # bán kính tối đa để chấm công (m)


def _haversine(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    """Khoảng cách (m) giữa 2 tọa độ GPS."""
    R = 6_371_000
    φ1, φ2 = math.radians(lat1), math.radians(lat2)
    dφ = math.radians(lat2 - lat1)
    dλ = math.radians(lng2 - lng1)
    a = math.sin(dφ / 2) ** 2 + math.cos(φ1) * math.cos(φ2) * math.sin(dλ / 2) ** 2
    return R * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))


# ── List ──────────────────────────────────────────────────────────────────────
@router.get("", response_model=list[AttendanceOut])
async def list_attendance(
    project_id: Optional[UUID] = Query(None),
    worker_id:  Optional[UUID] = Query(None),
    work_date:  Optional[date] = Query(None),
    month:      Optional[int]  = Query(None),
    year:       Optional[int]  = Query(None),
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    q = select(Attendance)
    if project_id: q = q.where(Attendance.project_id == project_id)
    if worker_id:  q = q.where(Attendance.worker_id  == worker_id)
    if work_date:  q = q.where(Attendance.work_date  == work_date)
    if month: q = q.where(func.extract("month", Attendance.work_date) == month)
    if year:  q = q.where(func.extract("year",  Attendance.work_date) == year)
    result = await db.execute(q.order_by(Attendance.work_date.desc()))
    return result.scalars().all()


# ── Create (web/admin) ────────────────────────────────────────────────────────
@router.post("", response_model=AttendanceOut)
async def create_attendance(
    body: AttendanceCreate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    att = Attendance(**body.model_dump())
    db.add(att)
    await db.flush()
    await db.refresh(att)
    return att


# ── Delete ────────────────────────────────────────────────────────────────────
@router.delete("/{attendance_id}", response_model=MessageResponse)
async def delete_attendance(
    attendance_id: UUID,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    result = await db.execute(select(Attendance).where(Attendance.id == attendance_id))
    att = result.scalar_one_or_none()
    if not att:
        raise HTTPException(status_code=404, detail="Không tìm thấy")
    await db.delete(att)
    return MessageResponse(message="Đã xoá")


# ── Checkin (mobile GPS) ──────────────────────────────────────────────────────
@router.post("/checkin", response_model=AttendanceOut)
async def checkin(
    body: CheckinRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    worker_r = await db.execute(select(Worker).where(Worker.user_id == current_user.id))
    worker = worker_r.scalar_one_or_none()
    if not worker:
        raise HTTPException(status_code=400, detail="Tài khoản chưa liên kết công nhân")

    today = date.today()
    # Không cho checkin 2 lần trong ngày cùng công trình
    dup = await db.execute(
        select(Attendance).where(and_(
            Attendance.worker_id  == worker.id,
            Attendance.project_id == body.project_id,
            Attendance.work_date  == today,
        ))
    )
    if dup.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Đã chấm công hôm nay cho công trình này")

    now = datetime.now(timezone.utc)
    att = Attendance(
        worker_id    = worker.id,
        project_id   = body.project_id,
        task_id      = body.task_id,
        work_date    = today,
        shift        = "full",
        hours        = Decimal("0"),
        checkin_time = now.time(),
        checkin_lat  = body.lat,
        checkin_lng  = body.lng,
        checkin_photo= body.photo,
        status       = "present",
    )
    db.add(att)
    await db.flush()
    await db.refresh(att)
    return att


# ── Checkout (mobile GPS) ─────────────────────────────────────────────────────
@router.post("/checkout", response_model=AttendanceOut)
async def checkout(
    body: CheckoutRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(select(Attendance).where(Attendance.id == body.attendance_id))
    att = result.scalar_one_or_none()
    if not att:
        raise HTTPException(status_code=404, detail="Không tìm thấy bản ghi chấm công")

    now = datetime.now(timezone.utc)
    # Tính số giờ làm
    if att.checkin_time:
        checkin_dt = datetime.combine(att.work_date, att.checkin_time).replace(tzinfo=timezone.utc)
        hours = round((now - checkin_dt).total_seconds() / 3600, 1)
        att.hours = Decimal(str(min(hours, 16)))  # tối đa 16h/ngày

    att.checkout_time  = now.time()
    att.checkout_lat   = body.lat
    att.checkout_lng   = body.lng
    att.checkout_photo = body.photo

    await db.flush()
    await db.refresh(att)
    return att


# ── Bulk attendance ───────────────────────────────────────────────────────────
@router.post("/bulk", response_model=BulkAttendanceResult)
async def bulk_attendance(
    body: BulkAttendanceRequest,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    created = skipped = errors = 0
    shift_hours = {"full": Decimal("8"), "half": Decimal("4"), "overtime": Decimal("10")}

    for ws in body.worker_statuses:
        try:
            dup = await db.execute(
                select(Attendance).where(and_(
                    Attendance.worker_id  == ws.worker_id,
                    Attendance.project_id == body.project_id,
                    Attendance.work_date  == body.date,
                ))
            )
            if dup.scalar_one_or_none():
                skipped += 1
                continue

            att = Attendance(
                worker_id  = ws.worker_id,
                project_id = body.project_id,
                work_date  = body.date,
                shift      = ws.shift,
                hours      = shift_hours.get(ws.shift, Decimal("8")),
                status     = ws.status,
                note       = ws.note or body.note,
            )
            db.add(att)
            created += 1
        except Exception:
            errors += 1

    await db.flush()
    return BulkAttendanceResult(created=created, skipped=skipped, errors=errors)


# ── Schedule grid ─────────────────────────────────────────────────────────────
@router.get("/schedule")
async def schedule(
    from_date: date = Query(...),
    to_date:   date = Query(...),
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    from app.models.user import Project

    workers_r = await db.execute(
        select(Worker).where(Worker.is_active == True).order_by(Worker.code)
    )
    workers = workers_r.scalars().all()

    att_r = await db.execute(
        select(Attendance, Project)
        .join(Project, Attendance.project_id == Project.id)
        .where(and_(Attendance.work_date >= from_date, Attendance.work_date <= to_date))
    )

    lookup: dict[str, dict[str, dict]] = {}
    for att, proj in att_r.all():
        wid = str(att.worker_id)
        ds  = str(att.work_date)
        lookup.setdefault(wid, {})[ds] = {
            "attendance_id":    str(att.id),
            "project_id":       str(att.project_id),
            "project_code":     proj.code,
            "project_name":     proj.name,
            "job_type":         proj.job_type,
            "service_category": proj.service_category,
            "shift":            att.shift,
            "hours":            float(att.hours),
            "status":           att.status,
        }

    dates, d = [], from_date
    while d <= to_date:
        dates.append(str(d))
        d += timedelta(days=1)

    return {
        "dates": dates,
        "schedule": [
            {
                "worker": {"id": str(w.id), "code": w.code, "full_name": w.full_name},
                "days":   {ds: lookup.get(str(w.id), {}).get(ds) for ds in dates},
            }
            for w in workers
        ],
    }


# ── Summary ───────────────────────────────────────────────────────────────────
@router.get("/summary")
async def attendance_summary(
    month:      int  = Query(...),
    year:       int  = Query(...),
    project_id: Optional[UUID] = Query(None),
    worker_id:  Optional[UUID] = Query(None),
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    q = (
        select(
            Attendance.worker_id,
            Attendance.project_id,
            func.count(Attendance.id).label("days"),
            func.sum(Attendance.hours).label("hours"),
        )
        .where(func.extract("month", Attendance.work_date) == month)
        .where(func.extract("year",  Attendance.work_date) == year)
        .where(Attendance.status == "present")
        .group_by(Attendance.worker_id, Attendance.project_id)
    )
    if project_id: q = q.where(Attendance.project_id == project_id)
    if worker_id:  q = q.where(Attendance.worker_id  == worker_id)

    result = await db.execute(q)
    return [
        {"worker_id": str(r.worker_id), "project_id": str(r.project_id),
         "days": r.days, "hours": float(r.hours or 0)}
        for r in result.fetchall()
    ]
