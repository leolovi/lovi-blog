"""应用入口；播种失败不阻塞起服，限速仅作用于显式标注的端点。"""
import logging
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from slowapi.middleware import SlowAPIMiddleware
from sqlalchemy import select

from . import admin, assets, auth, imports, public, resources
from .config import get_settings
from .db import SessionLocal
from .models import AdminUser
from .rate_limit import limiter
from .security import hash_password

logger = logging.getLogger("blogv2_api")


def seed_admin() -> None:
    settings = get_settings()
    with SessionLocal() as db:
        if db.execute(select(AdminUser).where(AdminUser.id == 1)).scalar_one_or_none():
            return
        if not settings.admin_init_password:
            logger.warning("admin_user 为空且未设 ADMIN_INIT_PASSWORD，跳过播种")
            return
        db.add(AdminUser(id=1, username=settings.admin_username, password_hash=hash_password(settings.admin_init_password)))
        db.commit()
        logger.info("已播种管理员 %s", settings.admin_username)


@asynccontextmanager
async def lifespan(app: FastAPI):
    try:
        seed_admin()
    except Exception:
        logger.exception("管理员播种失败，跳过")
    yield


app = FastAPI(title="Leo Lovi Blog API", version="1.3.0", lifespan=lifespan)
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)
app.add_middleware(SlowAPIMiddleware)
app.include_router(public.router)
app.include_router(auth.router)
app.include_router(admin.router)
app.include_router(resources.router)
app.include_router(assets.router)
app.include_router(imports.router)
media_root = Path(get_settings().media_root)
media_root.mkdir(parents=True, exist_ok=True)
app.mount("/media", StaticFiles(directory=media_root), name="media")


@app.get("/api/health", tags=["meta"])
def health() -> dict[str, str]:
    """不碰 DB：存活探针不应在 DB 短暂故障时触发重启风暴。"""
    return {"status": "ok"}
