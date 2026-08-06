"""0001 初始建库 · 对齐 docs/db-schema-v1.md v1.0

L2 经验：0001 用 metadata.create_all 做基线（模型即契约，避免手抄 11 张
op.create_table 造成字段漂移）；后续迁移必须幂等、避免多 head。

Revision ID: 0001
Revises:
Create Date: 2026-07-28
"""
from alembic import op

import blogv2_api.models  # noqa: F401  注册全部模型
from blogv2_api.db import Base

revision = "0001"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    Base.metadata.create_all(bind=op.get_bind())


def downgrade() -> None:
    Base.metadata.drop_all(bind=op.get_bind())
