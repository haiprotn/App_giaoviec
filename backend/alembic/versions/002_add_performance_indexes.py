"""add performance indexes

Revision ID: 002
Revises: 001
Create Date: 2026-05-22
"""
from alembic import op

revision = '002'
down_revision = '001'
branch_labels = None
depends_on = None


def upgrade():
    # ── tasks ─────────────────────────────────────────────────────────────────
    op.execute("CREATE INDEX IF NOT EXISTS ix_tasks_project_id  ON tasks(project_id)")
    op.execute("CREATE INDEX IF NOT EXISTS ix_tasks_status      ON tasks(status)")
    op.execute("CREATE INDEX IF NOT EXISTS ix_tasks_due_date    ON tasks(due_date)")
    op.execute("CREATE INDEX IF NOT EXISTS ix_tasks_assigned_to ON tasks(assigned_to)")

    # ── attendance ────────────────────────────────────────────────────────────
    op.execute("CREATE INDEX IF NOT EXISTS ix_attendance_work_date  ON attendance(work_date)")
    op.execute("CREATE INDEX IF NOT EXISTS ix_attendance_worker_id  ON attendance(worker_id)")
    op.execute("CREATE INDEX IF NOT EXISTS ix_attendance_project_id ON attendance(project_id)")
    op.execute("CREATE INDEX IF NOT EXISTS ix_attendance_task_id    ON attendance(task_id)")
    op.execute("CREATE INDEX IF NOT EXISTS ix_attendance_status     ON attendance(status)")
    # Composite: payroll calculation
    op.execute("""
        CREATE INDEX IF NOT EXISTS ix_attendance_worker_date
        ON attendance(worker_id, work_date)
    """)

    # ── task_assignees ────────────────────────────────────────────────────────
    op.execute("CREATE INDEX IF NOT EXISTS ix_task_assignees_task_id   ON task_assignees(task_id)")
    op.execute("CREATE INDEX IF NOT EXISTS ix_task_assignees_worker_id ON task_assignees(worker_id)")

    # ── projects ─────────────────────────────────────────────────────────────
    op.execute("CREATE INDEX IF NOT EXISTS ix_projects_status   ON projects(status)")
    op.execute("CREATE INDEX IF NOT EXISTS ix_projects_job_type ON projects(job_type)")
    op.execute("CREATE INDEX IF NOT EXISTS ix_projects_customer_id ON projects(customer_id)")

    # ── stock_movements ───────────────────────────────────────────────────────
    op.execute("CREATE INDEX IF NOT EXISTS ix_stock_movements_project_id  ON stock_movements(project_id)")
    op.execute("CREATE INDEX IF NOT EXISTS ix_stock_movements_material_id ON stock_movements(material_id)")
    op.execute("CREATE INDEX IF NOT EXISTS ix_stock_movements_status      ON stock_movements(status)")
    op.execute("CREATE INDEX IF NOT EXISTS ix_stock_movements_move_type   ON stock_movements(move_type)")

    # ── extra_costs ───────────────────────────────────────────────────────────
    op.execute("CREATE INDEX IF NOT EXISTS ix_extra_costs_project_id ON extra_costs(project_id)")
    op.execute("CREATE INDEX IF NOT EXISTS ix_extra_costs_status     ON extra_costs(status)")

    # ── payroll ───────────────────────────────────────────────────────────────
    op.execute("CREATE INDEX IF NOT EXISTS ix_payroll_worker_id  ON payroll(worker_id)")
    op.execute("CREATE INDEX IF NOT EXISTS ix_payroll_project_id ON payroll(project_id)")
    op.execute("CREATE INDEX IF NOT EXISTS ix_payroll_month_year ON payroll(year, month)")
    op.execute("CREATE INDEX IF NOT EXISTS ix_payroll_status     ON payroll(status)")

    # ── invoices ──────────────────────────────────────────────────────────────
    op.execute("CREATE INDEX IF NOT EXISTS ix_invoices_project_id ON invoices(project_id)")
    op.execute("CREATE INDEX IF NOT EXISTS ix_invoices_status     ON invoices(status)")

    # ── payments ─────────────────────────────────────────────────────────────
    op.execute("CREATE INDEX IF NOT EXISTS ix_payments_invoice_id  ON payments(invoice_id)")
    op.execute("CREATE INDEX IF NOT EXISTS ix_payments_project_id  ON payments(project_id)")

    # ── workers ───────────────────────────────────────────────────────────────
    op.execute("CREATE INDEX IF NOT EXISTS ix_workers_is_active ON workers(is_active)")
    op.execute("CREATE INDEX IF NOT EXISTS ix_workers_user_id   ON workers(user_id)")

    # ── task_comments ─────────────────────────────────────────────────────────
    # Already created in 001, but ensure it exists
    op.execute("CREATE INDEX IF NOT EXISTS ix_task_comments_task_id ON task_comments(task_id)")


def downgrade():
    indexes = [
        "ix_tasks_project_id", "ix_tasks_status", "ix_tasks_due_date", "ix_tasks_assigned_to",
        "ix_attendance_work_date", "ix_attendance_worker_id", "ix_attendance_project_id",
        "ix_attendance_task_id", "ix_attendance_status", "ix_attendance_worker_date",
        "ix_task_assignees_task_id", "ix_task_assignees_worker_id",
        "ix_projects_status", "ix_projects_job_type", "ix_projects_customer_id",
        "ix_stock_movements_project_id", "ix_stock_movements_material_id",
        "ix_stock_movements_status", "ix_stock_movements_move_type",
        "ix_extra_costs_project_id", "ix_extra_costs_status",
        "ix_payroll_worker_id", "ix_payroll_project_id", "ix_payroll_month_year", "ix_payroll_status",
        "ix_invoices_project_id", "ix_invoices_status",
        "ix_payments_invoice_id", "ix_payments_project_id",
        "ix_workers_is_active", "ix_workers_user_id",
        "ix_task_comments_task_id",
    ]
    for ix in indexes:
        op.execute(f"DROP INDEX IF EXISTS {ix}")
