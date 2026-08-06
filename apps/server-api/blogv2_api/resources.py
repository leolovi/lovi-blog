"""P4 资源管理接口；与 admin.py 拆分，保持单文件可读和 400 行以内。"""
from datetime import datetime
from io import BytesIO
from pathlib import Path
from uuid import uuid4

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from PIL import ExifTags, Image, ImageOps, UnidentifiedImageError
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from .config import get_settings
from .db import get_db
from .deps import get_current_admin
from .models import Album, GrowthEvent, Note, Photo, Post, Profile, Project, TravelSpot
from .schemas import (
    AlbumDetail, AlbumListItem, AlbumUpsert, GrowthEventOut, GrowthEventUpsert,
    PhotoOut, PhotoReorderIn, PhotoUpdate, ProfileOut, ProfileUpsert, ProjectOut,
    ProjectUpsert, TravelSpotOut, TravelSpotUpsert, VisibilityIn,
)

router = APIRouter(prefix="/api/admin", tags=["admin-resources"], dependencies=[Depends(get_current_admin)])
MAX_BYTES = 15 * 1024 * 1024
ALLOWED = {"image/jpeg", "image/png", "image/webp"}


def apply(entity, body) -> None:
    for key, value in body.model_dump().items():
        setattr(entity, key, value)


def required(db: Session, model, item_id: int, label: str):
    item = db.get(model, item_id)
    if item is None:
        raise HTTPException(404, detail=f"{label}不存在")
    return item


VISIBILITY_MODELS = {
    "posts": (Post, "文章"),
    "notes": (Note, "笔记"),
    "projects": (Project, "作品"),
    "growth": (GrowthEvent, "成长事件"),
    "travel": (TravelSpot, "旅行足迹"),
    "albums": (Album, "相册"),
}


@router.patch("/visibility/{resource}/{item_id}")
def update_visibility(resource: str, item_id: int, body: VisibilityIn, db: Session = Depends(get_db)):
    """只更新可见性，不触碰正文、状态或 published_at。"""
    target = VISIBILITY_MODELS.get(resource)
    if target is None:
        raise HTTPException(404, detail="不支持的内容类型")
    model, label = target
    item = required(db, model, item_id, label)
    item.is_public = body.is_public
    db.commit()
    return {"id": item_id, "is_public": item.is_public}


def unique_slug(db: Session, model, slug: str, current_id: int | None = None) -> None:
    row = db.execute(select(model).where(model.slug == slug)).scalar_one_or_none()
    if row and row.id != current_id:
        raise HTTPException(409, detail="slug 已存在")


# ── projects ──

@router.get("/projects", response_model=list[ProjectOut])
def admin_projects(db: Session = Depends(get_db)):
    return [ProjectOut.model_validate(x) for x in db.execute(select(Project).order_by(Project.sort_order, Project.id)).scalars()]


@router.post("/projects", response_model=ProjectOut, status_code=201)
def create_project(body: ProjectUpsert, db: Session = Depends(get_db)):
    unique_slug(db, Project, body.slug)
    item = Project()
    apply(item, body)
    db.add(item); db.commit(); db.refresh(item)
    return ProjectOut.model_validate(item)


@router.put("/projects/{item_id}", response_model=ProjectOut)
def update_project(item_id: int, body: ProjectUpsert, db: Session = Depends(get_db)):
    item = required(db, Project, item_id, "作品")
    unique_slug(db, Project, body.slug, item_id)
    apply(item, body)
    db.commit(); db.refresh(item)
    return ProjectOut.model_validate(item)


@router.delete("/projects/{item_id}", status_code=204)
def delete_project(item_id: int, db: Session = Depends(get_db)):
    db.delete(required(db, Project, item_id, "作品")); db.commit()


# ── growth / travel ──

@router.get("/growth", response_model=list[GrowthEventOut])
def admin_growth(db: Session = Depends(get_db)):
    return [GrowthEventOut.model_validate(x) for x in db.execute(select(GrowthEvent).order_by(GrowthEvent.event_date.desc(), GrowthEvent.id.desc())).scalars()]


@router.post("/growth", response_model=GrowthEventOut, status_code=201)
def create_growth(body: GrowthEventUpsert, db: Session = Depends(get_db)):
    item = GrowthEvent(); apply(item, body); db.add(item); db.commit(); db.refresh(item)
    return GrowthEventOut.model_validate(item)


@router.put("/growth/{item_id}", response_model=GrowthEventOut)
def update_growth(item_id: int, body: GrowthEventUpsert, db: Session = Depends(get_db)):
    item = required(db, GrowthEvent, item_id, "成长事件"); apply(item, body); db.commit(); db.refresh(item)
    return GrowthEventOut.model_validate(item)


@router.delete("/growth/{item_id}", status_code=204)
def delete_growth(item_id: int, db: Session = Depends(get_db)):
    db.delete(required(db, GrowthEvent, item_id, "成长事件")); db.commit()


@router.get("/travel", response_model=list[TravelSpotOut])
def admin_travel(db: Session = Depends(get_db)):
    return [TravelSpotOut.model_validate(x) for x in db.execute(select(TravelSpot).order_by(TravelSpot.visit_date.desc().nullslast(), TravelSpot.id.desc())).scalars()]


@router.post("/travel", response_model=TravelSpotOut, status_code=201)
def create_travel(body: TravelSpotUpsert, db: Session = Depends(get_db)):
    item = TravelSpot(); apply(item, body); db.add(item); db.commit(); db.refresh(item)
    return TravelSpotOut.model_validate(item)


@router.put("/travel/{item_id}", response_model=TravelSpotOut)
def update_travel(item_id: int, body: TravelSpotUpsert, db: Session = Depends(get_db)):
    item = required(db, TravelSpot, item_id, "旅行足迹"); apply(item, body); db.commit(); db.refresh(item)
    return TravelSpotOut.model_validate(item)


@router.delete("/travel/{item_id}", status_code=204)
def delete_travel(item_id: int, db: Session = Depends(get_db)):
    db.delete(required(db, TravelSpot, item_id, "旅行足迹")); db.commit()


# ── albums / photos ──

def album_out(db: Session, album: Album, detail: bool = False):
    if detail:
        result = AlbumDetail.model_validate(album)
        result.photos = [PhotoOut.model_validate(p) for p in db.execute(select(Photo).where(Photo.album_id == album.id).order_by(Photo.sort_order, Photo.id)).scalars()]
        return result
    result = AlbumListItem.model_validate(album)
    result.photo_count = db.execute(select(func.count()).select_from(Photo).where(Photo.album_id == album.id)).scalar_one()
    cover = db.get(Photo, album.cover_photo_id) if album.cover_photo_id else None
    result.cover = cover.file_400 if cover else None
    return result


def validate_cover(db: Session, album_id: int, photo_id: int | None) -> None:
    if photo_id is not None:
        photo = required(db, Photo, photo_id, "照片")
        if photo.album_id != album_id:
            raise HTTPException(422, detail="封面照片不属于该相册")


@router.get("/albums", response_model=list[AlbumListItem])
def admin_albums(db: Session = Depends(get_db)):
    return [album_out(db, a) for a in db.execute(select(Album).order_by(Album.created_at.desc())).scalars()]


@router.post("/albums", response_model=AlbumDetail, status_code=201)
def create_album(body: AlbumUpsert, db: Session = Depends(get_db)):
    unique_slug(db, Album, body.slug)
    item = Album(slug=body.slug, title=body.title, description=body.description, is_public=body.is_public)
    db.add(item); db.flush(); validate_cover(db, item.id, body.cover_photo_id)
    item.cover_photo_id = body.cover_photo_id; db.commit(); db.refresh(item)
    return album_out(db, item, True)


@router.get("/albums/{item_id}", response_model=AlbumDetail)
def get_admin_album(item_id: int, db: Session = Depends(get_db)):
    return album_out(db, required(db, Album, item_id, "相册"), True)


@router.put("/albums/{item_id}", response_model=AlbumDetail)
def update_album(item_id: int, body: AlbumUpsert, db: Session = Depends(get_db)):
    item = required(db, Album, item_id, "相册"); unique_slug(db, Album, body.slug, item_id)
    validate_cover(db, item_id, body.cover_photo_id); apply(item, body); db.commit(); db.refresh(item)
    return album_out(db, item, True)


@router.delete("/albums/{item_id}", status_code=204)
def delete_album(item_id: int, db: Session = Depends(get_db)):
    db.delete(required(db, Album, item_id, "相册")); db.commit()


def exif_of(image: Image.Image) -> dict:
    wanted = {"Model", "LensModel", "FocalLength", "ExposureTime", "ISOSpeedRatings", "DateTimeOriginal"}
    return {ExifTags.TAGS.get(k, str(k)): str(v) for k, v in image.getexif().items() if ExifTags.TAGS.get(k) in wanted}


def save_webp(image: Image.Image, path: Path, width: int | None, quality: int) -> None:
    copy = image.copy()
    if width:
        copy.thumbnail((width, 100000), Image.Resampling.LANCZOS)
    copy.save(path, "WEBP", quality=quality, method=6)


@router.post("/albums/{item_id}/photos", response_model=PhotoOut, status_code=201)
async def upload_photo(item_id: int, file: UploadFile = File(...), db: Session = Depends(get_db)):
    album = required(db, Album, item_id, "相册")
    if file.content_type not in ALLOWED:
        raise HTTPException(415, detail="仅支持 jpg/png/webp")
    raw = await file.read()
    if len(raw) > MAX_BYTES:
        raise HTTPException(413, detail="单张上限 15MB")
    try:
        source = Image.open(BytesIO(raw))
        exif = exif_of(source)
        image = ImageOps.exif_transpose(source).convert("RGB")
    except (UnidentifiedImageError, OSError) as exc:
        raise HTTPException(422, detail="不是有效图片") from exc
    root = Path(get_settings().media_root) / "photos" / str(album.id)
    for name in ("orig", "1200", "400"):
        (root / name).mkdir(parents=True, exist_ok=True)
    stem = uuid4().hex
    save_webp(image, root / "orig" / f"{stem}.webp", None, 95)
    save_webp(image, root / "1200" / f"{stem}.webp", 1200, 88)
    save_webp(image, root / "400" / f"{stem}.webp", 400, 82)
    order = db.execute(select(func.coalesce(func.max(Photo.sort_order), -1)).where(Photo.album_id == album.id)).scalar_one() + 1
    photo = Photo(album_id=album.id, file_orig=f"/media/photos/{album.id}/orig/{stem}.webp", file_1200=f"/media/photos/{album.id}/1200/{stem}.webp", file_400=f"/media/photos/{album.id}/400/{stem}.webp", width=image.width, height=image.height, exif=exif, taken_at=None, sort_order=order)
    db.add(photo); db.commit(); db.refresh(photo)
    return PhotoOut.model_validate(photo)


@router.put("/photos/{item_id}", response_model=PhotoOut)
def update_photo(item_id: int, body: PhotoUpdate, db: Session = Depends(get_db)):
    photo = required(db, Photo, item_id, "照片")
    for key, value in body.model_dump(exclude_unset=True).items(): setattr(photo, key, value)
    db.commit(); db.refresh(photo); return PhotoOut.model_validate(photo)


@router.delete("/photos/{item_id}", status_code=204)
def delete_photo(item_id: int, db: Session = Depends(get_db)):
    photo = required(db, Photo, item_id, "照片")
    album = db.get(Album, photo.album_id)
    if album and album.cover_photo_id == photo.id: album.cover_photo_id = None
    db.delete(photo); db.commit()


@router.put("/albums/{item_id}/reorder", response_model=list[PhotoOut])
def reorder_photos(item_id: int, body: PhotoReorderIn, db: Session = Depends(get_db)):
    required(db, Album, item_id, "相册")
    rows = db.execute(select(Photo).where(Photo.album_id == item_id)).scalars().all()
    if len(rows) != len(body.photo_ids) or {p.id for p in rows} != set(body.photo_ids):
        raise HTTPException(422, detail="照片顺序必须恰好包含相册全部照片")
    by_id = {p.id: p for p in rows}
    for order, photo_id in enumerate(body.photo_ids): by_id[photo_id].sort_order = order
    db.commit()
    return [PhotoOut.model_validate(by_id[p]) for p in body.photo_ids]


# ── profile ──

@router.put("/profile", response_model=ProfileOut)
def update_profile(body: ProfileUpsert, db: Session = Depends(get_db)):
    item = db.get(Profile, 1)
    if item is None:
        item = Profile(id=1, data=body.data); db.add(item)
    else:
        item.data = body.data
    db.commit(); return ProfileOut(data=item.data)
