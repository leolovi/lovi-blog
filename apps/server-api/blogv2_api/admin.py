"""管理接口：整个 router 挂 get_current_admin，无匿名口子"""
import re
from datetime import datetime, timezone
from pathlib import Path
from uuid import uuid4

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile
from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from .config import get_settings
from .db import get_db
from .deps import get_current_admin
from .models import Note, Post, Project, Tag, Tagging
from .public import tags_of
from .schemas import (
    MediaOut,
    NoteDetail,
    NoteUpsert,
    PageOut,
    PostDetail,
    PostUpsert,
    StatsLatestOut,
    StatsOut,
)

router = APIRouter(
    prefix="/api/admin", tags=["admin"], dependencies=[Depends(get_current_admin)]
)


def slugify_tag(name: str) -> str:
    s = re.sub(r"[^\w\u4e00-\u9fff]+", "-", name.strip().lower()).strip("-")
    return s or "tag"


def sync_tags(db: Session, target_type: str, target_id: int, names: list[str]) -> None:
    """重建该对象的标签关联；tags 表按 name upsert，重跑安全"""
    db.execute(
        delete(Tagging).where(
            Tagging.target_type == target_type, Tagging.target_id == target_id
        )
    )
    for name in dict.fromkeys(n.strip() for n in names if n.strip()):
        tag = db.execute(select(Tag).where(Tag.name == name)).scalar_one_or_none()
        if tag is None:
            tag = Tag(name=name, slug=slugify_tag(name))
            db.add(tag)
            db.flush()
        db.add(Tagging(tag_id=tag.id, target_type=target_type, target_id=target_id))


def _apply(entity, body, exclude: set[str]) -> None:
    for key, value in body.model_dump(exclude=exclude).items():
        setattr(entity, key, value)


def _touch_published(entity) -> None:
    """契约：首次发布自动置 published_at（已有首发时间则不重置）"""
    if entity.status == "published" and entity.published_at is None:
        entity.published_at = datetime.now(timezone.utc)


# ── posts ──


@router.get("/posts", response_model=PageOut[PostDetail])
def admin_list_posts(
    page: int = Query(1, ge=1),
    size: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
):
    total = db.execute(select(func.count()).select_from(Post)).scalar_one()
    rows = db.execute(
        select(Post).order_by(Post.updated_at.desc()).offset((page - 1) * size).limit(size)
    ).scalars().all()
    items = []
    for r in rows:
        item = PostDetail.model_validate(r)
        item.tags = tags_of(db, "post", r.id)
        items.append(item)
    return PageOut[PostDetail](items=items, total=total, page=page, size=size)


@router.post("/posts", response_model=PostDetail, status_code=201)
def create_post(body: PostUpsert, db: Session = Depends(get_db)):
    if db.execute(select(Post).where(Post.slug == body.slug)).scalar_one_or_none():
        raise HTTPException(409, detail="slug 已存在")
    post = Post()
    _apply(post, body, exclude={"tags"})
    _touch_published(post)
    db.add(post)
    db.flush()
    sync_tags(db, "post", post.id, body.tags)
    db.commit()
    db.refresh(post)
    item = PostDetail.model_validate(post)
    item.tags = tags_of(db, "post", post.id)
    return item


@router.put("/posts/{post_id}", response_model=PostDetail)
def update_post(post_id: int, body: PostUpsert, db: Session = Depends(get_db)):
    post = db.get(Post, post_id)
    if post is None:
        raise HTTPException(404, detail="文章不存在")
    _apply(post, body, exclude={"tags"})
    _touch_published(post)
    sync_tags(db, "post", post.id, body.tags)
    db.commit()
    db.refresh(post)
    item = PostDetail.model_validate(post)
    item.tags = tags_of(db, "post", post.id)
    return item


@router.delete("/posts/{post_id}", status_code=204)
def delete_post(post_id: int, db: Session = Depends(get_db)):
    post = db.get(Post, post_id)
    if post is None:
        raise HTTPException(404, detail="文章不存在")
    db.execute(
        delete(Tagging).where(Tagging.target_type == "post", Tagging.target_id == post_id)
    )
    db.delete(post)
    db.commit()


# ── notes ──


@router.get("/notes", response_model=PageOut[NoteDetail])
def admin_list_notes(
    page: int = Query(1, ge=1),
    size: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
):
    total = db.execute(select(func.count()).select_from(Note)).scalar_one()
    rows = db.execute(
        select(Note).order_by(Note.updated_at.desc()).offset((page - 1) * size).limit(size)
    ).scalars().all()
    items = []
    for r in rows:
        item = NoteDetail.model_validate(r)
        item.tags = tags_of(db, "note", r.id)
        items.append(item)
    return PageOut[NoteDetail](items=items, total=total, page=page, size=size)


@router.post("/notes", response_model=NoteDetail, status_code=201)
def create_note(body: NoteUpsert, db: Session = Depends(get_db)):
    if db.execute(select(Note).where(Note.slug == body.slug)).scalar_one_or_none():
        raise HTTPException(409, detail="slug 已存在")
    note = Note()
    _apply(note, body, exclude={"tags"})
    _touch_published(note)
    db.add(note)
    db.flush()
    sync_tags(db, "note", note.id, body.tags)
    db.commit()
    db.refresh(note)
    item = NoteDetail.model_validate(note)
    item.tags = tags_of(db, "note", note.id)
    return item


@router.put("/notes/{note_id}", response_model=NoteDetail)
def update_note(note_id: int, body: NoteUpsert, db: Session = Depends(get_db)):
    note = db.get(Note, note_id)
    if note is None:
        raise HTTPException(404, detail="笔记不存在")
    _apply(note, body, exclude={"tags"})
    _touch_published(note)
    sync_tags(db, "note", note.id, body.tags)
    db.commit()
    db.refresh(note)
    item = NoteDetail.model_validate(note)
    item.tags = tags_of(db, "note", note.id)
    return item


@router.delete("/notes/{note_id}", status_code=204)
def delete_note(note_id: int, db: Session = Depends(get_db)):
    note = db.get(Note, note_id)
    if note is None:
        raise HTTPException(404, detail="笔记不存在")
    db.execute(
        delete(Tagging).where(Tagging.target_type == "note", Tagging.target_id == note_id)
    )
    db.delete(note)
    db.commit()


# ── 仪表盘 & 媒体 ──

ALLOWED_MEDIA = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "image/gif": ".gif",
}
MEDIA_MAX_BYTES = 15 * 1024 * 1024


@router.get("/stats", response_model=StatsOut)
def dashboard_stats(db: Session = Depends(get_db)):
    def count_of(model) -> int:
        return db.execute(select(func.count()).select_from(model)).scalar_one()

    published = db.execute(
        select(func.count()).select_from(Post).where(Post.status == "published")
    ).scalar_one()
    latest_row = db.execute(
        select(Post)
        .where(Post.status == "published")
        .order_by(Post.published_at.desc())
        .limit(1)
    ).scalar_one_or_none()
    return StatsOut(
        posts=count_of(Post),
        published_posts=published,
        notes=count_of(Note),
        projects=count_of(Project),
        tags=count_of(Tag),
        latest=StatsLatestOut.model_validate(latest_row) if latest_row else None,
    )


@router.post("/media", response_model=MediaOut, status_code=201)
async def upload_media(file: UploadFile = File(...)):
    ext = ALLOWED_MEDIA.get(file.content_type or "")
    if ext is None:
        raise HTTPException(415, detail="仅支持 jpg/png/webp/gif")
    data = await file.read()
    if len(data) > MEDIA_MAX_BYTES:
        raise HTTPException(413, detail="单张上限 15MB")
    ym = datetime.now(timezone.utc).strftime("%Y%m")
    directory = Path(get_settings().media_root) / "editor" / ym
    directory.mkdir(parents=True, exist_ok=True)
    name = f"{uuid4().hex}{ext}"
    (directory / name).write_bytes(data)
    return MediaOut(url=f"/media/editor/{ym}/{name}")
