# syntax=docker/dockerfile:1.6

# --- Dev (docker compose; src/ is bind-mounted over /app) ---
FROM node:20-alpine AS dev
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
EXPOSE 5173
# --host binds outside the container; without it Vite only listens on loopback.
CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0"]
