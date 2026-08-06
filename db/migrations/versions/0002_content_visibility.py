"""Add independent public/private visibility flags.

Revision ID: 0002
Revises: 0001
Create Date: 2026-08-05
"""
from alembic import op
import sqlalchemy as sa

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None

TABLES = ("posts", "notes", "projects", "growth_events", "travel_spots", "albums")


def upgrade() -> None:
    for table in TABLES:
        op.add_column(table, sa.Column("is_public", sa.Boolean(), nullable=False, server_default=sa.text("true")))


def downgrade() -> None:
    for table in reversed(TABLES):
        op.drop_column(table, "is_public")
