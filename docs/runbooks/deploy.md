# deploy

mani runs as one container on the homelab. github publishes the image on a tag, the host pins the version.

## release a version

1. `just check` and `just e2e` green, everything committed and pushed.
2. `just release vX.Y.Z`. the image workflow tests and publishes `ghcr.io/vistormu/mani:vX.Y.Z` and `:latest`.

## upgrade on the host

1. back up first: `docker exec mani mani backup /data/backup/<old>-<time>.sqlite`. it refuses to overwrite, so the name must be new.
2. in `/opt/homelab/mani/`: set `MANI_VERSION=vX.Y.Z` in `.env`, then `docker compose pull && docker compose up -d`.
3. `curl -s http://127.0.0.1:3000/healthz` returns `ok`.
4. `docker exec mani mani --version` prints the new version.
5. `docker logs mani` shows `mani listening on`, and gatus is green.
6. a phone keeps the old build until the app is opened again, then the service worker swaps it.

## first time

1. tag `v0.1.0`, then make the ghcr package public (github, packages, mani, settings) so the host pulls without login.
2. on the host: `mkdir -p /opt/homelab/mani/data/backup`, `chown -R 1000:1000 /opt/homelab/mani/data`.
3. copy `compose.yml` to `/opt/homelab/mani/`.
4. optional ntfy: write `.env` with `MANI_NTFY_URL` and `MANI_NTFY_TOKEN`, then `chmod 0600 .env`. the topic can also be set in the app settings.
5. `docker compose up -d`.
6. caddy proxies the tailnet hostname to `127.0.0.1:3000`. tailscale is the access gate, there is no login.
7. the dashboard icon is served by the app at `/icon.svg`.
8. on each phone: open the tailnet url in safari, share, add to home screen. open it once online before using it offline.

## where things are

1. `/opt/homelab/mani/`: `compose.yml`, `.env`, `data/mani.sqlite` (owned by 1000), `data/backup/`.
2. the container runs as uid 1000 with a read-only root fs. only `/data` and `/tmp` are writable.

## live cli

1. `docker exec mani mani op sub list`.
2. `docker exec mani mani op person add <name>`.
3. `docker exec mani mani op stats`.
4. `docker exec mani mani op notify test`.
5. terminal writes bump `rev`, so phones get them on the next sync.
