import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { createApp } from "./app";
import { startReminderScheduler } from "./ntfy";
import type { Store } from "./store";

export interface ServeOptions {
  port?: number;
  hostname?: string;
  staticDir?: string;
}

/** Starts the http server and the ntfy reminder scheduler. Env: `PORT`, `HOST`, `MANI_STATIC_DIR`. */
export function startServer(store: Store, options: ServeOptions = {}) {
  const staticDir = options.staticDir ?? process.env.MANI_STATIC_DIR ?? resolve("dist");
  const app = createApp(store, { staticDir: existsSync(staticDir) ? staticDir : undefined });
  const server = Bun.serve({
    port: options.port ?? Number(process.env.PORT ?? 3000),
    hostname: options.hostname ?? process.env.HOST ?? "0.0.0.0",
    fetch: app.fetch
  });
  const reminders = startReminderScheduler(store);
  return {
    url: server.url,
    /** Stops accepting requests, then waits for an in-flight reminder run (bounded). */
    async stop(timeoutMs = 10_000) {
      void server.stop();
      await reminders.stop(timeoutMs);
    }
  };
}

/** Serves until SIGINT or SIGTERM, then drains reminders, closes the database and exits. */
export function serveForever(store: Store): Promise<never> {
  const running = startServer(store);
  console.log(`mani listening on ${running.url}`);
  let stopping = false;
  const shutdown = async () => {
    if (stopping) return;
    stopping = true;
    try {
      await running.stop();
    } finally {
      store.db.close();
      process.exit(0);
    }
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
  return new Promise<never>(() => {});
}
