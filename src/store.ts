import { capacity, roundStock, stats, type State } from "./game.ts";
import {
  PACKS,
  PACK_IDS,
  STARTER_PACKS,
  FIRST_PACK_LEVEL,
  SHOP_LEVEL,
  HOUR,
  OFFER_WINDOW,
  type PackId,
  type ShopGroup,
  isBasic,
  isPack,
  nextOffer,
  packsDoubled,
  starterLevel,
  testSpend,
} from "./store-catalog.ts";

export type Quote = {
  id: PackId;
  cents: number;
  gems: number;
  gold: number;
  charges: number;
  doubled: boolean;
  expires?: number;
  serial: number;
};

export type Award = {
  pack: Quote;
  balance: number;
  gold: number;
  charges: number;
};

export function startLevelOffer(s: State, now: number) {
  // Existing saves did not record the first arrival at ten.
  if (s.level >= 10 && s.level <= 11) s.gems.shop.levelTenAt ??= now;
}

function timing(
  s: State,
  id: PackId,
  group: ShopGroup,
  now: number,
  spend: number,
): false | { expires?: number } {
  const { shop, charges, chargesUsed } = s.gems;
  const { receipts, levelTenAt, joined } = shop;
  if (s.level > 11 || now < joined) return false;
  if (isBasic(id)) return s.level >= SHOP_LEVEL ? {} : false;
  // We issue only one of each chapter offer or starter step. The repeat
  // rule for the starter chain isn't established beyond the initial cooldown.
  if (receipts[id]) return false;
  const follow = nextOffer(id);
  if (follow) {
    const parent = receipts[follow.requires];
    if (!parent || spend > follow.spend || now < parent.first) return false;
    const expires = parent.first + OFFER_WINDOW;
    return now < expires ? { expires } : false;
  }
  if (id === "first" || id === "founder")
    return s.level >= FIRST_PACK_LEVEL &&
      spend <= 100 &&
      (group === "regular") === (id === "first")
      ? {}
      : false;
  if (id === "level10") {
    if (s.level < 10 || levelTenAt === undefined || now < levelTenAt)
      return false;
    const expires = levelTenAt + HOUR;
    return now < expires ? { expires } : false;
  }
  if (!charges && !chargesUsed) return false;
  const step = STARTER_PACKS.findIndex((p) => p === id) + 1;
  const initial = group === "us" ? 5 : group === "tier1" ? 4 : 1;
  if (step < initial || s.level < starterLevel(step, now - joined))
    return false;
  if (step > initial && !receipts[STARTER_PACKS[step - 2]] && spend <= 5000)
    return false;
  return {};
}

// Gold uses actual income, including the food adjustment, precisely once.
// The receipt total doubles as a revision for stale or repeated clicks.
export function shopOffers(
  s: State,
  now: number,
  group: ShopGroup = "regular",
): Quote[] {
  if (!Number.isSafeInteger(now) || now < 0 || s.powerTrial) return [];
  const history = s.gems.shop;
  const serial = testSpend(history);
  let income: number | undefined;
  const list: Quote[] = [];
  for (const id of PACK_IDS) {
    const available = timing(s, id, group, now, serial);
    if (!available) continue;
    const pack = PACKS[id];
    const doubled = isBasic(id) && packsDoubled(history, now);
    const gold = pack.multiple
      ? roundStock((income ??= stats(s).income.gold) * pack.multiple)
      : 0;
    list.push({
      id,
      cents: pack.price,
      gems: pack.gems * (doubled ? 2 : 1),
      charges: pack.charges,
      gold,
      doubled,
      serial,
      ...available,
    });
  }
  return list;
}

// No payment credentials, requests or real revenue are involved. Rebuild
// the quote from local game state and grant it before the UI starts animating.
export function claimPack(
  s: State,
  shown: Quote,
  now: number,
  group: ShopGroup = "regular",
): Award | string {
  const expired = "Предложение изменилось. Проверьте условия ещё раз.";
  if (!isPack(shown.id)) return expired;
  const pack = shopOffers(s, now, group).find((p) => p.id === shown.id);
  if (
    !pack ||
    pack.serial !== shown.serial ||
    pack.cents !== shown.cents ||
    pack.gold !== shown.gold ||
    pack.gems !== shown.gems ||
    pack.charges !== shown.charges ||
    pack.doubled !== shown.doubled ||
    pack.expires !== shown.expires
  )
    return expired;
  const w = s.gems;
  const prior = w.shop.receipts[pack.id];
  const balance = w.balance + pack.gems;
  const charges = w.charges + pack.charges;
  const gold = roundStock(s.resources.gold + pack.gold);
  if (
    !Number.isSafeInteger(balance) ||
    !Number.isSafeInteger(charges) ||
    !Number.isFinite(gold) ||
    gold > capacity(s, "gold") ||
    pack.gold < 0 ||
    (prior && (prior.count >= 1_000_000 || now < prior.last))
  )
    return "В казне нет места.";
  w.shop.receipts[pack.id] = {
    first: prior?.first ?? now,
    last: now,
    count: (prior?.count ?? 0) + 1,
  };
  w.balance = balance;
  w.charges = charges;
  if (pack.gold) s.resources.gold = gold;
  return { pack, balance, charges, gold };
}
