# 阿里云 2C2G ECS 首次初始化手册（v1.0 · 2026-07-28）

用途：你在服务器上逐段复制执行；假设系统为 Ubuntu 24.04（其它系统包管理器自行替换）。
前置：安全组仅开 22/80/443；SSH 密钥登录；🚨 certbot 步骤需等 ICP 备案通过后再执行。
验收：每段后面附验证命令，全部通过即 P0 服务器初始化完成。

## 1️⃣ swap（2G）+ 内核参数 —— 2G 机器第一件事

```bash
sudo fallocate -l 2G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
echo 'vm.swappiness=30' | sudo tee /etc/sysctl.d/99-swap.conf
sudo sysctl -p /etc/sysctl.d/99-swap.conf
# 验证：free -h 应显示 Swap 2.0Gi
```

## 2️⃣ Docker + Compose（阿里云镜像源）

```bash
curl -fsSL https://mirrors.aliyun.com/docker-ce/linux/ubuntu/gpg | sudo gpg --dearmor -o /etc/apt/keyrings/docker.gpg
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://mirrors.aliyun.com/docker-ce/linux/ubuntu $(lsb_release -cs) stable" | sudo tee /etc/apt/sources.list.d/docker.list
sudo apt-get update && sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-compose-plugin
sudo usermod -aG docker $USER   # 重新登录生效
# 镜像加速（阿里云容器镜像服务个人免费加速地址，控制台获取后填入）
sudo mkdir -p /etc/docker && echo '{"registry-mirrors":["https://<你的ID>.mirror.aliyuncs.com"],"log-driver":"json-file","log-opts":{"max-size":"10m","max-file":"3"}}' | sudo tee /etc/docker/daemon.json
sudo systemctl restart docker
# 验证：docker run --rm hello-world
```

## 3️⃣ Nginx（宿主机 systemd，不进容器）

```bash
sudo apt-get install -y nginx
sudo systemctl enable --now nginx
# 验证：curl -I http://127.0.0.1 返回 200/404 均可
# 站点配置后续由 deploy/nginx/blog.conf 提供，软链到 sites-enabled
```

## 4️⃣ 目录规划

```bash
sudo mkdir -p /srv/blog/{media/photos/{orig,w1200,w400},media/uploads,pg-data,backups,admin-dist}
sudo chown -R $USER:$USER /srv/blog
# /srv/blog/media      → Nginx 直出 /media/，api 容器挂载读写
# /srv/blog/pg-data    → PostgreSQL 数据卷
# /srv/blog/backups    → pg_dump + 图片归档，保留 7 天
# /srv/blog/admin-dist → CI 推送的后台 SPA 静态产物
```

## 5️⃣ 基础加固

```bash
sudo apt-get install -y fail2ban
sudo systemctl enable --now fail2ban            # SSH 防爆破
# 阿里云安全组复核：仅 22（限常用 IP 更佳）/80/443 入方向放行，5432 绝不开公网
# 验证：sudo fail2ban-client status sshd
```

## 6️⃣ HTTPS 证书（🚨 备案通过、DNS 解析到 ECS 后再执行）

```bash
sudo apt-get install -y certbot python3-certbot-nginx
sudo certbot --nginx -d blog.leolovi.cn --agree-tos -m leolovidzy@gmail.com
# 自动续期验证：sudo certbot renew --dry-run
```

## ✅ P0 服务器验收清单

- [ ] `free -h`：Swap 2.0Gi 生效
- [ ] `docker run --rm hello-world` 成功
- [ ] `docker compose version` ≥ v2
- [ ] Nginx 宿主机运行中
- [ ] /srv/blog 目录树就位
- [ ] fail2ban 运行中，安全组仅 22/80/443
- [ ] （备案通过后）HTTPS 证书签发 + 续期 dry-run 通过

## Changelog

- v1.0（2026-07-28）：首版，6 段初始化 + 验收清单。
