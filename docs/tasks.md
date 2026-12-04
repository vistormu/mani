# milestone 2

- [ ] implement recurrence, spend and owner removal. pass `bun test tests/acceptance/domain.acceptance.test.ts`.
- [ ] implement subscription validation, person deletion cascades and incremental sync. pass `bun test tests/acceptance/sync.acceptance.test.ts`.
- [ ] implement renewal checks and persistent notification logging. pass `bun test tests/acceptance/ntfy.acceptance.test.ts`.
- [ ] implement terminal operations, wal mode and sqlite snapshots. pass `bun test tests/acceptance/cli.acceptance.test.ts`.
- [ ] wire `mani serve` to start http and the reminder scheduler. verify `bun run src/cli/index.ts serve` serves `/healthz` and sends a seeded due reminder to a test topic.
- [ ] verify the integrated backend. pass `bun run check`.

## frozen tests

sha256 from `shasum -a 256 tests/acceptance/*.ts` before backend implementation.

~~~
aeae6f80105fa0682d1a4ae70fe8eea326b0767af2e37430574423082e0d97b9  tests/acceptance/cli.acceptance.test.ts
df65c7b45944fea60c2ab1c53d6a2e8a3783a1bb6163e7ea210549e26c9d59aa  tests/acceptance/domain.acceptance.test.ts
02ff4b15a0f5714365fb0df1e0618371ebf93fa17109aa26abcb4d3938044574  tests/acceptance/ntfy.acceptance.test.ts
4b3e120868ac33c9743e80ff777b99946db93e35c3708d0eebc166e0c461c568  tests/acceptance/sync.acceptance.test.ts
~~~
