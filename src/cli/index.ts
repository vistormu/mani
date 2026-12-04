#!/usr/bin/env bun
import { Store } from "../server/store";
import type { ReminderOptions } from "../server/ntfy";

export async function runCli(args: string[], store: Store, reminders?: ReminderOptions): Promise<string> {
  if (args[0] === "serve") return serve(store);
  throw new Error("not implemented");
}
if (import.meta.main) {
  const store = new Store(process.env.MANI_DB ?? "mani.sqlite");
  try {
    console.log(await runCli(Bun.argv.slice(2), store));
  } finally {
    store.db.close();
  }
}

function serve(store: Store): never {
  throw new Error("not implemented");
}
