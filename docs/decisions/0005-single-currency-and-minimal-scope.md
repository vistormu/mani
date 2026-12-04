# 0005 single currency and minimal scope

date: 2026-12-04

## decision

store all subscription amounts in `EUR` with no exchange-rate fetching, no categories, no notes, no ui customization settings, and one primary screen.

## why

a single currency and one opinionated view keep daily use fast and avoid the clutter of multi-currency conversion tables, theme pickers, and duplicate dashboards.

## consequences

- foreign-currency subscriptions are entered as their approximate household-currency amount.
- no external network calls are needed at runtime except outbound `ntfy` posts.

## revisit

if the household holds enough foreign-currency subscriptions that manual conversion becomes painful.
