export type Unit = "day" | "week" | "month" | "year";
export interface Row {
  id: string;
  created_at: string;
  updated_at: string;
  deleted: boolean;
}
export interface Person extends Row {
  name: string;
  color?: string;
}
export interface Subscription extends Row {
  name: string;
  amount_cents: number;
  every_n: number;
  unit: Unit;
  anchor_date: string;
  person_ids: string[];
  active: boolean;
  notify_days_before: number | null;
}
export interface Setting extends Row {
  // The id is the setting key, such as "default_notify_days".
  id: string;
  value: string | number;
}
export interface Tables {
  people: Person;
  subscriptions: Subscription;
  settings: Setting;
}
