// Calendar dates are `YYYY-MM-DD` strings. Arithmetic runs on UTC day numbers so
// local timezones and DST never shift a date.
const DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const DAY_MS = 86_400_000;

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function parts(date: string): [number, number, number] | null {
  const match = DATE.exec(date);
  if (!match) return null;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  if (year < 1000 || month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) return null;
  return [year, month, day];
}

export function isDate(value: unknown): value is string {
  return typeof value === "string" && parts(value) !== null;
}

function split(date: string): [number, number, number] {
  const result = parts(date);
  if (!result) throw new Error(`invalid date ${JSON.stringify(date)}, expected YYYY-MM-DD`);
  return result;
}

function format(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function toDayNumber(date: string): number {
  const [year, month, day] = split(date);
  return Date.UTC(year, month - 1, day) / DAY_MS;
}

export function fromDayNumber(dayNumber: number): string {
  const date = new Date(dayNumber * DAY_MS);
  return format(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
}

export function addDays(date: string, days: number): string {
  return fromDayNumber(toDayNumber(date) + days);
}

/** Adds calendar months, clamping the anchor's day to the target month's last day. */
export function addMonths(date: string, months: number): string {
  const [year, month, day] = split(date);
  const total = year * 12 + (month - 1) + months;
  const targetYear = Math.floor(total / 12);
  const targetMonth = total - targetYear * 12 + 1;
  return format(targetYear, targetMonth, Math.min(day, daysInMonth(targetYear, targetMonth)));
}

export function daysBetween(from: string, to: string): number {
  return toDayNumber(to) - toDayNumber(from);
}

export function monthIndex(date: string): number {
  const [year, month] = split(date);
  return year * 12 + (month - 1);
}

/** Today's calendar date in an IANA timezone. */
export function todayIn(timeZone: string, now = new Date()): string {
  const values = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" })
      .formatToParts(now)
      .map(part => [part.type, part.value])
  );
  return `${values.year}-${values.month}-${values.day}`;
}
