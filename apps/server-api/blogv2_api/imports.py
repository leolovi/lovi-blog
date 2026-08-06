"""md 批量导入：frontmatter 取元数据，正文存 md_content；冲突跳过不覆盖"""
from datetime import UTC, date, datetime

import frontmatter
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy import select
from sqlalchemy.orm import Session

from .admin import sync_tags
from .db import get_db
from .deps import get_current_admin
from .models import Note, Post
from .schemas import ImportResultOut

router = APIRouter(
    prefix="/api/admin/import",
    tags=["admin"],
    dependencies=[Depends(get_current_admin)],
)


def _slug_from_filename(filename: str | None) -> str:
    stem = (filename or "untitled").rsplit("/", 1)[-1]
    return stem[:-3] if stem.endswith(".md") else stem


def _to_datetime(value) -> datetime | None:
    if isinstance(value, datetime):
        return value
    if isinstance(value, date):
        return datetime(value.year, value.month, value.day, tzinfo=UTC)
    if isinstance(value, str):
        try:
            return datetime.fromisoformat(value)
        except ValueError:
            return None
    return None


@router.post("/md", response_model=ImportResultOut)
async def import_md(
    files: list[UploadFile] = File(...),
    target: str = Form("post"),
    db: Session = Depends(get_db),
):
    if target not in ("post", "note"):
        raise HTTPException(422, detail="target 只支持 post / note")
    model = Post if target == "post" else Note
    created, skipped = 0, []
    for f in files:
        raw = (await f.read()).decode("utf-8", errors="replace")
        try:
            doc = frontmatter.loads(raw)
        except Exception:
            skipped.append(f"{f.filename}（frontmatter 解析失败）")
            continue
        slug = str(doc.get("slug") or _slug_from_filename(f.filename))
        if db.execute(select(model).where(model.slug == slug)).scalar_one_or_none():
            skipped.append(f"{f.filename}（slug 已存在）")
            continue
        entity = model(
            slug=slug,
            title=str(doc.get("title") or slug),
            summary=doc.get("summary") or doc.get("description"),
            md_content=doc.content,
            cover=doc.get("cover"),
            status=str(doc.get("status") or "draft"),
        )
        if entity.status == "published":
            published = doc.get("date") or doc.get("published_at")
            entity.published_at = _to_datetime(published) or datetime.now(UTC)
        if target == "note":
            entity.maturity = str(doc.get("maturity") or "seedling")
        db.add(entity)
        db.flush()
        tags = doc.get("tags") or []
        if isinstance(tags, str):
            tags = [t.strip() for t in tags.split(",")]
        sync_tags(db, target, entity.id, [str(t) for t in tags])
        created += 1
    db.commit()
    return ImportResultOut(created=created, skipped=skipped)
