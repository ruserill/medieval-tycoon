import {
  type State,
  type Tile,
  type Resources,
  stats,
  getTile,
  roundStock,
  UNLOCK,
  isGemSite,
} from "./game.ts";
import { startGemDay, gemDay, GEM_STRENGTH_LEVEL } from "./gems.ts";
import { testSpend } from "./store-catalog.ts";
import { sample } from "./frontier.ts";
import { chestSites, placeChests } from "./finds.ts";
import { grantLoot, type Loot } from "./find-data.ts";
import type { settleOffline } from "./save.ts";
import {
  AD_SLOTS,
  DECLINE_LIMIT,
  INCOME_PAUSE,
  MERCHANT_BOOSTS,
  SIDE_LIMIT,
  SKIP_PACKS,
  type MerchantId,
  type RewardId,
  isLimited,
  isMerchant,
  newBook,
} from "./reward-data.ts";

type Return = ReturnType<typeof settleOffline>["receipt"];
type Target = { tile?: Tile; receipt?: Return };
type Bonus = Partial<Resources & { stone: number }>;
export type RewardQuote = Target & {
  id: RewardId;
  title: string;
  serial: number;
  day: number;
  until: number;
  loot: Loot;
  bonus?: Bonus;
  detail: string;
  error?: string;
};
export type Granted = Pick<
  RewardQuote,
  "id" | "title" | "loot" | "bonus" | "detail"
> & { sites?: Tile[] };
const completed = new WeakSet<Return>();
const signed = new WeakMap<RewardQuote, State>();

export function returnBonus(s: State, receipt: Return) {
  // The current chapter has zero minutes at the full offline rate.
  if (receipt.away < 20 * 60 || completed.has(receipt)) return;
  const bonus: Bonus = {};
  for (const key of ["gold", "food", "wood", "stone"] as const) {
    // The receipt has already been capped. The ad awards half of that
    // real gain even if the stores have since filled or lost a road.
    const earned = key === "stone"
      ? receipt.stone ? receipt.stone.after - receipt.stone.before : 0
      : receipt.after[key] - receipt.before[key];
    if (earned <= 0) continue;
    const room = Number.MAX_SAFE_INTEGER - (key === "stone" ? s.materials.stone : s.resources[key]);
    const n = roundStock(
      Math.min(room, Math.round(1.5 * roundStock(earned)) - roundStock(earned)),
    );
    if (n > 0) bonus[key] = n;
  }
  return Object.keys(bonus).length ? bonus : undefined;
}
export function sideCooldown(views: number) {
  return 1000 * (views >= 16 ? 540 : views >= 8 ? 270 : 90);
}
const isBoost = (id: RewardId) => id === 1 || id === 2 || id === 5;
export function refreshMerchant(
  s: State,
  now: number,
  villages: number,
  short = false,
) {
  startGemDay(s, now);
  if (villages < 2 || !s.finds || s.gems.day !== gemDay(now)) return;
  const r = newBook(s);
  if (r.offer && r.offer.until <= now) delete r.offer;
  if (
    r.offer ||
    r.merchant >= SIDE_LIMIT ||
    r.declined >= DECLINE_LIMIT ||
    r.nextOffer > now
  )
    return r.offer;
  const options: MerchantId[] = [];
  if (!r.clicks) options.push(1, 2, 5);
  if (s.level >= GEM_STRENGTH_LEVEL) {
    options.push(3, 6, 7);
    if (r.merchant < 16) options.push(4);
  }
  if (!options.length) return;
  // Weights are not published. Use a stable roll per open window. No
  // second roll from a UI refresh or a page reload.
  const ttl = (s.level < 10 ? 2 : 5) * 60000;
  const first =
    s.level >= 5 && !r.merchant && !r.declined && testSpend(s.gems.shop) < 5000;
  let id: MerchantId;
  if (first) id = 3;
  else if (short && s.level >= GEM_STRENGTH_LEVEL && !r.goldGiven) id = 6;
  else
    id =
      options[
        sample(
          Math.floor(now / ttl),
          r.merchant * 100 + r.declined,
          s.worldSeed ?? 0,
        ) % options.length
      ];
  r.offer = { id, until: now + ttl };
  return r.offer;
}
export function declineMerchant(s: State, now: number) {
  const b = s.rewards;
  if (
    !b?.offer ||
    b.offer.until <= now ||
    s.gems.day !== gemDay(now) ||
    b.declined >= DECLINE_LIMIT
  )
    return false;
  delete b.offer;
  b.declined++;
  b.nextOffer = now + 1000;
  return true;
}
export function buySkips(s: State, index: number) {
  const pack = SKIP_PACKS[index];
  if (
    !pack ||
    s.level < 8 ||
    s.gems.balance < pack.gems ||
    !Number.isSafeInteger(s.gems.skips + pack.count)
  )
    return false;
  s.gems.balance -= pack.gems;
  s.gems.skips += pack.count;
  return true;
}

const merchantNames: Record<MerchantId, string> = {
  1: "Сила нажатия ×3",
  2: "Сила нажатия ×5",
  3: "Мешочек гемов",
  4: "Супернажатия",
  5: "Сила нажатия ×2",
  6: "Королевская казна",
  7: "Три сундука на карте",
};
export const slotName = (id: RewardId) =>
  isMerchant(id)
    ? merchantNames[id]
    : isLimited(id)
      ? AD_SLOTS[id].name
      : id === 16
        ? "Награда за возвращение"
        : "Ремонт шахты";
export function goldForAd(income: number) {
  return Math.round(10000 + Math.max(0, income) * 150);
}
export function rewardQuote(
  s: State,
  id: RewardId,
  now: number,
  target: Target = {},
  info = stats(s),
) {
  const r = s.rewards;
  const income = info.baseIncome.gold;
  const q: RewardQuote = {
    id,
    title: slotName(id),
    serial: r?.serial ?? 0,
    day: s.gems.day,
    until: 0,
    loot: {},
    detail: "",
    ...target,
  };
  if (isLimited(id)) {
    const slot = AD_SLOTS[id];
    if (s.level < slot.level) q.error = "С уровня " + slot.level;
    else if ((r?.counters[id] ?? 0) >= slot.limit) q.error = "На сегодня всё";
    else if (id === 15 && r && r.nextIncome > now) {
      q.until = r.nextIncome;
      q.error = "Перерыв";
    }
  }
  if (isMerchant(id)) {
    if (
      info.villages < 2 ||
      r?.offer?.id !== id ||
      r.offer.until <= now ||
      r.merchant >= SIDE_LIMIT ||
      (id >= 3 && id !== 5 && s.level < GEM_STRENGTH_LEVEL) ||
      (id === 4 && r.merchant >= 16) ||
      (isBoost(id) && r.clicks)
    )
      q.error = "Предложение недоступно";
    q.until = r?.offer?.until ?? 0;
  }
  if (id === 1 || id === 2 || id === 5) {
    const { clicks, power } = MERCHANT_BOOSTS[id];
    q.detail = `×${power} на ${clicks} нажатий по поселениям и при разведке. Супернажатия расходуются первыми.`;
  }
  if (id === 3) q.loot = { gems: 10 + 5 * s.improvements.adGems };
  if (id === 4) q.loot = { charges: 20 };
  if (id === 6) q.loot = { gold: goldForAd(income) };
  if (id === 7) {
    q.detail =
      "На карте появятся три новых сундука. Исследуйте их клетки, чтобы забрать награды.";
    if (!q.error && chestSites(s, 3).length !== 3)
      q.error = "Недостаточно свободных клеток";
  }
  // The gold component of the safe is unspecified. Reuse the base gold
  // quote. The special coffer is independent of surveyed treasure.
  if (id === 14) q.loot = { gems: 5, gold: goldForAd(income) };
  if (id === 15)
    q.detail =
      "Золото, древесина, камень и урожай ×3 на 5 минут игры. Таймер идёт и в офлайне.";
  if (id === 16) {
    q.detail =
      "+50% к заработанным за время отсутствия запасам. Потери еды не увеличатся.";
    q.bonus = target.receipt && returnBonus(s, target.receipt);
    if (!q.bonus) q.error = "Бонус недоступен";
  }
  if (id === 17)
    q.loot = {
      gold: Math.round(goldForAd(income) * (s.level >= 20 ? 3 : 1.5)),
      gems: 10,
      charges: 30,
    };
  if (id === 23) q.loot = { gold: Math.round(income * 135) };
  if (id === 31) {
    const t = target.tile;
    q.detail =
      "Рабочие восстановят золотую шахту бесплатно. Для добычи нужна дорога.";
    if (
      !t?.revealed ||
      t.terrain !== "vein" ||
      isGemSite(t) ||
      t.building ||
      t.find !== "abandoned" ||
      getTile(s, t.x, t.y) !== t ||
      s.level < UNLOCK.mine
    )
      q.error = "Ремонт недоступен";
  }
  if (!Number.isSafeInteger(now) || s.gems.day !== gemDay(now))
    q.error = "Обновите предложение";
  if (!q.error) signed.set(q, s);
  return q;
}

// One local completion point for both a simulated view and a paid skip.
// Reject a stale day, changed quote or target before debiting anything.
export function finishReward(
  s: State,
  q: RewardQuote,
  now: number,
  skip = false,
): Granted | undefined {
  startGemDay(s, now);
  if (
    signed.get(q) !== s ||
    q.day !== s.gems.day ||
    (s.rewards?.serial ?? 0) !== q.serial ||
    (skip && !s.gems.skips)
  )
    return;
  const fresh = rewardQuote(s, q.id, now, { tile: q.tile, receipt: q.receipt });
  if (
    fresh.error ||
    fresh.until !== q.until ||
    JSON.stringify(fresh.loot) !== JSON.stringify(q.loot) ||
    JSON.stringify(fresh.bonus) !== JSON.stringify(q.bonus)
  )
    return;
  const id = q.id;
  const sites = id === 7 ? chestSites(s, 3) : undefined;
  if (sites && sites.length !== 3) return;
  const book = newBook(s);
  if (!Number.isSafeInteger(book.serial + 1)) return;
  book.serial++;
  signed.delete(q);
  if (skip) s.gems.skips--;
  if (isMerchant(id)) {
    delete book.offer;
    book.merchant++;
    book.nextOffer = now + sideCooldown(book.merchant);
    if (id === 6) book.goldGiven = true;
    if (id === 1 || id === 2 || id === 5)
      Object.assign(book, MERCHANT_BOOSTS[id]);
    if (sites) placeChests(s, sites);
  }
  if (isLimited(id)) book.counters[id]++;
  if (id === 15) {
    book.nextIncome = now + INCOME_PAUSE;
    book.incomeMs = 300000;
  }
  if (id === 16 && q.receipt && fresh.bonus) {
    completed.add(q.receipt);
    for (const k of ["gold", "food", "wood"] as const)
      if (fresh.bonus[k]) s.resources[k] = roundStock(s.resources[k] + fresh.bonus[k]);
    if (fresh.bonus.stone) s.materials.stone += fresh.bonus.stone;
  }
  if (id === 31 && q.tile) {
    delete q.tile.find;
    q.tile.building = "mine";
  }
  return {
    id,
    title: fresh.title,
    loot: grantLoot(s, fresh.loot),
    detail: fresh.detail,
    bonus: fresh.bonus,
    sites,
  };
}
