import { Database } from "bun:sqlite";
import { existsSync } from "node:fs";
import {
  TABLES, checkOp, mergePut, validateRow,
  type AnyRow, type Change, type Op, type SyncRequest, type SyncResponse, type Table
} from "../shared/sync";
import type { Person, Tables } from "../shared/types";
import { ValidationError, removeOwner } from "../shared/validation";

const SCHEMA = `
create table if not exists meta (key text primary key, value integer not null);
insert or ignore into meta (key, value) values ('rev', 0);
create table if not exists people (
  id text primary key,
  name text not null,
  color text,
  created_at text not null,
  updated_at text not null,
  deleted integer not null default 0,
  rev integer not null
);
create index if not exists people_rev on people (rev);
create table if not exists subscriptions (
  id text primary key,
  name text not null,
  amount_cents integer not null,
  every_n integer not null,
  unit text not null,
  anchor_date text not null,
  person_ids text not null,
  active integer not null,
  notify_days_before integer,
  created_at text not null,
  updated_at text not null,
  deleted integer not null default 0,
  rev integer not null
);
create index if not exists subscriptions_rev on subscriptions (rev);
create table if not exists settings (
  id text primary key,
  value text not null,
  created_at text not null,
  updated_at text not null,
  deleted integer not null default 0,
  rev integer not null
);
create index if not exists settings_rev on settings (rev);
create table if not exists notification_log (
  subscription_id text not null,
  renewal_date text not null,
  sent_at text not null,
  primary key (subscription_id, renewal_date)
);
create table if not exists notification_lock (
  id text primary key,
  owner text not null,
  expires_at integer not null
);
`;

type Raw = Record<string, unknown>;

const COLUMNS: { [K in Table]: readonly string[] } = {
  people: ["id", "name", "color", "created_at", "updated_at", "deleted", "rev"],
  subscriptions: ["id", "name", "amount_cents", "every_n", "unit", "anchor_date", "person_ids", "active",
    "notify_days_before", "created_at", "updated_at", "deleted", "rev"],
  settings: ["id", "value", "created_at", "updated_at", "deleted", "rev"]
};

function decode<K extends Table>(table: K, raw: Raw): Tables[K] & { table: K; rev: number } {
  const base = {
    table, id: raw.id as string, created_at: raw.created_at as string, updated_at: raw.updated_at as string,
    deleted: raw.deleted === 1, rev: raw.rev as number
  };
  switch (table) {
    case "people":
      return { ...base, name: raw.name, ...(raw.color == null ? {} : { color: raw.color }) } as never;
    case "subscriptions":
      return {
        ...base, name: raw.name, amount_cents: raw.amount_cents, every_n: raw.every_n, unit: raw.unit,
        anchor_date: raw.anchor_date, person_ids: JSON.parse(raw.person_ids as string), active: raw.active === 1,
        notify_days_before: raw.notify_days_before ?? null
      } as never;
    default:
      return { ...base, value: JSON.parse(raw.value as string) } as never;
  }
}

function encode(table: Table, row: AnyRow, rev: number): (string | number | null)[] {
  const values: Raw = { ...row, deleted: row.deleted ? 1 : 0, rev };
  if (table === "subscriptions") {
    values.person_ids = JSON.stringify(values.person_ids);
    values.active = values.active ? 1 : 0;
  }
  if (table === "settings") values.value = JSON.stringify(values.value);
  return COLUMNS[table].map(column => (values[column] ?? null) as string | number | null);
}

const strip = <T extends { table: unknown; rev: unknown }>({ table: _t, rev: _r, ...row }: T) => row;

export class Store {
  readonly db: Database;

  constructor(path: string) {
    this.db = new Database(path, { create: true });
    if (path !== ":memory:" && path !== "") this.db.exec("pragma journal_mode = wal");
    this.db.exec("pragma busy_timeout = 5000");
    this.db.exec(SCHEMA);
  }

  get rev(): number {
    return (this.db.query("select value from meta where key = 'rev'").get() as { value: number }).value;
  }

  /** One row by id, including tombstones. */
  get<K extends Table>(table: K, id: string): Tables[K] | undefined {
    const raw = this.db.query(`select * from ${table} where id = ?`).get(id) as Raw | null;
    return raw ? strip(decode(table, raw)) as unknown as Tables[K] : undefined;
  }

  /** Live rows of a table. */
  all<K extends Table>(table: K): Tables[K][] {
    return (this.db.query(`select * from ${table} where deleted = 0 order by rev, id`).all() as Raw[])
      .map(raw => strip(decode(table, raw)) as unknown as Tables[K]);
  }

  /** Applies ops and returns changes since `since`, as served by `POST /api/sync`. */
  sync(request: SyncRequest): SyncResponse {
    return this.run(request).response;
  }

  /** Applies ops for local callers (cli) and throws the first rejection's reason. */
  commit(ops: Op[]): SyncResponse {
    const { response, errors } = this.run({ since: this.rev, ops });
    if (errors.length) throw errors[0];
    return response;
  }

  backup(file: string): void {
    if (existsSync(file)) throw new Error(`${file} already exists; refusing to overwrite`);
    this.db.query("vacuum into ?").run(file);
  }

  wasNotified(subscriptionId: string, renewalDate: string): boolean {
    return this.db.query("select 1 from notification_log where subscription_id = ? and renewal_date = ?")
      .get(subscriptionId, renewalDate) !== null;
  }

  logNotification(subscriptionId: string, renewalDate: string): void {
    this.db.query("insert or ignore into notification_log (subscription_id, renewal_date, sent_at) values (?, ?, ?)")
      .run(subscriptionId, renewalDate, new Date().toISOString());
  }

  /**
   * Takes or refreshes the cross-process reminder lock. Returns false while another
   * owner holds an unexpired lock.
   */
  acquireReminderLock(owner: string, ttlMs: number): boolean {
    return this.db.transaction((): boolean => {
      const now = Date.now();
      const held = this.db.query("select owner, expires_at from notification_lock where id = 'reminders'")
        .get() as { owner: string; expires_at: number } | null;
      if (held && held.owner !== owner && held.expires_at > now) return false;
      this.db.query("insert or replace into notification_lock (id, owner, expires_at) values ('reminders', ?, ?)")
        .run(owner, now + ttlMs);
      return true;
    }).immediate();
  }

  releaseReminderLock(owner: string): void {
    this.db.query("delete from notification_lock where id = 'reminders' and owner = ?").run(owner);
  }

  private run(request: SyncRequest): { response: SyncResponse; errors: Error[] } {
    const errors: Error[] = [];
    // IMMEDIATE takes the write lock up front so concurrent writers wait (busy_timeout)
    // instead of failing midway; SQLite errors propagate and roll the whole batch back.
    const response = this.db.transaction((): SyncResponse => {
      const startRev = this.rev;
      const rejected: { table: Table; id: string }[] = [];
      for (const op of request.ops) {
        this.db.exec("savepoint op");
        try {
          this.apply(op, new Date().toISOString());
          this.db.exec("release op");
        } catch (error) {
          this.db.exec("rollback to op");
          this.db.exec("release op");
          if (!(error instanceof ValidationError)) throw error;
          rejected.push({ table: op.table, id: String(op.id) });
          errors.push(error);
        }
      }
      const rev = this.rev;
      const reset = request.since > startRev;
      const changes = this.changes(reset ? null : request.since);
      const seen = new Set(changes.map(row => `${row.table}:${row.id}`));
      for (const { table, id } of rejected) {
        if (seen.has(`${table}:${id}`) || !TABLES.includes(table)) continue;
        const raw = this.db.query(`select * from ${table} where id = ?`).get(id) as Raw | null;
        // A reset replaces the client store, so it only ever carries live rows.
        if (raw && !(reset && raw.deleted === 1)) changes.push(decode(table, raw) as Change);
        seen.add(`${table}:${id}`);
      }
      return { rev, changes, rejected: rejected.map(entry => entry.id), ...(reset ? { reset: true } : {}) };
    }).immediate();
    return { response, errors };
  }

  /** Rows with rev > since, or every live row when `since` is null (reset). */
  private changes(since: number | null): Change[] {
    const changes: Change[] = [];
    for (const table of TABLES) {
      const sql = since === null
        ? `select * from ${table} where deleted = 0`
        : `select * from ${table} where rev > ?`;
      const rows = (since === null ? this.db.query(sql).all() : this.db.query(sql).all(since)) as Raw[];
      for (const raw of rows) changes.push(decode(table, raw) as Change);
    }
    return changes.sort((a, b) => a.rev - b.rev || a.table.localeCompare(b.table) || a.id.localeCompare(b.id));
  }

  private bump(): number {
    return (this.db.query("update meta set value = value + 1 where key = 'rev' returning value").get() as { value: number }).value;
  }

  private write(table: Table, row: AnyRow, rev: number): void {
    const columns = COLUMNS[table];
    this.db.query(`insert or replace into ${table} (${columns.join(", ")}) values (${columns.map(() => "?").join(", ")})`)
      .run(...encode(table, row, rev));
  }

  private apply(op: Op, now: string): void {
    checkOp(op);
    const existing = this.get(op.table, op.id);
    if (op.kind === "del") {
      if (!existing || existing.deleted) return;
      const rev = this.bump();
      if (op.table === "people") {
        const subs = this.all("subscriptions");
        removeOwner(op.id, subs).forEach((sub, i) => {
          if (sub !== subs[i]) this.write("subscriptions", { ...sub, updated_at: now }, rev);
        });
      }
      this.write(op.table, { ...existing, deleted: true, updated_at: now }, rev);
      return;
    }
    const row = mergePut(op.table, existing, op.id, op.fields, now);
    const people: Person[] = op.table === "people"
      ? [...this.all("people").filter(person => person.id !== op.id), row as Person]
      : this.all("people");
    validateRow(op.table, row, people);
    this.write(op.table, row, this.bump());
  }
}
