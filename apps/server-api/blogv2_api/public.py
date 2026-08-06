"""公开只读接口：Astro SSR 消费；文章和笔记永远只露出 published。"""
from collections import Counter

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import Select, func, or_, select
from sqlalchemy.orm import Session

from .db import get_db
from .models import Album, GrowthEvent, Note, Photo, Post, Profile, Project, Tag, Tagging, TravelSpot
from .schemas import (
    AlbumDetail,
    AlbumListItem,
    GrowthEventOut,
    NoteDetail,
    NoteListItem,
    PageOut,
    PhotoOut,
    PostDetail,
    PostListItem,
    ProfileOut,
    ProjectOut,
    SearchItem,
    SearchOut,
    TravelOut,
    TravelSpotOut,
)

router = APIRouter(prefix="/api", tags=["public"])


def tags_of(db: Session, target_type: str, target_id: int) -> list[str]:
    rows = db.execute(
        select(Tag.name)
        .join(Tagging, Tagging.tag_id == Tag.id)
        .where(Tagging.target_type == target_type, Tagging.target_id == target_id)
        .order_by(Tag.name)
    ).scalars().all()
    return list(rows)


def _filter_by_tag(stmt: Select, model: type, target_type: str, tag: str) -> Select:
    return (
        stmt.join(Tagging, (Tagging.target_id == model.id) & (Tagging.target_type == target_type))
        .join(Tag, Tag.id == Tagging.tag_id)
        .where(Tag.name == tag)
    )


@router.get("/posts", response_model=PageOut[PostListItem])
def list_posts(page: int = Query(1, ge=1), size: int = Query(10, ge=1, le=50), tag: str | None = None, db: Session = Depends(get_db)):
    stmt = select(Post).where(Post.status == "published", Post.is_public.is_(True))
    count_stmt = select(func.count()).select_from(Post).where(Post.status == "published", Post.is_public.is_(True))
    if tag:
        stmt = _filter_by_tag(stmt, Post, "post", tag)
        count_stmt = _filter_by_tag(count_stmt, Post, "post", tag)
    total = db.execute(count_stmt).scalar_one()
    rows = db.execute(stmt.order_by(Post.pinned.desc(), Post.published_at.desc()).offset((page - 1) * size).limit(size)).scalars().all()
    items = []
    for row in rows:
        item = PostListItem.model_validate(row)
        item.tags = tags_of(db, "post", row.id)
        items.append(item)
    return PageOut[PostListItem](items=items, total=total, page=page, size=size)


@router.get("/posts/{slug}", response_model=PostDetail)
def get_post(slug: str, db: Session = Depends(get_db)):
    row = db.execute(select(Post).where(Post.slug == slug, Post.status == "published", Post.is_public.is_(True))).scalar_one_or_none()
    if row is None:
        raise HTTPException(404, detail="文章不存在")
    item = PostDetail.model_validate(row)
    item.tags = tags_of(db, "post", row.id)
    return item


@router.get("/notes", response_model=PageOut[NoteListItem])
def list_notes(page: int = Query(1, ge=1), size: int = Query(20, ge=1, le=50), tag: str | None = None, maturity: str | None = None, db: Session = Depends(get_db)):
    stmt = select(Note).where(Note.status == "published", Note.is_public.is_(True))
    count_stmt = select(func.count()).select_from(Note).where(Note.status == "published", Note.is_public.is_(True))
    if maturity:
        stmt, count_stmt = stmt.where(Note.maturity == maturity), count_stmt.where(Note.maturity == maturity)
    if tag:
        stmt, count_stmt = _filter_by_tag(stmt, Note, "note", tag), _filter_by_tag(count_stmt, Note, "note", tag)
    total = db.execute(count_stmt).scalar_one()
    rows = db.execute(stmt.order_by(Note.pinned.desc(), Note.published_at.desc()).offset((page - 1) * size).limit(size)).scalars().all()
    items = []
    for row in rows:
        item = NoteListItem.model_validate(row)
        item.tags = tags_of(db, "note", row.id)
        items.append(item)
    return PageOut[NoteListItem](items=items, total=total, page=page, size=size)


@router.get("/notes/{slug}", response_model=NoteDetail)
def get_note(slug: str, db: Session = Depends(get_db)):
    row = db.execute(select(Note).where(Note.slug == slug, Note.status == "published", Note.is_public.is_(True))).scalar_one_or_none()
    if row is None:
        raise HTTPException(404, detail="笔记不存在")
    item = NoteDetail.model_validate(row)
    item.tags = tags_of(db, "note", row.id)
    return item


@router.get("/projects", response_model=list[ProjectOut])
def list_projects(db: Session = Depends(get_db)):
    return [ProjectOut.model_validate(row) for row in db.execute(select(Project).where(Project.is_public.is_(True)).order_by(Project.sort_order, Project.id)).scalars()]


@router.get("/growth", response_model=list[GrowthEventOut])
def list_growth(type: str | None = None, db: Session = Depends(get_db)):
    stmt = select(GrowthEvent).where(GrowthEvent.is_public.is_(True))
    if type:
        stmt = stmt.where(GrowthEvent.type == type)
    return [GrowthEventOut.model_validate(row) for row in db.execute(stmt.order_by(GrowthEvent.event_date.desc(), GrowthEvent.id.desc())).scalars()]


def _photo(row: Photo) -> PhotoOut:
    return PhotoOut.model_validate(row)


@router.get("/travel", response_model=TravelOut)
def list_travel(db: Session = Depends(get_db)):
    spots = db.execute(select(TravelSpot).where(TravelSpot.is_public.is_(True)).order_by(TravelSpot.visit_date.desc().nullslast(), TravelSpot.id.desc())).scalars().all()
    counts = Counter((s.province_code, s.province_name) for s in spots)
    provinces = [{"code": code, "name": name, "spot_count": count} for (code, name), count in sorted(counts.items())]
    return TravelOut(provinces=provinces, spots=[TravelSpotOut.model_validate(s) for s in spots])


@router.get("/albums", response_model=list[AlbumListItem])
def list_albums(db: Session = Depends(get_db)):
    albums = db.execute(select(Album).where(Album.is_public.is_(True)).order_by(Album.created_at.desc())).scalars().all()
    out = []
    for album in albums:
        count = db.execute(select(func.count()).select_from(Photo).where(Photo.album_id == album.id)).scalar_one()
        cover = db.get(Photo, album.cover_photo_id) if album.cover_photo_id else None
        item = AlbumListItem.model_validate(album)
        item.cover, item.photo_count = (cover.file_400 if cover else None), count
        out.append(item)
    return out


@router.get("/albums/{slug}", response_model=AlbumDetail)
def get_album(slug: str, db: Session = Depends(get_db)):
    album = db.execute(select(Album).where(Album.slug == slug, Album.is_public.is_(True))).scalar_one_or_none()
    if album is None:
        raise HTTPException(404, detail="相册不存在")
    item = AlbumDetail.model_validate(album)
    item.photos = [_photo(p) for p in db.execute(select(Photo).where(Photo.album_id == album.id).order_by(Photo.sort_order, Photo.id)).scalars()]
    return item


@router.get("/profile", response_model=ProfileOut)
def get_profile(db: Session = Depends(get_db)):
    profile = db.get(Profile, 1)
    return ProfileOut(data=profile.data if profile else {})


def _search_score(query: str, title: str, summary: str | None, tags: list[str]) -> int:
    needle = query.casefold()
    title_text = title.casefold()
    score = 80 if title_text == needle else 45 if title_text.startswith(needle) else 28 if needle in title_text else 0
    score += 12 if summary and needle in summary.casefold() else 0
    score += sum(18 for tag in tags if needle in tag.casefold())
    return score


@router.get("/search", response_model=SearchOut)
def search_content(
    q: str = Query(min_length=1, max_length=80),
    limit: int = Query(10, ge=1, le=20),
    db: Session = Depends(get_db),
):
    """轻量站内搜索：仅搜已发布文章/笔记与作品，返回排序后的短摘要。"""
    query = " ".join(q.split())
    pattern = f"%{query}%"
    matched_tags = db.execute(
        select(Tagging.target_type, Tagging.target_id)
        .join(Tag, Tag.id == Tagging.tag_id)
        .where(Tag.name.ilike(pattern))
    ).all()
    post_tag_ids = [target_id for target_type, target_id in matched_tags if target_type == "post"]
    note_tag_ids = [target_id for target_type, target_id in matched_tags if target_type == "note"]
    post_match = or_(Post.title.ilike(pattern), Post.summary.ilike(pattern), Post.md_content.ilike(pattern))
    note_match = or_(Note.title.ilike(pattern), Note.summary.ilike(pattern), Note.md_content.ilike(pattern))
    if post_tag_ids:
        post_match = or_(post_match, Post.id.in_(post_tag_ids))
    if note_tag_ids:
        note_match = or_(note_match, Note.id.in_(note_tag_ids))
    posts = db.execute(select(Post).where(Post.status == "published", Post.is_public.is_(True), post_match).limit(30)).scalars().all()
    notes = db.execute(select(Note).where(Note.status == "published", Note.is_public.is_(True), note_match).limit(30)).scalars().all()
    projects = db.execute(
        select(Project).where(Project.is_public.is_(True), or_(Project.title.ilike(pattern), Project.summary.ilike(pattern))).limit(20)
    ).scalars().all()
    items: list[SearchItem] = []
    for row in posts:
        tags = tags_of(db, "post", row.id)
        items.append(SearchItem(type="post", slug=row.slug, title=row.title, summary=row.summary, tags=tags, published_at=row.published_at, score=_search_score(query, row.title, row.summary, tags)))
    for row in notes:
        tags = tags_of(db, "note", row.id)
        items.append(SearchItem(type="note", slug=row.slug, title=row.title, summary=row.summary, tags=tags, published_at=row.published_at, score=_search_score(query, row.title, row.summary, tags)))
    for row in projects:
        tags = [str(value) for value in (row.tech or [])]
        items.append(SearchItem(type="project", slug=row.slug, title=row.title, summary=row.summary, tags=tags, score=_search_score(query, row.title, row.summary, tags)))
    items.sort(key=lambda item: (item.score, item.published_at.timestamp() if item.published_at else 0), reverse=True)
    return SearchOut(items=items[:limit], query=query)
