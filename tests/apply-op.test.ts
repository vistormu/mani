import { test, expect } from "bun:test";
import { applyOp, type DomainState } from "../src/shared/sync";

const empty: DomainState = { people: [], subscriptions: [], settings: [] };
const fields = (person_ids: string[]) => ({ name: "coffee", amount_cents: 100, every_n: 1, unit: "month" as const,
  anchor_date: "2024-01-31", person_ids, active: true, notify_days_before: null });

test("applyOp mirrors server rules for puts, cascades and rejections", () => {
  const [a, b, s] = [crypto.randomUUID(), crypto.randomUUID(), crypto.randomUUID()];
  let state = applyOp(empty, { kind: "put", table: "people", id: a, fields: { name: "ana" } });
  state = applyOp(state, { kind: "put", table: "people", id: b, fields: { name: "bea" } });
  expect(() => applyOp(state, { kind: "put", table: "people", id: b, fields: { name: "ANA" } })).toThrow(/exists/);
  state = applyOp(state, { kind: "put", table: "subscriptions", id: s, fields: fields([a, b]) });
  expect(() => applyOp(state, { kind: "put", table: "subscriptions", id: s, fields: { anchor_date: "2024-02-30" } })).toThrow();
  state = applyOp(state, { kind: "del", table: "people", id: a });
  expect(state.subscriptions[0].person_ids).toEqual([b]);
  expect(() => applyOp(state, { kind: "del", table: "people", id: b })).toThrow(/sole/);
  expect(applyOp(state, { kind: "del", table: "people", id: a })).toBe(state);
});
