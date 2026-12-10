# ==============================================================================
# PropFlow VN (CNBDS) — Root Production Dockerfile (NestJS API + In-Process Worker)
# Used automatically by Render `New -> Web Service` (Default Dockerfile Path: ./Dockerfile)
# ==============================================================================
FROM node:22-alpine AS builder
WORKDIR /app
RUN apk add --no-cache openssl libc6-compat

COPY package.json tsconfig.base.json ./
COPY packages/shared/package.json ./packages/shared/
COPY apps/api/package.json ./apps/api/
RUN npm install --workspace=@propflow/shared --workspace=@propflow/api --include-workspace-root=false --no-audit --no-fund

COPY packages/shared ./packages/shared
COPY apps/api ./apps/api

RUN npm run build:shared
RUN npm --workspace=@propflow/api run prisma:generate
RUN npm run build:api

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NODE_OPTIONS="--max-old-space-size=384"

RUN apk add --no-cache openssl curl libc6-compat \
  && addgroup --system --gid 1001 propflow \
  && adduser --system --uid 1001 --ingroup propflow propflow

COPY --from=builder --chown=propflow:propflow /app/package.json ./
COPY --from=builder --chown=propflow:propflow /app/node_modules ./node_modules
COPY --from=builder --chown=propflow:propflow /app/packages/shared/package.json ./packages/shared/
COPY --from=builder --chown=propflow:propflow /app/packages/shared/dist ./packages/shared/dist
COPY --from=builder --chown=propflow:propflow /app/apps/api/package.json ./apps/api/
COPY --from=builder --chown=propflow:propflow /app/apps/api/prisma ./apps/api/prisma
COPY --from=builder --chown=propflow:propflow /app/apps/api/dist ./apps/api/dist

USER propflow
EXPOSE 4000 10000

HEALTHCHECK --interval=30s --timeout=5s --start-period=25s --retries=3 \
  CMD sh -c 'curl -fsS http://127.0.0.1:${PORT:-4000}/health || exit 1'

CMD ["node", "apps/api/dist/main.js"]
