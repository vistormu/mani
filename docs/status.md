# status

phase: scaffold and backend.

## done

- initialized repository with `AGENTS.md`, `CLAUDE.md`, `.gitignore`, and `.ignore`.
- settled `docs/spec.md`, `docs/technical-design.md`, and decisions `0001` through `0005` in `docs/decisions/`.

## next

1. scaffold project (bun, hono, bun:sqlite, vite, preact, tailwind v4, `bun run check`, frozen acceptance tests).
2. build shared domain layer, sqlite store, `POST /api/sync`, ntfy scheduler, and cli `mani op` commands.
3. pick the visual aesthetic and design screens in figma, then stop for owner review before writing ui code.
4. implement offline-first ui, pwa service worker, and playwright visual and e2e verification.
5. package homelab container and write `docs/runbooks/deploy.md` and `docs/runbooks/restore.md`.
