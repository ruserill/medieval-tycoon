// Source and confidence for the first chapter: docs/gdd-progression.md, pp. 3–10, 15–16.
export const TICK_SECONDS = 9;
export const OFFLINE_CAP = 60 * 60;
export const OFFLINE_FACTOR = 0.1;
export const DISCOVERY_GOLD = 3000;
export const VILLAGE_POPULATION = 35;
export const TUTORIAL_PRICE = 100;
export const WATER_FACTOR = 2;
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
  tutorialDistance: 4,
  distanceFactor: 1.1,
  workOffset: 2,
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
    detail: "Земля обходится на 2% дешевле",
    level: 5,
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
    price: 30000,
    max: 10,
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

export function landPrice(distance: number, water: boolean, discount: number) {
  const d = Math.max(0, distance - TEST_BALANCE.tutorialDistance);
  const gold = TUTORIAL_PRICE * TEST_BALANCE.distanceFactor ** d;
  const land = Math.round(gold * (1 - 0.02 * discount));
  return land * (water ? WATER_FACTOR : 1);
}

export function landWork(distance: number) {
  return Math.max(1, distance - TEST_BALANCE.workOffset);
}
