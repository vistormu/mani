# milestone 2

- [x] implement recurrence, spend and owner removal. pass `bun test tests/acceptance/domain.acceptance.test.ts`.
- [x] implement subscription validation, person deletion cascades and incremental sync. pass `bun test tests/acceptance/sync.acceptance.test.ts`.
- [x] implement renewal checks and persistent notification logging. pass `bun test tests/acceptance/ntfy.acceptance.test.ts`.
- [x] implement terminal operations, wal mode and sqlite snapshots. pass `bun test tests/acceptance/cli.acceptance.test.ts`.
- [x] wire `mani serve` to start http and the reminder scheduler. verify `bun run src/cli/index.ts serve` serves `/healthz` and sends a seeded due reminder to a test topic.
- [x] verify the integrated backend. pass `bun run check`.

## frozen tests

sha256 from `shasum -a 256 tests/acceptance/*.ts` before backend implementation.

~~~
aeae6f80105fa0682d1a4ae70fe8eea326b0767af2e37430574423082e0d97b9  tests/acceptance/cli.acceptance.test.ts
d17fe1161a6f8280809aaa3e4772afba7ecada2e0f3e13c0d1a50ffd4dde31a4  tests/acceptance/domain.acceptance.test.ts
02ff4b15a0f5714365fb0df1e0618371ebf93fa17109aa26abcb4d3938044574  tests/acceptance/ntfy.acceptance.test.ts
4b3e120868ac33c9743e80ff777b99946db93e35c3708d0eebc166e0c461c568  tests/acceptance/sync.acceptance.test.ts
~~~
