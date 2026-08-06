# Leo Lovi Blog

Leo Lovi 的个人站：Astro SSR + FastAPI + PostgreSQL，管理端使用 React、Vite 与 Ant Design。

## 访问入口

- 公开站点：`https://blog.leolovi.cn`
- 管理后台：`https://blog.leolovi.cn/admin/`
- 健康检查：`https://blog.leolovi.cn/api/health`

## ECS 直接部署

项目采用 ECS 本机顺序构建，不依赖外部 CI/CD 或远程业务镜像仓库。请把代码放到 ECS，例如 `/srv/blog/app`，再执行：

1. `cp .env.example deploy/.env`，填写强密码与 `GATEWAY_NETWORK`。
2. 确保 ECS 至少有 2GB swap，且 Campus Run 的公共 Caddy 已加入该 Docker external network。
3. 把 `deploy/caddy/blog.caddy` 的站点块合并到现有 Caddyfile，并 reload Caddy。
4. 执行 `sudo sh deploy/scripts/deploy-ecs.sh`。

脚本会限制并行度为 1，依次构建 API、Web、Admin/Nginx，再启动服务和检查健康状态。首次构建需要 ECS 能访问 npm、Python 与容器镜像源。

## 端口约定

- 公共 Caddy：宿主机 `80/443`，唯一对外入口。
- Astro Web：容器 `4321`。
- FastAPI：容器 `8000`。
- 静态 Nginx：容器 `8080`。
- PostgreSQL：内部网络 `5432`。

Compose 没有任何宿主机 `ports` 映射，因此不会和 Campus Run 抢端口。Nginx 只监听自身容器内的 8080，由 Caddy 反代；它与宿主机 80/443 上的 Caddy 不冲突。

详细门检见 `docs/prelaunch-v3.md`。
