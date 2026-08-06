"""应用配置：环境变量大小写不敏感，DATABASE_URL -> database_url"""
from functools import lru_cache

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    database_url: str
    jwt_secret: str
    jwt_expire_minutes: int = 720
    admin_username: str = "lovi"
    admin_init_password: str | None = None
    media_root: str = "/srv/blog/media"


@lru_cache
def get_settings() -> Settings:
    return Settings()
