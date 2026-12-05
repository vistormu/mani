ARG BUN_VERSION=1.4.5

FROM oven/bun:${BUN_VERSION}-slim AS build
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile
COPY tsconfig.json vite.config.ts index.html ./
COPY src ./src
COPY public ./public
RUN bun run build

FROM oven/bun:${BUN_VERSION}-slim
RUN apt-get update && apt-get install -y --no-install-recommends tzdata ca-certificates && rm -rf /var/lib/apt/lists/* \
 && mkdir /data && chown 1000:1000 /data \
 && printf '#!/bin/sh\nexec bun /app/dist/bin/cli/index.js "$@"\n' > /usr/local/bin/mani \
 && chmod 755 /usr/local/bin/mani
COPY --from=build /app/dist /app/dist
ENV NODE_ENV=production MANI_DB=/data/mani.sqlite MANI_STATIC_DIR=/app/dist HOST=0.0.0.0 PORT=3000 TZ=UTC
VOLUME /data
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 CMD ["bun", "-e", "const r = await fetch('http://127.0.0.1:' + (process.env.PORT || '3000') + '/healthz'); if (!r.ok) process.exit(1)"]
USER bun
ENTRYPOINT ["mani"]
CMD ["serve"]
