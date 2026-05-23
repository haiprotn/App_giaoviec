from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from uuid import UUID

from app.core.database import get_db
from app.core.security import get_current_user, require_manager
from app.models.user import User
from app.models.master import ProjectCategory
from app.schemas.schemas import ProjectCategoryCreate, ProjectCategoryOut, MessageResponse

router = APIRouter()


@router.get("", response_model=list[ProjectCategoryOut])
async def list_categories(
    job_type: str | None = None,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    q = select(ProjectCategory).where(ProjectCategory.is_active == True)
    if job_type:
        q = q.where(ProjectCategory.job_type == job_type)
    result = await db.execute(q.order_by(ProjectCategory.job_type, ProjectCategory.name))
    return result.scalars().all()


@router.post("", response_model=ProjectCategoryOut)
async def create_category(
    body: ProjectCategoryCreate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_manager),
):
    if body.job_type not in ("construction", "service"):
        raise HTTPException(status_code=400, detail="job_type phải là 'construction' hoặc 'service'")
    cat = ProjectCategory(**body.model_dump())
    db.add(cat)
    await db.flush()
    await db.refresh(cat)
    return cat


@router.patch("/{cat_id}", response_model=ProjectCategoryOut)
async def update_category(
    cat_id: UUID,
    body: ProjectCategoryCreate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_manager),
):
    result = await db.execute(select(ProjectCategory).where(ProjectCategory.id == cat_id))
    cat = result.scalar_one_or_none()
    if not cat:
        raise HTTPException(status_code=404, detail="Không tìm thấy")
    for k, v in body.model_dump(exclude_unset=True).items():
        setattr(cat, k, v)
    await db.flush()
    await db.refresh(cat)
    return cat


@router.delete("/{cat_id}", response_model=MessageResponse)
async def delete_category(
    cat_id: UUID,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_manager),
):
    result = await db.execute(select(ProjectCategory).where(ProjectCategory.id == cat_id))
    cat = result.scalar_one_or_none()
    if not cat:
        raise HTTPException(status_code=404, detail="Không tìm thấy")
    cat.is_active = False
    return MessageResponse(message=f"Đã xoá loại: {cat.name}")
