# Leo Lovi Blog · ECS 上线门检 v4.0

## 1. 主机与网关

- [ ] 域名 `blog.leolovi.cn` 已解析到 ECS。
- [ ] ECS 已配置至少 2GB swap，磁盘空间充足。
- [ ] Campus Run 的公共 Caddy 是宿主机 80/443 的唯一监听者。
- [ ] 已确认公共 Caddy 所在 Docker external network 名称，并写入 `deploy/.env` 的 `GATEWAY_NETWORK`。
- [ ] 已把 `deploy/caddy/blog.caddy` 合并到现有 Caddyfile，Caddy 容器能解析 `blogv2-web`、`blogv2-api`、`blogv2-static`。

## 2. 配置与数据

- [ ] `cp .env.example deploy/.env`，替换全部 `change-me`。
- [ ] `deploy/.env` 权限设为 600。
- [ ] `/srv/blog/media` 与 `/srv/blog/pg-data` 已纳入备份。
- [ ] 管理后台首次登录后已修改初始化密码使用策略。
- [ ] 个人简介只维护中文真实内容；空字段不会在前台显示。

## 3. 构建与部署

- [ ] ECS 能访问 npm、Python 包和容器镜像源。
- [ ] 执行 `sudo sh deploy/scripts/deploy-ecs.sh`。
- [ ] `docker compose -f deploy/docker-compose.yml ps` 四个服务均为 healthy。
- [ ] Compose 配置没有 `ports:`；Web/API/Nginx/DB 不绑定宿主机端口。
- [ ] reload 现有 Caddy，而不是再启动第二个 80/443 网关。

## 4. 上线验收

- [ ] `/`、`/about/`、`/travel/`、`/admin/` 可访问。
- [ ] `/api/health` 返回 `{"status":"ok"}`。
- [ ] 站内搜索能检索已发布文章、花园笔记与项目，键盘上下键和 Enter 可用。
- [ ] 相关文章按共同标签、标题/摘要词与时间综合排序。
- [ ] 管理后台在桌面和手机上可用，个人简介可结构化编辑。
- [ ] 首页只有在资料中填写“近期关注”后才显示 Right Now 卡片。
- [ ] Footer 显示 `© 2026 Leo Lovi` 与 `苏ICP备2026053988号`。
- [ ] reduced-motion 模式下没有持续动画；移动端无横向滚动。

## 5. 回滚

保留上一版代码目录和数据库/媒体备份。代码回滚后重新执行部署脚本；数据结构回滚前必须先做 `pg_dump`。
