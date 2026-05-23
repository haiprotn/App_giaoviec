from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_
from uuid import UUID
from datetime import date
from typing import Optional

from app.core.database import get_db
from app.core.security import get_current_user, require_manager
from app.models.user import User, Worker
from app.models.project import Task, TaskAssignee
from app.models.project import TaskComment
from app.schemas.schemas import (
    TaskCreate, TaskOut, TaskDetailOut,
    TaskAssigneeIn, TaskAssigneeOut,
    TaskCommentCreate, TaskCommentOut, MessageResponse,
)

router = APIRouter()

_VALID_STATUSES = {"pending", "in_progress", "done", "cancelled"}


async def _build_assignees(task: Task, db: AsyncSession) -> list[TaskAssigneeOut]:
    rows = await db.execute(
        select(TaskAssignee, Worker)
        .join(Worker, TaskAssignee.worker_id == Worker.id)
        .where(TaskAssignee.task_id == task.id)
    )
    return [
        TaskAssigneeOut(
            worker_id=ta.worker_id,
            worker_code=w.code,
            worker_name=w.full_name,
            role=ta.role,
        )
        for ta, w in rows.all()
    ]


@router.get("", response_model=list[TaskOut])
async def list_tasks(
    project_id:  Optional[UUID] = Query(None),
    assigned_to: Optional[UUID] = Query(None),
    status:      Optional[str]  = Query(None),
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    q = select(Task)
    if project_id:  q = q.where(Task.project_id == project_id)
    if assigned_to: q = q.where(Task.assigned_to == assigned_to)
    if status:      q = q.where(Task.status == status)
    result = await db.execute(q.order_by(Task.created_at.desc()))
    return result.scalars().all()


@router.get("/today", response_model=list[TaskDetailOut])
async def tasks_today(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Trả về task hôm nay cho worker đang đăng nhập (mobile)."""
    # Tìm worker tương ứng với user
    worker_r = await db.execute(select(Worker).where(Worker.user_id == current_user.id))
    worker = worker_r.scalar_one_or_none()

    tasks: list[Task] = []
    if worker:
        # task giao trực tiếp
        r1 = await db.execute(
            select(Task).where(
                and_(Task.assigned_to == worker.id,
                     Task.status.in_(["pending", "in_progress"]))
            )
        )
        tasks = list(r1.scalars().all())

        # task qua assignees
        r2 = await db.execute(
            select(Task)
            .join(TaskAssignee, TaskAssignee.task_id == Task.id)
            .where(
                and_(TaskAssignee.worker_id == worker.id,
                     Task.status.in_(["pending", "in_progress"]))
            )
        )
        seen = {t.id for t in tasks}
        for t in r2.scalars():
            if t.id not in seen:
                tasks.append(t)

    result = []
    for t in tasks:
        assignees = await _build_assignees(t, db)
        result.append(TaskDetailOut.model_validate(t, update={"assignees": assignees}))
    return result


@router.post("", response_model=TaskOut)
async def create_task(
    body: TaskCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_manager),
):
    task = Task(**body.model_dump(), created_by=current_user.id)
    db.add(task)
    await db.flush()
    await db.refresh(task)
    return task


@router.get("/{task_id}", response_model=TaskDetailOut)
async def get_task(
    task_id: UUID,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    result = await db.execute(select(Task).where(Task.id == task_id))
    task = result.scalar_one_or_none()
    if not task:
        raise HTTPException(status_code=404, detail="Không tìm thấy")
    assignees = await _build_assignees(task, db)
    return TaskDetailOut.model_validate(task, update={"assignees": assignees})


@router.patch("/{task_id}/status", response_model=MessageResponse)
async def update_task_status(
    task_id:    UUID,
    new_status: str,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    if new_status not in _VALID_STATUSES:
        raise HTTPException(status_code=400, detail=f"Trạng thái không hợp lệ: {_VALID_STATUSES}")
    result = await db.execute(select(Task).where(Task.id == task_id))
    task = result.scalar_one_or_none()
    if not task:
        raise HTTPException(status_code=404, detail="Không tìm thấy")
    task.status = new_status
    return MessageResponse(message=f"Cập nhật trạng thái thành {new_status}")


@router.patch("/{task_id}/assign", response_model=MessageResponse)
async def assign_task(
    task_id:   UUID,
    worker_id: UUID,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_manager),
):
    result = await db.execute(select(Task).where(Task.id == task_id))
    task = result.scalar_one_or_none()
    if not task:
        raise HTTPException(status_code=404, detail="Không tìm thấy")
    task.assigned_to = worker_id
    return MessageResponse(message="Đã giao việc")


@router.put("/{task_id}/assignees", response_model=list[TaskAssigneeOut])
async def set_assignees(
    task_id: UUID,
    body:    list[TaskAssigneeIn],
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_manager),
):
    """Đặt lại toàn bộ danh sách người được giao (xoá cũ, thêm mới)."""
    result = await db.execute(select(Task).where(Task.id == task_id))
    task = result.scalar_one_or_none()
    if not task:
        raise HTTPException(status_code=404, detail="Không tìm thấy")

    # Xoá cũ
    existing = await db.execute(select(TaskAssignee).where(TaskAssignee.task_id == task_id))
    for ta in existing.scalars():
        await db.delete(ta)

    # Thêm mới
    added = []
    for item in body:
        ta = TaskAssignee(task_id=task_id, worker_id=item.worker_id, role=item.role)
        db.add(ta)
        # Nếu có leader → cập nhật assigned_to cho tương thích ngược
        if item.role == "leader":
            task.assigned_to = item.worker_id
        added.append(ta)

    await db.flush()
    return await _build_assignees(task, db)


# ── Comments ──────────────────────────────────────────────────────────────────

@router.get("/{task_id}/comments", response_model=list[TaskCommentOut])
async def list_comments(
    task_id: UUID,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    from app.models.user import User as UserModel
    rows = await db.execute(
        select(TaskComment, UserModel)
        .join(UserModel, TaskComment.user_id == UserModel.id)
        .where(TaskComment.task_id == task_id)
        .order_by(TaskComment.created_at)
    )
    result = []
    for comment, user in rows.all():
        result.append(TaskCommentOut(
            id=comment.id, task_id=comment.task_id, user_id=comment.user_id,
            content=comment.content, created_at=comment.created_at,
            user_name=user.full_name,
        ))
    return result


@router.post("/{task_id}/comments", response_model=TaskCommentOut)
async def add_comment(
    task_id: UUID,
    body: TaskCommentCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(select(Task).where(Task.id == task_id))
    if not result.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Không tìm thấy công việc")
    comment = TaskComment(task_id=task_id, user_id=current_user.id, content=body.content)
    db.add(comment)
    await db.flush()
    await db.refresh(comment)
    return TaskCommentOut(
        id=comment.id, task_id=comment.task_id, user_id=comment.user_id,
        content=comment.content, created_at=comment.created_at,
        user_name=current_user.full_name,
    )


@router.delete("/{task_id}/comments/{comment_id}", response_model=MessageResponse)
async def delete_comment(
    task_id: UUID,
    comment_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(TaskComment).where(
            TaskComment.id == comment_id,
            TaskComment.task_id == task_id,
        )
    )
    comment = result.scalar_one_or_none()
    if not comment:
        raise HTTPException(status_code=404, detail="Không tìm thấy bình luận")
    if comment.user_id != current_user.id and current_user.role not in ("admin", "manager"):
        raise HTTPException(status_code=403, detail="Không có quyền xoá bình luận này")
    await db.delete(comment)
    return MessageResponse(message="Đã xoá bình luận")
