# syntax=docker/dockerfile:1
FROM node:22-alpine AS builder
ARG NPM_REGISTRY=https://registry.npmjs.org
WORKDIR /app/client
ENV NODE_OPTIONS=--dns-result-order=ipv4first

COPY client/package*.json ./
RUN --mount=type=cache,target=/root/.npm if [ -f package-lock.json ]; then npm ci --registry=$NPM_REGISTRY --replace-registry-host=always --no-audit --no-fund --maxsockets=4 --fetch-timeout=120000 --fetch-retries=5 --fetch-retry-mintimeout=20000 --fetch-retry-maxtimeout=120000; else npm install --no-audit --no-fund; fi

COPY client/ ./
RUN npm run build

FROM nginx:1.25 AS runner
COPY --from=builder /app/client/dist /usr/share/nginx/html
COPY client/nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]