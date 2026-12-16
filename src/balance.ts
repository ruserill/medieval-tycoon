// Source and confidence for the first chapter: docs/gdd-progression.md, pp. 3–10, 15–16.
export const TICK_SECONDS = 9;
export const OFFLINE_CAP = 60 * 60;
export const OFFLINE_FACTOR = 0.1;
export const DISCOVERY_GOLD = 3000;
export const VILLAGE_POPULATION = 35;
export const GOLD_PER_POINT = 100;
export const FIRST_TASK_TAPS = 40;
export const MINE_INCOME = 165;
export const CLAY_PER_HILL = 2;
// User's 3×3 layout replaces the PDF's wider farm radius in this prototype.
export const FARM_RADIUS = 1;
export const SCOUT_RADIUS = 4;
// Preview distance from the nearest restored plot, in side-to-side steps.
export const RUIN_RADIUS = 1;
// Prototype research. Even the last rank stops short of a basic watchtower.
export const CARTOGRAPHY = [
  { level: 3, price: 5000 },
  { level: 5, price: 12000 },
] as const;
export const FOOD_DECAY = 0.05;

// Test parameters for gaps in the reverse GDD. These are not measurements of the reference game.
export const TEST_BALANCE = {
  start: { gold: 5000, wood: 95, food: 0 },
  population: 25,
  baseGold: 112,
  baseWood: 2,
  villageRankGold: 12,
  villageGold: 109,
  tapGold: 25,
  tapGoldPerLevel: 5,
  villageWork: 40,
  villageWorkPerLevel: 10,
  villageUpgrade: 300,
  storagePerLevel: 5000,
  woodPerForest: 2,
  // The granary is a reserve, not another cost deducted from the harvest.
  residentsPerFood: 2,
  abundantRatio: 1.5,
  surplusBonus: 10,
  shortagePenalty: 30,
};

// Each entry is the displayed cost of the next rank, including price rounding.
export const STRENGTH_PRICES = [
  8000, 13000, 20000, 33000, 52000, 84000, 134000, 215000, 344000, 550000,
] as const;
export const GEM_STRENGTH_PRICES = [90, 110, 130, 160, 180] as const;
export const HOLD_DELAY = 300;

export const IMPROVEMENTS = {
  purse: {
    name: "Поясной кошель",
    detail: "+5 золота за нажатие по поселению",
    level: 2,
    price: 750,
    max: 8,
  },
  guild: {
    name: "Гильдия строителей",
    detail: "Для роста деревни нужно на 5 очков развития меньше",
    level: 4,
    price: 7300,
    max: 15,
  },
  ledger: {
    name: "Книга сборщика",
    detail: "+3% к доходу поселений",
    level: 4,
    price: 12000,
    max: 10,
  },
  discount: {
    name: "Землемеры",
    detail: "Каждый ранг снижает цену исследования на 2 золота за очко",
    level: 4,
    price: 15000,
    max: 5,
  },
  earthworks: {
    name: "Землекопы",
    detail: `Убирают камни и выравнивают холмы. За каждый холм вы получите ${CLAY_PER_HILL} глины.`,
    level: 1,
    price: 19000,
    max: 1,
  },
  strength: {
    name: "Артель разведчиков",
    detail: "+1 к силе клика при исследовании земель и развитии деревень",
    level: 5,
    price: STRENGTH_PRICES[0],
    max: STRENGTH_PRICES.length,
  },
  cartography: {
    name: "Картография",
    detail:
      "Расширяет обзор за границей владений. Руины можно осматривать бесплатно.",
    ...CARTOGRAPHY[0],
    max: CARTOGRAPHY.length,
  },
  scouts: {
    name: "Зоркий глаз",
    detail: "+1 к обзору башен. Дорога больше не нужна",
    level: 5,
    price: 35000,
    max: 1,
  },
} as const;
export type Improvement = keyof typeof IMPROVEMENTS;

// The campaign uses base prices. Distance and terrain affect the work
// required, never the price of an individual point.
export const landPointPrice = (discount: number) =>
  GOLD_PER_POINT - 2 * discount;

// Multipliers in tenths keep half-point boundaries exact at both rounding
// stages. The last ring in the campaign runs through the four world corners.
const landFactors = {
  grass: 10,
  vein: 10,
  hill: 10,
  forest: 11,
  river: 15,
  water: 20,
  mountain: 25,
  chest: 30,
  sand: 6,
} as const;
export type LandKind = keyof typeof landFactors;

// Inclusive upper radius, then the multiplier in tenths.
const distanceBands = [
  [15, 10],
  [30, 15],
  [40, 20],
  [50, 30],
  [60, 40],
  [70, 50],
  [80, 70],
  [90, 100],
  [100, 120],
  [120, 150],
  [140, 200],
  [160, 250],
  [180, 300],
  [200, 400],
  [220, 500],
  [240, 700],
  [260, 800],
  [280, 1100],
  [300, 1300],
  [320, 1500],
  [340, 2000],
  [360, 2500],
  [380, 3000],
  [400, 3500],
  [420, 4000],
  [440, 4500],
  [460, 6000],
] as const;

export function landWork(
  d: number,
  kind: LandKind = "grass",
  furthestAxis = d,
) {
  const band = distanceBands.find(([end]) => d <= end);
  if (!band || d < 0) throw new RangeError("Outside the world distance bands");
  // d alone describes an axis sample. Live plots also supply max(|x|, |y|).
  const zone =
    furthestAxis >= 200
      ? 13
      : furthestAxis >= 150
        ? 12
        : furthestAxis >= 100
          ? 11
          : 10;
  const base = Math.max(1, Math.round((d * band[1] * zone) / 200));
  return Math.round((base * landFactors[kind]) / 10);
}
