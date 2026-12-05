import type { DomainState, Op, SyncResponse } from "../shared/sync";
import { LocalDB } from "./db";

export type SyncStatus = "synced" | "syncing" | "offline";

export interface ClientStoreState {
  ready: boolean;
  state: DomainState;
  status: SyncStatus;
  outboxCount: number;
  /** Queued ops the server refused since the notice was last dismissed. */
  rejectedCount: number;
}

const EMPTY_STATE: DomainState = { people: [], subscriptions: [], settings: [] };
const WRITE_DEBOUNCE_MS = 300;
const PERIODIC_SYNC_MS = 30_000;

export class SyncClient {
  private readonly db = new LocalDB();
  private readonly listeners = new Set<() => void>();
  private snapshot: ClientStoreState = {
    ready: false,
    state: EMPTY_STATE,
    status: typeof navigator !== "undefined" && !navigator.onLine ? "offline" : "syncing",
    outboxCount: 0,
    rejectedCount: 0
  };
  private inFlight = false;
  private rerunRequested = false;
  private writeTimer: ReturnType<typeof setTimeout> | null = null;
  private periodicTimer: ReturnType<typeof setInterval> | null = null;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getSnapshot = (): ClientStoreState => this.snapshot;

  private emit(patch: Partial<ClientStoreState>): void {
    this.snapshot = { ...this.snapshot, ...patch };
    for (const listener of this.listeners) listener();
  }

  async start(): Promise<void> {
    const local = await this.db.loadSnapshot();
    const online = typeof navigator === "undefined" || navigator.onLine;
    this.emit({
      ready: true,
      state: local.state,
      outboxCount: local.outboxCount,
      status: online ? (local.outboxCount > 0 ? "syncing" : "synced") : "offline"
    });

    window.addEventListener("online", this.handleOnline);
    window.addEventListener("offline", this.handleOffline);
    document.addEventListener("visibilitychange", this.handleVisibility);
    this.periodicTimer = setInterval(() => {
      if (document.visibilityState === "visible") void this.sync();
    }, PERIODIC_SYNC_MS);

    void this.sync();
  }

  stop(): void {
    window.removeEventListener("online", this.handleOnline);
    window.removeEventListener("offline", this.handleOffline);
    document.removeEventListener("visibilitychange", this.handleVisibility);
    if (this.writeTimer) clearTimeout(this.writeTimer);
    if (this.periodicTimer) clearInterval(this.periodicTimer);
  }

  dismissRejected = (): void => this.emit({ rejectedCount: 0 });

  private handleOnline =(): void => {
    void this.sync();
  };

  private handleOffline = (): void => {
    this.emit({ status: "offline" });
  };

  private handleVisibility = (): void => {
    if (document.visibilityState === "visible") void this.sync();
  };

  async commit(ops: Op[]): Promise<void> {
    if (ops.length === 0) return;
    const { state, outboxCount } = await this.db.mutate(ops);
    const online = typeof navigator === "undefined" || navigator.onLine;
    this.emit({
      state,
      outboxCount,
      status: online ? "syncing" : "offline"
    });
    if (this.writeTimer) clearTimeout(this.writeTimer);
    this.writeTimer = setTimeout(() => {
      this.writeTimer = null;
      void this.sync();
    }, WRITE_DEBOUNCE_MS);
  }

  async sync(): Promise<void> {
    if (this.inFlight) {
      this.rerunRequested = true;
      return;
    }
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      this.emit({ status: "offline" });
      return;
    }

    this.inFlight = true;
    this.rerunRequested = false;
    try {
      // Web Locks exist only in secure contexts; plain-HTTP origins rely on `inFlight`.
      if (typeof navigator !== "undefined" && navigator.locks?.request) {
        await navigator.locks.request("mani-outbox-sync", () => this.exchange());
      } else {
        await this.exchange();
      }
    } catch {
      this.emit({ status: "offline" });
    } finally {
      this.inFlight = false;
      if (this.rerunRequested) {
        this.rerunRequested = false;
        void this.sync();
      }
    }
  }

  private async exchange(): Promise<void> {
    const { rev, outbox } = await this.db.readSyncBatch();
    if (outbox.length > 0 || !this.snapshot.ready) {
      this.emit({ status: "syncing" });
    }
    const response = await fetch("/api/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ since: rev, ops: outbox.map(entry => entry.op) })
    });
    if (!response.ok) {
      this.emit({ status: "offline" });
      return;
    }
    let payload = (await response.json()) as SyncResponse;
    const rejectedNow = payload.rejected.length;
    // A rejected owner deletion can also affect local subscription rows.
    // Replace optimistic state before replaying edits made during the request.
    if (payload.rejected.length) {
      const refresh = await fetch("/api/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ since: 0, ops: [] })
      });
      if (!refresh.ok) throw new Error("could not reconcile rejected changes");
      payload = { ...(await refresh.json() as SyncResponse), reset: true };
    }
    const updated = await this.db.applySyncResponse(outbox.map(entry => entry.seq), payload);
    this.emit({
      ready: true,
      state: updated.state,
      outboxCount: updated.outboxCount,
      status: updated.outboxCount > 0 ? "syncing" : "synced",
      rejectedCount: this.snapshot.rejectedCount + rejectedNow
    });
    if (updated.outboxCount > 0) {
      this.rerunRequested = true;
    }
  }
}

export const syncClient = new SyncClient();
