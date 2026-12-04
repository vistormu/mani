# 0003 equal split for shared subscriptions

date: 2026-12-04

## decision

split the cost of a shared subscription equally among all people listed in `person_ids`.

## why

equal splitting covers household sharing (such as splitting a coffee subscription between two partners) without adding per-person weights or percentage inputs to the form.

## consequences

- filtering statistics by one person sums `amount / person_ids.length` for every active subscription they belong to.
- custom unequal splits (for example 70/30) are not represented directly.

## revisit

if the household regularly splits recurring bills unevenly and needs exact per-person shares.
