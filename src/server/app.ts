import { Hono } from "hono";
import { statSync } from "node:fs";
import { join, normalize, resolve, sep } from "node:path";
import { parseSyncRequest } from "../shared/sync";
import { Store } from "./store";
import { reminderOptionsFromEnv, sendTestNotification } from "./ntfy";

export interface AppOptions {
  /** Directory with the production client build (`dist`). Static serving is off when unset. */
  staticDir?: string;
}

const isFile = (path: string) => {
  try { return statSync(path).isFile(); } catch { return false; }
};

export function createApp(store: Pick<Store, "db" | "sync">, options: AppOptions = {}) {
  const app = new Hono();
  app.get("/healthz", c => {
    store.db.query("select 1").get();
    return c.text("ok");
  });
  app.post("/api/sync", async c => {
    const body = await c.req.json().catch(() => undefined);
    const request = parseSyncRequest(body);
    if (typeof request === "string") return c.text(request, 400);
    return c.json(store.sync(request));
  });
  app.post("/api/notify/test", async c => {
    const raw = await c.req.text();
    let body;
    try { body = raw ? JSON.parse(raw) : {}; }
    catch { return c.text("invalid JSON", 400); }
    if (!body || typeof body !== "object" || Array.isArray(body) ||
        (body.url !== undefined && typeof body.url !== "string")) {
      return c.text("expected an optional topic URL", 400);
    }
    const configured = store instanceof Store ? reminderOptionsFromEnv(store) : null;
    const url = body.url ?? configured?.url;
    if (!url || !URL.canParse(url) || !["http:", "https:"].includes(new URL(url).protocol)) {
      return c.text("set an HTTP or HTTPS topic URL", 400);
    }
    try {
      await sendTestNotification({
        url, token: url === process.env.MANI_NTFY_URL ? process.env.MANI_NTFY_TOKEN : undefined,
        today: configured?.today ?? "", post: request => fetch(request, { redirect: "error" })
      });
    } catch { return c.text("notification delivery failed", 502); }
    return c.body(null, 204);
  });
  if (options.staticDir) {
    const root = resolve(options.staticDir);
    app.get("*", c => {
      const pathname = decodeURIComponent(new URL(c.req.url).pathname);
      if (pathname.startsWith("/api/")) return c.notFound();
      const path = normalize(join(root, pathname));
      if (path !== root && !path.startsWith(root + sep)) return c.notFound();
      // Unknown paths fall back to the app shell so client routes work on reload.
      const file = isFile(path) ? path : join(root, "index.html");
      if (!isFile(file)) return c.notFound();
      const cache = file.startsWith(join(root, "assets") + sep) ? "public, max-age=31536000, immutable" : "no-cache";
      return new Response(Bun.file(file), { headers: { "Cache-Control": cache } });
    });
  }
  return app;
}
