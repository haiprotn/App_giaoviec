from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from uuid import UUID

from app.core.database import get_db
from app.core.security import get_current_user, require_admin, hash_password
from app.models.user import User
from app.schemas.schemas import UserCreate, UserOut, MessageResponse

router = APIRouter()


@router.get("", response_model=list[UserOut])
async def list_users(
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_admin),
):
    result = await db.execute(select(User).order_by(User.created_at.desc()))
    return result.scalars().all()


@router.post("", response_model=UserOut)
async def create_user(
    body: UserCreate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_admin),
):
    existing = await db.execute(select(User).where(User.phone == body.phone))
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Số điện thoại đã tồn tại")

    data = body.model_dump()
    password = data.pop("password")
    user = User(**data, password_hash=hash_password(password))
    db.add(user)
    await db.flush()
    await db.refresh(user)
    return user


@router.patch("/{user_id}/active", response_model=MessageResponse)
async def toggle_active(
    user_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="Không tìm thấy")
    if user.id == current_user.id:
        raise HTTPException(status_code=400, detail="Không thể khoá chính mình")
    user.is_active = not user.is_active
    action = "mở khoá" if user.is_active else "khoá"
    return MessageResponse(message=f"Đã {action} tài khoản {user.full_name}")
