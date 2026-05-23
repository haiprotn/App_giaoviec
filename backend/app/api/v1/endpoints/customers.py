from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, cast, Integer
from uuid import UUID

from app.core.database import get_db
from app.core.security import get_current_user, require_manager
from app.models.user import User
from app.models.master import Customer
from app.schemas.schemas import CustomerCreate, CustomerUpdate, CustomerOut, MessageResponse

router = APIRouter()


async def _next_customer_code(db: AsyncSession) -> str:
    result = await db.execute(
        select(func.max(cast(func.substr(Customer.code, 4), Integer)))
        .where(Customer.code.op("~")(r"^KH-\d+$"))
    )
    current_max = result.scalar() or 0
    return f"KH-{current_max + 1:03d}"


@router.get("", response_model=list[CustomerOut])
async def list_customers(
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    result = await db.execute(
        select(Customer).where(Customer.is_active == True).order_by(Customer.code)
    )
    return result.scalars().all()


@router.post("", response_model=CustomerOut)
async def create_customer(
    body: CustomerCreate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_manager),
):
    if body.phone:
        dup = await db.execute(select(Customer).where(Customer.phone == body.phone))
        if dup.scalar_one_or_none():
            raise HTTPException(status_code=400, detail="Số điện thoại đã tồn tại")

    code = await _next_customer_code(db)
    customer = Customer(**body.model_dump(), code=code)
    db.add(customer)
    await db.flush()
    await db.refresh(customer)
    return customer


@router.get("/{customer_id}", response_model=CustomerOut)
async def get_customer(
    customer_id: UUID,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    result = await db.execute(select(Customer).where(Customer.id == customer_id))
    customer = result.scalar_one_or_none()
    if not customer:
        raise HTTPException(status_code=404, detail="Không tìm thấy khách hàng")
    return customer


@router.patch("/{customer_id}", response_model=CustomerOut)
async def update_customer(
    customer_id: UUID,
    body: CustomerUpdate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_manager),
):
    result = await db.execute(select(Customer).where(Customer.id == customer_id))
    customer = result.scalar_one_or_none()
    if not customer:
        raise HTTPException(status_code=404, detail="Không tìm thấy khách hàng")
    for k, v in body.model_dump(exclude_unset=True).items():
        setattr(customer, k, v)
    await db.flush()
    await db.refresh(customer)
    return customer


@router.delete("/{customer_id}", response_model=MessageResponse)
async def delete_customer(
    customer_id: UUID,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_manager),
):
    result = await db.execute(select(Customer).where(Customer.id == customer_id))
    customer = result.scalar_one_or_none()
    if not customer:
        raise HTTPException(status_code=404, detail="Không tìm thấy khách hàng")
    customer.is_active = False
    return MessageResponse(message=f"Đã xoá khách hàng: {customer.full_name}")
