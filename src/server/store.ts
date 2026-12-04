import { Database } from "bun:sqlite";
import type { SyncRequest, SyncResponse } from "../shared/sync";

export class Store {
  readonly db: Database;
  constructor(path: string) {
    this.db = new Database(path);
    this.db.exec("pragma journal_mode = wal");
  }
  sync(request: SyncRequest): SyncResponse {
    throw new Error("not implemented");
  }
}
