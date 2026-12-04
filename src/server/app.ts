import { Hono } from "hono";
import type { Store } from "./store";

export function createApp(store: Store) {
  const app = new Hono();
  app.get("/healthz", c => {
    store.db.query("select 1").get();
    return c.text("ok");
  });
  app.post("/api/sync", async c => {
    const body = await c.req.json().catch(() => null);
    if (!Array.isArray(body?.ops)) return c.text("expected ops array", 400);
    return c.json(store.sync(body));
  });
  return app;
}
