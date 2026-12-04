# status

phase: figma design checkpoint.

## done

- initialized repository with `AGENTS.md`, `CLAUDE.md`, `.gitignore`, and `.ignore`.
- settled `docs/spec.md`, `docs/technical-design.md`, and decisions `0001` through `0005` in `docs/decisions/`.
- completed milestone 1: bun/hono/preact/tailwind v4 scaffold, `bun run check` gate, and 42 frozen acceptance tests (`e15cd6b`).
- completed milestone 2: shared domain math, `bun:sqlite` wal store, `POST /api/sync`, `ntfy` scheduler with cross-process lock, and `mani op` / `serve` / `backup` / `--version` cli (54 tests passing).

## next

1. pick the visual aesthetic for `mani` and design desktop and phone screens in figma, then stop for owner review before writing ui code.
2. implement offline-first preact ui (indexeddb + outbox + sync loop + pwa service worker) and verify with playwright desktop/mobile visual checks and e2e tests.
3. package homelab container and write `docs/runbooks/deploy.md` and `docs/runbooks/restore.md`.
