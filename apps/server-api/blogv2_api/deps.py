"""鉴权依赖：Bearer JWT → username，失败统一 401"""
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from .config import Settings, get_settings
from .security import decode_access_token

_bearer = HTTPBearer(auto_error=False)


def get_current_admin(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer),
    settings: Settings = Depends(get_settings),
) -> str:
    if credentials is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, detail="未提供凭证")
    username = decode_access_token(credentials.credentials, settings.jwt_secret)
    if username is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, detail="凭证无效或已过期")
    return username
