import { GEM_STRENGTH_PRICES } from "./balance.ts";
import type { State } from "./world.ts";

export const GEM_LEVEL = 3;
export const GEM_STRENGTH_LEVEL = 4;
export const GEM_STRENGTH_STEP = 5;
export const DAY_MS = 86_400_000;
export const ACTIVE_TICKS = 400;
export const ACTIVE_TAPS = 500;
export const DAILY_GEMS = 10;
export const dailyGems = (s: State) => DAILY_GEMS + 5 * s.improvements.gift;
export const ACTIVE_GEMS = 10;
export const ACTIVE_GOLD_TICKS = 40;

export const TRADE_LOTS = {
  gold: { resource: "gold", price: 150, multiple: 200, limit: 15, level: 6 },
  chest: { resource: "gold", price: 500, multiple: 1000, limit: 10, level: 6 },
  wood: { resource: "wood", price: 150, multiple: 150, limit: 20, level: 8 },
  food: { resource: "food", price: 300, multiple: 20, level: 6 },
} as const;
export type Trade = keyof typeof TRADE_LOTS;
export const FOOD_WAIT_MS = 3 * 3_600_000;
export function tradeLimit(level: number, lot: Exclude<Trade, "food">) {
  return TRADE_LOTS[lot].limit * (level < 100 ? 5 : level < 140 ? 2 : 1);
}

export const gemDay = (now: number) => Math.floor(now / DAY_MS);

// The first 10 are today's gift, including in an upgraded old save. A new
// UTC day makes another gift available, never a stack of unplayed days.
export function newWallet(now: number) {
  return {
    balance: DAILY_GEMS,
    rank: 0,
    skips: 0,
    // Kept only for compatibility with older saves and clients.
    exchanged: false,
    day: gemDay(now),
    dailyTaken: true,
    activeTaken: false,
    taps: 0,
    ticks: 0,
    gold: 0,
    chest: 0,
    wood: 0,
    foodReady: 0,
  };
}
export type Wallet = ReturnType<typeof newWallet>;
export function readWallet(data: unknown, level: number): Wallet | null {
  if (typeof data !== "object" || !data || Array.isArray(data)) return null;
  const w = data as Wallet;
  const valid = (value: number, max: number) =>
    Number.isSafeInteger(value) && value >= 0 && value <= max;
  if (
    !valid(w.balance, Number.MAX_SAFE_INTEGER) ||
    (w.skips !== undefined && !valid(w.skips, Number.MAX_SAFE_INTEGER)) ||
    !valid(
      w.rank,
      level < GEM_STRENGTH_LEVEL ? 0 : GEM_STRENGTH_PRICES.length,
    ) ||
    !valid(w.day, 100_000_000) ||
    !valid(w.taps, ACTIVE_TAPS) ||
    !valid(w.ticks, ACTIVE_TICKS) ||
    // Daily caps drop at 100 and 140. Exchanges made before the level-up
    // are still valid, and continue to count against today's allowance.
    !valid(w.gold, tradeLimit(1, "gold")) ||
    !valid(w.chest, tradeLimit(1, "chest")) ||
    !valid(w.wood, tradeLimit(1, "wood")) ||
    !valid(w.foodReady, 8_640_000_000_000_000) ||
    typeof w.dailyTaken !== "boolean" ||
    typeof w.activeTaken !== "boolean" ||
    typeof w.exchanged !== "boolean" ||
    (w.activeTaken && (w.taps !== ACTIVE_TAPS || w.ticks !== ACTIVE_TICKS))
  )
    return null;
  const result = newWallet(0);
  for (const key of Object.keys(result) as (keyof Wallet)[])
    if (w[key] !== undefined) Object.assign(result, { [key]: w[key] });
  return result;
}

export function startGemDay(s: State, now: number) {
  const w = s.gems;
  const day = gemDay(now);
  if (!Number.isSafeInteger(day) || day <= w.day) return false;
  w.day = day;
  w.dailyTaken = false;
  w.activeTaken = false;
  w.taps = w.ticks = w.gold = w.chest = w.wood = 0;
  // The actual food cooldown and permanent upgrades survive midnight.
  return true;
}

export type Reward = "daily" | "active";
export function rewardReady(s: State, kind: Reward) {
  const w = s.gems;
  return kind === "daily"
    ? s.level >= GEM_LEVEL && !w.dailyTaken
    : kind === "active" &&
        !w.activeTaken &&
        w.taps === ACTIVE_TAPS &&
        w.ticks === ACTIVE_TICKS;
}
