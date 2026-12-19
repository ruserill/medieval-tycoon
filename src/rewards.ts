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
import { chestSites, placeMerchantChests } from "./finds.ts";
import { grantLoot, type Loot } from "./find-data.ts";
import { intervalBonus, returnKeys, sumReturns, type Receipt, type ReturnInterval } from "./return-report.ts";
import {
  AD_SLOTS,
  DECLINE_LIMIT,
  INCOME_DAILY_LIMIT,
  INCOME_GEMS,
  INCOME_PAUSE,
  INCOME_TICKS,
  incomeDuration,
  type IncomeMultiplier,
  MERCHANT_BOOSTS,
  SIDE_LIMIT,
  SKIP_PACKS,
  type MerchantId,
  type RewardId,
  isLimited,
  isMerchant,
  newBook,
  rewardBlock,
} from "./reward-data.ts";

type Target = { tile?: Tile; receipt?: Receipt };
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
const closedReturns = new WeakSet<Receipt>();
const signed = new WeakMap<RewardQuote, State>();

export function mergeReturns(first: Receipt, next: ReturnInterval) {
  // An outstanding ad quote for either original must no longer be redeemable.
  closedReturns.add(first);
  closedReturns.add(next);
  return sumReturns(first, next);
}

export function returnBonus(s: State, receipt: Receipt) {
  if (closedReturns.has(receipt)) return;
  const bonus: Bonus = {};
  for (const key of returnKeys) {
    // The receipt has already been capped. The ad awards half of that
    // real gain even if the stores have since filled or lost a road.
    const earned = intervalBonus(receipt, key);
    if (earned <= 0) continue;
    const room = Number.MAX_SAFE_INTEGER - (key === "stone" ? s.materials.stone : s.resources[key]);
    const n = roundStock(Math.min(room, earned));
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

// Both entry points show the same offer. A gem purchase can never be
// completed through the ad/skip path, even if a dialog outlives a UTC day.
export function incomeOffer(s: State, now: number, lastTick = now) {
  const slot = AD_SLOTS[15];
  if (s.level < slot.level || s.powerTrial) return;
  const r = s.rewards;
  const remaining = (r?.incomeMs ?? 0) - Math.max(0, now - lastTick);
  if (r && remaining > 0)
    return { phase: "active", factor: r.incomeMultiplier, until: now + remaining } as const;
  if (s.gems.day !== gemDay(now))
    return { phase: "blocked", error: "Проверьте время", until: 0 } as const;
  const views = r?.counters[15] ?? 0;
  if (r && views === slot.limit) {
    const left = INCOME_DAILY_LIMIT - views - r.paidIncome;
    if (left > 0)
      return { phase: "paid", left, day: s.gems.day, serial: r.serial } as const;
    return { phase: "spent" } as const;
  }
  const block = rewardBlock(s, 15, now);
  if (block) return { phase: "blocked", ...block } as const;
  return { phase: "ready", left: slot.limit - views } as const;
}

function startIncome(s: State, factor: IncomeMultiplier, now: number) {
  const book = newBook(s);
  book.incomeMultiplier = factor;
  // The next payment can be less than nine seconds away. End exactly on
  // payment 34 or 40 without resetting progress towards the first one.
  book.incomeMs = incomeDuration(factor) - s.tickMs;
  // Only free offers check this timestamp. Paid offers chain immediately.
  book.nextIncome = now + INCOME_PAUSE + (factor === 5 ? incomeDuration(5) : 0);
}

export type IncomePurchase = Extract<ReturnType<typeof incomeOffer>, { phase: "paid" }>;
export function buyIncome(s: State, quote: IncomePurchase, now: number) {
  if (!Number.isSafeInteger(now)) return false;
  startGemDay(s, now);
  const current = incomeOffer(s, now);
  const book = s.rewards;
  if (
    !book || current?.phase !== "paid" || current.day !== quote.day ||
    current.serial !== quote.serial || current.left !== quote.left ||
    !Number.isSafeInteger(book.serial + 1) || s.gems.balance < INCOME_GEMS
  ) return false;
  s.gems.balance -= INCOME_GEMS;
  book.serial++;
  book.paidIncome++;
  startIncome(s, 5, now);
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
  if (isLimited(id)) Object.assign(q, rewardBlock(s, id, now));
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
  if (id === 15) {
    if (r?.incomeMs) {
      q.error = "Действует ×" + r.incomeMultiplier;
      q.until = now + r.incomeMs;
    }
    q.detail =
      `Следующие ${INCOME_TICKS[3]} начисления дадут втрое больше золота, еды, древесины и камня. Это около 5 минут. Вне игры идёт только отсчёт времени.`;
  }
  if (id === 16) {
    q.detail = target.receipt && "periods" in target.receipt
      ? "+50% к доходу за каждый перерыв от 20 минут. Короткие перерывы и потери еды в расчёт не входят."
      : "+50% к заработанным за время отсутствия запасам. Потери еды не увеличатся.";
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
    if (sites) placeMerchantChests(s, sites);
  }
  if (isLimited(id)) book.counters[id]++;
  if (id === 15) startIncome(s, 3, now);
  if (id === 16 && q.receipt && fresh.bonus) {
    closedReturns.add(q.receipt);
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
