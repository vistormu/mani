import { test, expect, beforeEach, afterEach } from "bun:test";
import { Store } from "../../src/server/store";
import { runCli } from "../../src/cli";
import { createApp } from "../../src/server/app";
import type { SyncResponse } from "../../src/shared/sync";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

let store: Store;
beforeEach(() => { store = new Store(":memory:"); });
afterEach(() => store.db.close());
const cli = (...args:string[]) => runCli(args,store);
async function pull(since:number, source = store): Promise<SyncResponse> {
  const response = await createApp(source).request("/api/sync",{method:"POST",
    headers:{"content-type":"application/json"},body:JSON.stringify({since,ops:[]})});
  expect(response.status).toBe(200);
  return response.json();
}
test("person commands publish incremental revisions", async () => {
  let rev = 0;
  for (const [command, label, deleted] of [
    [["add","ana"],"ana",false],[["rename","ana","bea"],"bea",false],[["rm","bea"],"bea",true]
  ] as const) {
    await cli("op","person",...command);
    const result = await pull(rev);
    expect(result.rev).toBeGreaterThan(rev);
    expect(result.changes).toContainEqual(expect.objectContaining({table:"people",deleted,...(deleted ? {} : {name:label})}));
    const listing = await cli("op","person","list");
    expect(listing.includes(label)).toBe(!deleted);
    rev = result.rev;
  }
});
test("subscription lifecycle and filtered stats", async () => {
  for (const who of ["ana","bea"]) await cli("op","person","add",who);
  const sub = (...args:string[]) => cli("op","sub",...args);
  await sub("add","coffee","--amount-cents","1200","--every-n","1","--unit","month","--anchor-date","2024-01-31","--person","ana","--person","bea");
  expect(await sub("list")).toContain("coffee");
  const totals = async (...args:string[]) => JSON.parse(await cli("op","stats",...args));
  expect(await totals()).toMatchObject({monthly_cents:1200,yearly_cents:14400});
  expect(await totals("--person","ana")).toMatchObject({monthly_cents:600,yearly_cents:7200});
  await sub("edit","coffee","--amount-cents","1800");
  await sub("pause","coffee");
  expect(await totals()).toMatchObject({monthly_cents:0});
  await sub("resume","coffee");
  expect(await totals()).toMatchObject({monthly_cents:1800});
  await sub("rm","coffee");
  expect(await sub("list")).not.toContain("coffee");
});
test("notify test posts to topic and run scans empty store", async () => {
  const calls:Request[] = [];
  const post = async (request:Request) => {
    calls.push(request);
    return new Response("ok");
  };
  const options = {post,today:"2024-06-01",url:"https://ntfy.invalid/mani"};
  await runCli(["op","notify","test"],store,options);
  expect((await calls[0].clone().text()).trim().length).toBeGreaterThan(0);
  await runCli(["op","notify","run"],store,options);
  expect(calls.map(r => [r.method,r.url])).toEqual([["POST",options.url]]);
});
test("backup snapshots sqlite and refuses overwrite", async () => {
  const file = join(mkdtempSync(join(tmpdir(),"mani-backup-")), "copy.sqlite");
  store.db.close();
  store = new Store(file + ".source");
  expect(store.db.query("pragma journal_mode").get()).toEqual({journal_mode:"wal"});
  await cli("op","person","add","ana");
  await cli("backup",file);
  const snapshot = new Store(file);
  try {
    expect(await pull(0,snapshot)).toEqual(await pull(0));
  } finally { snapshot.db.close(); }
  const bytes = await Bun.file(file).arrayBuffer();
  await expect(cli("backup",file)).rejects.toThrow(/exists/i);
  expect(await Bun.file(file).arrayBuffer()).toEqual(bytes);
  await cli("op","person","add","bea");
  expect(await cli("op","person","list")).toContain("bea");
});
test("version identifies package build", async () => {
  expect(await cli("--version")).toContain((await import("../../package.json")).version);
});

test("notify run delivers a due subscription", async () => {
  await cli("op","person","add","ana");
  await cli("op","sub","add","coffee","--amount-cents","1200","--every-n","1","--unit","month",
    "--anchor-date","2024-06-01","--person","ana","--notify-days-before","0");
  const calls:Request[] = [];
  await runCli(["op","notify","run"],store,{today:"2024-06-01",url:"https://ntfy.invalid/mani",post:async request => {
    calls.push(request);
    return new Response("ok");
  }});
  expect(calls).toHaveLength(1);
  expect(calls[0].method).toBe("POST");
  expect(await calls[0].text()).toContain("coffee");
});

test("cli rejects invalid references, duplicate names and sole owner removal", async () => {
  await cli("op","person","add","ana");
  await expect(cli("op","person","rename","absent","bea")).rejects.toThrow();
  await expect(cli("op","person","add","ANA")).rejects.toThrow();
  await expect(cli("op","sub","pause","absent")).rejects.toThrow();
  await cli("op","sub","add","coffee","--amount-cents","100","--every-n","1","--unit","month",
    "--anchor-date","2024-06-01","--person","ana");
  await expect(cli("op","person","rm","ana")).rejects.toThrow();
  expect(await cli("op","person","list")).toContain("ana");
});
