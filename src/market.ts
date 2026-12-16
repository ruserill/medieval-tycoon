import {
  capacity,
  stats,
  type State,
  type Resources,
  GEM_STRENGTH_PRICES,
} from "./game.ts";
import {
  ACTIVE_GEMS,
  ACTIVE_GOLD_TICKS,
  DAILY_GEMS,
  rewardReady,
  type Reward,
  FOOD_WAIT_MS,
  GEM_STRENGTH_LEVEL,
  GEM_STRENGTH_STEP,
  MARKET_GOLD,
  MARKET_GEMS,
  TRADE_LOTS,
  startGemDay,
  tradeLimit,
  type Trade,
} from "./gems.ts";

export type Purchase = "strength" | "exchange" | Trade;
export type Currency = "gems" | keyof Resources;
export interface Offer {
  id: Purchase;
  price: number;
  cost: Currency;
  gain: Currency | "strength";
  quantity: number;
  count: number;
  error?: string;
}

export function isPurchase(id: string): id is Purchase {
  return (
    id === "strength" || id === "exchange" || Object.hasOwn(TRADE_LOTS, id)
  );
}

export function offerFor(
  s: State,
  id: Purchase,
  now: number,
  rates?: Resources,
): Offer {
  const w = s.gems;
  if (id === "exchange") {
    const error = w.exchanged
      ? "Уже обменяли"
      : s.resources.gold < MARKET_GOLD
        ? "Мало золота"
        : !Number.isSafeInteger(w.balance + MARKET_GEMS)
          ? "Казна полна"
          : undefined;
    return {
      id,
      cost: "gold",
      price: MARKET_GOLD,
      gain: "gems",
      quantity: MARKET_GEMS,
      count: Number(w.exchanged),
      error,
    };
  }
  if (id === "strength") {
    const price = GEM_STRENGTH_PRICES[w.rank];
    const error = s.powerTrial
      ? "Настройте силу в пробной долине"
      : s.level < GEM_STRENGTH_LEVEL
        ? "С уровня " + GEM_STRENGTH_LEVEL
        : !price
          ? "Изучено"
          : w.balance < price
            ? "Мало гемов"
            : undefined;
    return {
      id,
      cost: "gems",
      price: price ?? 0,
      gain: "strength",
      quantity: GEM_STRENGTH_STEP,
      count: w.rank,
      error,
    };
  }
  const lot = TRADE_LOTS[id];
  const { price, resource, level, multiple } = lot;
  const quantity =
    Math.round((rates ?? stats(s).income)[resource] * multiple * 10000) / 10000;
  const count = id === "food" ? w.foodReady : w[id];
  const error =
    s.level < level
      ? "С уровня " + level
      : id === "food" && now < w.foodReady
        ? "Через " + Math.ceil((w.foodReady - now) / 60000) + " мин"
        : id !== "food" && w[id] >= tradeLimit(s.level, id)
          ? "Лимит на сегодня"
          : !(quantity > 0)
            ? "Нет производства"
            : s.resources[resource] + quantity > capacity(s, resource)
              ? "Мало места на складе"
              : w.balance < price
                ? "Мало гемов"
                : undefined;
  return { id, cost: "gems", price, gain: resource, quantity, count, error };
}

// An income tick, a new rank or a day change can invalidate the offer while
// the confirmation is open. Never charge for terms different from the preview.
export function purchase(s: State, shown: Offer, now: number): string | null {
  if (!Number.isSafeInteger(now) || now < 0 || !isPurchase(shown.id))
    return "Обмен недоступен.";
  startGemDay(s, now);
  const current = offerFor(s, shown.id, now);
  if (current.error) return current.error;
  const { id, cost, price, gain, quantity, count } = current;
  if (
    shown.error ||
    price !== shown.price ||
    quantity !== shown.quantity ||
    cost !== shown.cost ||
    gain !== shown.gain ||
    count !== shown.count
  )
    return "Условия изменились. Проверьте сумму ещё раз.";
  if (cost === "gems") s.gems.balance -= price;
  else s.resources[cost] -= price;
  if (gain === "strength") s.gems.rank++;
  else if (gain === "gems") {
    s.gems.balance += quantity;
    s.gems.exchanged = true;
  } else {
    s.resources[gain] =
      Math.round((s.resources[gain] + quantity) * 10000) / 10000;
    if (id === "food") s.gems.foodReady = now + FOOD_WAIT_MS;
    else if (id === "gold" || id === "chest" || id === "wood") s.gems[id]++;
  }
  return null;
}

// The second activity milestone also pays forty cycles of current gold income.
export const activeGold = (s: State) =>
  Math.round(stats(s).income.gold * ACTIVE_GOLD_TICKS * 10000) / 10000;
export function claimGems(s: State, kind: Reward, now: number) {
  startGemDay(s, now);
  const w = s.gems;
  if (!rewardReady(s, kind)) return "Награда пока недоступна.";
  const total = w.balance + (kind === "daily" ? DAILY_GEMS : ACTIVE_GEMS);
  if (!Number.isSafeInteger(total)) return "В казне нет места.";
  const gold = kind === "active" ? activeGold(s) : 0;
  if (s.resources.gold + gold > capacity(s, "gold"))
    return "В казне нет места.";
  w.balance = total;
  if (gold)
    s.resources.gold = Math.round((s.resources.gold + gold) * 10000) / 10000;
  if (kind === "daily") w.dailyTaken = true;
  else w.activeTaken = true;
  return null;
}
