# syntax=docker/dockerfile:1
FROM node:22-alpine AS builder
ARG NPM_REGISTRY=https://registry.npmjs.org
WORKDIR /app/server
ENV NODE_OPTIONS=--dns-result-order=ipv4first

COPY server/package*.json ./
RUN --mount=type=cache,id=npm-cache,target=/root/.npm \
    npm ci --registry=$NPM_REGISTRY --replace-registry-host=always --no-audit --no-fund \
      --maxsockets=4 --fetch-timeout=120000 --fetch-retries=5 \
      --fetch-retry-mintimeout=20000 --fetch-retry-maxtimeout=120000

COPY server/tsconfig.json ./
COPY server/vitest.config.ts ./
COPY server/prisma.config.ts ./
COPY server/prisma ./prisma
COPY server/src ./src
RUN npm run build
COPY server/tests ./tests

# Frontend ikut dibangun agar satu container server melayani API dan antarmuka (satu link per produk).
COPY client/package*.json /app/client/
RUN --mount=type=cache,id=npm-cache,target=/root/.npm \
    npm ci --prefix /app/client --registry=$NPM_REGISTRY --replace-registry-host=always --no-audit --no-fund \
      --maxsockets=4 --fetch-timeout=120000 --fetch-retries=5 \
      --fetch-retry-mintimeout=20000 --fetch-retry-maxtimeout=120000
COPY client /app/client
RUN npm run build --prefix /app/client

FROM node:22-alpine AS runner
ARG NPM_REGISTRY=https://registry.npmjs.org
WORKDIR /app/server
ENV NODE_ENV=production
ENV PORT=3000
ENV NODE_OPTIONS=--dns-result-order=ipv4first

# Semua dependensi (termasuk Prisma CLI dan tsx) dipertahankan agar container
# dapat menjalankan migrasi + seed sebelum server mulai (FR-CFG-03).
COPY --from=builder /app/server/package*.json ./
# --include=dev wajib karena ENV NODE_ENV=production membuat npm ci melewati devDependencies
# (Prisma CLI dan tsx dibutuhkan untuk migrasi + seed saat container mulai).
RUN --mount=type=cache,id=npm-cache,target=/root/.npm \
    npm ci --include=dev --registry=$NPM_REGISTRY --replace-registry-host=always --no-audit --no-fund \
      --maxsockets=4 --fetch-timeout=120000 --fetch-retries=5 \
      --fetch-retry-mintimeout=20000 --fetch-retry-maxtimeout=120000

COPY --from=builder /app/server/dist ./dist
COPY --from=builder /app/server/src ./src
COPY --from=builder /app/server/prisma ./prisma
COPY --from=builder /app/server/prisma.config.ts ./
COPY --from=builder /app/client/dist /app/client/dist
COPY config /app/config

EXPOSE 3000
CMD ["sh", "-c", "npm run db:migrate && npm run db:seed && node dist/app.js"]
