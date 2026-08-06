"""站点资源上传：旅行地图 GeoJSON 与站点图片；文件落盘 media 目录，经 nginx /media 直出。

- GET/PUT /api/admin/assets/geo/provinces 全国省级边界 -> {media_root}/geo/china.json
- GET/PUT /api/admin/assets/geo/cities    全国市级边界 -> {media_root}/geo/china-cities.json
- GET/PUT /api/admin/assets/geo           兼容旧版，等同 provinces
- GET    /api/admin/assets/images         列出站点图片（{media_root}/site/）
- POST   /api/admin/assets/images         上传站点图片（保持原格式，文件名安全化）
- DELETE /api/admin/assets/images/{name}  删除站点图片

v1.0（2026-07-29）：初版（地理数据与站点图片改为后台上传）。
"""
import json
import re
from datetime import datetime, timezone
from pathlib import Path
from uuid import uuid4

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile

from .config import get_settings
from .deps import get_current_admin

router = APIRouter(prefix="/api/admin/assets", tags=["admin-assets"], dependencies=[Depends(get_current_admin)])

GEO_MAX = 30 * 1024 * 1024
IMAGE_MAX = 15 * 1024 * 1024
IMAGE_EXT = {
    "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp",
    "image/svg+xml": ".svg", "image/gif": ".gif",
    "image/x-icon": ".ico", "image/vnd.microsoft.icon": ".ico",
}
SAFE_NAME = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]*$")


GEO_TARGETS = {
    "provinces": ("china.json", "全国省级"),
    "cities": ("china-cities.json", "全国市级"),
}


def geo_path(kind: str = "provinces") -> Path:
    target = GEO_TARGETS.get(kind)
    if target is None:
        raise HTTPException(404, detail="不支持的地图层级")
    return Path(get_settings().media_root) / "geo" / target[0]


def site_dir() -> Path:
    path = Path(get_settings().media_root) / "site"
    path.mkdir(parents=True, exist_ok=True)
    return path


def mtime_iso(path: Path) -> str:
    return datetime.fromtimestamp(path.stat().st_mtime, tz=timezone.utc).isoformat()


def image_info(path: Path) -> dict:
    return {"name": path.name, "url": f"/media/site/{path.name}", "size": path.stat().st_size, "updated_at": mtime_iso(path)}


def geo_status(kind: str) -> dict:
    path = geo_path(kind)
    url = f"/media/geo/{path.name}"
    if not path.is_file():
        return {"exists": False, "size": None, "updated_at": None, "url": url}
    return {"exists": True, "size": path.stat().st_size, "updated_at": mtime_iso(path), "url": url}


def validate_geo_level(data: dict, kind: str) -> None:
    features = data["features"]
    levels = [str((feature.get("properties") or {}).get("level") or "") for feature in features]
    known = [level for level in levels if level]
    if kind == "provinces":
        province_ratio = sum(level == "province" for level in known) / len(known) if known else 0
        if (known and province_ratio < 0.5) or (not known and len(features) > 80):
            raise HTTPException(422, detail="这里需要全国省级边界；市级文件请上传到“全国市级边界”")
    elif kind == "cities" and known and all(level == "province" for level in known):
        raise HTTPException(422, detail="这里需要全国市级边界，当前文件只有省级要素")


@router.get("/geo")
def get_geo_status() -> dict:
    return geo_status("provinces")


@router.get("/geo/{kind}")
def get_geo_status_by_kind(kind: str) -> dict:
    return geo_status(kind)


async def save_geo(kind: str, file: UploadFile) -> dict:
    raw = await file.read()
    if len(raw) > GEO_MAX:
        raise HTTPException(413, detail="GeoJSON 上限 30MB")
    try:
        data = json.loads(raw)
    except ValueError as exc:
        raise HTTPException(422, detail="不是有效 JSON 文件") from exc
    if not isinstance(data, dict) or data.get("type") != "FeatureCollection" or not isinstance(data.get("features"), list) or not data["features"]:
        raise HTTPException(422, detail="需要 GeoJSON FeatureCollection（含非空 features 数组）")
    geo_path(kind)  # 先验证 kind
    validate_geo_level(data, kind)
    path = geo_path(kind)
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_name(f".{path.name}.{uuid4().hex[:6]}.tmp")
    tmp.write_bytes(raw)
    tmp.replace(path)  # 原子替换：前台读取不会遇到半写文件
    return geo_status(kind)


@router.put("/geo")
async def upload_geo(file: UploadFile = File(...)) -> dict:
    return await save_geo("provinces", file)


@router.put("/geo/{kind}")
async def upload_geo_by_kind(kind: str, file: UploadFile = File(...)) -> dict:
    return await save_geo(kind, file)


@router.get("/images")
def list_images() -> list[dict]:
    return sorted((image_info(f) for f in site_dir().iterdir() if f.is_file()), key=lambda x: x["name"])


@router.post("/images", status_code=201)
async def upload_image(file: UploadFile = File(...)) -> dict:
    if file.content_type not in IMAGE_EXT:
        raise HTTPException(415, detail="仅支持 jpg/png/webp/svg/gif/ico")
    raw = await file.read()
    if len(raw) > IMAGE_MAX:
        raise HTTPException(413, detail="单张上限 15MB")
    ext = IMAGE_EXT[file.content_type]
    stem = re.sub(r"[^A-Za-z0-9_-]+", "-", Path(file.filename or "image").stem).strip("-").lower() or uuid4().hex[:8]
    target = site_dir() / f"{stem}{ext}"
    if target.exists():
        target = site_dir() / f"{stem}-{uuid4().hex[:6]}{ext}"
    target.write_bytes(raw)
    return image_info(target)


@router.delete("/images/{name}", status_code=204)
def delete_image(name: str) -> None:
    if not SAFE_NAME.match(name):
        raise HTTPException(422, detail="非法文件名")
    path = site_dir() / name
    if not path.is_file():
        raise HTTPException(404, detail="文件不存在")
    path.unlink()
