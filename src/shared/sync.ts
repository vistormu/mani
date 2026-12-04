import type { Person, Row, Setting, Subscription, Tables } from "./types";
import { ValidationError, removeOwner, validatePerson, validateSetting, validateSubscription } from "./validation";

export type Op = { [K in keyof Tables]:
  | { kind: "put"; table: K; id: string; fields: Partial<Omit<Tables[K], keyof Row | "rev">> }
  | { kind: "del"; table: K; id: string }
}[keyof Tables];
export interface SyncRequest { since: number; ops: Op[] }
export type Change = { [K in keyof Tables]: Tables[K] & { table: K; rev: number } }[keyof Tables];
export interface SyncResponse { rev: number; changes: Change[]; rejected: string[]; reset?: boolean }

export type DomainState = { [K in keyof Tables]: Tables[K][] };
export type Table = keyof Tables;
export type AnyRow = Tables[Table];

export const TABLES: readonly Table[] = ["people", "subscriptions", "settings"];

/** Client-writable fields per table. Anything else in `fields` is ignored. */
const WRITABLE: { [K in Table]: readonly string[] } = {
  people: ["name", "color"],
  subscriptions: ["name", "amount_cents", "every_n", "unit", "anchor_date", "person_ids", "active", "notify_days_before"],
  settings: ["value"]
};

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * Checks the sync envelope: `since` and an `ops` array whose entries carry a string id.
 * Everything else about an op is checked by `checkOp` inside its savepoint, so one
 * malformed op is rejected by id instead of failing the whole batch.
 */
export function parseSyncRequest(body: unknown): SyncRequest | string {
  if (!isObject(body)) return "expected a JSON object";
  if (!Number.isSafeInteger(body.since) || (body.since as number) < 0) return "since must be a non-negative integer";
  if (!Array.isArray(body.ops)) return "ops must be an array";
  for (const [index, op] of body.ops.entries()) {
    if (!isObject(op) || typeof op.id !== "string") return `ops[${index}] must be an object with a string id`;
  }
  return body as unknown as SyncRequest;
}

/** Op shape rules shared by the server store and the client `applyOp`. */
export function checkOp(op: unknown): asserts op is Op {
  if (!isObject(op)) throw new ValidationError("op must be an object");
  if (op.kind !== "put" && op.kind !== "del") throw new ValidationError("op kind must be put or del");
  if (!TABLES.includes(op.table as Table)) throw new ValidationError(`op table must be one of ${TABLES.join(", ")}`);
  if (typeof op.id !== "string" || op.id.trim().length === 0) throw new ValidationError("op id must be a non-empty string");
  if (op.kind === "put" && !isObject(op.fields)) throw new ValidationError("op fields must be an object");
}

function defaults(table: Table): Record<string, unknown> {
  switch (table) {
    case "people": return { name: "" };
    case "subscriptions": return { name: "", person_ids: [], active: true, notify_days_before: null };
    case "settings": return {};
  }
}

/** Merges a put over the existing row (or defaults); a put on a tombstone revives it. */
export function mergePut<K extends Table>(table: K, existing: Tables[K] | undefined, id: string, fields: unknown, now: string): Tables[K] {
  if (!isObject(fields)) throw new ValidationError("fields must be an object");
  const row: Record<string, unknown> = { ...defaults(table), ...existing };
  for (const key of WRITABLE[table]) if (key in fields) row[key] = fields[key];
  if (table === "people" && row.color == null) delete row.color;
  return { ...row, id, deleted: false, created_at: existing?.created_at ?? now, updated_at: now } as Tables[K];
}

export function validateRow(table: Table, row: AnyRow, people: readonly Person[]): void {
  switch (table) {
    case "people": return validatePerson(row as Person, people);
    case "subscriptions": return validateSubscription(row as Subscription, people);
    case "settings": return validateSetting(row as Setting);
  }
}

function replace<T extends Row>(rows: T[], row: T): T[] {
  const index = rows.findIndex(other => other.id === row.id);
  return index < 0 ? [...rows, row] : rows.map((other, i) => (i === index ? row : other));
}

/**
 * Applies one op to an in-memory state with the same rules the server uses.
 * Throws a ValidationError for invalid ops; returns the same state for no-ops.
 */
export function applyOp(state: DomainState, op: Op, now = new Date().toISOString()): DomainState {
  checkOp(op);
  const rows = state[op.table] as Row[];
  const existing = rows.find(row => row.id === op.id);
  if (op.kind === "del") {
    if (!existing || existing.deleted) return state;
    const next = { ...state, [op.table]: replace(rows, { ...existing, deleted: true, updated_at: now }) } as DomainState;
    if (op.table === "people") {
      next.subscriptions = removeOwner(op.id, state.subscriptions)
        .map((sub, i) => (sub === state.subscriptions[i] ? sub : { ...sub, updated_at: now }));
    }
    return next;
  }
  const row = mergePut(op.table, existing as Tables[typeof op.table] | undefined, op.id, op.fields, now);
  const next = { ...state, [op.table]: replace(rows, row) } as DomainState;
  validateRow(op.table, row, next.people);
  return next;
}
