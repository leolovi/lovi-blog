# 本地联测手册（WSL2 · Ubuntu）· v1.2 2026-07-29（v1.1：修正 fastapi dev 需显式入口路径；补站点资源 Smoke 项；v1.2：admin dev 端口实为 5174）

> 目标：在 WSL2 里用开发模式跑通全链路，不依赖 Docker 镜像构建与 Nginx。
> 端口：pg 5432 · api 8000 · admin 5174 · web 4321。

## 0. 一次性环境准备

- Node ≥ 22，然后 `corepack enable`；`pnpm -v` 应输出 10.14.0。
- uv：`curl -LsSf https://astral.sh/uv/install.sh | sh`。
- Docker（仅用于起 PostgreSQL 18）。

## 1. 落仓与锁文件

1. `pnpm install` → 生成 `pnpm-lock.yaml`。
2. `cd apps/server-api && uv sync` → 生成 `uv.lock`。

## 2. 数据库（终端 0）

    docker run -d --name blogv2-pg \
      -e POSTGRES_USER=blog -e POSTGRES_PASSWORD=blog-local -e POSTGRES_DB=blogv2 \
      -p 127.0.0.1:5432:5432 postgres:18

    export DATABASE_URL='postgresql+psycopg://blog:blog-local@127.0.0.1:5432/blogv2'
    uv run --project apps/server-api alembic -c db/alembic.ini upgrade head

## 3. 后端 API（终端 1）

    export DATABASE_URL='postgresql+psycopg://blog:blog-local@127.0.0.1:5432/blogv2'
    export JWT_SECRET=$(openssl rand -hex 32)
    export ADMIN_USERNAME=lovi
    export ADMIN_INIT_PASSWORD=local-test
    export MEDIA_ROOT=$HOME/blog-media && mkdir -p "$MEDIA_ROOT"
    cd apps/server-api && uv run fastapi dev blogv2_api/main.py

## 4. 后台 admin（终端 2）

    pnpm dev:admin

## 5. 前台 web（终端 3）

    export API_INTERNAL_URL=http://127.0.0.1:8000
    pnpm dev:web

## 6. 全链路 Smoke 清单

- [ ] 健康：/api/health 200；迁移后 11 表齐全
- [ ] 认证：未登录访问 /admin/albums 跳登录；连错 6 次密码 → 429
- [ ] 内容主线：后台建文章（发布）→ 前台 /blog 可见
- [ ] P4 简介/成长/旅行/相册全链路
- [ ] 站点资源：后台上传 china.json → MEDIA_ROOT/geo 落盘；上传/删除站点图片 → MEDIA_ROOT/site 对应变化（想看 /travel 地图渲染可把 china.json 拷一份到 apps/web/public/geo/）

## 已知限制（本地无 Nginx）

- `/media` 生产由 Nginx 直出，本地 dev 页面里图片会 404，验收以接口返回 + MEDIA_ROOT 落盘为准。
