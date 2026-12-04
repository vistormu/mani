# 0002 household without login

date: 2026-12-04

## decision

model household members as lightweight `person` records with no login, passwords, sessions, or per-user access control.

## why

tailscale already gates access to the homelab, so people exist only to attribute who pays for each subscription and filter spending.

## consequences

- anyone on the tailnet sees and edits all household subscriptions and people.
- zero auth code, session tables, or login screens to maintain.

## revisit

if mani is ever exposed outside the household tailnet.
