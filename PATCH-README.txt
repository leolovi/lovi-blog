Leo Lovi Blog v4.1 WSL 增量补丁

在项目根目录执行：
  cp .env.wsl /tmp/leo-blog-env.wsl
  unzip -o ~/Downloads/leo-lovi-blog-v4.1-wsl-patch.zip -d ~/code/lovi-blog
  cp /tmp/leo-blog-env.wsl .env.wsl

然后停止并重新启动 API、Web、Admin 三个开发进程。
已上传的 GeoJSON 位于 .local/media，不在补丁内，不会被覆盖。
