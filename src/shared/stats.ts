import type { Subscription, Unit } from "./types";

const PERIODS_PER_YEAR: Record<Unit, number> = { day: 365, week: 52, month: 12, year: 1 };

/** Yearly and monthly cost of one subscription in euro cents, as floats for display. */
export function normalize(sub: Pick<Subscription, "amount_cents" | "every_n" | "unit">): { monthly: number; yearly: number } {
  const yearly = sub.amount_cents * PERIODS_PER_YEAR[sub.unit] / sub.every_n;
  return { yearly, monthly: yearly / 12 };
}

const gcd = (a: bigint, b: bigint): bigint => {
  while (b) [a, b] = [b, a % b];
  return a < 0n ? -a : a;
};

/** Rounds a non-negative fraction half up, matching Math.round on exact values. */
const roundHalfUp = (numerator: bigint, denominator: bigint) =>
  Number((2n * numerator + denominator) / (2n * denominator));

/**
 * Spend of live, active subscriptions. With `personId`, only subscriptions that
 * person shares, each split equally across its owners. Shares sum as exact
 * fractions and round half up once at output.
 */
export function stats(subs: Subscription[], personId?: string): { monthly_cents: number; yearly_cents: number } {
  let numerator = 0n;
  let denominator = 1n;
  for (const sub of subs) {
    if (sub.deleted || !sub.active) continue;
    if (personId !== undefined && !sub.person_ids.includes(personId)) continue;
    const owners = personId === undefined ? 1n : BigInt(sub.person_ids.length);
    const shareNumerator = BigInt(sub.amount_cents) * BigInt(PERIODS_PER_YEAR[sub.unit]);
    const shareDenominator = BigInt(sub.every_n) * owners;
    numerator = numerator * shareDenominator + shareNumerator * denominator;
    denominator *= shareDenominator;
    const divisor = gcd(numerator, denominator);
    if (divisor > 1n) {
      numerator /= divisor;
      denominator /= divisor;
    }
  }
  return { monthly_cents: roundHalfUp(numerator, denominator * 12n), yearly_cents: roundHalfUp(numerator, denominator) };
}
