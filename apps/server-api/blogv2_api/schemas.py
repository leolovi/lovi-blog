"""接口模型：字段名与 docs/api-contract-v1.md/db-schema-v1.md 逐字对齐。"""
from datetime import date, datetime
from typing import Any, Generic, TypeVar

from pydantic import BaseModel, ConfigDict, Field

T = TypeVar("T")
ORM = ConfigDict(from_attributes=True)


class PageOut(BaseModel, Generic[T]):
    items: list[T]
    total: int
    page: int
    size: int


class SearchItem(BaseModel):
    type: str
    slug: str
    title: str
    summary: str | None = None
    tags: list[str] = []
    published_at: datetime | None = None
    score: int = 0


class SearchOut(BaseModel):
    items: list[SearchItem]
    query: str


class LoginIn(BaseModel):
    username: str
    password: str


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"


class PostBase(BaseModel):
    slug: str = Field(max_length=200)
    title: str = Field(max_length=300)
    summary: str | None = None
    cover: str | None = None
    status: str = "draft"
    pinned: bool = False
    is_public: bool = True
    published_at: datetime | None = None


class PostUpsert(PostBase):
    md_content: str = ""
    tags: list[str] = []


class PostListItem(PostBase):
    model_config = ORM
    id: int
    tags: list[str] = []


class PostDetail(PostListItem):
    md_content: str


class NoteUpsert(PostUpsert):
    maturity: str = "seedling"
    watered_at: datetime | None = None


class NoteListItem(PostListItem):
    maturity: str
    watered_at: datetime | None = None


class NoteDetail(NoteListItem):
    md_content: str


class ImportResultOut(BaseModel):
    created: int
    skipped: list[str]


class VisibilityIn(BaseModel):
    is_public: bool


class ProjectUpsert(BaseModel):
    slug: str = Field(max_length=200)
    title: str = Field(max_length=300)
    summary: str | None = None
    period: str | None = None
    tech: list[str] = []
    repo_url: str | None = None
    demo_url: str | None = None
    highlights_md: str | None = None
    sort_order: int = 0
    is_public: bool = True


class ProjectOut(ProjectUpsert):
    model_config = ORM
    id: int


class GrowthEventUpsert(BaseModel):
    event_date: date
    type: str
    title: str = Field(max_length=300)
    description_md: str | None = None
    related_post_id: int | None = None
    is_public: bool = True


class GrowthEventOut(GrowthEventUpsert):
    model_config = ORM
    id: int


class TravelSpotUpsert(BaseModel):
    province_code: str = Field(min_length=6, max_length=6)
    province_name: str = Field(max_length=50)
    city_code: str | None = Field(default=None, max_length=6)
    city_name: str | None = Field(default=None, max_length=50)
    name: str = Field(max_length=200)
    lng: float = Field(ge=-180, le=180)
    lat: float = Field(ge=-90, le=90)
    visit_date: date | None = None
    category: str = Field(default="trip", max_length=32)
    summary_md: str | None = None
    album_id: int | None = None
    post_id: int | None = None
    is_public: bool = True


class TravelSpotOut(TravelSpotUpsert):
    model_config = ORM
    id: int


class TravelOut(BaseModel):
    provinces: list[dict[str, Any]]
    spots: list[TravelSpotOut]


class AlbumUpsert(BaseModel):
    slug: str = Field(max_length=200)
    title: str = Field(max_length=300)
    description: str | None = None
    cover_photo_id: int | None = None
    is_public: bool = True


class PhotoOut(BaseModel):
    model_config = ORM
    id: int
    album_id: int
    file_orig: str
    file_1200: str
    file_400: str
    width: int | None = None
    height: int | None = None
    exif: dict[str, Any] | None = None
    taken_at: datetime | None = None
    sort_order: int


class PhotoUpdate(BaseModel):
    taken_at: datetime | None = None
    sort_order: int | None = Field(default=None, ge=0)


class PhotoReorderIn(BaseModel):
    photo_ids: list[int] = Field(min_length=1)


class AlbumListItem(AlbumUpsert):
    model_config = ORM
    id: int
    created_at: datetime
    cover: str | None = None
    photo_count: int = 0


class AlbumDetail(AlbumUpsert):
    model_config = ORM
    id: int
    created_at: datetime
    photos: list[PhotoOut] = []


class ProfileOut(BaseModel):
    data: dict[str, Any]


class ProfileUpsert(ProfileOut):
    pass


class MediaOut(BaseModel):
    url: str


class StatsLatestOut(BaseModel):
    model_config = ORM
    slug: str
    title: str
    published_at: datetime | None = None


class StatsOut(BaseModel):
    posts: int
    published_posts: int
    notes: int
    projects: int
    tags: int
    latest: StatsLatestOut | None = None
