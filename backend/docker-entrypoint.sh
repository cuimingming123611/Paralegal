#!/bin/sh
set -e
# 免费版共享 PostgreSQL 没有 TCP 地址，结构由 scripts/apply-cloudbase-schema.ts 通过 HTTPS 执行。
# 有 TCP 的库才在容器启动时做 prisma migrate deploy。
if [ "$RUN_MIGRATIONS" = "true" ] && [ "$DB_CHANNEL" != "cloudbase" ]; then
  npx prisma migrate deploy
fi
exec node dist/main.js
