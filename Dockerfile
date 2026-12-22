# Stage 1: Build React production bundle (Vite)
FROM node:24-bookworm-slim AS frontend-builder
WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# Stage 2: Production runtime (Express 5 + Chromium for Puppeteer)
FROM node:24-bookworm-slim AS production

# Install Linux Chromium and required shared libraries cleanly from Debian repos
# so Puppeteer runs a maintained system binary without downloading an extra browser.
RUN apt-get update && apt-get install -y --no-install-recommends \
    chromium \
    fonts-liberation \
    fonts-noto-core \
    ca-certificates \
  && rm -rf /var/lib/apt/lists/*

ENV NODE_ENV=production
ENV PORT=10000
ENV PUPPETEER_SKIP_DOWNLOAD=true
ENV PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium

WORKDIR /app/backend

# Create dedicated non-root runtime user
RUN groupadd --system preppilot && useradd --system --gid preppilot --create-home preppilot

COPY backend/package.json backend/package-lock.json ./
RUN npm ci --omit=dev

COPY backend/ ./
COPY --from=frontend-builder /app/frontend/dist /app/frontend/dist

RUN chown -R preppilot:preppilot /app
USER preppilot

EXPOSE 10000
CMD ["node", "server.js"]
