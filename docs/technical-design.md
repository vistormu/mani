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
- client triggers sync on launch, shortly after local writes, on `online`, on visibility change, and periodically while visible. failed syncs remain silent in the outbox and show only through a subtle sync indicator. ops the server rejects are dropped after the authoritative rows replace local state, and the ledger shows a dismissible "n changes were not accepted" line. the client falls back to its in-flight guard when `navigator.locks` is missing (plain-http origins).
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

- server env vars: `MANI_DB` (default `mani.sqlite`), `PORT` (default `3000`), `HOST` (default `0.0.0.0`), `MANI_STATIC_DIR` (default `./dist`), `MANI_NTFY_URL`, `MANI_NTFY_TOKEN`, and `TZ` (default `UTC`).
- a synced `settings` row with id `ntfy_url` overrides `MANI_NTFY_URL`. `MANI_NTFY_TOKEN` is only sent when posting to the server-configured `MANI_NTFY_URL`, never to a synced override.
- a periodic job in `mani serve` runs on startup and every hour, serialized across processes via a server-only `notification_lock` table.
- if `days_until(next_renewal) <= notify_days_before` and `(subscription_id, next_renewal)` is not in `notification_log`, the server posts to ntfy and logs the row only after a 2xx response.
- `POST /api/notify/test` sends one test message ("mani test notification") to an optional `{url}` draft topic, falling back to the effective configured topic. it returns `204` on delivery, `400` for a missing or non-http(s) url, and `502` when ntfy fails. the token is sent only to `MANI_NTFY_URL`, and redirects are refused.
- `notification_log` and `notification_lock` are server-only and never synced to clients.
- shared validation bounds `anchor_date` years to `1900..2999` and caps `every_n` at 100 years per unit so all renewals remain valid four-digit calendar dates.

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
