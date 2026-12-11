# MultiCoder backend. Stages: deps (production node_modules), builder (compiles
# TypeScript), dev (used by docker-compose.yml), and the production image last,
# because Render builds this file without naming a target.
FROM node:20-alpine AS deps
RUN apk add --no-cache python3 make g++ openssl
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force

FROM node:20-alpine AS builder
RUN apk add --no-cache python3 make g++ openssl
WORKDIR /app
COPY package*.json tsconfig.json ./
RUN npm ci --no-audit --no-fund
COPY src ./src
COPY prisma ./prisma
RUN npx prisma generate && npm run build

FROM node:20-alpine AS dev
WORKDIR /app
RUN apk add --no-cache python3 make g++ openssl
COPY package*.json ./
COPY prisma ./prisma
RUN npm ci --no-audit --no-fund
EXPOSE 8080
CMD ["sh", "-c", "npx prisma generate && npx prisma migrate deploy && npm run dev"]

FROM node:20-alpine
RUN apk add --no-cache openssl
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY package*.json ./
COPY prisma ./prisma
RUN npx prisma generate && \
    mkdir -p .terminal-workspaces && \
    chown -R node:node /app
USER node
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
    CMD node -e "require('http').get('http://localhost:8080/health', (r) => process.exit(r.statusCode === 200 ? 0 : 1))"
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/index.js"]
