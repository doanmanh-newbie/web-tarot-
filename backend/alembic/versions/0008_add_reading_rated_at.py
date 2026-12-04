"""add readings.rated_at (lúc người dùng chấm độ đúng; biết chấm ngay hay chấm lại sau vài ngày)

Revision ID: 0008
Revises: 0007
Create Date: 2026-11-20
"""
import sqlalchemy as sa

from alembic import op

revision = "0008"
down_revision = "0007"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("readings", sa.Column("rated_at", sa.DateTime(timezone=True), nullable=True))


def downgrade() -> None:
    op.drop_column("readings", "rated_at")
