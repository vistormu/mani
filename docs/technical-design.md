# technical design

mani follows `/Users/vistor/piwa/hall/laws/webapps/` for an offline-first crud webapp running as a single homelab container.

## stack

- runtime, server, and cli: bun, hono, `bun:sqlite` in wal mode.
- client: vite, preact (tsx), strict typescript, tailwind v4.
- shared domain layer: one typescript module shared by client, server, and cli holding types, validation, recurrence date math, cost normalization, and sync op application.
- assets: self-hosted fonts, icons, and dashboard icon served by the app with zero external network requests.

## storage and offline sync

- client stores `people`, `subscriptions`, `settings` (syncable app settings like default reminder days), and `outbox` in indexeddb and calls `navigator.storage.persist()`.
- every client write generates uuids with `crypto.randomUUID()`, updates local state, and appends an idempotent `put {table, id, fields}` or `del {table, id}` op to the outbox in one indexeddb transaction.
- sync uses one endpoint: `POST /api/sync` accepting `{since, ops}` and returning `{rev, changes, rejected, reset?}`.
- server applies ops in order inside one sqlite transaction, bumping a monotonic `rev` counter on each write and stamping `rev` on affected rows.
- deletes are tombstones (`deleted = 1`, bumped `rev`). deleting an already deleted row succeeds.
- conflicts resolve as last write wins in server arrival order. invalid ops roll back to a savepoint, appear in `rejected`, and the response returns authoritative rows in `changes`.
- if `since > server_rev`, the server responds with `reset: true` and all live rows so the client replaces its local store.
- client triggers sync on launch, shortly after local writes, on `online`, on visibility change, and periodically while visible. failed syncs remain silent in the outbox and show only through a subtle sync indicator.
- pwa service worker precaches the app shell under a build-versioned cache name, activates on next launch, and uses a no-op unregistering worker in dev mode.

## cli and domain services

- cli commands (`mani op ...`) call the same server domain services so terminal writes bump `rev` and sync to phones on the next pull.
- planned commands:
  - `mani serve`: starts http server and ntfy scheduler.
  - `mani op person list|add|rename|rm`
  - `mani op sub list|add|edit|rm|pause|resume`
  - `mani op stats [--person <name>]`: prints json `{monthly_cents, yearly_cents}`.
  - `mani op notify test|run`
  - `mani backup <file>`: takes a consistent snapshot via `VACUUM INTO`, refusing to overwrite an existing file.
  - `mani --version`: prints package version metadata (for example `0.1.0`).

## ntfy scheduler

- ntfy topic url and optional auth token are configured via environment variables (`MANI_NTFY_URL`, `MANI_NTFY_TOKEN`) with optional override in server-side settings so secrets never need to leave the server if set via env.
- a periodic job in `mani serve` (for example every hour and on startup) computes each active subscription's next renewal date in the configured timezone (`TZ`, default `UTC`).
- if `days_until(next_renewal) <= notify_days_before` and `(subscription_id, next_renewal)` is not in the `notification_log` table, the server posts a notification to ntfy and records the row in `notification_log`.
- `notification_log` is server-only and never synced to clients.

## verification

- `bun run check` is the single check gate:
  1. `tsc --noEmit` (strict typescript across shared, server, client).
  2. `bun test` (domain unit tests, sqlite store tests on `:memory:`, `POST /api/sync` tests, ntfy scheduler tests with mocked fetch, cli `op` tests).
  3. `fast-check` property tests for sync reconciliation, op idempotency, tombstones, resets, recurrence date stepping (including month-end clamping and leap years), and yearly/monthly proration.
  4. production client and server build.
- playwright e2e tests run against a fresh seeded server per test in chromium and firefox, verifying server state through `mani op` and exercising offline mode (`setOffline`).
- visual ui changes are verified against approved figma frames on desktop and mobile viewports per `/Users/vistor/piwa/hall/laws/multi-agent/0008_ui-figma-playwright.md`.

## homelab deployment

- single non-root container image with persistent sqlite database mounted at `/data`.
- `GET /healthz` verifies sqlite readiness for container health checks and gatus.
- dashboard icon served directly by the app.
- container images published on git tags; deploy and restore steps will live in `docs/runbooks/`.
