"""add customers, project_categories, task_comments tables

Revision ID: 001
Revises:
Create Date: 2026-05-22
"""
from alembic import op

revision = '001'
down_revision = None
branch_labels = None
depends_on = None


def upgrade():
    op.execute("""
        CREATE TABLE IF NOT EXISTS customers (
            id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            code        VARCHAR(20) UNIQUE NOT NULL,
            full_name   VARCHAR(200) NOT NULL,
            phone       VARCHAR(20) UNIQUE,
            email       VARCHAR(200),
            address     TEXT,
            tax_code    VARCHAR(20),
            notes       TEXT,
            is_active   BOOLEAN DEFAULT TRUE,
            created_at  TIMESTAMPTZ DEFAULT NOW()
        )
    """)

    op.execute("""
        CREATE TABLE IF NOT EXISTS project_categories (
            id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            name        VARCHAR(100) NOT NULL,
            job_type    VARCHAR(20) NOT NULL,
            color       VARCHAR(20) DEFAULT '#3b82f6',
            description TEXT,
            is_active   BOOLEAN DEFAULT TRUE,
            created_at  TIMESTAMPTZ DEFAULT NOW()
        )
    """)

    op.execute("""
        ALTER TABLE projects
            ADD COLUMN IF NOT EXISTS customer_id  UUID REFERENCES customers(id),
            ADD COLUMN IF NOT EXISTS category_id  UUID REFERENCES project_categories(id)
    """)

    op.execute("""
        CREATE TABLE IF NOT EXISTS task_comments (
            id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            task_id    UUID NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
            user_id    UUID NOT NULL REFERENCES users(id),
            content    TEXT NOT NULL,
            created_at TIMESTAMPTZ DEFAULT NOW()
        )
    """)

    op.execute("""
        CREATE INDEX IF NOT EXISTS ix_task_comments_task_id ON task_comments(task_id)
    """)


def downgrade():
    op.execute("DROP TABLE IF EXISTS task_comments")
    op.execute("ALTER TABLE projects DROP COLUMN IF EXISTS customer_id")
    op.execute("ALTER TABLE projects DROP COLUMN IF EXISTS category_id")
    op.execute("DROP TABLE IF EXISTS project_categories")
    op.execute("DROP TABLE IF EXISTS customers")
