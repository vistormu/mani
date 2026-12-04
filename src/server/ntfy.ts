import { daysBetween, todayIn } from "../shared/dates";
import { cycle } from "../shared/recurrence";
import type { Subscription } from "../shared/types";
import type { Store } from "./store";

export interface ReminderOptions {
  today: string;
  url: string;
  token?: string;
  post: (req: Request) => Promise<Response>;
}

/**
 * Setting key whose value overrides `MANI_NTFY_URL`. The token is env-only so it never syncs,
 * and it is only sent to `MANI_NTFY_URL` itself, never to a synced override.
 */
export const NTFY_URL_SETTING = "ntfy_url";

export const formatEuros = (cents: number) => `€${(cents / 100).toFixed(2)}`;

export function reminderMessage(sub: Subscription, renewal: string, people: string[]): string {
  return `${sub.name}: ${formatEuros(sub.amount_cents)} renews on ${renewal} (${people.join(", ")})`;
}

async function send(options: ReminderOptions, title: string, message: string): Promise<void> {
  const headers: Record<string, string> = { "Content-Type": "text/plain; charset=utf-8", Title: title };
  if (options.token) headers.Authorization = `Bearer ${options.token}`;
  const request = new Request(options.url, { method: "POST", headers, body: message, signal: AbortSignal.timeout(SEND_TIMEOUT_MS) });
  const response = await options.post(request);
  if (!response.ok) throw new Error(`ntfy responded ${response.status}`);
}

export function sendTestNotification(options: ReminderOptions): Promise<void> {
  return send(options, "mani", "mani test notification");
}

const SEND_TIMEOUT_MS = 30_000;
/** Longer than one send, refreshed before each send, so a crashed run frees the lock quickly. */
const LOCK_TTL_MS = 2 * 60_000;

export class ReminderLockError extends Error {
  override name = "ReminderLockError";
  constructor() {
    super("another reminder run is in progress");
  }
}

/**
 * Sends one message per due renewal of live, active subscriptions with reminders on.
 * A renewal is logged only after ntfy accepts it, so failures retry on the next run.
 * Throws after trying every due renewal if any of them failed. Runs hold a SQLite lock
 * so the scheduler and `mani op notify run` never send concurrently; a run that finds
 * the lock held throws ReminderLockError.
 */
export async function runReminders(store: Store, options: ReminderOptions): Promise<number> {
  const owner = crypto.randomUUID();
  if (!store.acquireReminderLock(owner, LOCK_TTL_MS)) throw new ReminderLockError();
  try {
    return await sendDue(store, options, owner);
  } finally {
    store.releaseReminderLock(owner);
  }
}

async function sendDue(store: Store, options: ReminderOptions, owner: string): Promise<number> {
  const names = new Map(store.all("people").map(person => [person.id, person.name]));
  const failures: unknown[] = [];
  let sent = 0;
  for (const sub of store.all("subscriptions")) {
    if (sub.deleted || !sub.active || sub.notify_days_before === null) continue;
    const { renewal } = cycle(sub, options.today);
    if (daysBetween(options.today, renewal) > sub.notify_days_before) continue;
    if (store.wasNotified(sub.id, renewal)) continue;
    if (!store.acquireReminderLock(owner, LOCK_TTL_MS)) throw new ReminderLockError();
    try {
      const people = sub.person_ids.map(id => names.get(id) ?? id);
      await send(options, "mani renewal", reminderMessage(sub, renewal, people));
      store.logNotification(sub.id, renewal);
      sent++;
    } catch (error) {
      failures.push(error);
    }
  }
  if (failures.length) throw new AggregateError(failures, `${failures.length} reminder(s) failed: ${failures.map(String).join("; ")}`);
  return sent;
}

/** Reminder options from settings and env (`MANI_NTFY_URL`, `MANI_NTFY_TOKEN`, `TZ`), or null when no topic is set. */
export function reminderOptionsFromEnv(store: Store, env = process.env): ReminderOptions | null {
  const setting = store.get("settings", NTFY_URL_SETTING);
  const override = setting && !setting.deleted && typeof setting.value === "string" ? setting.value : "";
  const url = override || env.MANI_NTFY_URL;
  if (!url) return null;
  const token = url === env.MANI_NTFY_URL ? env.MANI_NTFY_TOKEN || undefined : undefined;
  return { url, token, today: todayIn(env.TZ || "UTC"), post: request => fetch(request) };
}

export interface ReminderScheduler {
  /** Stops the timer and waits for an in-flight run, at most `timeoutMs`. */
  stop(timeoutMs?: number): Promise<void>;
}

/** Runs reminders now and then every `intervalMs`. */
export function startReminderScheduler(store: Store, intervalMs = 60 * 60 * 1000): ReminderScheduler {
  let current: Promise<void> | null = null;
  let stopped = false;
  const tick = () => {
    if (current || stopped) return;
    current = (async () => {
      try {
        const options = reminderOptionsFromEnv(store);
        if (options) await runReminders(store, options);
      } catch (error) {
        console.error(`mani: reminders: ${error instanceof Error ? error.message : String(error)}`);
      }
    })().finally(() => {
      current = null;
    });
  };
  tick();
  const timer = setInterval(tick, intervalMs);
  return {
    async stop(timeoutMs = 10_000) {
      stopped = true;
      clearInterval(timer);
      if (current) await Promise.race([current, Bun.sleep(timeoutMs)]);
    }
  };
}
