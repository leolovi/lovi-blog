"""pytest 全局前置：setdefault 不覆盖 CI/本地已有变量"""
import os

os.environ.setdefault(
    "DATABASE_URL", "postgresql+psycopg://test:test@localhost:5432/blogv2_test"
)
os.environ.setdefault("JWT_SECRET", "test-secret-not-for-prod")
