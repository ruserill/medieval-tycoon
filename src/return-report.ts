import { roundStock, type Resources } from "./game.ts";
import type { settleOffline } from "./save.ts";

export type ReturnInterval = ReturnType<typeof settleOffline>["receipt"];
type Amounts = Resources & { stone: number };
type Total = Omit<ReturnInterval, "before" | "after" | "stone"> & {
  periods: number;
  gains: Amounts;
  bonus: Amounts;
};
export type Receipt = ReturnInterval | Total;
export const returnKeys = ["gold", "food", "wood", "stone"] as const;

export function returnChange(r: Receipt, key: keyof Amounts) {
  if ("periods" in r) return { gain: r.gains[key] };
  const before = key === "stone" ? r.stone?.before : r.before[key];
  const after = key === "stone" ? r.stone?.after : r.after[key];
  return {
    before,
    after,
    gain: before === undefined || after === undefined ? 0 : roundStock(after - before),
  };
}

// Eligibility and rounding belong to each real absence. Short breaks cannot
// unlock a bonus together or increase the bonus of a longer absence.
export function intervalBonus(r: Receipt, key: keyof Amounts) {
  if ("periods" in r) return r.bonus[key];
  if (r.away < 20 * 60) return 0;
  const { gain } = returnChange(r, key);
  return gain > 0 ? roundStock(Math.round(1.5 * gain) - gain) : 0;
}

// Never compare the first and last balances: between suspensions the player
// can collect online income or spend resources. Keep only a running total.
export function sumReturns(first: Receipt, next: ReturnInterval): Total {
  const gains = { gold: 0, food: 0, wood: 0, stone: 0 };
  const bonus = { ...gains };
  for (const key of returnKeys) {
    gains[key] = roundStock(returnChange(first, key).gain + returnChange(next, key).gain);
    bonus[key] = roundStock(intervalBonus(first, key) + intervalBonus(next, key));
  }
  return {
    periods: ("periods" in first ? first.periods : 1) + 1,
    away: first.away + next.away,
    seconds: first.seconds + next.seconds,
    cycles: first.cycles + next.cycles,
    harvests: first.harvests + next.harvests,
    level: next.level,
    rate: next.rate,
    decay: next.decay,
    gains,
    bonus,
  };
}
