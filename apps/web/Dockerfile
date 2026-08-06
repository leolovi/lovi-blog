# Leo Lovi Blog · Astro SSR image (built sequentially on ECS)
FROM node:22-alpine AS build
RUN corepack enable
WORKDIR /repo
COPY pnpm-workspace.yaml package.json ./
COPY apps/web/package.json apps/web/package.json
RUN pnpm install --no-frozen-lockfile --filter lovi-blog-v2-web
COPY apps/web apps/web
RUN pnpm --filter lovi-blog-v2-web build \
    && pnpm --filter lovi-blog-v2-web deploy --prod --legacy /srv/web

FROM node:22-alpine
RUN addgroup -g 1000 app && adduser -D -u 1000 -G app appuser
WORKDIR /app
COPY --from=build --chown=1000:1000 /srv/web /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=4321
USER appuser
EXPOSE 4321
CMD ["node", "dist/server/entry.mjs"]
