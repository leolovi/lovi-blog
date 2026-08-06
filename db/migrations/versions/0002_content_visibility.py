"""Add independent public/private visibility flags.
​Revision ID: 0002
Revises: 0001
Create Date: 2026-08-05
"""
from alembic import op
import sqlalchemy as sa


revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None

TABLES = (
    "posts",
    "notes",
    "projects",
    "growth_events",
    "travel_spots",
    "albums",
)
 
def has_column(table: str, column: str) -> bool:
    inspector = sa.inspect(op.get_bind())
    return column in {item["name"] for item in inspector.get_columns(table)}
 
def upgrade() -> None:
    for table in TABLES:
        if not has_column(table, "is_public"):
            op.add_column(
                table,
                sa.Column(
                    "is_public",
                    sa.Boolean(),
                    nullable=False,
                    server_default=sa.text("true"),
                ),
            )
 
def downgrade() -> None:
    for table in reversed(TABLES):
        if has_column(table, "is_public"):
            op.drop_column(table, "is_public")
