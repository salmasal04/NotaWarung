# syntax=docker/dockerfile:1
FROM node:22-alpine AS builder
ARG NPM_REGISTRY=https://registry.npmjs.org
WORKDIR /app/server
ENV NODE_OPTIONS=--dns-result-order=ipv4first

COPY server/package*.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --registry=$NPM_REGISTRY --replace-registry-host=always --no-audit --no-fund --maxsockets=4 --fetch-timeout=120000 --fetch-retries=5 --fetch-retry-mintimeout=20000 --fetch-retry-maxtimeout=120000

COPY server/tsconfig.json ./
COPY server/prisma.config.ts ./
COPY server/prisma ./prisma
COPY server/src ./src
RUN npm run build
COPY server/tests ./tests

FROM node:22-alpine AS runner
ARG NPM_REGISTRY=https://registry.npmjs.org
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
ENV NODE_OPTIONS=--dns-result-order=ipv4first

COPY --from=builder /app/server/package*.json ./server/
RUN --mount=type=cache,target=/root/.npm npm ci --omit=dev --prefix ./server --registry=$NPM_REGISTRY --replace-registry-host=always --no-audit --no-fund --maxsockets=4 --fetch-timeout=120000 --fetch-retries=5 --fetch-retry-mintimeout=20000 --fetch-retry-maxtimeout=120000

COPY --from=builder /app/server/dist ./server/dist
COPY config ./config

EXPOSE 3000
CMD ["node", "server/dist/app.js"]