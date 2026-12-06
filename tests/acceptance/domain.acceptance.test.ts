import { test, expect } from "bun:test";
import fc from "fast-check";
import { cycle } from "../../src/shared/recurrence";
import { stats } from "../../src/shared/stats";
import { removeOwner } from "../../src/shared/validation";
import type { Subscription, Unit } from "../../src/shared/types";

const sub: Subscription = {
  id: crypto.randomUUID(), name: "coffee", amount_cents: 1500, every_n: 1,
  unit: "month", anchor_date: "2024-01-31", person_ids: [crypto.randomUUID(), crypto.randomUUID()],
  active: true, notify_days_before: 2, deleted: false,
  created_at: "2024-01-01T00:00:00Z", updated_at: "2024-01-01T00:00:00Z"
};
test.each([
  ["day", 2, "2024-01-31", "2024-02-01", "2024-02-02"],
  ["week", 2, "2024-01-31", "2024-02-01", "2024-02-14"],
  ["month", 1, "2023-01-31", "2023-02-01", "2023-02-28"],
  ["month", 1, "2024-01-31", "2024-02-29", "2024-02-29"],
  ["month", 1, "2024-01-31", "2024-03-01", "2024-03-31"],
  ["year", 1, "2024-02-29", "2025-02-01", "2025-02-28"]
] as const)("renewal %s x%i from %s on %s", (unit, every_n, anchor_date, today, expected) => {
  expect(cycle({ ...sub, unit, every_n, anchor_date }, today).renewal).toBe(expected);
});
test("daily cycle dates and progress", () => {
  fc.assert(fc.property(fc.integer({ min: 2, max: 30 }), fc.nat(300), (n, offset) => {
    const date = (days: number) => new Date(Date.UTC(2024, 0, 31 + days)).toISOString().slice(0, 10);
    const result = cycle({ ...sub, every_n: n, unit: "day" }, date(offset));
    expect(result.renewal).toBe(date(Math.ceil(offset / n) * n));
    expect(result.progress).toBeGreaterThanOrEqual(0);
    expect(result.progress).toBeLessThanOrEqual(1);
    if (offset % n) expect(result.progress).toBeCloseTo((offset % n) / n);
  }));
});
test("annual proration, household totals and individual shares", () => {
  const periods = { day: 365, week: 52, month: 12, year: 1 };
  fc.assert(fc.property(fc.constantFrom<Unit>("day","week","month","year"), fc.integer({min:1,max:50}),
    fc.integer({min:1,max:100000}), (unit, every_n, amount_cents) => {
      const row = { ...sub, unit, every_n, amount_cents };
      const rows = [row, {...row, id: crypto.randomUUID(), active:false}, {...row, id:crypto.randomUUID(), deleted:true}];
      const annual = amount_cents * periods[unit] / every_n;
      for (const [person, share] of [[undefined,1],[sub.person_ids[0],0.5],[sub.person_ids[1],0.5],["unassigned",0]] as const) {
        const total = stats(rows, person);
        expect(total.yearly_cents).toBe(Math.round(annual * share));
        expect(total.monthly_cents).toBe(Math.round(annual * share / 12));
      }
    }));
});
test("remove shared owner or reject sole owner of live subscription", () => {
  const [a,b] = sub.person_ids;
  expect(removeOwner(a, [sub])[0].person_ids).toEqual([b]);
  expect(() => removeOwner(a, [{...sub, person_ids:[a], active:false}])).toThrow(/sole|only|reassign|owner/i);
});

test.each([
  ["month", 1, "2024-01-31", "2024-01-01", "2023-12-31", "2024-01-31", 1/31],
  ["month", 1, "2024-03-31", "2024-01-01", "2024-02-29", "2024-03-31", 0],
  ["month", 2, "2024-12-31", "2025-01-31", "2024-12-31", "2025-02-28", 31/59],
  ["month", 1, "2024-01-31", "2024-03-31", "2024-02-29", "2024-03-31", 0],
  ["year", 4, "2024-02-29", "2025-02-28", "2024-02-29", "2028-02-29", 365/1461]
] as const)("cycle %s x%i anchored %s on %s", (unit,every_n,anchor_date,today,start,end,progress) => {
  const result = cycle({...sub,unit,every_n,anchor_date},today);
  expect(result.cycle_start).toBe(start);
  expect(result.renewal).toBe(end);
  expect(result.progress).toBeCloseTo(progress,10);
});

test("sum fractional thirds before rounding cents", () => {
  const people = [...sub.person_ids, crypto.randomUUID()];
  const rows = [1,2].map(() => ({...sub,id:crypto.randomUUID(),person_ids:people,amount_cents:100}));
  expect(stats(rows,people[0]).monthly_cents).toBe(67);
  expect(stats(rows,people[0]).yearly_cents).toBe(800);
});

test("deleted sole-owner subscription permits owner removal", () => {
  expect(() => removeOwner(sub.person_ids[0],[{...sub,deleted:true,person_ids:[sub.person_ids[0]]}])).not.toThrow();
});
