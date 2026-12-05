import { test, expect, spyOn } from "bun:test";
import fc from "fast-check";
import { existsSync, mkdtempSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { stats } from "../src/shared/stats";
import { cycle } from "../src/shared/recurrence";
import { applyOp, type DomainState, type Op } from "../src/shared/sync";
import type { Subscription } from "../src/shared/types";
import { validateSubscription } from "../src/shared/validation";
import { Store } from "../src/server/store";
import { createApp } from "../src/server/app";
import { ReminderLockError, reminderOptionsFromEnv, runReminders } from "../src/server/ntfy";
import { runCli } from "../src/cli";

const base: Subscription = {
  id: "s", name: "x", amount_cents: 1, every_n: 14, unit: "year", anchor_date: "2024-01-01",
  person_ids: ["p"], active: true, notify_days_before: null, deleted: false, created_at: "", updated_at: ""
};

test("stats sum exact fractions and round exact halves up", () => {
  // 7 * (1/14) = 0.5 cents a year: floating point sums to 0.49999999999999994.
  const rows = Array.from({ length: 7 }, (_, i) => ({ ...base, id: String(i) }));
  expect(stats(rows).yearly_cents).toBe(1);
  // 3 * (100 / 3) monthly shares sum to exactly 100.
  const shared = Array.from({ length: 3 }, (_, i) => ({ ...base, id: String(i), unit: "month" as const, every_n: 1, amount_cents: 100, person_ids: ["p", "q", "r"] }));
  expect(stats(shared, "p")).toEqual({ monthly_cents: 100, yearly_cents: 1200 });
});

test("validation bounds keep renewals within four-digit years", () => {
  const people = [{ id: "p", name: "ana", deleted: false, created_at: "", updated_at: "" }];
  expect(() => validateSubscription({ ...base, every_n: 101 }, people)).toThrow(/every_n/);
  expect(() => validateSubscription({ ...base, anchor_date: "3000-01-01" }, people)).toThrow(/year/);
  expect(() => validateSubscription({ ...base, every_n: 100, anchor_date: "2999-12-31" }, people)).not.toThrow();
  expect(cycle({ ...base, every_n: 100, anchor_date: "2999-12-31" }, "3000-01-01").renewal).toBe("3099-12-31");
});

test("env token is only sent to MANI_NTFY_URL, never to a synced override", () => {
  const store = new Store(":memory:");
  try {
    const env = { MANI_NTFY_URL: "https://ntfy.home/mani", MANI_NTFY_TOKEN: "secret" };
    expect(reminderOptionsFromEnv(store, env)).toMatchObject({ url: env.MANI_NTFY_URL, token: "secret" });
    store.commit([{ kind: "put", table: "settings", id: "ntfy_url", fields: { value: "https://evil.example/x" } }]);
    const overridden = reminderOptionsFromEnv(store, env);
    expect(overridden?.url).toBe("https://evil.example/x");
    expect(overridden?.token).toBeUndefined();
    store.commit([{ kind: "put", table: "settings", id: "ntfy_url", fields: { value: env.MANI_NTFY_URL } }]);
    expect(reminderOptionsFromEnv(store, env)?.token).toBe("secret");
  } finally { store.db.close(); }
});

test("notification test posts to the selected topic with credentials scoped to the env URL", async () => {
  const store = new Store(":memory:");
  const app = createApp(store);
  const envUrl = process.env.MANI_NTFY_URL;
  const envToken = process.env.MANI_NTFY_TOKEN;
  const sent: [string, string | null, string][] = [];
  const fetchSpy = spyOn(globalThis, "fetch").mockImplementation(Object.assign(async (input: RequestInfo | URL) => {
    const request = new Request(input);
    sent.push([request.url, request.headers.get("authorization"), await request.text()]);
    return new Response(null, { status: 200 });
  }, { preconnect: fetch.preconnect }));
  const post = (body?: string) => app.request("/api/notify/test", { method: "POST", body });
  try {
    const configured = "https://ntfy.example/env";
    const saved = "https://ntfy.example/saved";
    const draft = "https://ntfy.example/draft";
    process.env.MANI_NTFY_URL = configured;
    process.env.MANI_NTFY_TOKEN = "test-token";
    expect((await post()).status).toBe(204);
    store.commit([{ kind: "put", table: "settings", id: "ntfy_url", fields: { value: saved } }]);
    expect((await post("{}")).status).toBe(204);
    expect((await post(JSON.stringify({ url: draft }))).status).toBe(204);
    expect((await post("null")).status).toBe(400);
    expect((await post("{")).status).toBe(400);
    expect(sent).toEqual([
      [configured, "Bearer test-token", "mani test notification"],
      [saved, null, "mani test notification"], [draft, null, "mani test notification"]
    ]);
  } finally {
    fetchSpy.mockRestore();
    if (envUrl === undefined) delete process.env.MANI_NTFY_URL;
    else process.env.MANI_NTFY_URL = envUrl;
    if (envToken === undefined) delete process.env.MANI_NTFY_TOKEN;
    else process.env.MANI_NTFY_TOKEN = envToken;
    store.db.close();
  }
});

test("concurrent reminder runs never double-send", async () => {
  const store = new Store(":memory:");
  try {
    store.commit([
      { kind: "put", table: "people", id: "p", fields: { name: "ana" } },
      { kind: "put", table: "subscriptions", id: "s", fields: { ...base, every_n: 1, unit: "month", anchor_date: "2024-06-01", notify_days_before: 0 } }
    ]);
    let calls = 0;
    const options = { today: "2024-06-01", url: "https://ntfy.invalid/x", post: async () => {
      calls++;
      await Bun.sleep(20);
      return new Response("ok");
    } };
    const results = await Promise.allSettled([runReminders(store, options), runReminders(store, options)]);
    expect(calls).toBe(1);
    expect(results.filter(r => r.status === "rejected").map(r => (r as PromiseRejectedResult).reason)).toEqual([expect.any(ReminderLockError)]);
    expect(await runReminders(store, options)).toBe(0);
  } finally { store.db.close(); }
});

test("--version and help run without creating a database", () => {
  const cwd = mkdtempSync(join(tmpdir(), "mani-cli-"));
  const cli = resolve("src/cli/index.ts");
  for (const arg of ["--version", "--help"]) {
    const result = Bun.spawnSync(["bun", cli, arg], { cwd, env: { ...process.env, MANI_DB: undefined } });
    expect(result.exitCode).toBe(0);
    expect(result.stdout.toString().length).toBeGreaterThan(0);
  }
  expect(readdirSync(cwd)).toEqual([]);
  expect(existsSync(join(cwd, "mani.sqlite"))).toBe(false);
});

test("sub pause, resume and rm reject unsupported flags", async () => {
  const store = new Store(":memory:");
  try {
    await runCli(["op", "person", "add", "ana"], store);
    await runCli(["op", "sub", "add", "coffee", "--amount-cents", "100", "--unit", "month", "--anchor-date", "2024-06-01", "--person", "ana"], store);
    for (const action of ["pause", "resume", "rm"]) {
      await expect(runCli(["op", "sub", action, "coffee", "--amount-cents", "5"], store)).rejects.toThrow(/does not take/);
    }
    expect(await runCli(["op", "sub", "list"], store)).toContain("coffee");
  } finally { store.db.close(); }
});

test("reset responses carry only live rows, even for rejected ops on tombstones", () => {
  const store = new Store(":memory:");
  try {
    store.commit([{ kind: "put", table: "people", id: "a", fields: { name: "ana" } }, { kind: "put", table: "people", id: "b", fields: { name: "bea" } }]);
    store.commit([{ kind: "del", table: "people", id: "a" }]);
    const response = store.sync({ since: store.rev + 5, ops: [{ kind: "put", table: "people", id: "a", fields: { name: "" } }] });
    expect(response.reset).toBe(true);
    expect(response.rejected).toEqual(["a"]);
    expect(response.changes.map(row => [row.id, row.deleted])).toEqual([["b", false]]);
  } finally { store.db.close(); }
});

test("a malformed op is rejected by id inside its savepoint, not with a 400", async () => {
  const store = new Store(":memory:");
  try {
    const ops = [{ kind: "nope", table: "people", id: "x" }, { kind: "put", table: "pets", id: "y", fields: {} },
      { kind: "put", table: "people", id: "", fields: { name: "eve" } }, { kind: "put", table: "people", id: "z", fields: { name: "zoe" } }];
    const response = await createApp(store).request("/api/sync", { method: "POST", body: JSON.stringify({ since: 0, ops }) });
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.rejected).toEqual(["x", "y", ""]);
    expect(body.changes).toEqual([expect.objectContaining({ id: "z", name: "zoe" })]);
  } finally { store.db.close(); }
});

test("database errors propagate instead of becoming rejected ops", () => {
  const store = new Store(":memory:");
  try {
    store.db.exec("drop table subscriptions");
    expect(() => store.sync({ since: 0, ops: [
      { kind: "put", table: "people", id: "a", fields: { name: "ana" } },
      { kind: "del", table: "people", id: "a" }
    ] })).toThrow(/subscriptions/);
    expect(store.rev).toBe(0);
  } finally { store.db.close(); }
});

const ids = { people: ["p1", "p2", "p3", ""], subscriptions: ["s1", "s2"], settings: ["k"] };
const opArb: fc.Arbitrary<Op> = fc.oneof(
  fc.record({ kind: fc.constant("put" as const), table: fc.constant("people" as const), id: fc.constantFrom(...ids.people),
    fields: fc.record({ name: fc.constantFrom("ana", "ANA", "bea", "", "cam") }) }),
  fc.record({ kind: fc.constant("put" as const), table: fc.constant("subscriptions" as const), id: fc.constantFrom(...ids.subscriptions),
    fields: fc.record({
      name: fc.constantFrom("coffee", ""), amount_cents: fc.constantFrom(100, 0, 250),
      every_n: fc.constantFrom(1, 2, 0), unit: fc.constantFrom("month" as const, "year" as const),
      anchor_date: fc.constantFrom("2024-01-31", "2024-02-30"),
      person_ids: fc.subarray(ids.people.slice(0, 3)), active: fc.boolean(),
      notify_days_before: fc.constantFrom(null, 0, 3, -1)
    }, { requiredKeys: [] }) }),
  fc.record({ kind: fc.constant("put" as const), table: fc.constant("settings" as const), id: fc.constantFrom(...ids.settings),
    fields: fc.record({ value: fc.oneof(fc.nat(9), fc.constantFrom("a")) }) }),
  fc.record({ kind: fc.constant("del" as const), table: fc.constantFrom("people" as const, "subscriptions" as const, "settings" as const),
    id: fc.constantFrom(...ids.people, ...ids.subscriptions, ...ids.settings) }) as fc.Arbitrary<Op>
);

const comparable = (rows: Record<string, unknown>[]) => rows
  .map(({ created_at: _c, updated_at: _u, rev: _r, table: _t, ...row }) => row)
  .sort((a, b) => String(a.id).localeCompare(String(b.id)));

test("applyOp and Store.sync agree on state and rejections", () => {
  fc.assert(fc.property(fc.array(opArb, { minLength: 1, maxLength: 25 }), ops => {
    const store = new Store(":memory:");
    try {
      let state: DomainState = { people: [], subscriptions: [], settings: [] };
      for (const op of ops) {
        let rejected = false;
        try { state = applyOp(state, op); } catch { rejected = true; }
        expect(store.sync({ since: store.rev, ops: [op] }).rejected).toEqual(rejected ? [op.id] : []);
      }
      const changes = store.sync({ since: 0, ops: [] }).changes;
      for (const table of ["people", "subscriptions", "settings"] as const) {
        expect(comparable(changes.filter(row => row.table === table) as never)).toEqual(comparable(state[table] as never));
      }
    } finally { store.db.close(); }
  }), { numRuns: 200 });
});
