import { applyOp, TABLES, type Change, type DomainState, type Op, type SyncResponse, type Table } from "../shared/sync";
import type { Person, Setting, Subscription } from "../shared/types";

const DB_NAME = "mani";
const DB_VERSION = 1;
const ALL_STORES = ["people", "subscriptions", "settings", "outbox", "meta"] as const;

export interface OutboxEntry {
  seq: number;
  op: Op;
}

export interface LocalSnapshot {
  state: DomainState;
  rev: number;
  outboxCount: number;
}

function req<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("IndexedDB request failed"));
  });
}

function done(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("IndexedDB transaction failed"));
    tx.onabort = () => reject(tx.error ?? new Error("IndexedDB transaction aborted"));
  });
}

function stripChangeMeta(change: Change): Person | Subscription | Setting {
  const { table: _table, rev: _rev, ...row } = change;
  return row as Person | Subscription | Setting;
}

export class LocalDB {
  private dbPromise: Promise<IDBDatabase> | null = null;

  private open(): Promise<IDBDatabase> {
    if (this.dbPromise) return this.dbPromise;
    this.dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        for (const table of TABLES) {
          if (!db.objectStoreNames.contains(table)) db.createObjectStore(table, { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains("outbox")) {
          db.createObjectStore("outbox", { keyPath: "seq", autoIncrement: true });
        }
        if (!db.objectStoreNames.contains("meta")) {
          db.createObjectStore("meta", { keyPath: "key" });
        }
      };
      request.onsuccess = () => {
        void navigator.storage?.persist?.().catch(() => {});
        resolve(request.result);
      };
      request.onerror = () => reject(request.error ?? new Error("Failed to open IndexedDB"));
    });
    return this.dbPromise;
  }

  async loadSnapshot(): Promise<LocalSnapshot> {
    const db = await this.open();
    const tx = db.transaction([...ALL_STORES], "readonly");
    const [people, subscriptions, settings, outboxCount, revEntry] = await Promise.all([
      req(tx.objectStore("people").getAll()) as Promise<Person[]>,
      req(tx.objectStore("subscriptions").getAll()) as Promise<Subscription[]>,
      req(tx.objectStore("settings").getAll()) as Promise<Setting[]>,
      req(tx.objectStore("outbox").count()),
      req(tx.objectStore("meta").get("rev")) as Promise<{ key: string; value: number } | undefined>
    ]);
    await done(tx);
    return {
      state: { people, subscriptions, settings },
      rev: typeof revEntry?.value === "number" ? revEntry.value : 0,
      outboxCount
    };
  }

  async readSyncBatch(): Promise<{ rev: number; outbox: OutboxEntry[] }> {
    const db = await this.open();
    const tx = db.transaction(["outbox", "meta"], "readonly");
    const [outbox, revEntry] = await Promise.all([
      req(tx.objectStore("outbox").getAll()) as Promise<OutboxEntry[]>,
      req(tx.objectStore("meta").get("rev")) as Promise<{ key: string; value: number } | undefined>
    ]);
    await done(tx);
    return { rev: typeof revEntry?.value === "number" ? revEntry.value : 0, outbox };
  }

  /**
   * Applies ops to the local store and appends them to the outbox in one IndexedDB transaction.
   * Throws ValidationError (and aborts the transaction) if any op violates domain rules.
   */
  async mutate(ops: Op[]): Promise<{ state: DomainState; outboxCount: number }> {
    const db = await this.open();
    const tx = db.transaction(["people", "subscriptions", "settings", "outbox"], "readwrite");
    const peopleStore = tx.objectStore("people");
    const subsStore = tx.objectStore("subscriptions");
    const settingsStore = tx.objectStore("settings");
    const outboxStore = tx.objectStore("outbox");

    const [people, subscriptions, settings] = await Promise.all([
      req(peopleStore.getAll()) as Promise<Person[]>,
      req(subsStore.getAll()) as Promise<Subscription[]>,
      req(settingsStore.getAll()) as Promise<Setting[]>
    ]);

    const now = new Date().toISOString();
    let next: DomainState = { people, subscriptions, settings };
    try {
      for (const op of ops) {
        next = applyOp(next, op, now);
      }
    } catch (error) {
      tx.abort();
      throw error;
    }

    const stores: Record<Table, IDBObjectStore> = {
      people: peopleStore,
      subscriptions: subsStore,
      settings: settingsStore
    };
    const prevByTable: Record<Table, Map<string, unknown>> = {
      people: new Map(people.map(r => [r.id, r])),
      subscriptions: new Map(subscriptions.map(r => [r.id, r])),
      settings: new Map(settings.map(r => [r.id, r]))
    };

    for (const table of TABLES) {
      for (const row of next[table]) {
        if (prevByTable[table].get(row.id) !== row) {
          stores[table].put(row);
        }
      }
    }
    for (const op of ops) {
      outboxStore.add({ op });
    }
    const outboxCount = await req(outboxStore.count());
    await done(tx);
    return { state: next, outboxCount };
  }

  async applySyncResponse(sentSeqs: number[], response: SyncResponse): Promise<LocalSnapshot> {
    const db = await this.open();
    const tx = db.transaction([...ALL_STORES], "readwrite");
    const stores: Record<Table, IDBObjectStore> = {
      people: tx.objectStore("people"),
      subscriptions: tx.objectStore("subscriptions"),
      settings: tx.objectStore("settings")
    };
    const outboxStore = tx.objectStore("outbox");
    const metaStore = tx.objectStore("meta");

    for (const seq of sentSeqs) {
      outboxStore.delete(seq);
    }

    if (response.reset) {
      for (const table of TABLES) stores[table].clear();
    }

    for (const change of response.changes) {
      stores[change.table].put(stripChangeMeta(change));
    }

    metaStore.put({ key: "rev", value: response.rev });

    const [people, subscriptions, settings, remainingOutbox] = await Promise.all([
      req(stores.people.getAll()) as Promise<Person[]>,
      req(stores.subscriptions.getAll()) as Promise<Subscription[]>,
      req(stores.settings.getAll()) as Promise<Setting[]>,
      req(outboxStore.getAll()) as Promise<OutboxEntry[]>
    ]);

    let state: DomainState = { people, subscriptions, settings };
    if (remainingOutbox.length > 0) {
      const now = new Date().toISOString();
      for (const entry of remainingOutbox) {
        try {
          state = applyOp(state, entry.op, now);
        } catch {
          // Leave server to decide on next sync pass.
        }
      }
      for (const table of TABLES) {
        for (const row of state[table]) stores[table].put(row);
      }
    }

    await done(tx);
    return { state, rev: response.rev, outboxCount: remainingOutbox.length };
  }
}
