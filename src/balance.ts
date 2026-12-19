import { CHAPTER_STUDIES, type ChapterStudy } from "./chapter-studies.ts";
// Current campaign rules: docs/chapter.md. The earlier PDF notes are historical.
export const TICK_SECONDS = 9;
export const OFFLINE_CAP = 60 * 60;
export const OFFLINE_FACTOR = 0.1;
export const DISCOVERY_GOLD = 3000;
export const VILLAGE_POPULATION = 35;
export const GOLD_PER_POINT = 100;
export const FIRST_TASK_TAPS = 40;
// Only one village task in the first chapter has a local tap threshold.
// Use the original hub coordinate whichever corner the player selects.
export const villageTapTarget = (rank: number, x: number) =>
  rank === 8 && Math.abs(x) % 3 !== 0 ? 200 : 0;
export const MINE_INCOME = 100;
export const ROYAL_MINE_INCOME = 250;
export const STONE_WORKSHOP_LEVEL = 12;
// One purchase per building. Royal mines have a separate price.
export const STONE_WORKSHOP_GEMS = { farm: 25, lumber: 35 } as const;
export const HOUSE = {
  price: 1500,
  residents: 4,
  gold: 18,
  jobBonus: 4,
  radius: 2,
} as const;
export const CLAY_PER_HILL = 1;
// Prototype payout per cleared plot, independent of sawmill production.
export const WOOD_PER_FOREST = 1;
export const FLATTEN_GOLD = 5000;
export const MOUNTAIN_LEVEL = 35;
// User's 3×3 layout replaces the PDF's wider farm radius in this prototype.
export const FARM_RADIUS = 1;
export const WINDMILL_RADIUS = 6;
export const SCOUT_RADIUS = 4;
// Village occupations follow the two local objectives in the first chapter.
export const HEART_LEVEL = 7;
export const HEART_RADIUS = 4;
export const GROVE_LEVEL = 10;
export const GROVE_RADIUS = 5;
export const specialtyRadius = (rank = 1) =>
  rank >= GROVE_LEVEL ? GROVE_RADIUS : rank >= HEART_LEVEL ? HEART_RADIUS : 0;
export const radiusLabel = (radius: number) =>
  `${radius} ${radius === 4 ? "клетки" : "клеток"}`;

// Preview distance from the nearest restored plot, in side-to-side steps.
export const RUIN_RADIUS = 1;
export const FOOD_DECAY = 0.05;

// Test parameters for gaps in the reverse GDD. These are not measurements of the reference game.
export const TEST_BALANCE = {
  start: { gold: 9000, wood: 0, food: 0 },
  tapGold: 50,
  tapGoldPerLevel: 10,
  storagePerLevel: 5000,
};

// Display prices. The specialist strength schedule includes the final
// rounding, so it takes precedence over intermediate exponential prices.
export const STRENGTH_PRICES = [
  8000, 13000, 20000, 33000, 52000, 84000, 134000, 215000, 344000, 550000,
] as const;
export const GEM_STRENGTH_PRICES = [90, 110, 130, 160, 180] as const;
export const HOLD_DELAY = 300;
export const PURSE_GAIN = 10;
export const RACK_CAPACITY = 3500;
export const MILL_CAPACITY = 500;
export const QUARRY_CRANE = {
  name: "Крановая башня",
  level: 13,
  gems: 25,
  factor: 3,
} as const;
export const CHARCOAL = {
  name: "Угольный двор", level: 20,
  gold: 78000, wood: 7000, stone: 20000, remove: 5000,
  reach: 2, heat: 150, smoke: 80,
} as const;
export const LILIES = {
  name: "Кувшинки", level: 22, gold: 92000, remove: 5000, smoke: -8,
} as const;
export const PAVING = {
  level: 12, stone: 50, gold: 500, bridge: 7500, income: 1,
} as const;
export const SHIPYARD = {
  name: "Малая верфь",
  level: 15,
  gold: 52000,
  wood: 1200,
  remove: 2500,
  reach: 5,
  boatLevel: 16,
} as const;
export const WOOD_STORE = {
  name: "Склад древесины",
  level: 14,
  gold: 14000,
  wood: 400,
  capacity: 2500,
} as const;
export const FOOD_LEVEL = 6;
export const WOOD_LEVEL = 8;
export const RANK_TWO_POWER = 2;

export function gemPrice(base: number, rank: number) {
  const value = Math.round(base * 1.2 ** rank);
  return Math.min(2 * base, value > 100 ? Math.round(value / 10) * 10 : value);
}

function research(
  ref: number | null,
  level: number,
  name: string,
  detail: string,
  gold: readonly number[],
  gems?: number,
  ranks = gold.length || 1,
) {
  return {
    ref,
    name,
    detail,
    level,
    price: gold[0] ?? 0,
    gold,
    gems,
    max: ranks,
  };
}

// Gold ranks follow the balance table. Both currencies buy a single
// shared rank. Strength uses the specialist schedule above.
export const IMPROVEMENTS = {
  purse: research(
    1,
    2,
    "Поясной кошель",
    `+${PURSE_GAIN} золота за нажатие по поселению`,
    [500, 650, 850, 1100, 1430, 1860, 2410, 3140],
  ),
  collector: research(
    15,
    3,
    "Королевская печать",
    "Удваивает золото за нажатие по поселению",
    [],
    500,
  ),
  discount: research(
    5,
    4,
    "Землемеры",
    "−2 золота за очко исследования",
    [15000, 22500, 33750, 50620, 75940],
    150,
  ),
  scouts: research(
    25,
    4,
    "Зоркий глаз",
    "+1 к обзору башен. Дорога больше не нужна",
    [35000],
  ),
  earthworks: research(
    13,
    5,
    "Землекопы",
    `Разрешают осушать болота и расчищать холмы. Расчистка холма стоит 5 000 золота и даёт 1 глину.`,
    [19000],
  ),
  strength: research(
    6,
    5,
    "Артель мастеров",
    "+1 к силе клика при открытии земель",
    STRENGTH_PRICES,
  ),
  farmRadius: research(
    17,
    6,
    "Дальние поля",
    "Расширяет угодья каждой фермы с 3×3 до 5×5",
    [],
    500,
  ),
  harvest: research(
    18,
    6,
    "Острые серпы",
    "Удваивает урожай пшеничных полей",
    [12500000],
    800,
  ),
  ledger: research(
    3,
    7,
    "Книга сборщика",
    "+3% к доходу поселений",
    [12000, 18000, 27000, 40500, 60750, 91120, 136690, 205030, 307550, 461320],
  ),
  lodging: research(
    4,
    8,
    "Постоялый двор",
    "+15 минут дохода за время отсутствия",
    [8000, 12000, 18000, 27000, 40500, 60750, 91120, 136690],
  ),
  racks: research(
    343,
    8,
    "Поленницы",
    `+${RACK_CAPACITY} мест для древесины на складе`,
    [250000, 375000, 562500],
    100,
  ),
  townDiscount: research(
    33,
    8,
    "Городские мастера",
    "−1% золота на повышение уровня столицы и деревень",
    [
      150000, 225000, 337500, 506250, 759380, 1139060, 1708590, 2562890,
      3844340, 5766500,
    ],
  ),
  saw: research(
    23,
    9,
    "Двуручная пила",
    "Удваивает выработку древесины на лесопилках",
    [25000000],
    800,
  ),
  mining: research(
    27,
    9,
    "Горное дело",
    "+5% к добыче золотых шахт",
    [35000, 42000, 50400, 60480, 72580, 87090, 104510, 125410, 150490, 180590],
  ),
  guild: research(
    8,
    10,
    "Гильдия строителей",
    "Задания деревень на нажатия требуют на 5 очков меньше",
    [
      3000, 3750, 4690, 5860, 7320, 9160, 11440, 14310, 17880, 22350, 27940,
      34920, 43660, 54570, 68210,
    ],
  ),
  masterStrength: research(
    38,
    10,
    "Старшие мастера",
    "+2 к силе клика при открытии земель",
    [
      500000, 750000, 1100000, 1700000, 2500000, 3800000, 5700000, 8500000,
      13000000, 19000000,
    ],
    100,
  ),
  steward: research(
    57,
    10,
    "Управляющий",
    "+20% к базовому доходу за время отсутствия",
    [],
    100,
    5,
  ),
  cellar: research(
    16,
    11,
    "Ледник",
    "Снижает порчу еды с 4,5–5,5% до 1% за цикл",
    [],
    700,
  ),
  gift: research(
    31,
    11,
    "Дар казначея",
    "+5 гемов к ежедневному подарку",
    [],
    500,
  ),
  cartography: research(
    2,
    11,
    "Картография",
    "Расширяет обзор от границы с одного кольца до двух",
    [2000000],
    800,
  ),
  logging: research(
    12,
    9,
    "Лесные делянки",
    "Расширяет охват лесопилок с 3×3 до 5×5",
    [450000],
    400,
  ),
  training: research(
    14,
    10,
    "Строительные чертежи",
    "Каждое нажатие по поселению даёт втрое больше очков развития. Доход не меняется",
    [],
    300,
  ),
  homesteads: research(
    28,
    9,
    "Дальние хутора",
    "Фермы, лесопилки и склады древесины работают без дороги",
    [],
    600,
  ),
  grading: research(
    37,
    11,
    "Дорожные мастера",
    "Бесплатная расчистка холмов под дорогу. Вы получаете глину",
    [],
    350,
  ),
  ...Object.fromEntries(
    Object.entries(CHAPTER_STUDIES).map(([id, u]) => [
      id, research(u.ref, u.level, u.name, u.detail, u.gold, (u.gems as readonly number[])[0], u.max),
    ]),
  ) as Record<ChapterStudy, ReturnType<typeof research>>,
  // Granted only by an external entitlement. Never offer it in the shop.
  dailySkips: research(
    336,
    5,
    "Пропуски",
    "+1 пропуск в ежедневном подарке",
    [],
    undefined,
    3,
  ),
};
export type Improvement = keyof typeof IMPROVEMENTS;
export const improvementIds = Object.keys(IMPROVEMENTS) as Improvement[];
export const emptyResearch = () =>
  Object.fromEntries(improvementIds.map((id) => [id, 0])) as Record<
    Improvement,
    number
  >;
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
  marsh: 16,
  rockSwamp: 21,
  smallRift: 21,
  largeRift: 46,
  moor: 25,
  settlement: 20,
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
  multiplier = 1,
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
  return Math.round((base * landFactors[kind] * multiplier) / 10);
}
