#!/usr/bin/env bash
# lovi-blog-v2 · 备份: pg_dump（每日）+ media 归档（每周日），db 保留 7 天 / 媒体 28 天
set -euo pipefail

BACKUP_DIR=/srv/blog/backups
MEDIA_DIR=/srv/blog/media
ENV_FILE=/srv/blog/deploy/.env
KEEP_DB_DAYS=7
KEEP_MEDIA_DAYS=28
STAMP=$(date +%F)

mkdir -p "$BACKUP_DIR"

if [ -f "$ENV_FILE" ]; then
  set -a; . "$ENV_FILE"; set +a
fi

docker exec blogv2-db pg_dump -U "${POSTGRES_USER:-blog}" -d "${POSTGRES_DB:-blogv2}" -Fc \
  > "$BACKUP_DIR/db-$STAMP.dump"

if [ "$(date +%u)" = "7" ]; then
  tar -czf "$BACKUP_DIR/media-$STAMP.tar.gz" -C "$(dirname "$MEDIA_DIR")" "$(basename "$MEDIA_DIR")"
fi

find "$BACKUP_DIR" -name 'db-*.dump' -mtime +"$KEEP_DB_DAYS" -delete
find "$BACKUP_DIR" -name 'media-*.tar.gz' -mtime +"$KEEP_MEDIA_DAYS" -delete

echo "[backup] $STAMP ok · 占用 $(du -sh "$BACKUP_DIR" | cut -f1)"
