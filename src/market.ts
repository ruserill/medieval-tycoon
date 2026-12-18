import {
  capacity,
  PAYMENT_ERROR,
  roundStock,
  stats,
  stoneCapacity,
  strength,
  type State,
  type Resources,
  GEM_STRENGTH_PRICES,
} from "./game.ts";
import {
  ACTIVE_GEMS,
  ACTIVE_GOLD_TICKS,
  dailyGems,
  rewardReady,
  type Reward,
  FOOD_WAIT_MS,
  GEM_STRENGTH_LEVEL,
  TRADE_LOTS,
  startGemDay,
  tradeLimit,
  type Trade,
} from "./gems.ts";

import { roundedAmount } from "./promotional-rounding.ts";
import { testSpend } from "./store-catalog.ts";

export const CHARGE_LOTS = {
  energy: { level: 4, price: 200, quantity: 80 },
  stack: { level: 5, price: 1000, quantity: 500 },
} as const;
export type Purchase = "strength" | Trade | keyof typeof CHARGE_LOTS;
export interface Offer {
  id: Purchase;
  price: number;
  cost: "gems";
  gain: keyof Resources | "strength" | "charges" | "stone" | "clay";
  quantity: number;
  count: number;
  error?: string;
}

export function isPurchase(id: string): id is Purchase {
  return (
    id === "strength" ||
    Object.hasOwn(TRADE_LOTS, id) ||
    Object.hasOwn(CHARGE_LOTS, id)
  );
}

export function offerFor(
  s: State,
  id: Purchase,
  now: number,
  info?: ReturnType<typeof stats>,
): Offer {
  const w = s.gems;
  if (id === "strength") {
    const price = GEM_STRENGTH_PRICES[w.rank];
    const error = s.powerTrial
      ? "Настройте силу в пробной долине"
      : s.level < GEM_STRENGTH_LEVEL
        ? "С уровня " + GEM_STRENGTH_LEVEL
        : !price
          ? "Изучено"
          : w.balance < price
            ? PAYMENT_ERROR.gems
            : undefined;
    return {
      id,
      cost: "gems",
      price: price ?? 0,
      gain: "strength",
      quantity: strength({ ...s, gems: { ...s.gems, rank: s.gems.rank + 1 } }) - strength(s),
      count: w.rank,
      error,
    };
  }
  if (id === "energy" || id === "stack") {
    const { level, price, quantity } = CHARGE_LOTS[id];
    const error = s.powerTrial
      ? "Недоступно в пробной долине"
      : s.level < level
        ? "С уровня " + level
        : !Number.isSafeInteger(w.charges + quantity)
          ? "В казне нет места"
          : w.balance < price
            ? PAYMENT_ERROR.gems
            : undefined;
    return {
      id,
      cost: "gems",
      price,
      gain: "charges",
      quantity,
      count: w.charges,
      error,
    };
  }
  const lot = TRADE_LOTS[id];
  const { price, resource, level } = lot;
  const rates = info ?? stats(s);
  // Stone is a whole delivery, including when there are no quarries yet.
  // The chest and temporary ad multiplier do not change production here.
  const quantity = lot.resource === "stone"
    ? roundedAmount(30000 + lot.multiple * rates.materialIncome.stone + 0.05 * stoneCapacity(s, rates))
    : lot.resource === "clay" ? lot.quantity
    : roundStock(rates.baseIncome[lot.resource] * lot.multiple);
  const overflow = resource === "stone"
    ? s.materials.stone + quantity > Number.MAX_SAFE_INTEGER
    : resource === "clay"
      ? s.clay + quantity > Number.MAX_SAFE_INTEGER
      : s.resources[resource] + quantity > capacity(s, resource, rates);
  const count = id === "food" ? w.foodReady : w[id];
  const error =
    s.level < level
      ? "С уровня " + level
      : "spend" in lot && testSpend(w.shop) < lot.spend
        ? "Предложение пока недоступно"
        : id === "food" && now < w.foodReady
          ? "Через " + Math.ceil((w.foodReady - now) / 60000) + " мин"
          : id !== "food" && w[id] >= tradeLimit(s.level, id)
            ? "Лимит на сегодня"
            : !(quantity > 0)
              ? "Нет производства"
              : overflow
                ? "Мало места на складе"
                : w.balance < price
                  ? PAYMENT_ERROR.gems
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
  s.gems.balance -= price;
  if (gain === "strength") s.gems.rank++;
  else if (gain === "charges") s.gems.charges += quantity;
  else if (gain === "stone" || gain === "clay") {
    if (gain === "stone") s.materials.stone += quantity;
    else s.clay += quantity;
    s.gems[gain]++;
  }
  else {
    s.resources[gain] = roundStock(s.resources[gain] + quantity);
    if (id === "food") {
      s.gems.foodReady = now + FOOD_WAIT_MS;
      s.premiumFood = Math.min(
        s.resources.food,
        roundStock((s.premiumFood ?? 0) + quantity),
      );
    } else if (id !== "strength" && id !== "energy" && id !== "stack")
      s.gems[id]++;
  }
  return null;
}

// The second activity milestone also pays forty cycles of current gold income.
export const activeGold = (s: State) =>
  roundStock(stats(s).baseIncome.gold * ACTIVE_GOLD_TICKS);
export function claimGems(s: State, kind: Reward, now: number) {
  startGemDay(s, now);
  const w = s.gems;
  if (!rewardReady(s, kind)) return "Награда пока недоступна.";
  const total = w.balance + (kind === "daily" ? dailyGems(s) : ACTIVE_GEMS);
  if (!Number.isSafeInteger(total)) return "В казне нет места.";
  const gold = kind === "active" ? activeGold(s) : 0;
  if (s.resources.gold + gold > capacity(s, "gold"))
    return "В казне нет места.";
  w.balance = total;
  if (gold) s.resources.gold = roundStock(s.resources.gold + gold);
  if (kind === "daily") {
    w.dailyTaken = true;
    w.gold = w.chest = w.wood = w.stone = w.clay = w.convoy = w.reserve = 0;
    w.skips = Math.min(
      Number.MAX_SAFE_INTEGER,
      w.skips + s.improvements.dailySkips,
    );
  } else w.activeTaken = true;
  return null;
}
