"""登录接口：失败统一口径，不区分用户不存在/密码错误。"""
from datetime import UTC, datetime

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import select
from sqlalchemy.orm import Session

from .config import Settings, get_settings
from .db import get_db
from .models import AdminUser
from .rate_limit import limiter
from .schemas import LoginIn, TokenOut
from .security import create_access_token, verify_password

router = APIRouter(prefix="/api/auth", tags=["auth"])


@router.post("/login", response_model=TokenOut)
@limiter.limit("5/minute")
def login(
    request: Request,
    body: LoginIn,
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
):
    user = db.execute(select(AdminUser).where(AdminUser.username == body.username)).scalar_one_or_none()
    if user is None or not verify_password(body.password, user.password_hash):
        raise HTTPException(401, detail="用户名或密码错误")
    user.last_login_at = datetime.now(UTC)
    db.commit()
    return TokenOut(access_token=create_access_token(user.username, settings.jwt_secret, settings.jwt_expire_minutes))
