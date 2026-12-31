# Multi-stage build for ECS Fargate. The runtime image carries only the
# standalone server output and its real dependencies — not the toolchain,
# not devDependencies, not the source tree.

# ---------------------------------------------------------------- deps ----
FROM node:22-alpine AS deps
WORKDIR /app
# Prisma's engines need this on Alpine.
RUN apk add --no-cache libc6-compat
COPY package.json package-lock.json ./
COPY prisma ./prisma
COPY prisma-control-plane ./prisma-control-plane
# `npm ci` runs the postinstall (`prisma generate`), so the client is built
# against the same schema the app is about to be compiled from.
RUN npm ci

# --------------------------------------------------------------- build ----
FROM node:22-alpine AS builder
WORKDIR /app
RUN apk add --no-cache libc6-compat
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# `next build` runs type-checking and bundles the app. No secrets are needed
# at build time — every server-side value is read at runtime from the task
# definition, so nothing sensitive can end up baked into an image layer.
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

# ------------------------------------------------------------ migrator ----
# One-off database tasks: `docker build --target migrator`. The scripts need
# tsx, the Prisma CLI and TypeScript sources, none of which belong in the
# image that serves requests.
FROM node:22-alpine AS migrator
WORKDIR /app
# bash, pg_dump and psql are for scripts/backup-db.sh and restore-db.sh.
RUN apk add --no-cache libc6-compat openssl bash postgresql-client

RUN addgroup --system --gid 1001 nodejs \
 && adduser --system --uid 1001 nextjs

COPY --from=deps /app/node_modules ./node_modules
COPY package.json tsconfig.json ./
COPY prisma ./prisma
COPY prisma-control-plane ./prisma-control-plane
COPY scripts ./scripts
COPY src ./src

USER nextjs

CMD ["npx", "tsx", "scripts/migrate-all-branches.ts"]

# ------------------------------------------------------------- runtime ----
# Last on purpose: a plain `docker build` produces this image.
FROM node:22-alpine AS runner
WORKDIR /app
RUN apk add --no-cache libc6-compat

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

# Never run the app as root inside the container.
RUN addgroup --system --gid 1001 nodejs \
 && adduser --system --uid 1001 nextjs

COPY --from=builder /app/public ./public
# The standalone output already contains a minimal node_modules.
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
# Prisma loads its query engines at runtime, which file tracing can miss.
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=builder /app/node_modules/.prisma-control-plane ./node_modules/.prisma-control-plane
COPY --from=builder /app/node_modules/@prisma ./node_modules/@prisma

USER nextjs
EXPOSE 3000

# The ALB target group health check should point at /api/health.
CMD ["node", "server.js"]
