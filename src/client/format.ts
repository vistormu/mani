import { daysBetween } from "../shared/dates";
import type { Unit } from "../shared/types";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export const PERSON_PALETTE = [
  "#3F6282", // fresco
  "#7D2E20", // crimson
  "#B0893E", // gold
  "#6B5D47"  // umber
] as const;

export function personColor(color: string | undefined, index: number): string {
  if (color && color.trim().length > 0) return color;
  return PERSON_PALETTE[index % PERSON_PALETTE.length]!;
}

const PALETTE_GRADIENTS: Record<string, string> = {
  "#3F6282": "linear-gradient(90deg, #27415A 0%, #5B81A3 100%)",
  "#7D2E20": "linear-gradient(90deg, #6E2317 0%, #C04B37 100%)",
  "#B0893E": "linear-gradient(90deg, #866424 0%, #D4B26A 100%)",
  "#6B5D47": "linear-gradient(90deg, #4F4332 0%, #8C7B60 100%)"
};

/** Returns the CSS background for a subscription's cycle progress fill based on its owners' colors. */
export function progressFillBackground(colors: string[]): string {
  const unique = colors.filter((c, i) => c.trim().length > 0 && colors.indexOf(c) === i);
  if (unique.length === 0) return PALETTE_GRADIENTS[PERSON_PALETTE[0]]!;
  if (unique.length === 1) {
    const color = unique[0]!;
    return (
      PALETTE_GRADIENTS[color.toUpperCase()] ??
      `linear-gradient(90deg, color-mix(in srgb, ${color} 82%, #1C1610) 0%, color-mix(in srgb, ${color} 82%, #FAF5E8) 100%)`
    );
  }
  return `linear-gradient(90deg, ${unique.join(", ")})`;
}

/** Formats euro cents as €90.99 or €1,091.88. */
export function formatCurrency(cents: number): string {
  const euros = cents / 100;
  const formatted = euros.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
  return `€${formatted}`;
}

/** Formats recurrence cadence cleanly: monthly, yearly, weekly, daily, every 2 weeks, etc. */
export function formatCadence(every_n: number, unit: Unit): string {
  if (every_n === 1) {
    switch (unit) {
      case "day": return "daily";
      case "week": return "weekly";
      case "month": return "monthly";
      case "year": return "yearly";
    }
  }
  return `every ${every_n} ${unit}s`;
}

/**
 * Formats a renewal date relative to today.
 * Near renewals (<= 60 days): "Dec 6 (in 2 days)" (desktop) or "Dec 6 (in 2d)" (compact/mobile).
 * Far renewals (> 60 days): "Nov 12, 2028".
 */
export function formatRenewal(renewal: string, today: string, compact = false): string {
  const [ry, rm, rd] = renewal.split("-").map(Number);
  const days = daysBetween(today, renewal);
  const monthName = MONTHS[rm - 1] ?? "";
  if (days >= 0 && days <= 60) {
    if (days === 0) return `${monthName} ${rd} (today)`;
    if (days === 1) return compact ? `${monthName} ${rd} (in 1d)` : `${monthName} ${rd} (in 1 day)`;
    return compact ? `${monthName} ${rd} (in ${days}d)` : `${monthName} ${rd} (in ${days} days)`;
  }
  return `${monthName} ${rd}, ${ry}`;
}

/** Local YYYY-MM-DD for the user's browser clock. */
export function localToday(): string {
  const now = new Date();
  const y = String(now.getFullYear()).padStart(4, "0");
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Parses a euro amount string like "24.00" or "24,5" into positive integer cents, or null. */
export function parseEuroCents(raw: string): number | null {
  const cleaned = raw.trim().replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const cents = Math.round(Number(cleaned) * 100);
  return Number.isSafeInteger(cents) && cents > 0 ? cents : null;
}
