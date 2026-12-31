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

# ------------------------------------------------------------- runtime ----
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
# Migrations ship with the image so a release can apply its own schema
# change (`npx prisma migrate deploy`) as a one-off task before the new
# revision starts serving.
COPY --from=builder --chown=nextjs:nodejs /app/prisma ./prisma
COPY --from=builder --chown=nextjs:nodejs /app/prisma-control-plane ./prisma-control-plane
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=builder /app/node_modules/.prisma-control-plane ./node_modules/.prisma-control-plane
COPY --from=builder /app/node_modules/@prisma ./node_modules/@prisma

USER nextjs
EXPOSE 3000

# The ALB target group health check should point at /api/health.
CMD ["node", "server.js"]
