# The app on a server. See docs/server.md. Recordings live in /data, which must be a volume; nothing private is ever in this image.
FROM node:24-bookworm-slim AS web
WORKDIR /app/web
ENV OPENUI_TELEMETRY_DISABLED=1 DO_NOT_TRACK=1
COPY web/package.json web/package-lock.json ./
RUN npm ci --ignore-scripts --no-audit --no-fund
COPY web/ ./
RUN npm run build && npm prune --omit=dev --ignore-scripts --no-audit --no-fund

FROM python:3.12-slim-bookworm
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg && rm -rf /var/lib/apt/lists/*
# Node checks the postcards (server/cards.py).
COPY --from=web /usr/local/bin/node /usr/local/bin/node
WORKDIR /app
COPY server/requirements.lock server/
RUN pip install --no-cache-dir --no-deps -r server/requirements.lock
COPY engine/ engine/
COPY server/ server/
COPY --from=web /app/web web/
ENV YAADEIN_DATA=/data PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1
CMD ["python", "-m", "server", "--server"]
