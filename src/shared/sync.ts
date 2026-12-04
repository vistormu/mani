import type { Row, Tables } from "./types";
export type Op = { [K in keyof Tables]:
  | { kind: "put"; table: K; id: string; fields: Partial<Omit<Tables[K], keyof Row | "rev">> }
  | { kind: "del"; table: K; id: string }
}[keyof Tables];
export interface SyncRequest { since: number; ops: Op[] }
export type Change = { [K in keyof Tables]: Tables[K] & { table: K; rev: number } }[keyof Tables];
export interface SyncResponse { rev: number; changes: Change[]; rejected: string[]; reset?: boolean }

export type DomainState = { [K in keyof Tables]: Tables[K][] };
export function applyOp(state: DomainState, op: Op): DomainState {
  throw new Error("not implemented");
}
