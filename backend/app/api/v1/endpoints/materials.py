from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, cast, Integer
from uuid import UUID
from typing import Optional

from app.core.database import get_db
from app.core.security import get_current_user, require_manager
from app.models.user import User
from app.models.project import Material
from app.schemas.schemas import MaterialCreate, MaterialUpdate, MaterialOut, MessageResponse

router = APIRouter()


async def _next_material_code(db: AsyncSession) -> str:
    result = await db.execute(
        select(func.max(cast(func.substr(Material.code, 4), Integer)))
        .where(Material.code.op("~")(r"^VT-\d+$"))
    )
    current_max = result.scalar() or 0
    return f"VT-{current_max + 1:03d}"


@router.get("", response_model=list[MaterialOut])
async def list_materials(
    is_active: Optional[bool] = Query(None),
    category: Optional[str] = Query(None),
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    q = select(Material)
    if is_active is not None:
        q = q.where(Material.is_active == is_active)
    if category:
        q = q.where(Material.category == category)
    result = await db.execute(q.order_by(Material.code))
    return result.scalars().all()


@router.post("", response_model=MaterialOut)
async def create_material(
    body: MaterialCreate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_manager),
):
    code = await _next_material_code(db)
    material = Material(**body.model_dump(), code=code)
    db.add(material)
    await db.flush()
    await db.refresh(material)
    return material


@router.get("/{material_id}", response_model=MaterialOut)
async def get_material(
    material_id: UUID,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    result = await db.execute(select(Material).where(Material.id == material_id))
    mat = result.scalar_one_or_none()
    if not mat:
        raise HTTPException(status_code=404, detail="Không tìm thấy")
    return mat


@router.patch("/{material_id}", response_model=MaterialOut)
async def update_material(
    material_id: UUID,
    body: MaterialUpdate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_manager),
):
    result = await db.execute(select(Material).where(Material.id == material_id))
    mat = result.scalar_one_or_none()
    if not mat:
        raise HTTPException(status_code=404, detail="Không tìm thấy")
    for k, v in body.model_dump(exclude_unset=True).items():
        setattr(mat, k, v)
    await db.flush()
    await db.refresh(mat)
    return mat


@router.delete("/{material_id}", response_model=MessageResponse)
async def deactivate_material(
    material_id: UUID,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_manager),
):
    result = await db.execute(select(Material).where(Material.id == material_id))
    mat = result.scalar_one_or_none()
    if not mat:
        raise HTTPException(status_code=404, detail="Không tìm thấy")
    mat.is_active = False
    return MessageResponse(message=f"Đã ngừng sử dụng vật tư: {mat.name}")
