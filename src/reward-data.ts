import { TICK_SECONDS } from "./balance.ts";
import type { State } from "./world.ts";

export type MerchantId = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export type RewardId = MerchantId | 14 | 15 | 16 | 17 | 23 | 31;
export const SIDE_LIMIT = 30;
export const DECLINE_LIMIT = 75;
export const INCOME_TICKS = { 3: 34, 5: 40 } as const;
export type IncomeMultiplier = keyof typeof INCOME_TICKS;
export const INCOME_GEMS = 500;
export const INCOME_DAILY_LIMIT = 10;
export const INCOME_PAUSE = 20 * 60 * 1000;
export const incomeDuration = (factor: IncomeMultiplier) =>
  INCOME_TICKS[factor] * TICK_SECONDS * 1000;
export const AD_SLOTS = {
  14: { level: 3, limit: 4, name: "Сейф замка" },
  15: { level: 4, limit: 4, name: "Тройной доход" },
  17: { level: 4, limit: 3, name: "Особый ларец" },
  23: { level: 6, limit: 3, name: "Золото из лавки" },
} as const;
export type LimitedId = keyof typeof AD_SLOTS;
export const isLimited = (id: number): id is LimitedId =>
  Object.hasOwn(AD_SLOTS, id);
// The resource shortcut and the rewards catalogue share the same gate.
export function rewardBlock(s: State, id: LimitedId, now: number) {
  const slot = AD_SLOTS[id];
  if (s.level < slot.level) return { error: "С уровня " + slot.level, until: 0 };
  if (id === 15 && s.powerTrial) return { error: "Недоступно в испытании", until: 0 };
  if ((s.rewards?.counters[id] ?? 0) >= slot.limit)
    return { error: "На сегодня всё", until: 0 };
  if (id === 15 && s.rewards && s.rewards.nextIncome > now)
    return { error: "Перерыв", until: s.rewards.nextIncome };
}
export const isMerchant = (id: number): id is MerchantId =>
  Number.isInteger(id) && id >= 1 && id <= 7;
export const isReward = (id: number): id is RewardId =>
  isMerchant(id) || isLimited(id) || id === 16 || id === 31;
export const MERCHANT_BOOSTS = {
  1: { power: 3, clicks: 100 },
  2: { power: 5, clicks: 50 },
  5: { power: 2, clicks: 200 },
} as const;
export const SKIP_PACKS = [
  { count: 20, gems: 500 },
  { count: 250, gems: 5000 },
] as const;
export type RewardBook = {
  // Counters share the UTC day of the gem wallet. Absolute cooldowns and
  // unused boosts persist across midnight, unlike daily offer counters.
  counters: Record<LimitedId, number>;
  serial: number;
  merchant: number;
  declined: number;
  goldGiven: boolean;
  nextOffer: number;
  offer?: { id: MerchantId; until: number };
  nextIncome: number;
  paidIncome: number;
  incomeMultiplier: IncomeMultiplier;
  // Measured at the last simulation update, aligned to the final boosted tick.
  incomeMs: number;
  power: number;
  clicks: number;
};
export function emptyBook(): RewardBook {
  return {
    counters: { 14: 0, 15: 0, 17: 0, 23: 0 },
    serial: 0,
    merchant: 0,
    declined: 0,
    goldGiven: false,
    nextOffer: 0,
    nextIncome: 0,
    paidIncome: 0,
    incomeMultiplier: 3,
    incomeMs: 0,
    power: 1,
    clicks: 0,
  };
}
export function resetRewards(book: RewardBook) {
  book.counters = emptyBook().counters;
  book.paidIncome = 0;
  book.merchant = book.declined = 0;
  book.goldGiven = false;
  delete book.offer;
}
const count = (n: number, max = Number.MAX_SAFE_INTEGER) =>
  Number.isSafeInteger(n) && n >= 0 && n <= max;
export function readBook(o: unknown): RewardBook | null {
  if (!o || Array.isArray(o) || typeof o !== "object") return null;
  const r = o as RewardBook,
    b = emptyBook();
  if (
    !r.counters ||
    typeof r.counters !== "object" ||
    Array.isArray(r.counters)
  )
    return null;
  for (const id of [14, 15, 17, 23] as const) {
    if (!count(r.counters[id], AD_SLOTS[id].limit)) return null;
    b.counters[id] = r.counters[id];
  }
  // Older saves only stored the time remaining on a free ×3.
  const factor = r.incomeMultiplier === undefined ? 3 : r.incomeMultiplier;
  const paid = r.paidIncome === undefined ? 0 : r.paidIncome;
  if (
    (factor !== 3 && factor !== 5) ||
    !count(paid, INCOME_DAILY_LIMIT - AD_SLOTS[15].limit) ||
    (paid > 0 && b.counters[15] < AD_SLOTS[15].limit) ||
    !count(r.merchant, SIDE_LIMIT) ||
    !count(r.declined, DECLINE_LIMIT) ||
    !count(r.serial) ||
    typeof r.goldGiven !== "boolean" ||
    !count(r.nextIncome) ||
    !count(r.nextOffer) ||
    !count(r.incomeMs, incomeDuration(factor)) ||
    !count(r.clicks, 200) ||
    !(r.clicks === 0
      ? r.power === 1
      : Object.values(MERCHANT_BOOSTS).some(
          (v) => v.power === r.power && r.clicks <= v.clicks,
        ))
  )
    return null;
  if (r.offer !== undefined) {
    if (!r.offer || !isMerchant(r.offer.id) || !count(r.offer.until))
      return null;
    b.offer = { id: r.offer.id, until: r.offer.until };
  }
  for (const key of [
    "merchant",
    "declined",
    "serial",
    "nextIncome",
    "nextOffer",
    "incomeMs",
    "clicks",
    "power",
  ] as const)
    b[key] = r[key];
  b.goldGiven = r.goldGiven;
  b.incomeMultiplier = factor;
  b.paidIncome = paid;
  return b;
}

export const incomeMultiplier = (s: State) =>
  s.rewards?.incomeMs ? s.rewards.incomeMultiplier : 1;
export const boostedIncome = (s: State, income: number) =>
  income * incomeMultiplier(s);
export const merchantPower = (s: State) =>
  s.rewards?.clicks ? s.rewards.power : 1;
export const newBook = (s: State) => (s.rewards ??= emptyBook());
