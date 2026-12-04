import { test, expect, beforeEach, afterEach } from "bun:test";
import fc from "fast-check";
import { Store } from "../../src/server/store";
import { createApp } from "../../src/server/app";
import type { Op, SyncResponse } from "../../src/shared/sync";

let store: Store;
beforeEach(() => { store = new Store(":memory:"); });
afterEach(() => store.db.close());
const put = (id: string, name: string): Op => ({kind:"put", table:"people", id, fields:{name}});
const del = (id: string): Op => ({kind:"del", table:"people", id});
async function sync(since: number, ops: Op[], target = store): Promise<SyncResponse> {
  const response = await createApp(target).request("/api/sync", {
    method:"POST", headers:{"content-type":"application/json"}, body:JSON.stringify({since,ops})
  });
  if (!response.ok) throw new Error("sync HTTP " + response.status + ": " + await response.text());
  return response.json();
}
test("savepoint rejection returns unchanged authoritative row and commits siblings", async () => {
  const [a,b,c] = Array.from({length:3}, () => crypto.randomUUID());
  const first = await sync(0,[put(a,"ana")]);
  const batch = await sync(first.rev,[put(b,"bea"),put(a,"BEA"),put(c,"cam")]);
  expect(batch.rejected).toEqual([a]);
  for (const [id,name] of [[a,"ana"],[b,"bea"],[c,"cam"]]) {
    expect(batch.changes).toContainEqual(expect.objectContaining({id,name,deleted:false}));
  }
  expect((await sync(0,[])).changes).toHaveLength(3);
  expect((await sync(batch.rev,[])).changes).toEqual([]);
});
test("replayed writes converge across incremental pulls, tombstones and restore resets", async () => {
  await fc.assert(fc.asyncProperty(fc.array(fc.tuple(fc.integer({min:0,max:3}), fc.boolean(), fc.nat(99)), {minLength:1,maxLength:20}), async steps => {
    const target = new Store(":memory:");
    try {
      const ids = Array.from({length:4}, () => crypto.randomUUID());
      const expected = new Map<string,string | null>();
      const replica = new Map<string,string | null>();
      let rev = 0;
      for (const [index, remove, suffix] of steps) {
        const id = ids[index];
        const name = remove && expected.has(id) ? null : index + "-" + suffix;
        const op = name === null ? del(id) : put(id,name);
        const first = await sync(rev,[op],target);
        expect(first.rejected).toEqual([]);
        if (expected.get(id) !== name) expect(first.rev).toBeGreaterThan(rev);
        expect((await sync(first.rev,[op],target)).rejected).toEqual([]);
        expected.set(id,name);
        const pull = await sync(rev,[],target);
        for (const row of pull.changes) {
          expect(row.rev).toBeGreaterThan(rev);
          if (row.table === "people") replica.set(row.id,row.deleted ? null : row.name);
        }
        expect(replica).toEqual(expected);
        rev = pull.rev;
      }
      const reset = await sync(rev+1,[],target);
      expect(reset.reset).toBe(true);
      expect(reset.changes.every(row => !row.deleted)).toBe(true);
      expect(reset.changes.map(row => row.id).sort()).toEqual([...expected].filter(([,name]) => name !== null).map(([id]) => id).sort());
    } finally { target.db.close(); }
  }));
});
test("later arrival wins", async () => {
  const id = crypto.randomUUID();
  const first = await sync(0,[{kind:"put",table:"people",id,fields:{name:"first"}}]);
  const last = await sync(first.rev,[{kind:"put",table:"people",id,fields:{name:"last"}}]);
  expect(last.changes).toContainEqual(expect.objectContaining({id,name:"last"}));
});

test.each(["{", '{"since":0}'])("malformed sync envelope returns 400 for %s", async body => {
  const response = await createApp(store).request("/api/sync",{method:"POST",headers:{"content-type":"application/json"},body});
  expect(response.status).toBe(400);
});

const subscription = (person_ids:string[]) => ({
  name:"coffee", person_ids, amount_cents:200, unit:"month" as const, every_n:1,
  anchor_date:"2024-02-29", active:true, notify_days_before:0
});
test.each([
  {amount_cents:0},{amount_cents:-1},{every_n:0},{every_n:-1},{unit:"hour"},
  {anchor_date:"2024-02-30"},{person_ids:[]},{person_ids:[crypto.randomUUID()]},{notify_days_before:-1}
])("invalid subscription patch %j preserves revision", async invalid => {
  const person = crypto.randomUUID(), id = crypto.randomUUID();
  const first = await sync(0,[put(person,"ana"),{kind:"put",table:"subscriptions",id,fields:subscription([person])}]);
  expect(first.rejected).toEqual([]);
  const result = await sync(first.rev,[{kind:"put",table:"subscriptions",id,fields:invalid} as Op]);
  expect(result.rejected).toEqual([id]);
  expect(result.rev).toBe(first.rev);
  expect(result.changes).toContainEqual(expect.objectContaining({id,...subscription([person])}));
});
test("person deletion revises shared subscriptions and protects the remaining owner", () => {
  const a = crypto.randomUUID(), b = crypto.randomUUID(), id = crypto.randomUUID();
  const seed = store.sync({since:0,ops:[put(a,"ana"),put(b,"bea"),{kind:"put",table:"subscriptions",id,fields:subscription([a,b])}]});
  expect(seed.rejected).toEqual([]);
  const shared = store.sync({since:seed.rev,ops:[del(a)]});
  expect(shared.rejected).toEqual([]);
  expect(shared.changes).toContainEqual(expect.objectContaining({id,person_ids:[b]}));
  const sole = store.sync({since:shared.rev,ops:[del(b)]});
  expect(sole.rejected).toEqual([b]);
  expect(sole.rev).toBe(shared.rev);
});
test("unknown delete is idempotent and settings sync by key", async () => {
  const id = "default_notify_days";
  const first = await sync(0,[del(crypto.randomUUID()),{kind:"put",table:"settings",id,fields:{value:3}}]);
  expect(first.rejected).toEqual([]);
  expect(first.changes).toContainEqual(expect.objectContaining({table:"settings",id,value:3}));
  const current = await sync(first.rev,[]);
  expect(current.reset).toBeFalsy();
  expect(current.changes).toEqual([]);
});
test("two independently stale replicas converge after interleaved writes", async () => {
  await fc.assert(fc.asyncProperty(fc.array(fc.tuple(fc.boolean(),fc.boolean(),fc.nat(99)),{minLength:2,maxLength:20}), async events => {
    const target = new Store(":memory:");
    try {
      const ids = [crypto.randomUUID(),crypto.randomUUID()];
      const clients = [0,1].map(() => ({rev:0,names:new Map<string,string>()}));
      const expected = new Map<string,string>();
      async function exchange(index:number, ops:Op[]) {
        const client = clients[index];
        const response = await sync(client.rev,ops,target);
        expect(response.rejected).toEqual([]);
        for (const row of response.changes) if (row.table === "people") client.names.set(row.id,row.name);
        client.rev = response.rev;
      }
      for (const [client, key, value] of events) {
        const id = ids[Number(key)], name = Number(key) + "-" + value;
        await exchange(Number(client),[put(id,name)]);
        expected.set(id,name);
      }
      for (const i of [0,1]) {
        await exchange(i,[]);
        expect(clients[i].names).toEqual(expected);
      }
    } finally { target.db.close(); }
  }));
});
