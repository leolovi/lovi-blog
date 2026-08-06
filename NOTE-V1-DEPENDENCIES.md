# V1 遗留依赖说明

本压包现已包含 lovi-blog-v2 完整代码，包括从 V1（`lovi-blog`）仓库原样复制过来的静态资产与页面。

## 本次新补充的 V1 原样文件（已自动完成，无需你再手动操作）

- `apps/web/src/components/astro/`：`Footer.astro`、`CommandPalette.astro`、`Comments.astro`、`ListingPage.astro`（`Header.astro` 不在此列——它是 P4 导航覆盖版，不能用 V1 原版覆盖）。
- `apps/web/src/components/islands/`：`ParticleHero.tsx`、`CodePlayground.tsx`、`MermaidDiagram.tsx`、`SkillTree.tsx`、`TerminalExplorer.tsx`、`Timeline.tsx`、`AtlasMap.tsx`（全部 7 个）。
- `apps/web/src/layouts/`：`BaseLayout.astro`、`ArticleLayout.astro`。
- `apps/web/src/styles/`：`global.css`（末尾已追加 shiki 双主题 CSS 跨接）、`print.css`、`tokens.css`。
- `apps/web/src/pages/`：`404.astro`、`atlas/index.astro`、`changelog.astro`、`garden/skills.astro`、`now/index.astro`、`series/index.astro`、`terminal/index.astro`、`uses/index.astro`（预渲染静态页，零改动）。
- `apps/web/src/content/data/`：`series/qml-route.json`、`timeline/2026-blog.json`、`atlas/2026-start.json`、`skills/qml.json`（`content.config.ts` 依赖的存量数据）。
- `apps/web/public/robots.txt`。
- `apps/web/tsconfig.json`（V1 原样）。

注意：`apps/web/src/pages/about/index.astro` **未**从 V1 复制——V2 已改为 P4 的 `GET /api/profile` 驱动版本，这是有意的设计变更。

## 仍需你自行补充的部分

- `apps/web/public/geo/china.json`：`/travel` 页 ECharts 中国地图用的 GeoJSON 文件，V1/V2 仓库均未包含，需自行下载放置。
- `apps/web/public/fonts/`、`apps/web/public/images/`：V1 快照中这两个目录为空（字体/图片未提交到仓库，可能由 CDN 或本地环境提供），若你的实际部署依赖本地字体文件，请自行补齐。

## 本压包完整内容（无需再处理）

- 根目录配置、`docs/`、`.github/workflows/`、`deploy/`、`db/`（Alembic 迁移）。
- `apps/server-api/` 全部 FastAPI 后端代码与测试。
- `apps/admin/` 全部 React + AntD 后台代码。
- `apps/web/` 全部代码：P4 新增/改写的路由页面与公共模块 + 本次补齐的 V1 原样静态资产。
