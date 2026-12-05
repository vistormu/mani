# status

phase: milestone 4 complete — ready for first tagged release and homelab deploy.

## done

- initialized repository with `AGENTS.md`, `CLAUDE.md`, `.gitignore`, and `.ignore`.
- settled `docs/spec.md`, `docs/technical-design.md`, and decisions `0001` through `0005` in `docs/decisions/`.
- completed milestone 1: bun/hono/preact/tailwind v4 scaffold, `bun run check` gate, and 42 frozen acceptance tests (`e15cd6b`).
- completed milestone 2: shared domain math, `bun:sqlite` wal store, `POST /api/sync`, `ntfy` scheduler with cross-process lock, and `mani op` / `serve` / `backup` / `--version` cli (54 tests passing, `04489c0`).
- locked definitive desktop and mobile UI in Figma (`01 Definitive UI` page, frames `59:11`, `56:4`, `61:2`, `66:2`, `68:2`, `68:136`, `68:276`), documented in `docs/design/figma.md`, and copied self-hosted fresco & stone/vellum textures into `public/assets/`.
- completed milestone 3: offline-first preact ui (indexeddb + outbox + `POST /api/sync` loop + pwa manifest/icons/service worker), `POST /api/notify/test`, `bun run check` (55/55 pass), `bun run visual` (desktop & mobile verified against `.cache/figma-definitive/`), and 7/7 chromium e2e tests passing. owner accepted chromium-only local e2e for M3 because playwright firefox 159 (`firefox-1572`) fails to launch on macOS 27.2.1 (`Could not find profile folder`); firefox remains enabled in `tests/e2e/playwright.config.ts` for linux/container runs.
- completed milestone 4: single non-root container (`Dockerfile` on `oven/bun:1.4.5-slim` with `tzdata`, `ca-certificates`, uid `1000`, `/data` volume, `/healthz` healthcheck), `.dockerignore`, `compose.yml`, `.github/workflows/image.yml` (GHCR `linux/amd64` publish on `v*` tags), `docs/runbooks/deploy.md`, and `docs/runbooks/restore.md`. verified `bun run check` (55/55 pass), standalone bundle smoke tests (`--version`, `serve` `/healthz` + `/icon.svg` + `SIGTERM`, `backup`), and independent review (`reviewer-claude`, owner-approved while Codex 5h was at 19% reserve). `docker build` / `compose up` not yet run locally (no running Docker/Podman daemon).

## next

1. commit milestone 4, tag `v0.1.0` to verify the GHCR image build workflow, make the GHCR package public, and deploy to the homelab host per `docs/runbooks/deploy.md`.
