import { addDays, addMonths, monthIndex, toDayNumber } from "./dates";
import type { Subscription, Unit } from "./types";

type Schedule = Pick<Subscription, "anchor_date" | "every_n" | "unit">;

export interface Cycle {
  cycle_start: string;
  renewal: string;
  progress: number;
}

/** Steps a date forward by `count` units, always from the anchor so month ends clamp without drift. */
export function step(anchor: string, unit: Unit, count: number): string {
  switch (unit) {
    case "day": return addDays(anchor, count);
    case "week": return addDays(anchor, 7 * count);
    case "month": return addMonths(anchor, count);
    case "year": return addMonths(anchor, 12 * count);
  }
}

/** Current billing cycle: the earliest renewal on or after `today`, the step before it, and progress in [0, 1]. */
export function cycle(sub: Schedule, today: string): Cycle {
  const { anchor_date: anchor, every_n: n, unit } = sub;
  const at = (k: number) => step(anchor, unit, k * n);
  const anchorDay = toDayNumber(anchor);
  const todayDay = toDayNumber(today);

  let k = 0;
  if (todayDay > anchorDay) {
    if (unit === "day" || unit === "week") {
      k = Math.ceil((todayDay - anchorDay) / ((unit === "day" ? 1 : 7) * n));
    } else {
      // Steps whose month is before today's month are always before today, so start there.
      const months = monthIndex(today) - monthIndex(anchor);
      k = Math.max(0, Math.floor(months / (n * (unit === "year" ? 12 : 1))));
      while (toDayNumber(at(k)) < todayDay) k++;
    }
  }

  const renewal = at(k);
  const cycle_start = k === 0 ? anchor : at(k - 1);
  const end = toDayNumber(renewal);
  const start = toDayNumber(cycle_start);
  const progress = todayDay <= anchorDay || todayDay === end || end <= start
    ? 0
    : Math.min(1, Math.max(0, (todayDay - start) / (end - start)));
  return { cycle_start, renewal, progress };
}
