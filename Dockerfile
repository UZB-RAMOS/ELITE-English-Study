# One file, three images: `web`, `realtime` and `tools` (migrations, seed, administration scripts).
FROM node:24-slim AS base
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/* && npm install --global pnpm@12.30.1
WORKDIR /app

FROM base AS tools
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/web/package.json apps/web/
COPY apps/realtime/package.json apps/realtime/
COPY packages/shared/package.json packages/shared/
COPY packages/db/package.json packages/db/prisma.config.ts packages/db/
# `prisma generate` runs after the installation and needs the schema.
COPY packages/db/prisma packages/db/prisma
RUN pnpm install --frozen-lockfile
COPY . .

FROM tools AS build
# The public address becomes part of the security headers and of the sitemap, so it is fixed at build time.
ARG APP_URL
ENV APP_URL=$APP_URL NEXT_TELEMETRY_DISABLED=1
# Placeholders: the build validates the environment but opens no connection.
RUN test -n "$APP_URL" && DATABASE_URL=postgresql://build:build@localhost:5432/build SESSION_SECRET=only-used-while-the-image-is-built pnpm build

FROM build AS web
ENV NODE_ENV=production STORAGE_DIR=/data/uploads
RUN mkdir -p /data/uploads && chown -R node:node /data apps/web/.next
USER node
WORKDIR /app/apps/web
EXPOSE 3100
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s CMD ["node", "-e", "fetch('http://127.0.0.1:3100/api/health').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "node_modules/next/dist/bin/next", "start", "-p", "3100"]

FROM build AS realtime
ENV NODE_ENV=production
USER node
WORKDIR /app/apps/realtime
EXPOSE 4100
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s CMD ["node", "-e", "fetch('http://127.0.0.1:4100/health').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "dist/main.js"]
