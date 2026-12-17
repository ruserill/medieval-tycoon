import { grove, heart, heartSize, isNaturePlot } from "./town-scope.ts";
import { gemYield } from "./realms.ts";
import {
  type Price,
  MATERIALS,
  MATERIAL_NAME,
  LEVEL_CAP,
  LEVEL_PRICES,
  CRAFTS,
  CRAFT_KEYS,
  FORESTS,
  type ForestLevel,
  forCrafts,
  isCraft,
  nextForest,
  productivity,
  townCost,
  unlockAt,
  emptyStock,
} from "./levels.ts";
export * from "./levels.ts";
import { MAX_ACTIVITY, GEM_LEVEL, GEM_STRENGTH_STEP } from "./gems.ts";
import {
  type Buildable,
  type Building,
  type Landmark,
  type Resource,
  type Resources,
  type Specialty,
  isLandmark,
  isDecoration,
  DECORATIONS,
  discoverSite,
  tileSlot,
  extendWorld,
  type State,
  type Tile,
  canDemolish,
  isGoldSite,
  isGoldMine,
  isRoyalMinePlot,
  isGemSite,
  surveySettlements,
  hasRoad,
  canReveal,
  distance,
  getTile,
  isConnected,
  isTownCentre,
  network,
  key,
  isMountain,
  area,
  isRoute,
  expandTown,
  townCentre,
  townCells,
} from "./world.ts";
import {
  HEART_LEVEL,
  GROVE_LEVEL,
  specialtyRadius,
  FLATTEN_GOLD,
  MOUNTAIN_LEVEL,
  CLAY_PER_HILL,
  WOOD_PER_FOREST,
  DISCOVERY_GOLD,
  FIRST_TASK_TAPS,
  villageTapTarget,
  MINE_INCOME,
  WINDMILL_RADIUS,
  ROYAL_MINE_INCOME,
  HOUSE,
  FOOD_DECAY,
  IMPROVEMENTS,
  type Improvement,
  gemPrice,
  PURSE_GAIN,
  RANK_TWO_POWER,
  FOOD_LEVEL,
  WOOD_LEVEL,
  MILL_CAPACITY,
  RACK_CAPACITY,
  landPointPrice,
  landWork,
  OFFLINE_CAP,
  OFFLINE_FACTOR,
  TEST_BALANCE as tuning,
  TICK_SECONDS,
} from "./balance.ts";

import {
  economy,
  marginal,
  productionTiles,
  type Producer,
  RESTORATION,
  SPECIALTIES,
  isWorkshop,
  workshopResource,
} from "./economy.ts";
export * from "./economy.ts";
export * from "./world.ts";
import {
  findBlock,
  findWork,
  isChest,
  isSalvage,
  chestLoot,
} from "./find-data.ts";
import {
  foodLoss,
  offlineCycles,
  spoilRate,
  spoilUnits,
  trimProtection,
} from "./food-cycles.ts";
import { merchantPower } from "./reward-data.ts";
import { onDiscovery, surveyFinds } from "./finds.ts";
export * from "./balance.ts";

export const coins = (gold: number): Resources => ({ gold, wood: 0, food: 0 });
export const RESOURCE_KEYS = ["gold", "wood", "food"] as const;
export function capacity(s: State, r: Resource, sawmills?: number) {
  if (r === "gold") return Number.MAX_SAFE_INTEGER;
  if (r === "food") return productivity(s.level).foodCapacity;
  const racks = s.improvements.racks * RACK_CAPACITY;
  if (s.level > 11) return productivity(s.level).woodCapacity + racks;
  if (s.level < WOOD_LEVEL) return 0;
  if (sawmills !== undefined) return racks + sawmills * MILL_CAPACITY;
  let space = racks;
  for (const t of s.tiles)
    if (t.revealed && t.building === "lumber") space += MILL_CAPACITY;
  return space;
}
export const offlineCap = (s: State) =>
  OFFLINE_CAP + s.improvements.lodging * 15 * 60;
export const offlineRate = (s: State) =>
  (OFFLINE_FACTOR * (100 + 20 * s.improvements.steward)) / 100;
export const foodDecay = (s: State) =>
  s.improvements.cellar ? 0.01 : FOOD_DECAY;

// Average equilibrium, not a storage limit. Losses below two are free.
export const foodReserve = (s: State, harvest: number) =>
  harvest > 0 ? Math.round(Math.max(1.5, harvest) / foodDecay(s)) : 0;

export const absence = (s: State, seconds: number) =>
  offlineCycles(seconds, offlineCap(s), offlineRate(s), TICK_SECONDS);

// Keep funding failures distinct from unavailable sites, locked research,
// storage limits and disconnected villages when presenting a quote.
export const PAYMENT_ERROR = {
  build: "Не хватает ресурсов для строительства.",
  decoration: "Не хватает гемов. Загляните в казну.",
  restoration: "Не хватает ресурсов для восстановления.",
  reveal: "Не хватает золота. Нажмите на поместье, чтобы пополнить казну.",
  village: "Накопите ресурсы для улучшения.",
  gold: "Мало золота",
  gems: "Мало гемов",
  forestGold: "Не хватает золота.",
  forestGems: "Не хватает гемов.",
  workshop: "Не хватает ресурсов.",
} as const;

export const canAfford = (s: State, cost: Price) =>
  s.gems.balance >= (cost.gems ?? 0) &&
  RESOURCE_KEYS.every((r) => s.resources[r] >= cost[r]) &&
  MATERIALS.every((m) => s.materials[m] >= (cost[m] ?? 0));
function pay(s: State, cost: Price) {
  if (cost.gems) s.gems.balance -= cost.gems;
  for (const r of RESOURCE_KEYS) s.resources[r] -= cost[r];
  trimProtection(s);
  for (const m of MATERIALS) s.materials[m] -= cost[m] ?? 0;
}
function collectGold(s: State, gold: number) {
  s.resources.gold = Math.min(capacity(s, "gold"), s.resources.gold + gold);
}

export const COSTS: Record<Buildable, Price> = {
  ...forCrafts((c) => c.price),
  well: { ...coins(0), gems: 2 },
  garden: { ...coins(0), gems: 1 },
  lantern: { ...coins(0), gems: 1 },
  road: coins(8),
  forest: coins(FORESTS[1].gold),
  tower: coins(2000),
  mine: coins(8000),
  royalMine: { ...coins(0), gems: 50 },
  gemMine: { ...coins(5000000), brick: 40000 },
  farm: coins(3000),
  lumber: coins(8000),
  house: coins(HOUSE.price),
};
export const UNLOCK: Record<Buildable, number> = {
  ...forCrafts((c) => c.unlock),
  well: GEM_LEVEL,
  garden: GEM_LEVEL,
  lantern: GEM_LEVEL,
  road: 2,
  forest: FORESTS[1].unlock,
  tower: 3,
  mine: 5,
  royalMine: 8,
  gemMine: 30,
  farm: FOOD_LEVEL,
  lumber: WOOD_LEVEL,
  house: 2,
};
// A price is quoted and charged through the same function. The early
// building set remains usable before the first sawmill opens.
function chapterPrice(s: State, price: Price): Price {
  return s.level < WOOD_LEVEL && price.wood ? { ...price, wood: 0 } : price;
}
const forestLevels = Object.keys(FORESTS).map(Number) as ForestLevel[];
export function plantableForests(s: State) {
  return forestLevels.filter((n) => FORESTS[n].unlock <= s.level);
}
export function buildCost(
  s: State,
  b: Buildable,
  planting: ForestLevel = 1,
): Price {
  if (b === "forest" && planting !== 1) {
    const { gold, gems } = FORESTS[planting];
    return gems ? { ...coins(gold), gems } : coins(gold);
  }
  return chapterPrice(s, COSTS[b]);
}
export function restorationCost(s: State, b: Landmark) {
  const { gold, wood } = RESTORATION[b];
  return chapterPrice(s, { gold, wood, food: 0 });
}
export function restorationError(s: State, b: Landmark) {
  if (s.level < FOOD_LEVEL && RESTORATION[b].income.food)
    return `Восстановление откроется на уровне ${FOOD_LEVEL} вместе с едой.`;
  return canAfford(s, restorationCost(s, b)) ? null : PAYMENT_ERROR.restoration;
}

export const BUILDINGS: Record<
  Building | "forest",
  { name: string; description: string }
> = {
  ...forCrafts((c, key) => ({
    name: c.name,
    description: `${key === "quarry" ? "Холм или гора" : "Свободный луг"} у дороги. На склад поступает товар «${MATERIAL_NAME[c.material]}».`,
  })),
  well: {
    name: "Колодец",
    description:
      "Деревянный колодец под навесом. Украшение для свободного луга.",
  },
  garden: {
    name: "Цветник",
    description: "Кусты роз и садовая изгородь. Украшение для свободного луга.",
  },
  lantern: {
    name: "Фонарь",
    description:
      "Тёплый свет у дороги или дома. Украшение для свободного луга.",
  },
  chapel: {
    name: "Часовня",
    description:
      "У дороги приносит 24 золота за 9 секунд. Священник ходит в ближайшее поселение.",
  },
  windmill: {
    name: "Ветряная мельница",
    description: `У дороги приносит 16 золота и 2 еды за 9 секунд. Удваивает урожай полей в радиусе ${WINDMILL_RADIUS} клеток.`,
  },
  manor: {
    name: "Поместье",
    description:
      "Нажимайте на поместье, чтобы собирать золото и развивать королевство.",
  },
  village: {
    name: "Деревня",
    description:
      "Соедините деревню с поместьем. Она даст 35 жителей и доход, а от неё можно будет вести дороги дальше.",
  },
  road: {
    name: "Грунтовая дорога",
    description:
      "Соединяет поселения и мастерские с поместьем по сторонам клеток.",
  },
  bridge: {
    name: "Деревянный мост",
    description:
      "Дорога над водой. Деревни и мастерские на другом берегу связаны с поместьем по настилу моста.",
  },
  forest: {
    name: FORESTS[1].name,
    description:
      "Растёт на лугу. Базовый доход — 1 золото за 9 секунд. Учитывается в задании на леса.",
  },
  tower: {
    name: "Дозорная башня",
    description:
      "На холме у дороги. Рассеивает дымку над руинами в радиусе четырёх клеток.",
  },
  royalMine: {
    name: "Королевская шахта",
    description: `На золотой жиле. ${ROYAL_MINE_INCOME} золота за ${TICK_SECONDS} секунд без дороги.`,
  },
  gemMine: {
    name: "Самоцветная шахта",
    description: "На самоцветной жиле у дороги. Раз в день можно забрать гемы.",
  },
  mine: {
    name: "Золотая шахта",
    description: `На золотой жиле у дороги. Базовый доход — ${MINE_INCOME} золота за ${TICK_SECONDS} секунд.`,
  },
  farm: {
    name: "Пшеничная ферма",
    description:
      "На лугу у дороги. Каждый свободный луг из восьми соседних клеток даёт 1 еду за 9 секунд.",
  },
  lumber: {
    name: "Лесопилка",
    description:
      "На лугу у дороги. За каждую соседнюю клетку леса даёт 1 древесину за 9 секунд и добавляет 500 мест на складе.",
  },
  house: {
    name: "Дом поселенца",
    description: `На лугу у дороги. +${HOUSE.residents} жителя и ${HOUSE.gold} золота за 9 сек. Ещё +${HOUSE.jobBonus}, если в пределах двух клеток работает ферма, лесопилка или золотая шахта.`,
  },
};
export function roadSiteError(t: Tile): string | null {
  if (t.find) return findBlock(t.find);
  if (isDecoration(t))
    return "Сначала уберите украшение через карточку. Гемы не возвращаются.";
  if (isGemSite(t)) return "Самоцветная жила защищена. Проведите дорогу рядом.";
  if (t.forestLevel && t.forestLevel >= 4)
    return "Этот лес улучшен за гемы. Для вырубки откройте его карточку.";
  if (t.building === "quarry")
    return "Каменоломня защищена. Проведите дорогу рядом.";
  if (isMountain(t))
    return `Гора закрывает путь. Сравнять её с землёй можно с ${MOUNTAIN_LEVEL}-го уровня через карточку.`;
  if (isCraft(t.building))
    return "Мастерскую можно снести только через карточку. Проведите дорогу рядом.";
  if (isGoldSite(t))
    return isGoldMine(t.building)
      ? "Шахта защищена. Подведите дорогу к соседней клетке."
      : "Золотая жила защищена. Проведите дорогу в обход.";
  if (isWorkshop(t)) {
    const name = t.building === "farm" ? "Ферму" : "Лесопилку";
    return `${name} можно снести только через карточку. Проведите дорогу рядом.`;
  }
  if (isLandmark(t))
    return "Старинная постройка защищена. Проведите дорогу в обход.";
  return null;
}

export const canReplaceWithRoad = (t: Tile) =>
  canDemolish(t) && !isRoute(t) && !roadSiteError(t);
// Show every unlocked use of this plot, even when the price or the road
// is still missing. buildError checks those conditions again on purchase.
export function sitePlans(s: State, t: Tile): Buildable[] {
  if (!t.revealed || t.partOf !== undefined || getTile(s, t.x, t.y) !== t)
    return [];
  if (t.building) return canPromoteMine(s, t) ? ["royalMine"] : [];
  if (t.find && t.find !== "abandoned") return [];
  let options: Buildable[] = [];
  if (isMountain(t)) options = ["quarry"];
  else if (t.terrain === "vein")
    options = isGemSite(t)
      ? ["gemMine"]
      : isRoyalMinePlot(s, t)
        ? ["mine", "royalMine"]
        : ["mine"];
  else if (t.terrain === "hill") {
    options = ["tower", "quarry"];
    if (!earthworksPlan(s, [t]).locked) options.push("road");
  } else if (t.terrain === "grass") {
    options = [
      "house",
      "farm",
      "lumber",
      "forest",
      "road",
      ...CRAFT_KEYS.filter((b) => b !== "quarry"),
      ...DECORATIONS,
    ];
  } else if (t.terrain === "forest" && !roadSiteError(t)) options = ["road"];
  return options.filter((b) => UNLOCK[b] <= s.level);
}
// This is a one-way change of mine type, independent of the legacy
// workshop tiers. The existing structure is never demolished or refunded.
function canPromoteMine(s: State, t: Tile) {
  return (
    t.building === "mine" &&
    t.partOf === undefined &&
    s.level >= UNLOCK.royalMine &&
    isRoyalMinePlot(s, t)
  );
}
export function buildError(
  s: State,
  t: Tile,
  b: Buildable,
  replace = false,
  planting: ForestLevel = 1,
): string | null {
  if (b === "forest" && !forestLevels.includes(planting))
    return "Неизвестный вид леса.";
  const unlock = b === "forest" ? FORESTS[planting].unlock : UNLOCK[b];
  if (s.level < unlock) return `Откроется на уровне ${unlock}.`;
  if (!t.revealed || getTile(s, t.x, t.y) !== t)
    return "Сначала исследуйте землю.";
  if (t.find && !(t.find === "abandoned" && isGoldMine(b)))
    return findBlock(t.find);
  if (b === "road") {
    const error = roadSiteError(t);
    if (error) return error;
  }
  if (
    t.building &&
    !(b === "royalMine" && canPromoteMine(s, t)) &&
    !(replace && b === "road" && canReplaceWithRoad(t))
  )
    return "На этой клетке уже есть постройка.";
  if (isMountain(t) && b !== "quarry") return roadSiteError(t);
  if (t.terrain === "water")
    return "Для моста выберите два берега в режиме дороги.";
  if (b === "road" && t.terrain === "hill") {
    const job = earthworksPlan(s, [t]);
    if (job.locked) return "Землекопы доступны с 5-го уровня.";
    if (job.hire) return "Для камней нужны землекопы.";
    if (s.resources.gold < COSTS.road.gold + job.price)
      return "Не хватает золота на расчистку холма и дорогу.";
  }
  if (b === "quarry" && t.terrain !== "hill" && !isMountain(t))
    return "Выберите холм или гору у дороги.";
  if (
    (b === "lumber" || b === "farm" || (isCraft(b) && b !== "quarry")) &&
    t.terrain !== "grass"
  )
    return "Выберите свободный луг.";
  if (
    (isCraft(b) ||
      ((b === "lumber" || b === "farm") && !s.improvements.homesteads)) &&
    !hasRoad(s, t)
  )
    return "Нужна дорога к поместью по стороне клетки. Диагональ не подходит.";
  if (b === "lumber" && !productionTiles(s, t, b).length)
    return "Выберите луг рядом с открытым лесом.";
  if (b === "tower" && t.terrain !== "hill") return "Поставьте башню на холме.";
  if (b === "gemMine" && !isGemSite(t)) return "Найдите самоцветную жилу.";
  if (
    (b === "royalMine" && !isRoyalMinePlot(s, t)) ||
    (isGoldMine(b) && (t.terrain !== "vein" || isGemSite(t)))
  )
    return "Найдите золотую жилу.";
  if (
    (b === "forest" || b === "house" || DECORATIONS.some((d) => d === b)) &&
    t.terrain !== "grass"
  )
    return "Выберите свободный луг.";
  if (b === "house") {
    const info = stats(s);
    if (!info.housing.free)
      return "Все места заняты. Подключите ещё одну деревню.";
    // Recheck at the moment of purchase. A harvest since the first tap
    // can change the food penalty even if the tile itself hasn't changed.
    const { delta, lostJobs } = housePreview(s, t, info);
    if (delta.gold < 0)
      return lostJobs
        ? "Дом лишит соседей работы и снизит доход. Выберите другой луг."
        : "Доход упадёт из-за нехватки еды. Пополните запас или смените луг.";
  }
  const cost = buildCost(s, b, planting);
  if (!canAfford(s, cost) && b === "forest")
    return cost.gems ? PAYMENT_ERROR.forestGems : PAYMENT_ERROR.forestGold;
  if (!canAfford(s, cost))
    return cost.gems ? PAYMENT_ERROR.decoration : PAYMENT_ERROR.build;
  return null;
}
export function build(
  s: State,
  t: Tile,
  b: Buildable,
  replace = false,
  planting: ForestLevel = 1,
): string | null {
  const error = buildError(s, t, b, replace, planting);
  if (error) return error;
  if (b === "road") {
    const blocked = prepareGround(s, [t]);
    if (blocked) return blocked;
  }
  pay(s, buildCost(s, b, planting));
  delete t.find;
  delete t.fallow;
  delete t.tier;
  delete t.ruined;
  delete t.forestLevel;
  if (b === "forest") {
    t.terrain = "forest";
    t.planted = true;
    if (planting !== 1) t.forestLevel = planting;
  } else {
    t.building = b;
    delete t.planted;
  }
  return null;
}

export function collectMine(s: State, t: Tile): string | null {
  if (getTile(s, t.x, t.y) !== t || t.building !== "gemMine" || !t.revealed)
    return "Сначала постройте самоцветную шахту.";
  if (!isConnected(s, t)) return "Шахте нужна дорога.";
  if (t.gemDay !== undefined && t.gemDay >= s.gems.day)
    return "Сегодня гемы уже собраны.";
  const amount = gemYield(t);
  if (!amount || !Number.isSafeInteger(s.gems.balance + amount))
    return "Сбор недоступен.";
  s.gems.balance += amount;
  t.gemDay = s.gems.day;
  return null;
}
export function forestOffer(s: State, t: Tile) {
  const next = nextForest(t);
  if (
    !next ||
    next.unlock > Math.max(s.level, LEVEL_CAP) ||
    getTile(s, t.x, t.y) !== t
  )
    return;
  const error =
    s.level < next.unlock
      ? `Откроется на уровне ${next.unlock}.`
      : s.resources.gold < next.gold
        ? PAYMENT_ERROR.forestGold
        : s.gems.balance < next.gems
          ? PAYMENT_ERROR.forestGems
          : null;
  return { ...next, error };
}
export function growForest(s: State, t: Tile): string | null {
  const o = forestOffer(s, t);
  if (!o || o.error) return o?.error ?? "Улучшение леса недоступно.";
  s.resources.gold -= o.gold;
  s.gems.balance -= o.gems;
  t.forestLevel = o.level;
  return null;
}

// The first farming level gives players time to sow their first fields.
// Use whole food units, just like the amount visible in the resource bar.
export function foodSupply(level: number, population: number, food: number) {
  const normal = Math.max(1, Math.ceil(population / tuning.residentsPerFood));
  const abundant = Math.ceil(normal * tuning.abundantRatio);
  const stock = Math.floor(food);
  let percent = 0;
  if (level > UNLOCK.farm && stock < normal) {
    percent = -Math.ceil((tuning.shortagePenalty * (normal - stock)) / normal);
  } else if (level >= UNLOCK.farm && stock > normal) {
    const extra = Math.min(abundant, stock) - normal;
    percent = Math.floor((tuning.surplusBonus * extra) / (abundant - normal));
  }
  return { normal, abundant, stock, percent };
}

// Keep fractional wood: a 10% bonus on two logs must still be worth 0.2.
export const adjustedRate = (base: number, percent: number) =>
  (base * (100 + percent)) / 100;

function suppliedIncome(base: Resources, percent: number): Resources {
  return {
    gold: adjustedRate(base.gold, percent),
    wood: adjustedRate(base.wood, percent),
    food: base.food,
  };
}

export function stats(s: State, base = economy(s)) {
  const supply = foodSupply(s.level, base.population, s.resources.food);
  const materialIncome = emptyStock();
  for (const m of MATERIALS)
    materialIncome[m] = adjustedRate(base.materialBase[m], supply.percent);
  return {
    ...base,
    materialIncome,
    supply,
    income: suppliedIncome(base.baseIncome, supply.percent),
  };
}
export function productionPreview(
  s: State,
  t: Tile,
  b: Producer,
  info = stats(s),
) {
  const p = marginal(s, t, b, info);
  return { ...p, wood: adjustedRate(p.wood, info.supply.percent) };
}

function previewChange(s: State, t: Tile, changes: Partial<Tile>) {
  const tiles = s.tiles.slice();
  const copy = { ...t, ...changes };
  tiles[tileSlot(s, t.x, t.y)] = copy;
  return { copy, after: stats({ ...s, tiles }) };
}
function incomeDelta(before: Resources, after: Resources) {
  return {
    gold: roundStock(after.gold - before.gold),
    wood: roundStock(after.wood - before.wood),
    food: roundStock(after.food - before.food),
  };
}
function forecast(s: State, t: Tile, changes: Partial<Tile>) {
  return incomeDelta(
    stats(s).income,
    previewChange(s, t, changes).after.income,
  );
}
// A sawmill can take a field, create jobs or connect an isolated road.
// Quote the change in the valley's totals, not the sum of all nearby trees.
export function lumberPlan(s: State, t: Tile, info = stats(s)) {
  const p = productionPreview(s, t, "lumber", info);
  const storage =
    capacity(s, "wood", info.sawmills + 1) - capacity(s, "wood", info.sawmills);
  const delta = p.connected && p.sources.length
    ? incomeDelta(
        info.income,
        previewChange(s, t, { building: "lumber", fallow: undefined }).after.income,
      )
    : undefined;
  return { ...p, storage, delta };
}
export function housePreview(s: State, t: Tile, info = stats(s)) {
  // Occupying the last field can close a workplace, including for families
  // already living nearby. Price the whole change at the current food stock.
  const { copy, after } =
    t.building === "house"
      ? { copy: t, after: info }
      : previewChange(s, t, { building: "house", fallow: undefined });
  const connected = after.housing.occupied.has(copy);
  const employed = after.housing.employed.has(copy);
  const base = connected ? HOUSE.gold + (employed ? HOUSE.jobBonus : 0) : 0;
  return {
    connected,
    employed,
    lostJobs:
      after.housing.employed.size - Number(employed && t.building !== "house") <
      info.housing.employed.size,
    workplaces: after.housing.workplaces,
    gold: adjustedRate(base, after.supply.percent),
    harvest: after.income.food,
    delta: incomeDelta(info.income, after.income),
  };
}
// Production keeps existing workshop tiers and their output but stops new purchases.
export const WORKSHOP_UPGRADES = !import.meta.env?.PROD;
export function workshopOffer(s: State, t: Tile) {
  if (!WORKSHOP_UPGRADES) return;
  if (!isWorkshop(t) || !t.revealed || getTile(s, t.x, t.y) !== t) return;
  const tier = t.tier ?? 1;
  if (tier >= 3) return;
  const next = tier + 1;
  const cost = chapterPrice(s, {
    gold: { farm: 2400, lumber: 1500, mine: 11000 }[t.building] * tier,
    wood: 20 * tier,
    food: 0,
  });
  const resource = workshopResource[t.building];
  const gain = forecast(s, t, { tier: next })[resource];
  return {
    cost,
    next,
    resource,
    gain,
    error: !isConnected(s, t)
      ? "Сначала восстановите дорогу."
      : !canAfford(s, cost)
        ? PAYMENT_ERROR.workshop
        : null,
  };
}
export function improveWorkshop(s: State, t: Tile) {
  const o = workshopOffer(s, t);
  if (!o || o.error) return o?.error ?? "Улучшение недоступно.";
  pay(s, o.cost);
  t.tier = o.next;
  return null;
}
export function specialtyOffer(s: State, t: Tile, role: Specialty) {
  if (
    t.building !== "village" ||
    getTile(s, t.x, t.y) !== t ||
    !Object.hasOwn(SPECIALTIES, role)
  )
    return;
  const village = townCentre(s, t);
  const cost = coins(village.specialty ? 500 : 0);
  const error = !isConnected(s, village)
    ? "Нужна дорога."
    : !specialtyRadius(village.rank)
      ? `Специализация с ${HEART_LEVEL}-го уровня деревни`
      : village.specialty === role
        ? "Выбрано"
        : !canAfford(s, cost)
          ? PAYMENT_ERROR.gold
          : null;
  return {
    cost,
    village,
    error,
    change: forecast(s, village, { specialty: role }),
  };
}
export function specialize(s: State, t: Tile, role: Specialty) {
  const o = specialtyOffer(s, t, role);
  if (!o || o.error) return o?.error ?? "Выберите деревню.";
  pay(s, o.cost);
  o.village.specialty = role;
  return null;
}
export function restoreLandmark(s: State, t: Tile) {
  if (!t.revealed || !t.ruined || !isLandmark(t) || getTile(s, t.x, t.y) !== t)
    return "Здесь нечего восстанавливать.";
  const error = restorationError(s, t.building);
  if (error) return error;
  pay(s, restorationCost(s, t.building));
  delete t.ruined;
  return null;
}

function harvest(s: State, amount: number, offline: boolean) {
  const stock = s.resources.food;
  s.resources.food = Math.min(
    capacity(s, "food"),
    roundStock(stock - foodLoss(s, offline) + amount),
  );
  s.harvests = ((s.harvests ?? 0) + 1) >>> 0;
  trimProtection(s);
}

export function advance(s: State, seconds: number, offline = false): Resources {
  const gained = coins(0);
  if (!Number.isFinite(seconds) || seconds <= 0) return gained;
  const period = 1000 * TICK_SECONDS;
  const idle = offline ? absence(s, seconds) : undefined;
  const elapsed = s.tickMs + Math.round((idle?.seconds ?? seconds) * 1000);
  if (!Number.isSafeInteger(elapsed)) return gained;
  const ticks = idle?.cycles ?? Math.floor(elapsed / period);
  const boosted = idle
    ? 0
    : Math.min(
        ticks,
        Math.floor((s.tickMs + (s.rewards?.incomeMs ?? 0)) / period),
      );
  if (s.rewards?.incomeMs)
    s.rewards.incomeMs = Math.max(
      0,
      s.rewards.incomeMs - Math.round(seconds * 1000),
    );
  if (!idle) s.tickMs = elapsed % period;
  if (!ticks) return gained;
  if (!idle) s.gems.ticks = Math.min(MAX_ACTIVITY.ticks, s.gems.ticks + ticks);
  const info = stats(s);
  const { baseIncome, population, materialBase, towns, sawmills } = info;
  for (const town of towns) {
    if (town.goldClicks === undefined) continue;
    const { max, refill } = goldReserve(s, town);
    town.goldClicks += ticks * refill;
    if (town.goldClicks >= max) delete town.goldClicks;
  }
  const before = { ...s.resources };
  const woodLimit = Math.max(before.wood, capacity(s, "wood", sawmills));
  if (idle) {
    // OFFLINE_FOOD.md: gold and materials are paid directly at the
    // starting rates. Food alone simulates rounded, full-value cycles.
    collectGold(s, Math.round(info.income.gold * idle.equivalent));
    s.resources.wood = Math.min(
      woodLimit,
      roundStock(before.wood + Math.round(info.income.wood * idle.equivalent)),
    );
    for (const m of MATERIALS)
      s.materials[m] = Math.min(
        Number.MAX_SAFE_INTEGER,
        s.materials[m] + Math.round(info.materialIncome[m] * idle.equivalent),
      );
    if (info.income.food > 0)
      for (let i = 0; i < idle.harvests; i++)
        harvest(s, info.income.food, true);
  } else {
    // Re-evaluate the food modifier at the start of each online cycle.
    // Equal stock on one random roll does not imply future equilibrium.
    for (let i = 0; i < ticks; i++) {
      const stock = s.resources.food;
      const { percent } = foodSupply(s.level, population, stock);
      const income = suppliedIncome(baseIncome, percent);
      const stable =
        !income.food && !spoilUnits(stock, 55, false, s.premiumFood);
      const count = stable ? ticks - i : 1;
      const payments = count + 2 * Math.max(0, Math.min(count, boosted - i));
      s.resources.gold = Math.min(
        Number.MAX_SAFE_INTEGER,
        roundStock(s.resources.gold + income.gold * payments),
      );
      s.resources.wood = Math.min(
        woodLimit,
        roundStock(s.resources.wood + income.wood * count),
      );
      for (const m of MATERIALS) {
        if (!materialBase[m]) continue;
        const gain = adjustedRate(materialBase[m], percent) * count;
        s.materials[m] = Math.min(
          Number.MAX_SAFE_INTEGER,
          roundStock(s.materials[m] + gain),
        );
      }
      if (stable) break;
      harvest(s, income.food, false);
    }
  }
  for (const r of RESOURCE_KEYS)
    gained[r] = roundStock(s.resources[r] - before[r]);
  return gained;
}

// Quarter units × one percentage point × the 10% offline share.
export const roundStock = (n: number) =>
  Math.abs(n) > Number.MAX_SAFE_INTEGER / 10000
    ? n
    : Math.round(n * 10000) / 10000;

// The manor unlocks research. Its level still increases the gold awarded
// for a settlement tap, but only purchased ranks add to base power.
export function strength(s: State, rank = s.improvements.strength) {
  const trial = s.powerTrial;
  const points =
    1 +
    rank +
    RANK_TWO_POWER * s.improvements.masterStrength +
    GEM_STRENGTH_STEP * (trial?.gems ?? s.gems.rank);
  return Math.round(points * (trial?.double ? 2 : 1) * (trial?.pass ? 1.5 : 1));
}

// Playtest rule: both terrain bonuses are active from the start. Only
// the disposable power demo can switch them off to compare tap counts.
export function usesCharge(s: State) {
  return !!s.chargeMode && !s.powerTrial && s.gems.charges > 0;
}

export const burstMultiplier = (s: State) =>
  s.powerTrial?.burst ?? (usesCharge(s) ? 5 : merchantPower(s));

function consumeCharge(s: State) {
  if (!usesCharge(s)) {
    if (!s.powerTrial && s.rewards?.clicks && --s.rewards.clicks === 0)
      s.rewards.power = 1;
    return;
  }
  s.gems.charges--;
  s.gems.chargesUsed = Math.min(
    Number.MAX_SAFE_INTEGER,
    s.gems.chargesUsed + 1,
  );
  if (!s.gems.charges) delete s.chargeMode;
}

export function landStrength(
  s: State,
  t: Tile,
  rank = s.improvements.strength,
) {
  const trial = s.powerTrial;
  const factor =
    t.terrain === "water" && trial?.river !== false
      ? 2
      : t.terrain === "hill" && !isMountain(t) && trial?.mountain !== false
        ? 4
        : 1;
  return strength(s, rank) * factor * burstMultiplier(s);
}

function terrainWork(t: Tile) {
  if (t.biome) {
    const type =
      t.building === "village"
        ? "settlement"
        : t.terrain === "water"
          ? t.biome === "river"
            ? "river"
            : "water"
          : t.biome === "sand" ||
              t.biome === "mountain" ||
              t.biome === "marsh" ||
              t.biome === "moor"
            ? t.biome
            : t.terrain;
    return landWork(distance(t), type, Math.max(Math.abs(t.x), Math.abs(t.y)));
  }
  // Old saves only had river water and ordinary hills.
  return landWork(
    distance(t),
    t.terrain === "water" ? "river" : t.terrain,
    Math.max(Math.abs(t.x), Math.abs(t.y)),
  );
}

export function plotWork(t: Tile) {
  if (t.find === "wreck-ship" || t.find === "wreck-boat")
    return landWork(
      distance(t),
      "water",
      Math.max(Math.abs(t.x), Math.abs(t.y)),
    );
  if (t.find === "rubble" || (isSalvage(t.find) && t.find.startsWith("ruin-")))
    return findWork(
      t.find,
      landWork(distance(t), "grass", Math.max(Math.abs(t.x), Math.abs(t.y))),
    );
  return terrainWork(t) * (isChest(t.find) ? 3 : 1);
}

export function exploration(s: State, t: Tile) {
  t = townCentre(s, t);
  const total = plotWork(t);
  const done = t.revealed ? total : (t.work ?? 0);
  const points = total - done;
  const power = landStrength(s, t);
  // A finite bonus can run out before the last step. Super clicks are
  // used first, then the merchant's boost, then the regular tap power.
  let left = Math.ceil(points / power);
  if (!s.powerTrial && left > 1 && (usesCharge(s) || s.rewards?.clicks)) {
    const regular = power / burstMultiplier(s);
    const supers = usesCharge(s) ? Math.min(left, s.gems.charges) : 0;
    const rest = Math.max(0, points - supers * 5 * regular);
    const boostedPower = regular * merchantPower(s);
    const boosted = Math.min(
      s.rewards?.clicks ?? 0,
      Math.ceil(rest / boostedPower),
    );
    left =
      supers +
      boosted +
      Math.ceil(Math.max(0, rest - boosted * boostedPower) / regular);
  }
  const step = Math.min(points, power);
  const price = landPointPrice(s.improvements.discount);
  const cost = coins(step * price);
  return { total, done, step, left, cost, remaining: points * price };
}
export const revealCost = (s: State, t: Tile) => exploration(s, t).cost;
export function revealError(s: State, t: Tile): string | null {
  if (getTile(s, t.x, t.y) !== t || !canReveal(s, t))
    return "Начните с земли у границы ваших владений.";
  if (!canAfford(s, revealCost(s, t))) return PAYMENT_ERROR.reveal;
  return null;
}
// A temporarily disconnected farm or mill still owns its surrounding plots.
export function productionLand(s: State) {
  const land = new Set<Tile>();
  for (const t of s.tiles) {
    if (t.building !== "farm" && t.building !== "lumber") continue;
    for (const plot of productionTiles(s, t, t.building)) land.add(plot);
  }
  return land;
}

export function reveal(
  s: State,
  t: Tile,
  report?: (result: NonNullable<ReturnType<typeof onDiscovery>>) => void,
): string | null {
  const error = revealError(s, t);
  if (error) return error;
  t = townCentre(s, t);
  const { done, total, step, cost } = exploration(s, t);
  pay(s, cost);
  consumeCharge(s);
  const work = done + step;
  if (work < total) {
    t.work = work;
    return null;
  }
  delete t.work;
  const opened = s.explored;
  const loot = isChest(t.find)
    ? chestLoot(s, t, t.find, stats(s).income.gold)
    : undefined;
  discoverSite(s, t);
  const cells = townCells(s, t);
  for (const cell of cells) {
    if (!cell.revealed) s.explored++;
    cell.revealed = true;
  }
  if (t.building === "village") {
    // Hidden legacy villages surrounded by open land can only expand once
    // discovered. Never cover that land with fog or pay the reward twice.
    if (cells.length === 1) expandTown(s, t, productionLand(s));
    collectGold(s, DISCOVERY_GOLD);
  }
  extendWorld(
    s,
    cells.length === 1 && t.building === "village" ? townCells(s, t) : cells,
  );
  surveySettlements(s, cells);
  surveyFinds(s, cells);
  const receipt = onDiscovery(s, t, s.explored - opened, loot);
  if (receipt) report?.(receipt);
  return null;
}

export function connectedVillages(s: State, roads = network(s)) {
  let count = 0;
  for (const t of s.tiles)
    if (
      t.revealed &&
      t.building === "village" &&
      isTownCentre(t) &&
      roads.has(key(t.x, t.y))
    )
      count++;
  return count;
}
// The main settlement counts toward both milestones. Its additional
// network bonus never affects the passive 9-second settlement income.
export function tapGold(
  s: State,
  level = s.level,
  capital = true,
  villages = connectedVillages(s),
) {
  const capitalRate = capital || !!s.improvements.uniformTax;
  const rank = capitalRate ? Math.max(level, s.level) : level;
  const networkBonus = (villages >= 1 ? 25 : 0) + (villages >= 2 ? 15 : 0);
  return (
    (tuning.tapGold +
      (rank - 1) * tuning.tapGoldPerLevel +
      PURSE_GAIN * s.improvements.purse +
      networkBonus +
      (capitalRate ? 5 * villages : 0)) *
    (1 + s.improvements.collector) *
    burstMultiplier(s)
  );
}
export const CLICK_REFILL_PERCENT = { manor: 30, village: 50 } as const;

export function goldReserve(s: State, t: Tile) {
  const town = townCentre(s, t);
  const capital = town.building === "manor";
  const level = capital ? s.level : (town.rank ?? 1);
  const max = capital ? Math.min(150, 45 + level) : Math.min(50, 10 + level);
  // Refill from capacity, not the missing balance. Round only once per
  // cycle so a background catch-up matches the same number of live ticks.
  const percent = CLICK_REFILL_PERCENT[capital ? "manor" : "village"];
  const refill = Math.round((max * percent) / 100);
  return { max, refill, available: town.goldClicks ?? max };
}

export function settlementTapGold(s: State, t: Tile, villages?: number) {
  const town = townCentre(s, t);
  if (town.goldClicks === 0) return 0;
  const capital = town.building === "manor";
  return tapGold(s, capital ? s.level : (town.rank ?? 1), capital, villages);
}
// Physical taps, task points and gold-paying units are different counters.
// The land tool's strength is never a multiplier on settlement progress.
export const villageStep = (s: State, t?: Tile) =>
  (s.improvements.training ? 3 : 1) *
  (t && townCentre(s, t).goldClicks === 0 ? 0 : burstMultiplier(s));
export function villageNeed(s: State, t: Tile) {
  const town = townCentre(s, t);
  const rank = town.rank ?? 1;
  if (rank >= LEVEL_CAP) return 0;
  const target = villageTapTarget(rank, town.x);
  return target ? Math.max(1, target - 5 * s.improvements.guild) : 0;
}
export function villageProgress(s: State, t: Tile) {
  t = townCentre(s, t);
  const total = villageNeed(s, t);
  const done = Math.min(total, t.taps ?? 0);
  // Only paid presses count. Future presses may require a refill first,
  // but a final super tap still yields its full multiplier on a partial bar.
  const units = Math.ceil((total - done) / (s.improvements.training ? 3 : 1));
  const first = s.powerTrial?.burst ?? (usesCharge(s) ? 5 : 1);
  const charged =
    first === 1
      ? 0
      : Math.min(
          Math.ceil(units / first),
          s.powerTrial ? Infinity : s.gems.charges,
        );
  const after = Math.max(0, units - charged * first);
  const multi = merchantPower(s);
  const boosts = s.powerTrial
    ? 0
    : Math.min(Math.ceil(after / multi), s.rewards?.clicks ?? 0);
  return {
    total,
    done,
    left: charged + boosts + Math.max(0, after - boosts * multi),
  };
}
function promotionPrice(s: State, base: Price) {
  const pct = 100 - s.improvements.townDiscount;
  if (pct === 100) return base;
  const gold = Math.round((base.gold * pct) / 100);
  const step =
    gold > 1e6
      ? 10 ** (Math.floor(Math.log10(gold)) - 1)
      : gold > 1e5
        ? 1000
        : 1;
  return { ...base, gold: Math.round(gold / step) * step };
}
export function villageCost(s: State, t: Tile): Price {
  const rank = townCentre(s, t).rank ?? 1;
  return rank >= LEVEL_CAP ? coins(0) : promotionPrice(s, townCost(rank));
}

export function recordedPresses(t: Tile) {
  // A legacy village meter stores boosted points, not a physical count.
  return t.presses ?? (t.building === "manor" ? (t.taps ?? 0) : 0);
}

export function tapSettlement(
  s: State,
  t: Tile,
  report?: Pick<ReturnType<typeof stats>, "roads" | "villages">,
): string | null {
  if (t.building !== "manor" && t.building !== "village")
    return "Выберите поселение.";
  const roads = report?.roads ?? network(s);
  if (getTile(s, t.x, t.y) !== t || !isConnected(s, t, roads))
    return "Сначала соедините деревню с поместьем.";
  t = townCentre(s, t);
  const { available } = goldReserve(s, t);
  // An exhausted settlement can still be selected. No wallet, task,
  // lifetime or daily counter changes until a press actually yields gold.
  if (!available) return null;
  const step = villageStep(s, t);
  collectGold(
    s,
    settlementTapGold(s, t, report?.villages ?? connectedVillages(s, roads)),
  );
  t.goldClicks = Math.max(0, available - burstMultiplier(s));
  s.gems.taps = Math.min(MAX_ACTIVITY.taps, s.gems.taps + step);
  consumeCharge(s);
  // A task is a threshold against lifetime progress, never a new wallet.
  // Freeze bonuses at the time of each press. Neither a promotion nor
  // a day change spends points. One physical press still counts once.
  const limit = Number.MAX_SAFE_INTEGER;
  s.settlementTaps = Math.min(limit, s.settlementTaps + 1);
  t.presses = Math.min(limit, recordedPresses(t) + 1);
  t.taps = Math.min(limit, (t.taps ?? 0) + step);
  return null;
}
export function villageError(
  s: State,
  t: Tile,
  info = stats(s),
): string | null {
  if (
    getTile(s, t.x, t.y) !== t ||
    t.building !== "village" ||
    !isConnected(s, t, info.roads)
  )
    return "Деревне нужна дорога.";
  t = townCentre(s, t);
  if ((t.rank ?? 1) >= LEVEL_CAP) return "Деревня достигла предела этой главы.";
  if ((t.rank ?? 1) >= Math.max(3, s.level))
    return "Сначала повысьте уровень поместья.";
  const goal = villageGoal(s, t, info);
  if (goal && !goalMet(goal)) return goal.description;
  if (!canAfford(s, villageCost(s, t))) return PAYMENT_ERROR.village;
  return null;
}
export function upgradeVillage(s: State, t: Tile): string | null {
  const error = villageError(s, t);
  if (error) return error;
  t = townCentre(s, t);
  pay(s, villageCost(s, t));
  t.rank = (t.rank ?? 1) + 1;
  delete t.goldClicks;
  return null;
}
export type Currency = "gold" | "gems";
export function improvementOffer(s: State, id: Improvement) {
  const data = IMPROVEMENTS[id];
  const rank = Math.min(s.improvements[id], data.max - 1);
  return {
    ...data,
    level: data.level,
    price: data.gold[rank] ?? 0,
    gemPrice: data.gems ? gemPrice(data.gems, rank) : 0,
  };
}
export function researchLock(s: State, id: Improvement) {
  const data = improvementOffer(s, id);
  if (s.improvements[id] >= data.max) return "Изучено";
  if (s.level < data.level) return `С уровня ${data.level}`;
  if (id === "dailySkips") return "Нет в продаже";
  if (id === "masterStrength" && !s.improvements.strength)
    return "Сначала изучите артель";
  return null;
}
export function improvementError(
  s: State,
  id: Improvement,
  payWith: Currency = "gold",
): string | null {
  const lock = researchLock(s, id);
  if (lock) return lock;
  const data = improvementOffer(s, id);
  if (payWith === "gems") {
    if (!data.gemPrice || s.powerTrial) return "Оплата гемами недоступна";
    return s.gems.balance < data.gemPrice ? PAYMENT_ERROR.gems : null;
  }
  if (payWith !== "gold" || !data.price) return "Оплата золотом недоступна";
  return s.resources.gold < data.price ? PAYMENT_ERROR.gold : null;
}

export function buyImprovement(
  s: State,
  id: Improvement,
  payWith: Currency = "gold",
): string | null {
  if (!Object.hasOwn(IMPROVEMENTS, id)) return "Улучшение недоступно.";
  const error = improvementError(s, id, payWith);
  if (error) return error;
  const offer = improvementOffer(s, id);
  if (payWith === "gems") s.gems.balance -= offer.gemPrice;
  else s.resources.gold -= offer.price;
  s.improvements[id]++;
  return null;
}

export function canClear(t: Tile) {
  return (
    t.revealed &&
    !t.building &&
    (t.terrain === "forest" || t.terrain === "hill" || isMountain(t))
  );
}

export const MOUNTAIN_COST: Price = { ...coins(400000), resin: 30000 };
// One permanent crew, plus a separate charge for each hill. Road grading
// applies only to paving. It cannot remove mountains or unlock manual work.
export function earthworksPlan(
  s: State,
  sites: readonly Tile[],
  clearing = false,
) {
  const forests = sites.filter((t) => t.terrain === "forest").length;
  const hills = sites.filter(
    (t) => t.terrain === "hill" && !isMountain(t),
  ).length;
  const mountains = sites.filter(isMountain).length;
  const paid = hills && (clearing || !s.improvements.grading);
  const hire =
    paid && !s.improvements.earthworks ? IMPROVEMENTS.earthworks.price : 0;
  const fee = paid ? hills * FLATTEN_GOLD : 0;
  const price = hire + fee + mountains * MOUNTAIN_COST.gold;
  const cost: Price = mountains ? { ...MOUNTAIN_COST } : coins(price);
  const locked =
    mountains > 0
      ? !clearing || s.level < MOUNTAIN_LEVEL
      : hire > 0 && s.level < IMPROVEMENTS.earthworks.level;
  return {
    hills,
    mountains,
    price,
    hire,
    fee,
    cost,
    locked,
    forests,
    wood: forests * WOOD_PER_FOREST,
    clay: hills * CLAY_PER_HILL,
  };
}

// Call only after validating the entire route (including its construction cost)
// or the individual clearance. A declined hire leaves all plots untouched.
export function prepareGround(
  s: State,
  sites: readonly Tile[],
  hire = false,
  clearing = false,
): string | null {
  // Validate the entire batch before charging for the crew or touching land.
  for (const t of sites) {
    const error = roadSiteError(t);
    if (error && !(clearing && canClear(t))) return error;
  }
  const job = earthworksPlan(s, sites, clearing);
  if (job.mountains && (!clearing || sites.length !== 1))
    return "Гору можно убрать только через карточку.";
  if (job.locked)
    return job.mountains
      ? "Гору можно убрать с 35-го уровня."
      : "Землекопы доступны с 5-го уровня.";
  if (job.hire && !hire) return "Для камней нужны землекопы.";
  if (!canAfford(s, job.cost))
    return job.mountains
      ? "Не хватает золота или смолы."
      : "Мало золота на расчистку.";
  pay(s, job.cost);
  if (job.hire) s.improvements.earthworks = 1;
  for (const t of sites) {
    if (t.terrain !== "water") t.terrain = "grass";
    delete t.planted;
    delete t.forestLevel;
    delete t.fallow;
  }
  // One-off rewards, like gifts, survive even without a working mill.
  if (job.wood) s.resources.wood = roundStock(s.resources.wood + job.wood);
  s.clay += job.clay;
  return null;
}

// Inspecting a proposed change must not mutate the map or buy an improvement.
export function clearancePlan(s: State, t: Tile) {
  if (!canClear(t) || getTile(s, t.x, t.y) !== t) return;
  return {
    ...earthworksPlan(s, [t], true),
    income: forecast(s, t, { terrain: "grass", planted: undefined }),
  };
}

export function clearTerrain(s: State, t: Tile, hire = false): string | null {
  if (!canClear(t) || getTile(s, t.x, t.y) !== t)
    return "Можно расчистить только открытый лес или камни без построек.";
  return prepareGround(s, [t], hire, true);
}

export interface Goal {
  title: string;
  description: string;
  label: string;
  current: number;
  target: number;
  alternate?: { label: string; current: number; target: number };
  unlock?: string;
  suppliesOnly?: true;
}

export function levelGoal(s: State, info = stats(s)): Goal | undefined {
  return settlementGoal(s, info, s.level);
}

// Villages share the chapter milestones. Local tasks use the village hub,
// independently of the wider 2×2 occupation zone and the capital's rank.
export function villageGoal(
  s: State,
  t: Tile,
  info = stats(s),
): Goal | undefined {
  const town = townCentre(s, t);
  const rank = town.rank ?? 1;
  if (town.building !== "village" || rank >= LEVEL_CAP || rank > GROVE_LEVEL)
    return;
  const target = villageNeed(s, town);
  if (target)
    return {
      title: "Всем миром",
      description: "Нажимайте на деревню, чтобы развить её.",
      label: "Развитие",
      current: town.taps ?? 0,
      target,
    };
  const shared = settlementGoal(s, info, rank, town);
  if (shared) delete shared.unlock;
  return shared;
}

function settlementGoal(
  s: State,
  info: ReturnType<typeof stats>,
  rank: number,
  village?: Tile,
): Goal | undefined {
  if (rank >= LEVEL_CAP) return;
  const ranks = Object.values(s.improvements).reduce(
    (a, b) => a + b,
    s.gems.rank,
  );
  switch (rank) {
    case 1:
      if (village)
        return {
          title: "Первое поселение",
          description: "Откройте одно поселение хотя бы первого уровня.",
          label: "Поселения",
          current: info.towns.length,
          target: 1,
        };
      return {
        title: "Казна поместья",
        description: "Нажмите на поместье 40 раз. Первое повышение бесплатно.",
        label: "Нажатия",
        current: recordedPresses(getTile(s, 0, 0)!),
        target: FIRST_TASK_TAPS,
        unlock: "Дороги, малый лес и кошель",
      };
    case 2:
      if (village)
        return {
          title: "Первые открытия",
          description:
            "Купите суммарно 6 уровней улучшений. Повторные уровни тоже учитываются.",
          label: "Уровни улучшений",
          current: ranks,
          target: 6,
        };
      return {
        title: "Земли за туманом",
        description: "Откройте 16 клеток. В счёт идут все открытые земли.",
        label: "Земли",
        current: s.explored,
        target: 16,
        unlock: "Дозорная башня и подарок дня",
      };
    case 3:
      return {
        title: "Торговый тракт",
        description:
          "Соедините дорогами три поселения, включая поместье. Соседи дадут новых жителей и золото.",
        label: "Поселения",
        current: info.villages + 1,
        target: 3,
        unlock: "Землемеры, зоркий глаз и самоцветная кирка",
      };
    case 4:
      return {
        title: "Зелёный пояс",
        description:
          "Откройте или посадите 25 клеток леса в любой части королевства. Густота леса роли не играет.",
        label: "Клетки леса",
        current: info.forests,
        target: 25,
        unlock: "Шахта и землекопы",
      };
    case 5:
      return {
        title: "Широкие владения",
        description: `Доведите число открытых земель до ${village ? 80 : 60}. Для дальней разведки улучшайте силу.`,
        label: "Земли",
        current: s.explored,
        target: village ? 80 : 60,
        unlock: "Пшеничная ферма",
      };
    case 6:
      return {
        title: "Баронские земли",
        description:
          "Доведите пять поселений до 4-го уровня. Поместье входит в число пяти. Фермы дадут еду.",
        label: "Поселения ур. 4",
        current: info.towns.filter(
          (t) => (t.building === "manor" ? s.level : (t.rank ?? 1)) >= 4,
        ).length,
        target: 5,
      };
    case HEART_LEVEL:
      return village
        ? {
            title: "Сердце долины",
            description:
              "Откройте все клетки в радиусе 4 от деревни, включая диагонали.",
            label: "Земли вокруг деревни",
            current: heart(s, village).filter((t) => t.revealed).length,
            target: heartSize(village),
          }
        : {
            title: "Сердце долины",
            description:
              "Купите суммарно 10 уровней улучшений. Повторные уровни тоже учитываются.",
            label: "Уровни улучшений",
            current: ranks,
            target: 10,
            unlock: "Лесопилка и королевская шахта",
          };
    case 8:
      return {
        title: "Королевский замок",
        description:
          "Повысьте семь поселений до 5-го уровня. Столица тоже считается.",
        label: "Поселения ур. 5",
        current: info.towns.filter(
          (t) => (t.building === "manor" ? s.level : (t.rank ?? 1)) >= 5,
        ).length,
        target: 7,
        unlock: "Двуручная пила и горное дело",
      };
    case 9:
      return {
        title: "Земли короны",
        description:
          "Найдите и откройте десять поселений, включая столицу. Подключать их все дорогами не обязательно.",
        label: "Поселения",
        current: info.towns.length,
        target: 10,
        unlock: "Гильдия и старшие мастера",
      };
    case GROVE_LEVEL:
      return {
        title: "Королевская роща",
        description: `Откройте 20 клеток леса или воды в радиусе 5 от ${village ? "деревни" : "столицы"}, включая диагонали. Посадки тоже считаются.`,
        label: village ? "Природа у деревни" : "Природа у столицы",
        current: grove(s, village).filter(isNaturePlot).length,
        target: 20,
        unlock: "Густой лес и ледник",
      };
    default: {
      const price = upgradeCost(s);
      const needed = [...RESOURCE_KEYS, ...MATERIALS].filter(
        (key) => (price[key] ?? 0) > 0,
      );
      const current = needed.filter(
        (key) =>
          (key in s.resources
            ? s.resources[key as Resource]
            : s.materials[key as keyof State["materials"]]) >= price[key]!,
      ).length;
      return {
        title: `Уровень ${s.level + 1}`,
        description: `Соберите припасы для перехода на уровень ${s.level + 1}.`,
        label: "Припасы",
        current,
        target: needed.length,
        suppliesOnly: true,
        unlock: unlockAt(s.level + 1),
      };
    }
  }
}

// Forecast the same future draws as the simulation when a saved valley
// is available. One unlucky cycle with no gain is not a permanent wall.
export function harvestsToStock(
  stock: number,
  harvest: number,
  target: number,
  decay: number = FOOD_DECAY,
  s?: State,
) {
  if (stock >= target) return 0;
  if (harvest <= 0) return null;
  let protectedStock = s?.premiumFood ?? 0;
  const variable = !!s && !s.improvements.cellar;
  // Even the best roll cannot cover this price. Clip the long tail of
  // near-equilibrium estimates so they don't slow down the inspector.
  if (
    stock > protectedStock &&
    harvest <= spoilUnits(Math.max(0, target - 1), variable ? 45 : decay * 1000)
  )
    return null;
  for (let n = 0; n < 600; n++) {
    const loss = spoilUnits(
      stock,
      s ? spoilRate(s, n) : decay * 1000,
      false,
      protectedStock,
    );
    const next = roundStock(stock - loss + harvest);
    if (next >= target) return n + 1;
    if (!variable && next <= stock) return null;
    stock = next;
    protectedStock = Math.min(protectedStock, stock);
  }
  return null;
}

// A planning estimate at the average loss. With the icehouse, the
// fraction is fixed, so the very last harvest has to exceed rounded loss.
export const fieldsForStock = (food: number, decay: number = FOOD_DECAY) =>
  food <= 0
    ? 0
    : decay === 0.01
      ? spoilUnits(food - 1, 10) + 1
      : Math.ceil(food * decay);

export function goalMet(goal: Goal) {
  return (
    goal.current >= goal.target ||
    !!(goal.alternate && goal.alternate.current >= goal.alternate.target)
  );
}
export const upgradeCost = (s: State): Price =>
  s.level >= LEVEL_CAP
    ? coins(0)
    : promotionPrice(s, LEVEL_PRICES[s.level - 1]);
export function upgradeError(s: State): string | null {
  const goal = levelGoal(s);
  if (!goal) return "В этой главе замок уже достиг высшего уровня.";
  if (!goal.suppliesOnly && !goalMet(goal))
    return "Завершите задание летописи.";
  if (!canAfford(s, upgradeCost(s)))
    return "Накопите ресурсы для следующего уровня.";
  return null;
}
export function upgrade(s: State, now = s.lastSaved): string | null {
  const error = upgradeError(s);
  if (error) return error;
  pay(s, upgradeCost(s));
  s.level++;
  delete getTile(s, 0, 0)!.goldClicks;
  if (s.level === 10) s.gems.shop.levelTenAt ??= now;
  return null;
}
