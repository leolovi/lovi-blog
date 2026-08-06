# api-contract-v1.md（v1.0 · 2026-07-28 🔒 锁定）

依赖：FastAPI · Pydantic v2 · JWT（pyjwt）。
锁定范围：路径、方法、认证要求、分页/错误约定；请求/响应体字段以 db-schema 为准。

## 全局约定

- Base：`/api`；全部 JSON；字段名与数据库 snake_case 一致。
- 分页：`?page=1&size=10`（size 上限 50）→ 响应 `{ items, total, page, size }`。
- 错误：HTTP 状态码 + `{ detail }`（FastAPI 默认风格）；401 未认证 / 403 限速拒绝 / 404 / 422 校验。
- 认证：管理接口全部在 `/api/admin/*`，`Authorization: Bearer <JWT>`；JWT 有效期 24h。
- 公开读接口仅返回 `status='published'` 内容；管理接口可见全部。
- SSR 内网调用同一套公开接口（`http://api:8000`），不开后门。

## 公开读接口

| 方法 · 路径 | 说明 | 参数/响应要点 |
| --- | --- | --- |
| GET /api/posts | 文章列表 | page/size/tag；items 含 slug/title/summary/cover/pinned/published_at/tags |
| GET /api/posts/{slug} | 文章详情 | 含 md_content；SSR 渲染用 |
| GET /api/notes | Garden 笔记列表 | page/size/tag/maturity |
| GET /api/notes/{slug} | 笔记详情 | 含 md_content/maturity/watered_at |
| GET /api/projects | 作品列表 | 按 sort_order；不分页 |
| GET /api/growth | 成长事件 | type 可选过滤；按 event_date 倒序 |
| GET /api/travel | 旅行足迹聚合 | { provinces: [{code,name,spot_count}], spots: [全量点] }；地图一次拉取 |
| GET /api/albums | 相册封面网格 | items 含 slug/title/cover（file_400）/photo_count |
| GET /api/albums/{slug} | 相册详情 | 含 photos 全量（三档路径 + exif + 宽高） |
| GET /api/profile | 个人简介 | 返回 profile.data JSON |

## 认证

| 方法 · 路径 | 说明 | 要点 |
| --- | --- | --- |
| POST /api/auth/login | 登录 | {username,password} → {access_token}；限速 5 次/分钟/IP（slowapi） |

## 管理接口（Bearer JWT）

| 方法 · 路径 | 说明 | 要点 |
| --- | --- | --- |
| GET/POST /api/admin/posts · PUT/DELETE /api/admin/posts/{id} | 文章 CRUD | POST/PUT 体 = 表字段子集 + tags: [名称]；发布 = status:'published'（首次自动置 published_at） |
| 同上 /api/admin/notes、/projects、/growth、/travel、/albums | 各资源 CRUD | 字段与 db-schema 对齐；albums 另支持 PUT cover_photo_id |
| POST /api/admin/albums/{id}/photos | 照片上传 | multipart，单张 ≤ 15MB，串行处理；服务端 Pillow 生成三档 webp + 提取 EXIF → 返回 photo 完整行 |
| PUT /api/admin/photos/{id} · DELETE | 照片改/删 | 支持 sort_order 批量重排（PUT /api/admin/albums/{id}/reorder） |
| POST /api/admin/media | 正文内图片上传 | Vditor 粘贴上传用；返回 { url }（/media/ 相对路径） |
| POST /api/admin/import/md | 批量 md 导入 | multipart 多文件 + target=post|note；解析 frontmatter（title/date/tags/maturity），无 title 取文件名；返回逐文件成功/失败清单 |
| GET /api/admin/stats | 仪表盘 | 各表 count + 最近发布；v1 不接访问统计 |

## 非目标（v1 明确不做）

- 多用户/注册/找回密码；评论 API（继续用 Giscus）；全文检索 API（前台 Pagefind 方案保留）；草稿自动保存版本历史。

## Changelog

- v1.0（2026-07-28）：首版锁定，公开 11 接口 + 认证 1 + 管理 8 组。
