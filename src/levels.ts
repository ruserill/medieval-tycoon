import type { Resources, Tile } from "./world.ts";
import { LEVEL_DATA } from "./level-data.ts";
import { CHARCOAL, LILIES, SHIPYARD, MINE_INCOME, TEST_BALANCE, QUARRY_CRANE, WOOD_STORE } from "./balance.ts";

export const MATERIALS = [
  "stone",
  "iron",
  "brick",
  "resin",
  "copper",
  "sand",
  "glass",
] as const;
export type Material = (typeof MATERIALS)[number];
export type Stock = Record<Material, number>;
export type Price = Resources & Partial<Stock> & { gems?: number; clay?: number };
export const emptyStock = (): Stock => ({
  stone: 0,
  iron: 0,
  brick: 0,
  resin: 0,
  copper: 0,
  sand: 0,
  glass: 0,
});
export const MATERIAL_NAME: Record<Material, string> = {
  stone: "Камень",
  iron: "Железо",
  brick: "Кирпич",
  resin: "Смола",
  copper: "Медь",
  sand: "Кварцевый песок",
  glass: "Стекло",
};
const cost = (gold: number, other: Partial<Price> = {}): Price => ({
  gold,
  wood: 0,
  food: 0,
  ...other,
});
export const CRAFTS = {
  quarry: {
    name: "Каменоломня",
    material: "stone",
    unlock: 12,
    price: cost(35000, { wood: 300 }),
    base: 10,
  },
  smithy: {
    name: "Кузница",
    material: "iron",
    unlock: 24,
    price: cost(415000, { stone: 52000 }),
    base: 30,
  },
  brickyard: {
    name: "Кирпичный двор",
    material: "brick",
    unlock: 28,
    price: cost(1500000),
    base: 80,
  },
  pitchworks: {
    name: "Смолокурня",
    material: "resin",
    unlock: 32,
    price: cost(820000, { brick: 1000 }),
    base: 10,
  },
  coppersmith: {
    name: "Медеплавильня",
    material: "copper",
    unlock: 75,
    price: cost(80000000, { iron: 1500000, brick: 30000000 }),
    base: 5,
  },
  sandpit: {
    name: "Песчаный карьер",
    material: "sand",
    unlock: 134,
    price: cost(160000000, { iron: 35000000, copper: 800000 }),
    base: 10000,
  },
  // A first workshop has to be obtainable before a kingdom has glass.
  glassworks: {
    name: "Стекольный двор",
    material: "glass",
    unlock: 198,
    price: cost(1650000000, { sand: 28000000 }),
    base: 3000,
  },
} as const;
export type Craft = keyof typeof CRAFTS;
export const CRAFT_KEYS = Object.keys(CRAFTS) as Craft[];
export const isCraft = (b?: string): b is Craft =>
  b !== undefined && Object.hasOwn(CRAFTS, b);
export const forCrafts = <T>(
  fn: (data: (typeof CRAFTS)[Craft], craft: Craft) => T,
) =>
  Object.fromEntries(CRAFT_KEYS.map((b) => [b, fn(CRAFTS[b], b)])) as Record<
    Craft,
    T
  >;

export type ForestLevel = 1 | 2 | 3 | 4 | 5;
export const FORESTS: Record<
  ForestLevel,
  {
    name: string;
    unlock: number;
    gold: number;
    gems: number;
    income: number;
  }
> = {
  1: { name: "Малый лес", unlock: 2, gold: 700, gems: 0, income: 1 },
  2: {
    name: "Густой лес",
    unlock: 11,
    gold: 8500,
    gems: 0,
    income: 2,
  },
  3: {
    name: "Дремучий лес",
    unlock: 51,
    gold: 350000,
    gems: 0,
    income: 4,
  },
  4: {
    name: "Заповедный лес",
    unlock: 92,
    gold: 0,
    gems: 10,
    income: 6,
  },
  5: {
    name: "Древний лес",
    unlock: 206,
    gold: 0,
    gems: 10,
    income: 7,
  },
};
export const forestKind = (t: Tile) => FORESTS[t.forestLevel ?? 1];
export function nextForest(t: Tile) {
  const current = t.forestLevel ?? 1;
  if (current === 5 || !t.revealed || t.terrain !== "forest" || t.building)
    return;
  const level = (current + 1) as ForestLevel;
  return { level, ...FORESTS[level] };
}

// Keep the full table for balance simulations and saves from earlier releases.
// Only the public build stops settlement promotions at the current art milestone.
export const MAX_LEVEL = LEVEL_DATA.length;
export const CHAPTER_LEVELS = 11;
export const RELEASE_LEVEL = 23;
export const LEVEL_CAP = import.meta.env?.PROD || typeof window !== "undefined" ? RELEASE_LEVEL : MAX_LEVEL;
export const residents = (level: number) => LEVEL_DATA[level - 1][1];
export const townGold = (level: number, capital = false) =>
  LEVEL_DATA[level - 1][0] + (capital ? 50 : 0);

const VILLAGE_PRICES: Price[] = LEVEL_DATA.slice(0, -1).map((row) => {
  const [, , gold, food = 0, wood = 0, ...other] = row;
  const price = cost(gold, { food, wood });
  for (const [i, m] of MATERIALS.entries()) if (other[i]) price[m] = other[i];
  return price;
});
export const LEVEL_PRICES = [cost(0), ...VILLAGE_PRICES.slice(1)];
export const townCost = (rank: number) => VILLAGE_PRICES[rank - 1] ?? cost(0);
const first = [
  "Поместье",
  "Усадьба",
  "Двор",
  "Слобода",
  "Посад",
  "Городок",
  "Город",
  "Крепость",
  "Замок",
];
function townName(rank: number) {
  if (rank < 10) return first[rank - 1];
  if (rank < 12) return "Старый посад";
  if (rank < 24) return "Каменный град";
  if (rank < 32) return "Город мастеров";
  if (rank < 51) return "Торговый град";
  if (rank < 75) return "Вольный город";
  if (rank < 100) return "Княжество";
  if (rank < 134) return "Столица";
  if (rank < 175) return "Герцогство";
  if (rank < 198) return "Великий град";
  if (rank < MAX_LEVEL) return "Королевство";
  return "Золотой век";
}
export const LEVEL_NAMES = LEVEL_DATA.map((_, i) => townName(i + 1));
export function unlockAt(level: number) {
  if (level === 12) return "Каменоломня, мощение, конный амбар и улучшенная лесопилка";
  if (level === CHARCOAL.level) return CHARCOAL.name;
  if (level === LILIES.level) return LILIES.name;
  if (level === SHIPYARD.level) return SHIPYARD.name;
  if (level === SHIPYARD.boatLevel) return "Рыбалка";
  if (level === QUARRY_CRANE.level) return QUARRY_CRANE.name;
  if (level === WOOD_STORE.level) return WOOD_STORE.name;
  const craft = CRAFT_KEYS.find((b) => CRAFTS[b].unlock === level);
  return craft
    ? CRAFTS[craft].name
    : Object.values(FORESTS).find((f) => f.unlock === level)?.name;
}

// Prototype workshop productivity. Increase capacity in whole steps so
// upgrading never cuts production, even after a good leaves the capital's
// price list. Older villages may still need it. Town tax and forest incomes
// are independent of these production steps.
const step = (minimum: number, target: number) =>
  minimum * 2 ** Math.max(0, Math.ceil(Math.log2(target / minimum)));
const demand: Price = { gold: 0, wood: 0, food: 0, ...emptyStock() };
const outputs = LEVEL_DATA.map((_, i) => {
  const next = LEVEL_PRICES[i];
  if (next)
    for (const key of ["gold", "food", "wood", ...MATERIALS] as const)
      demand[key] = Math.max(demand[key] ?? 0, next[key] ?? 0);
  const goods = emptyStock();
  for (const b of CRAFT_KEYS) {
    const { base, material } = CRAFTS[b];
    goods[material] = i < RELEASE_LEVEL ? base : step(base, demand[material]! / 600);
  }
  return {
    goods,
    field: i < RELEASE_LEVEL ? 1 : step(1, demand.food / 700),
    timber: step(1, demand.wood / 30000),
    mine: i < RELEASE_LEVEL ? MINE_INCOME : step(MINE_INCOME, demand.gold / 7200),
    woodCapacity: Math.max(
      (i + 1) * TEST_BALANCE.storagePerLevel,
      3 * demand.wood,
    ),
    // In the playable chapter food is limited by spoilage, not a warehouse.
    // Market purchases and old reserves can exceed a farm's sustainable yield.
    foodCapacity:
      i < RELEASE_LEVEL
        ? Number.MAX_SAFE_INTEGER
        : Math.max((i + 1) * TEST_BALANCE.storagePerLevel, 3 * demand.food),
  };
});
export const productivity = (level: number) => outputs[level - 1];
export const craftYield = (level: number, b: Craft) =>
  productivity(level).goods[CRAFTS[b].material];
