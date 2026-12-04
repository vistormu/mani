# 0001 stack and offline sync

date: 2026-12-04

## decision

use the piwa offline-first crud webapp stack: bun, hono, `bun:sqlite`, vite, preact (tsx), strict typescript, tailwind v4, indexeddb with an outbox, `POST /api/sync`, and a pwa service worker.

## why

one typescript codebase lets domain rules, recurrence math, validation, and sync run identically across client, server, and cli without drift while keeping the app usable offline.

## consequences

- all reads and writes hit local indexeddb first and sync asynchronously.
- terminal `mani op` commands route through the same server domain services and bump `rev`.

## revisit

if mani drops offline support or needs a non-browser runtime.
