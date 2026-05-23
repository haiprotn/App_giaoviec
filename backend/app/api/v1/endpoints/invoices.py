from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, cast, Integer
from uuid import UUID
from datetime import datetime
from decimal import Decimal
from typing import Optional

from app.core.database import get_db
from app.core.security import get_current_user, require_manager
from app.models.user import User
from app.models.project import Invoice, Payment
from app.schemas.schemas import (
    InvoiceCreate, InvoiceOut,
    PaymentCreate, PaymentOut,
    MessageResponse,
)

router = APIRouter()


async def _next_invoice_no(db: AsyncSession) -> str:
    year = datetime.now().year
    prefix = f"HD-{year}-"
    pattern = f"^HD-{year}-\\d+$"
    prefix_len = len(prefix) + 1
    result = await db.execute(
        select(func.max(cast(func.substr(Invoice.invoice_no, prefix_len), Integer)))
        .where(Invoice.invoice_no.op("~")(pattern))
    )
    current_max = result.scalar() or 0
    return f"{prefix}{current_max + 1:03d}"


@router.get("", response_model=list[InvoiceOut])
async def list_invoices(
    project_id: Optional[UUID] = Query(None),
    status: Optional[str] = Query(None),
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    q = select(Invoice)
    if project_id:
        q = q.where(Invoice.project_id == project_id)
    if status:
        q = q.where(Invoice.status == status)
    result = await db.execute(q.order_by(Invoice.issued_date.desc()))
    return result.scalars().all()


@router.post("", response_model=InvoiceOut)
async def create_invoice(
    body: InvoiceCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_manager),
):
    invoice_no = await _next_invoice_no(db)

    vat_amount = body.amount * body.vat_rate / Decimal("100")
    total_amount = body.amount + vat_amount

    invoice = Invoice(
        **body.model_dump(),
        invoice_no=invoice_no,
        vat_amount=vat_amount,
        total_amount=total_amount,
        created_by=current_user.id,
    )
    db.add(invoice)
    await db.flush()
    await db.refresh(invoice)
    return invoice


@router.get("/{invoice_id}", response_model=InvoiceOut)
async def get_invoice(
    invoice_id: UUID,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    result = await db.execute(select(Invoice).where(Invoice.id == invoice_id))
    invoice = result.scalar_one_or_none()
    if not invoice:
        raise HTTPException(status_code=404, detail="Không tìm thấy")
    return invoice


@router.post("/{invoice_id}/payments", response_model=PaymentOut)
async def add_payment(
    invoice_id: UUID,
    body: PaymentCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_manager),
):
    result = await db.execute(select(Invoice).where(Invoice.id == invoice_id))
    invoice = result.scalar_one_or_none()
    if not invoice:
        raise HTTPException(status_code=404, detail="Hóa đơn không tồn tại")

    payment = Payment(
        **body.model_dump(exclude={"invoice_id"}),
        invoice_id=invoice_id,
        recorded_by=current_user.id,
    )
    db.add(payment)
    await db.flush()

    # Tự động đánh dấu paid khi tổng thanh toán >= total_amount
    paid_q = await db.execute(
        select(func.coalesce(func.sum(Payment.amount), 0))
        .where(Payment.invoice_id == invoice_id)
    )
    total_paid = paid_q.scalar()
    if total_paid >= invoice.total_amount:
        invoice.status = "paid"

    await db.refresh(payment)
    return payment


@router.patch("/{invoice_id}/status", response_model=MessageResponse)
async def update_invoice_status(
    invoice_id: UUID,
    new_status: str,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_manager),
):
    valid = {"draft", "sent", "paid", "overdue"}
    if new_status not in valid:
        raise HTTPException(status_code=400, detail=f"Trạng thái không hợp lệ. Dùng: {valid}")
    result = await db.execute(select(Invoice).where(Invoice.id == invoice_id))
    invoice = result.scalar_one_or_none()
    if not invoice:
        raise HTTPException(status_code=404, detail="Không tìm thấy")
    invoice.status = new_status
    return MessageResponse(message=f"Cập nhật trạng thái thành {new_status}")
