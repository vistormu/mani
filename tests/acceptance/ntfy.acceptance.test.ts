import { test, expect } from "bun:test";
import { Store } from "../../src/server/store";
import { runReminders } from "../../src/server/ntfy";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

test("lead window, disabled reminders and persistent renewal log", async () => {
  const path = join(mkdtempSync(join(tmpdir(),"mani-ntfy-")), "test.db");
  const people = [crypto.randomUUID(),crypto.randomUUID()];
  const id = crypto.randomUUID();
  const topic = "https://ntfy.invalid/house";
  const requests: Request[] = [];
  const post = async (request: Request) => {
    requests.push(request);
    return new Response("ok");
  };
  let store = new Store(path);
  try {
    const fields = {name:"coffee", person_ids:people, anchor_date:"2024-05-10", unit:"month" as const,
      every_n:1, amount_cents:1299, active:true, notify_days_before:2};
    const seeded = store.sync({since:0,ops:[
      ...people.map((id,i) => ({kind:"put" as const,table:"people" as const,id,fields:{name:["ana","bea"][i]}})),
      {kind:"put",table:"subscriptions",id,fields},
      {kind:"put",table:"subscriptions",id:crypto.randomUUID(),fields:{...fields,active:false}},
      {kind:"put",table:"subscriptions",id:crypto.randomUUID(),fields:{...fields,notify_days_before:null}}
    ]});
    expect(seeded.rejected).toEqual([]);
    const run = (today:string) => runReminders(store,{today,url:topic,token:"fixture",post});
    await run("2024-06-07");
    expect(requests).toHaveLength(0);
    await run("2024-06-08");
    expect(requests).toHaveLength(1);
    expect(requests[0].headers.get("Authorization")).toBe("Bearer fixture");
    expect(requests[0].method).toBe("POST");
    expect(requests[0].url).toBe(topic);
    const message = await requests[0].text();
    for (const part of ["coffee","ana","bea","2024-06-10"]) expect(message).toContain(part);
    expect(message).toMatch(/12[.,]99/);
    expect(message).toMatch(/€|EUR/i);
    store.db.close();
    store = new Store(path);
    await run("2024-06-10");
    expect(requests).toHaveLength(1);
    expect(store.sync({since:0,ops:[]}).changes.map(row => row.table)).not.toContain("notification_log");
    expect(store.sync({since:0,ops:[{kind:"put",table:"subscriptions",id,fields:{anchor_date:"2024-06-12"}}]}).rejected).toEqual([]);
    await run("2024-06-10");
    await run("2024-06-11");
    expect(requests).toHaveLength(2);
    expect(store.db.query("select count(*) as n from notification_log").get()).toEqual({n:2});
  } finally { store.db.close(); }
});

test.each(["http","network"])("retry after %s failure on due day", async mode => {
  const store = new Store(":memory:");
  try {
    const owner = crypto.randomUUID(), id = crypto.randomUUID(), removed = crypto.randomUUID();
    const fields = {name:"coffee", person_ids:[owner], anchor_date:"2024-06-10", every_n:1,
      unit:"month" as const, amount_cents:100, active:true, notify_days_before:0};
    expect(store.sync({since:0,ops:[
      {kind:"put",table:"people",id:owner,fields:{name:"ana"}},
      {kind:"put",table:"subscriptions",id,fields},
      {kind:"put",table:"subscriptions",id:removed,fields},
      {kind:"del",table:"subscriptions",id:removed}
    ]}).rejected).toEqual([]);
    let calls = 0;
    const run = (today:string) => runReminders(store,{today,url:"https://ntfy.invalid/mani",post:async () => {
      calls++;
      if (calls === 1 && mode === "network") throw new Error("offline");
      return new Response(null,{status:calls === 1 ? 503 : 200});
    }});
    await run("2024-06-09");
    expect(calls).toBe(0);
    await run("2024-06-10").catch(() => undefined);
    expect(calls).toBe(1);
    expect(store.db.query("select * from notification_log").all()).toHaveLength(0);
    await run("2024-06-10");
    await run("2024-06-10");
    expect(calls).toBe(2);
    expect(store.db.query("select subscription_id from notification_log").all()).toEqual([{subscription_id:id}]);
  } finally { store.db.close(); }
});
