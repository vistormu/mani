#!/usr/bin/env bun
import { parseArgs } from "node:util";
import pkg from "../../package.json" with { type: "json" };
import { todayIn } from "../shared/dates";
import { cycle } from "../shared/recurrence";
import { stats } from "../shared/stats";
import type { Op } from "../shared/sync";
import type { Person, Subscription, Unit } from "../shared/types";
import { formatEuros, reminderOptionsFromEnv, runReminders, sendTestNotification, type ReminderOptions } from "../server/ntfy";
import { serveForever } from "../server/serve";
import { Store } from "../server/store";

const USAGE = `usage:
  mani serve
  mani backup <file>
  mani --version
  mani op person list | add <name> [--color <c>] | rename <name> <new> | rm <name>
  mani op sub list
  mani op sub add <name> --amount-cents <n> --unit day|week|month|year --anchor-date YYYY-MM-DD
      --person <name> [--person <name>...] [--every-n <n>] [--notify-days-before <n>|none] [--paused]
  mani op sub edit <name|id> [--name <n>] [--amount-cents <n>] [--every-n <n>] [--unit <u>]
      [--anchor-date <d>] [--person <name>...] [--notify-days-before <n>|none]
  mani op sub rm|pause|resume <name|id>
  mani op stats [--person <name>]
  mani op notify test|run`;

const usage = (message?: string): never => {
  throw new Error(message ? `${message}\n${USAGE}` : USAGE);
};

/** Output of commands that never touch the database (version, help), or undefined. */
export function storelessCommand(args: string[]): string | undefined {
  switch (args[0]) {
    case "--version":
    case "-v":
    case "version":
      return pkg.version;
    case "help":
    case "--help":
    case "-h":
      return USAGE;
  }
}

export async function runCli(args: string[], store: Store, reminders?: ReminderOptions): Promise<string> {
  const storeless = storelessCommand(args);
  if (storeless !== undefined) return storeless;
  const [command, ...rest] = args;
  switch (command) {
    case "serve":
      return serveForever(store);
    case "backup": {
      const [file] = rest;
      if (!file || rest.length > 1) return usage("backup needs one target file");
      store.backup(file);
      return `backup written to ${file}`;
    }
    case "op":
      return op(rest, store, reminders);
    default:
      return usage(command ? `unknown command ${command}` : undefined);
  }
}

async function op([group, action, ...rest]: string[], store: Store, reminders?: ReminderOptions): Promise<string> {
  switch (group) {
    case "person": return person(action, rest, store);
    case "sub": return subscription(action, rest, store);
    case "stats": {
      const { values, positionals } = parseArgs({ args: [action, ...rest].filter(arg => arg !== undefined), options: { person: { type: "string" } } });
      if (positionals.length) usage("stats takes no positional arguments");
      const personId = values.person === undefined ? undefined : findPerson(store, values.person).id;
      return JSON.stringify(stats(store.all("subscriptions"), personId));
    }
    case "notify": {
      const options = reminders ?? reminderOptionsFromEnv(store) ?? usage("set MANI_NTFY_URL or the ntfy_url setting");
      if (action === "test") {
        await sendTestNotification(options);
        return `test notification sent to ${options.url}`;
      }
      if (action === "run") return `${await runReminders(store, options)} reminder(s) sent`;
      return usage("notify needs test or run");
    }
    default:
      return usage(group ? `unknown op ${group}` : undefined);
  }
}

function findPerson(store: Store, name: string): Person {
  const key = name.trim().toLowerCase();
  return store.all("people").find(person => person.name.trim().toLowerCase() === key)
    ?? usage(`no person named "${name}"`);
}

function findSubscription(store: Store, ref: string | undefined): Subscription {
  if (!ref) return usage("missing subscription name or id");
  const subs = store.all("subscriptions");
  const byId = subs.find(sub => sub.id === ref);
  if (byId) return byId;
  const matches = subs.filter(sub => sub.name.trim().toLowerCase() === ref.trim().toLowerCase());
  if (matches.length === 0) return usage(`no subscription named "${ref}"`);
  if (matches.length > 1) return usage(`several subscriptions are named "${ref}"; use an id from "mani op sub list"`);
  return matches[0];
}

/** Rejects flags that parse but mean nothing for this action. */
function onlyFlags(values: Record<string, unknown>, allowed: readonly string[], command: string): void {
  const extra = Object.keys(values).filter(key => values[key] !== undefined && !allowed.includes(key));
  if (extra.length) usage(`${command} does not take ${extra.map(key => "--" + key).join(", ")}`);
}

function person(action: string | undefined, args: string[], store: Store): string {
  const { values, positionals } = parseArgs({ args, allowPositionals: true, options: { color: { type: "string" } } });
  onlyFlags(values, action === "add" || action === "rename" ? ["color"] : [], `person ${action}`);
  const arity = (n: number) => { if (positionals.length !== n) usage(`person ${action} takes ${n} argument(s)`); };
  switch (action) {
    case "list":
      arity(0);
      return store.all("people").map(p => p.name).sort((a, b) => a.localeCompare(b)).join("\n");
    case "add": {
      arity(1);
      const id = crypto.randomUUID();
      store.commit([{ kind: "put", table: "people", id, fields: { name: positionals[0], ...(values.color ? { color: values.color } : {}) } }]);
      return `added ${positionals[0]}`;
    }
    case "rename": {
      arity(2);
      const { id } = findPerson(store, positionals[0]);
      store.commit([{ kind: "put", table: "people", id, fields: { name: positionals[1], ...(values.color ? { color: values.color } : {}) } }]);
      return `renamed ${positionals[0]} to ${positionals[1]}`;
    }
    case "rm": {
      arity(1);
      const { id } = findPerson(store, positionals[0]);
      store.commit([{ kind: "del", table: "people", id }]);
      return `removed ${positionals[0]}`;
    }
    default:
      return usage(action ? `unknown person action ${action}` : undefined);
  }
}

const SUB_OPTIONS = {
  name: { type: "string" },
  "amount-cents": { type: "string" },
  "every-n": { type: "string" },
  unit: { type: "string" },
  "anchor-date": { type: "string" },
  person: { type: "string", multiple: true },
  "notify-days-before": { type: "string" },
  paused: { type: "boolean" }
} as const;

type SubValues = ReturnType<typeof parseArgs<{ args: string[]; allowPositionals: true; options: typeof SUB_OPTIONS }>>["values"];

function subFields(values: SubValues, store: Store): Extract<Op, { kind: "put"; table: "subscriptions" }>["fields"] {
  const fields: Extract<Op, { kind: "put"; table: "subscriptions" }>["fields"] = {};
  if (values.name !== undefined) fields.name = values.name;
  if (values["amount-cents"] !== undefined) fields.amount_cents = Number(values["amount-cents"]);
  if (values["every-n"] !== undefined) fields.every_n = Number(values["every-n"]);
  if (values.unit !== undefined) fields.unit = values.unit as Unit;
  if (values["anchor-date"] !== undefined) fields.anchor_date = values["anchor-date"];
  if (values.person !== undefined) fields.person_ids = values.person.map(name => findPerson(store, name).id);
  const notify = values["notify-days-before"];
  if (notify !== undefined) fields.notify_days_before = notify === "none" ? null : Number(notify);
  if (values.paused) fields.active = false;
  return fields;
}

function describe(sub: Subscription, names: Map<string, string>, today: string): string {
  const cadence = `every ${sub.every_n} ${sub.unit}${sub.every_n === 1 ? "" : "s"}`;
  const people = sub.person_ids.map(id => names.get(id) ?? id).join(", ");
  const status = sub.active ? "" : "\tpaused";
  return `${sub.name}\t${formatEuros(sub.amount_cents)}\t${cadence}\t${people}\tnext ${cycle(sub, today).renewal}${status}\t${sub.id}`;
}

function subscription(action: string | undefined, args: string[], store: Store): string {
  const { values, positionals } = parseArgs({ args, allowPositionals: true, options: SUB_OPTIONS });
  const flags = Object.keys(SUB_OPTIONS);
  onlyFlags(values, action === "add" ? flags : action === "edit" ? flags.filter(flag => flag !== "paused") : [], `sub ${action}`);
  const arity = (n: number) => { if (positionals.length !== n) usage(`sub ${action} takes ${n} argument(s)`); };
  const put = (id: string, fields: Extract<Op, { kind: "put"; table: "subscriptions" }>["fields"]) =>
    store.commit([{ kind: "put", table: "subscriptions", id, fields }]);
  switch (action) {
    case "list": {
      arity(0);
      const today = todayIn(process.env.TZ || "UTC");
      const names = new Map(store.all("people").map(p => [p.id, p.name]));
      return store.all("subscriptions")
        .map(sub => ({ sub, renewal: cycle(sub, today).renewal }))
        .sort((a, b) => a.renewal.localeCompare(b.renewal) || a.sub.name.localeCompare(b.sub.name))
        .map(({ sub }) => describe(sub, names, today))
        .join("\n");
    }
    case "add": {
      arity(1);
      for (const flag of ["amount-cents", "unit", "anchor-date", "person"] as const) {
        if (values[flag] === undefined) usage(`sub add needs --${flag}`);
      }
      const fields = { every_n: 1, active: true, notify_days_before: null, ...subFields(values, store), name: positionals[0] };
      put(crypto.randomUUID(), fields);
      return `added ${positionals[0]}`;
    }
    case "edit": {
      arity(1);
      const sub = findSubscription(store, positionals[0]);
      put(sub.id, subFields(values, store));
      return `edited ${sub.name}`;
    }
    case "pause":
    case "resume": {
      arity(1);
      const sub = findSubscription(store, positionals[0]);
      put(sub.id, { active: action === "resume" });
      return `${action === "pause" ? "paused" : "resumed"} ${sub.name}`;
    }
    case "rm": {
      arity(1);
      const sub = findSubscription(store, positionals[0]);
      store.commit([{ kind: "del", table: "subscriptions", id: sub.id }]);
      return `removed ${sub.name}`;
    }
    default:
      return usage(action ? `unknown sub action ${action}` : undefined);
  }
}

async function main(args: string[]): Promise<void> {
  try {
    const storeless = storelessCommand(args);
    if (storeless !== undefined) return console.log(storeless);
    if (args.length === 0) usage();
    const store = new Store(process.env.MANI_DB ?? "mani.sqlite");
    try {
      console.log(await runCli(args, store));
    } finally {
      store.db.close();
    }
  } catch (error) {
    console.error(`mani: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  }
}

if (import.meta.main) await main(Bun.argv.slice(2));
