# mani

mani is toki pona for money. a personal offline-first webapp for household recurring payments, built to replace wallos with only the features the household uses.

vibecoded: agents write all code and the owner directs.

## laws and rulebooks

read only the files that apply to your role and task:
- webapp laws: `/Users/vistor/piwa/hall/laws/webapps/0000_index.md` (`0001_stack.md`, `0002_offline-and-sync.md`, `0003_verification.md`, `0004_homelab.md`, `0005_design.md`)
- multi-agent laws: `/Users/vistor/piwa/hall/laws/multi-agent/0000_index.md`
- rulebooks: `/Users/vistor/piwa/hall/rulebooks/docs.md`, `/Users/vistor/piwa/hall/rulebooks/repos.md`, `/Users/vistor/piwa/hall/rulebooks/web.md`, `/Users/vistor/piwa/hall/rulebooks/issues.md`, `/Users/vistor/piwa/hall/rulebooks/copy.md`

## where things are

- `docs/status.md`: current milestone, what is done, and what is next. start every session here and with `git status`.
- `docs/spec.md`: product contract, domain model, rules, and views.
- `docs/technical-design.md`: stack, offline sync, ntfy notifications, cli `op` commands, verification, and homelab packaging.
- `docs/decisions/`: architectural and product decisions, one file each. decisions marked `(proposed)` are not settled until the owner agrees.

## how we work

- contract first: do not write application code before `docs/spec.md`, `docs/technical-design.md`, and open decisions are settled.
- figma first: every screen, component, and visible ui change starts in figma and waits for owner review before ui code is written.
- backend first: every feature is usable through the cli (`mani op ...`) before it gets ui.
- offline is not a mode: every screen reads and writes indexeddb and syncs through `POST /api/sync`.
- check gate: `bun run check` (typecheck, unit and property tests, production build) must pass before any task or milestone is done.
- visual checks: run playwright desktop and mobile checks against approved figma frames only on tasks that touch layout, styling, or visible controls.
- scope figma mcp to project-local config (`.mcp.json` or `.codex/config.toml`) and keep it off on backend, domain, and non-visual tasks.
- never commit or push unless the owner asks.
- no auto-memory: `docs/` and `AGENTS.md` are the only source of truth.
