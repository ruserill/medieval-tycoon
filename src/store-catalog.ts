// Prices here are display data in euro cents for a local simulation.
// There is no checkout provider or network call in the shop.
export type ShopGroup = "regular" | "tier1" | "us";
export const SHOP_LEVEL = 8;
export const FIRST_PACK_LEVEL = 5;
export const HOUR = 3_600_000;
export const OFFER_WINDOW = HOUR * 24;
export const BASIC_PACKS = ["handful", "pouch", "chest", "vault"] as const;
export const STARTER_PACKS = [
  "starter1",
  "starter2",
  "starter3",
  "starter4",
  "starter5",
  "starter6",
  "starter7",
  "starter8",
  "starter9",
] as const;
export const FOLLOW_UPS = {
  firstPlus: { requires: "first", spend: 1000 },
  founderPlus: { requires: "founder", spend: 1000 },
  handfulPlus: { requires: "handful", spend: 700 },
  pouchPlus: { requires: "pouch", spend: 2000 },
  level10Plus: { requires: "level10", spend: 600 },
  starter1Plus: { requires: "starter1", spend: 500 },
  starter3Plus: { requires: "starter3", spend: 1000 },
} as const;
export type PackId =
  | (typeof BASIC_PACKS)[number]
  | (typeof STARTER_PACKS)[number]
  | keyof typeof FOLLOW_UPS
  | "first"
  | "founder"
  | "level10";
export type Pack = {
  title: string;
  price: number;
  gems: number;
  multiple: number;
  charges: number;
};

const pack = (
  title: string,
  price: number,
  gems: number,
  multiple = 0,
  charges = 0,
): Pack => ({ title, price, gems, multiple, charges });
const kit = (n: number, price: number, gems: number, charges: number) =>
  pack(`Снаряжение мастера · ${n}`, price, gems, 0, charges);

export const PACKS: Record<PackId, Pack> = {
  handful: pack("Горсть гемов", 499, 1000),
  pouch: pack("Шёлковый кошель", 1499, 3000),
  chest: pack("Сундук ювелира", 3499, 8000),
  vault: pack("Королевская сокровищница", 6999, 19500),
  first: pack("Первый обоз", 299, 1250, 800),
  firstPlus: pack("Торговый путь", 599, 2800, 3000),
  founder: pack("Казна основателя", 699, 2550, 900),
  founderPlus: pack("Караван гильдии", 1199, 6000, 4000),
  handfulPlus: pack("Дар гранильщика", 899, 3400),
  pouchPlus: pack("Тайник ювелира", 1999, 5200),
  level10: pack("Золото столицы", 499, 0, 20000),
  level10Plus: pack("Золотой век", 899, 0, 45000),
  starter1: kit(1, 99, 300, 100),
  starter2: kit(2, 199, 600, 200),
  starter3: kit(3, 399, 1200, 300),
  starter4: kit(4, 699, 2200, 400),
  starter5: kit(5, 1299, 3500, 500),
  starter6: kit(6, 1899, 5000, 700),
  starter7: kit(7, 2899, 8500, 1000),
  starter8: kit(8, 3999, 12000, 1500),
  starter9: kit(9, 5999, 17000, 2500),
  starter1Plus: pack("Подмастерье", 199, 2500, 0, 250),
  starter3Plus: pack("Старший мастер", 799, 3400, 0, 850),
};
export const PACK_IDS = Object.keys(PACKS) as PackId[];
export const isPack = (id: string): id is PackId => Object.hasOwn(PACKS, id);
export const isBasic = (id: PackId): id is (typeof BASIC_PACKS)[number] =>
  BASIC_PACKS.some((p) => p === id);
export const nextOffer = (id: PackId) =>
  Object.hasOwn(FOLLOW_UPS, id)
    ? FOLLOW_UPS[id as keyof typeof FOLLOW_UPS]
    : undefined;

interface Receipt {
  first: number;
  last: number;
  count: number;
}
export interface StoreHistory {
  joined: number;
  levelTenAt?: number;
  receipts: Partial<Record<PackId, Receipt>>;
}
export function openHistory(now: number): StoreHistory {
  return { joined: now, receipts: {} };
}
export function testSpend(history: StoreHistory) {
  let total = 0;
  for (const id of PACK_IDS)
    total += (history.receipts[id]?.count ?? 0) * PACKS[id].price;
  return total;
}
const timestamp = (n: number) =>
  Number.isSafeInteger(n) && n >= 0 && n <= 8_640_000_000_000_000;
export function readHistory(data: unknown, level: number): StoreHistory | null {
  if (!data || typeof data !== "object" || Array.isArray(data)) return null;
  const { joined, levelTenAt, receipts } = data as StoreHistory;
  if (
    !timestamp(joined) ||
    !receipts ||
    typeof receipts !== "object" ||
    Array.isArray(receipts)
  )
    return null;
  const result = openHistory(joined);
  if (levelTenAt !== undefined) {
    if (!timestamp(levelTenAt) || level < 10) return null;
    result.levelTenAt = levelTenAt;
  }
  for (const [id, r] of Object.entries(receipts)) {
    if (
      !isPack(id) ||
      !r ||
      !timestamp(r.first) ||
      !timestamp(r.last) ||
      r.last < r.first ||
      !Number.isSafeInteger(r.count) ||
      r.count < 1 ||
      r.count > 1_000_000 ||
      (!isBasic(id) && r.count !== 1)
    )
      return null;
    result.receipts[id] = { first: r.first, last: r.last, count: r.count };
  }
  for (const id of PACK_IDS) {
    const follow = nextOffer(id);
    if (follow && result.receipts[id] && !result.receipts[follow.requires])
      return null;
  }
  return result;
}
export function starterLevel(stage: number, ageMs: number) {
  return Math.max(10, 7 + stage) - (ageMs >= 3 * OFFER_WINDOW ? 5 : 0);
}
export const packsDoubled = (history: StoreHistory, now: number) =>
  now >= history.joined &&
  Math.floor((now - history.joined) / OFFER_WINDOW) % 7 === 0;
