import type { Store } from "./store";
export interface ReminderOptions {
  today: string;
  url: string;
  token?: string;
  post: (req: Request) => Promise<Response>;
}
export async function runReminders(store: Store, options: ReminderOptions): Promise<void> {
  throw new Error("not implemented");
}
