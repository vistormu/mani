# 0004 ntfy renewal reminders

date: 2026-12-04

## decision

send renewal reminders from a periodic server-side scheduler to a single configured `ntfy` topic, recording sent `(subscription_id, renewal_date)` pairs in a server-only `notification_log` table.

## why

running reminders on the server guarantees notifications fire even when no browser is open, and logging sent renewals prevents duplicate alerts across restarts.

## consequences

- `ntfy` url and optional auth token live in server config (`MANI_NTFY_URL`, `MANI_NTFY_TOKEN`) and are never exposed to offline storage when provided via env.
- each subscription can set a lead time in days before renewal or disable reminders individually.

## revisit

if different household members need separate ntfy topics per person.
