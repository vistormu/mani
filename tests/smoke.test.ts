import { test, expect } from "bun:test";
import { Store } from "../src/server/store";
import { createApp } from "../src/server/app";

test("sqlite readiness", async () => {
  using db = new Store(":memory:").db;
  expect((await createApp({ db, sync() { throw new Error("unexpected sync"); } }).request("/healthz")).status).toBe(200);
});
