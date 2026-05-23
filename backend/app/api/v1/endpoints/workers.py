from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, cast, Integer
from uuid import UUID
from typing import Optional

from app.core.database import get_db
from app.core.security import get_current_user, require_manager
from app.models.user import User, Worker
from app.schemas.schemas import WorkerCreate, WorkerUpdate, WorkerOut, MessageResponse

router = APIRouter()


async def _next_worker_code(db: AsyncSession) -> str:
    result = await db.execute(
        select(func.max(cast(func.substr(Worker.code, 4), Integer)))
        .where(Worker.code.op("~")(r"^NV-\d+$"))
    )
    current_max = result.scalar() or 0
    return f"NV-{current_max + 1:03d}"


@router.get("", response_model=list[WorkerOut])
async def list_workers(
    is_active: Optional[bool] = Query(None),
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    q = select(Worker)
    if is_active is not None:
        q = q.where(Worker.is_active == is_active)
    result = await db.execute(q.order_by(Worker.code))
    return result.scalars().all()


@router.post("", response_model=WorkerOut)
async def create_worker(
    body: WorkerCreate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_manager),
):
    existing = await db.execute(select(Worker).where(Worker.phone == body.phone))
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Số điện thoại đã tồn tại")

    code = await _next_worker_code(db)

    worker = Worker(**body.model_dump(), code=code)
    db.add(worker)
    await db.flush()
    await db.refresh(worker)
    return worker


@router.get("/{worker_id}", response_model=WorkerOut)
async def get_worker(
    worker_id: UUID,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    result = await db.execute(select(Worker).where(Worker.id == worker_id))
    worker = result.scalar_one_or_none()
    if not worker:
        raise HTTPException(status_code=404, detail="Không tìm thấy")
    return worker


@router.patch("/{worker_id}", response_model=WorkerOut)
async def update_worker(
    worker_id: UUID,
    body: WorkerUpdate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_manager),
):
    result = await db.execute(select(Worker).where(Worker.id == worker_id))
    worker = result.scalar_one_or_none()
    if not worker:
        raise HTTPException(status_code=404, detail="Không tìm thấy")
    for k, v in body.model_dump(exclude_unset=True).items():
        setattr(worker, k, v)
    await db.flush()
    await db.refresh(worker)
    return worker


@router.delete("/{worker_id}", response_model=MessageResponse)
async def deactivate_worker(
    worker_id: UUID,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_manager),
):
    result = await db.execute(select(Worker).where(Worker.id == worker_id))
    worker = result.scalar_one_or_none()
    if not worker:
        raise HTTPException(status_code=404, detail="Không tìm thấy")
    worker.is_active = False
    return MessageResponse(message=f"Đã ngừng hoạt động: {worker.full_name}")
