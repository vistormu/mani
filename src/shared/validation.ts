import { isDate } from "./dates";
import type { Person, Setting, Subscription, Unit } from "./types";

export class ValidationError extends Error {
  override name = "ValidationError";
}

function fail(message: string): never {
  throw new ValidationError(message);
}

const UNITS = new Set(["day", "week", "month", "year"]);
/** Bounds keep every computed renewal a four-digit year: anchors in [1900, 2999], cycles up to 100 years. */
export const MIN_ANCHOR_YEAR = 1900;
export const MAX_ANCHOR_YEAR = 2999;
export const MAX_EVERY_N: Record<Unit, number> = { day: 36_525, week: 5_218, month: 1_200, year: 100 };
const isPositiveInteger = (value: unknown) => Number.isInteger(value) && (value as number) > 0;
const isNonEmptyString = (value: unknown) => typeof value === "string" && value.trim().length > 0;

/**
 * Removes a person from the owners of live subscriptions. Throws when the person is the
 * sole owner of a live subscription. Unchanged and deleted subscriptions are returned as is.
 */
export function removeOwner(personId: string, subscriptions: Subscription[]): Subscription[] {
  return subscriptions.map(sub => {
    if (sub.deleted || !sub.person_ids.includes(personId)) return sub;
    const person_ids = sub.person_ids.filter(id => id !== personId);
    if (person_ids.length === 0) fail(`sole owner of "${sub.name}"; reassign or delete it first`);
    return { ...sub, person_ids };
  });
}

export function validatePerson(person: Person, people: readonly Person[]): void {
  if (person.deleted) return;
  if (!isNonEmptyString(person.name)) fail("person name must be a non-empty string");
  if (person.color !== undefined && typeof person.color !== "string") fail("person color must be a string");
  const key = person.name.trim().toLowerCase();
  if (people.some(other => !other.deleted && other.id !== person.id && other.name.trim().toLowerCase() === key)) {
    fail(`a person named "${person.name}" already exists`);
  }
}

export function validateSubscription(subscription: Subscription, people: readonly Person[]): void {
  if (subscription.deleted) return;
  const sub = subscription;
  if (!isNonEmptyString(sub.name)) fail("subscription name must be a non-empty string");
  if (!isPositiveInteger(sub.amount_cents)) fail("amount_cents must be a positive integer");
  if (!isPositiveInteger(sub.every_n)) fail("every_n must be a positive integer");
  if (!UNITS.has(sub.unit)) fail("unit must be day, week, month or year");
  if (!isDate(sub.anchor_date)) fail("anchor_date must be a valid YYYY-MM-DD date");
  const year = Number(sub.anchor_date.slice(0, 4));
  if (year < MIN_ANCHOR_YEAR || year > MAX_ANCHOR_YEAR) fail(`anchor_date year must be between ${MIN_ANCHOR_YEAR} and ${MAX_ANCHOR_YEAR}`);
  if (sub.every_n > MAX_EVERY_N[sub.unit]) fail(`every_n must be at most ${MAX_EVERY_N[sub.unit]} for unit ${sub.unit}`);
  if (typeof sub.active !== "boolean") fail("active must be a boolean");
  if (sub.notify_days_before !== null && !(Number.isInteger(sub.notify_days_before) && sub.notify_days_before >= 0)) {
    fail("notify_days_before must be null or an integer >= 0");
  }
  if (!Array.isArray(sub.person_ids) || sub.person_ids.length === 0) fail("person_ids must list at least one person");
  if (new Set(sub.person_ids).size !== sub.person_ids.length) fail("person_ids must not repeat");
  const live = new Set(people.filter(person => !person.deleted).map(person => person.id));
  for (const id of sub.person_ids) if (!live.has(id)) fail(`unknown person ${JSON.stringify(id)}`);
}

export function validateSetting(setting: Setting): void {
  if (setting.deleted) return;
  if (!isNonEmptyString(setting.id)) fail("setting key must be a non-empty string");
  if (typeof setting.value !== "string" && !(typeof setting.value === "number" && Number.isFinite(setting.value))) {
    fail("setting value must be a string or a finite number");
  }
}
