# db-schema-v1.md（v1.0 · 2026-07-28 🔒 锁定）

依赖：PostgreSQL 18 · SQLAlchemy 2 · Alembic（实际建表由 `db/migrations/versions/` 迁移生成，本页 DDL 为契约基准）。
锁定范围：表名、字段名、类型、枚举值、索引；后续代码 100% 对齐，变更需升版 + Changelog。

## 命名与通用约定

- 表名复数 snake_case；时间一律 `TIMESTAMPTZ`（UTC 存储，展示层转 Asia/Shanghai）；日期类用 `DATE`。
- `updated_at` 由应用层（SQLAlchemy `onupdate`）维护，不建触发器。
- 枚举用 `TEXT + CHECK` 而非 PG ENUM（Alembic 改枚举成本低）。
- 行政区划码采用民政部 GB/T 2260 六位码（与 ECharts geojson 的 adcode 一致，如四川 `510000`）。
- 图片路径存相对 `/media/` 的路径字符串，不存绝对路径与域名。

## DDL（契约基准）

```sql
-- lovi-blog-v2 · PostgreSQL Schema v1.0（2026-07-28 锁定）

CREATE TABLE admin_user (
  id            SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),  -- 单管理员单行
  username      TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,               -- bcrypt
  last_login_at TIMESTAMPTZ
);

CREATE TABLE posts (
  id           BIGSERIAL PRIMARY KEY,
  slug         TEXT NOT NULL UNIQUE,
  title        TEXT NOT NULL,
  summary      TEXT NOT NULL DEFAULT '',
  md_content   TEXT NOT NULL DEFAULT '',
  cover        TEXT,
  status       TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published')),
  pinned       BOOLEAN NOT NULL DEFAULT FALSE,
  published_at TIMESTAMPTZ,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_posts_pub ON posts (status, published_at DESC);

CREATE TABLE notes (                         -- Garden 笔记，与 posts 同构 + 成熟度
  id         BIGSERIAL PRIMARY KEY,
  slug       TEXT NOT NULL UNIQUE,
  title      TEXT NOT NULL,
  md_content TEXT NOT NULL DEFAULT '',
  maturity   TEXT NOT NULL DEFAULT 'seedling' CHECK (maturity IN ('seedling','growing','mature')),
  status     TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published')),
  watered_at TIMESTAMPTZ,                    -- 最近打理时间
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE projects (
  id            BIGSERIAL PRIMARY KEY,
  slug          TEXT NOT NULL UNIQUE,
  title         TEXT NOT NULL,
  summary       TEXT NOT NULL DEFAULT '',
  period        TEXT,                        -- 如 '2026.03 - 2026.06'
  tech          JSONB NOT NULL DEFAULT '[]', -- ["Astro","FastAPI",...]
  repo_url      TEXT,
  demo_url      TEXT,
  highlights_md TEXT NOT NULL DEFAULT '',
  sort_order    INTEGER NOT NULL DEFAULT 0,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE tags (
  id   BIGSERIAL PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE
);

CREATE TABLE taggings (                      -- posts/notes 统一打标
  tag_id      BIGINT NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
  target_type TEXT NOT NULL CHECK (target_type IN ('post','note')),
  target_id   BIGINT NOT NULL,
  PRIMARY KEY (tag_id, target_type, target_id)
);
CREATE INDEX idx_taggings_target ON taggings (target_type, target_id);

CREATE TABLE growth_events (                 -- 成长足迹（竖向时间线）
  id              BIGSERIAL PRIMARY KEY,
  event_date      DATE NOT NULL,
  type            TEXT NOT NULL CHECK (type IN ('competition','project','study','life')),
  title           TEXT NOT NULL,
  description_md  TEXT NOT NULL DEFAULT '',
  related_post_id BIGINT REFERENCES posts(id) ON DELETE SET NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_growth_date ON growth_events (event_date DESC);

CREATE TABLE albums (
  id             BIGSERIAL PRIMARY KEY,
  slug           TEXT NOT NULL UNIQUE,
  title          TEXT NOT NULL,
  description    TEXT NOT NULL DEFAULT '',
  cover_photo_id BIGINT,                     -- 建成后回填 photos.id，应用层校验
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE photos (
  id         BIGSERIAL PRIMARY KEY,
  album_id   BIGINT NOT NULL REFERENCES albums(id) ON DELETE CASCADE,
  file_orig  TEXT NOT NULL,                  -- photos/orig/xxx.webp（相对 /media/）
  file_1200  TEXT NOT NULL,
  file_400   TEXT NOT NULL,
  width      INTEGER,
  height     INTEGER,
  exif       JSONB NOT NULL DEFAULT '{}',    -- 相机/镜头/焦段/快门/ISO/拍摄时间
  taken_at   TIMESTAMPTZ,
  sort_order INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX idx_photos_album ON photos (album_id, sort_order);

CREATE TABLE travel_spots (                  -- 旅行足迹点（地图下钻）
  id            BIGSERIAL PRIMARY KEY,
  province_code TEXT NOT NULL,               -- adcode，如 '510000'
  province_name TEXT NOT NULL,
  city_code     TEXT,
  city_name     TEXT,
  name          TEXT NOT NULL,               -- 活动点名称
  lng           NUMERIC(9,6) NOT NULL,
  lat           NUMERIC(9,6) NOT NULL,
  visit_date    DATE,
  category      TEXT NOT NULL DEFAULT 'trip',
  summary_md    TEXT NOT NULL DEFAULT '',
  album_id      BIGINT REFERENCES albums(id) ON DELETE SET NULL,
  post_id       BIGINT REFERENCES posts(id) ON DELETE SET NULL
);
CREATE INDEX idx_travel_prov ON travel_spots (province_code);

CREATE TABLE profile (                       -- 个人简介单例
  id   SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  data JSONB NOT NULL DEFAULT '{}'           -- 头像/简介/技能徽章/经历卡片
);
```

## 设计要点

- posts 与 notes 分表而非单表加 type：两者生命周期不同（笔记有 maturity/watered_at），分表避免可空字段满天飞。
- taggings 用多态关联而非两张中间表：单管理员低写入场景，查询用 target_type 过滤，简单优于规范。
- exif/tech/profile.data 用 JSONB：字段演化频繁且不参与关系查询，避免频繁迁移。
- 删除策略：相册级联删照片（CASCADE）；引用类外键一律 SET NULL，不让删文章连带删足迹。

## Changelog

- v1.0（2026-07-28）：首版锁定，11 张表 + 5 个索引。
