"""ORM 模型：与 docs/db-schema-v1.md 逐字段对齐；L2：PG 时间戳统一 CURRENT_TIMESTAMP"""
from __future__ import annotations

from datetime import date, datetime
from decimal import Decimal

from sqlalchemy import (
    BigInteger,
    Boolean,
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    Text,
    text,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from .db import Base

NOW = text("CURRENT_TIMESTAMP")


class AdminUser(Base):
    __tablename__ = "admin_user"
    __table_args__ = (CheckConstraint("id = 1", name="admin_user_single_row"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, default=1)
    username: Mapped[str] = mapped_column(String(64), unique=True)
    password_hash: Mapped[str] = mapped_column(String(128))
    last_login_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class Post(Base):
    __tablename__ = "posts"
    __table_args__ = (
        CheckConstraint("status IN ('draft','published')", name="posts_status_check"),
        Index("idx_posts_status_published_at", "status", text("published_at DESC")),
    )

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    slug: Mapped[str] = mapped_column(String(200), unique=True)
    title: Mapped[str] = mapped_column(String(300))
    summary: Mapped[str | None] = mapped_column(Text)
    md_content: Mapped[str] = mapped_column(Text, default="")
    cover: Mapped[str | None] = mapped_column(String(500))
    status: Mapped[str] = mapped_column(String(16), default="draft", server_default="draft")
    pinned: Mapped[bool] = mapped_column(Boolean, default=False, server_default=text("false"))
    is_public: Mapped[bool] = mapped_column(Boolean, default=True, server_default=text("true"))
    published_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=NOW)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=NOW, onupdate=NOW
    )


class Note(Base):
    __tablename__ = "notes"
    __table_args__ = (
        CheckConstraint("status IN ('draft','published')", name="notes_status_check"),
        CheckConstraint(
            "maturity IN ('seedling','growing','mature')", name="notes_maturity_check"
        ),
        Index("idx_notes_status_published_at", "status", text("published_at DESC")),
    )

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    slug: Mapped[str] = mapped_column(String(200), unique=True)
    title: Mapped[str] = mapped_column(String(300))
    summary: Mapped[str | None] = mapped_column(Text)
    md_content: Mapped[str] = mapped_column(Text, default="")
    cover: Mapped[str | None] = mapped_column(String(500))
    status: Mapped[str] = mapped_column(String(16), default="draft", server_default="draft")
    pinned: Mapped[bool] = mapped_column(Boolean, default=False, server_default=text("false"))
    is_public: Mapped[bool] = mapped_column(Boolean, default=True, server_default=text("true"))
    maturity: Mapped[str] = mapped_column(
        String(16), default="seedling", server_default="seedling"
    )
    watered_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    published_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=NOW)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=NOW, onupdate=NOW
    )


class Project(Base):
    __tablename__ = "projects"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    slug: Mapped[str] = mapped_column(String(200), unique=True)
    title: Mapped[str] = mapped_column(String(300))
    summary: Mapped[str | None] = mapped_column(Text)
    period: Mapped[str | None] = mapped_column(String(100))
    tech: Mapped[list] = mapped_column(JSONB, default=list, server_default=text("'[]'::jsonb"))
    repo_url: Mapped[str | None] = mapped_column(String(500))
    demo_url: Mapped[str | None] = mapped_column(String(500))
    highlights_md: Mapped[str | None] = mapped_column(Text)
    sort_order: Mapped[int] = mapped_column(Integer, default=0, server_default=text("0"))
    is_public: Mapped[bool] = mapped_column(Boolean, default=True, server_default=text("true"))


class Tag(Base):
    __tablename__ = "tags"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    name: Mapped[str] = mapped_column(String(100), unique=True)
    slug: Mapped[str] = mapped_column(String(100), unique=True)


class Tagging(Base):
    __tablename__ = "taggings"
    __table_args__ = (
        CheckConstraint("target_type IN ('post','note')", name="taggings_target_type_check"),
    )

    tag_id: Mapped[int] = mapped_column(
        ForeignKey("tags.id", ondelete="CASCADE"), primary_key=True
    )
    target_type: Mapped[str] = mapped_column(String(8), primary_key=True)
    target_id: Mapped[int] = mapped_column(BigInteger, primary_key=True)


class GrowthEvent(Base):
    __tablename__ = "growth_events"
    __table_args__ = (
        CheckConstraint(
            "type IN ('competition','project','study','life')", name="growth_events_type_check"
        ),
    )

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    event_date: Mapped[date] = mapped_column(Date)
    type: Mapped[str] = mapped_column(String(16))
    title: Mapped[str] = mapped_column(String(300))
    description_md: Mapped[str | None] = mapped_column(Text)
    is_public: Mapped[bool] = mapped_column(Boolean, default=True, server_default=text("true"))
    related_post_id: Mapped[int | None] = mapped_column(
        ForeignKey("posts.id", ondelete="SET NULL")
    )


class Album(Base):
    __tablename__ = "albums"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    slug: Mapped[str] = mapped_column(String(200), unique=True)
    title: Mapped[str] = mapped_column(String(300))
    description: Mapped[str | None] = mapped_column(Text)
    is_public: Mapped[bool] = mapped_column(Boolean, default=True, server_default=text("true"))
    cover_photo_id: Mapped[int | None] = mapped_column(
        BigInteger,
        ForeignKey(
            "photos.id", ondelete="SET NULL", use_alter=True, name="fk_albums_cover_photo"
        ),
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=NOW)


class Photo(Base):
    __tablename__ = "photos"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    album_id: Mapped[int] = mapped_column(ForeignKey("albums.id", ondelete="CASCADE"))
    file_orig: Mapped[str] = mapped_column(String(500))
    file_1200: Mapped[str] = mapped_column(String(500))
    file_400: Mapped[str] = mapped_column(String(500))
    width: Mapped[int | None] = mapped_column(Integer)
    height: Mapped[int | None] = mapped_column(Integer)
    exif: Mapped[dict | None] = mapped_column(JSONB)
    taken_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    sort_order: Mapped[int] = mapped_column(Integer, default=0, server_default=text("0"))


class TravelSpot(Base):
    __tablename__ = "travel_spots"
    __table_args__ = (Index("idx_travel_spots_province_code", "province_code"),)

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    province_code: Mapped[str] = mapped_column(String(6))  # GB/T 2260 六位码
    province_name: Mapped[str] = mapped_column(String(50))
    city_code: Mapped[str | None] = mapped_column(String(6))
    city_name: Mapped[str | None] = mapped_column(String(50))
    name: Mapped[str] = mapped_column(String(200))
    lng: Mapped[Decimal] = mapped_column(Numeric(9, 6))
    lat: Mapped[Decimal] = mapped_column(Numeric(9, 6))
    visit_date: Mapped[date | None] = mapped_column(Date)
    category: Mapped[str] = mapped_column(String(32), default="trip", server_default="trip")
    is_public: Mapped[bool] = mapped_column(Boolean, default=True, server_default=text("true"))
    summary_md: Mapped[str | None] = mapped_column(Text)
    album_id: Mapped[int | None] = mapped_column(ForeignKey("albums.id", ondelete="SET NULL"))
    post_id: Mapped[int | None] = mapped_column(ForeignKey("posts.id", ondelete="SET NULL"))


class Profile(Base):
    __tablename__ = "profile"
    __table_args__ = (CheckConstraint("id = 1", name="profile_single_row"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, default=1)
    data: Mapped[dict] = mapped_column(JSONB, default=dict, server_default=text("'{}'::jsonb"))
