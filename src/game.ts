import { grove, heart } from "./town-scope.ts";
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
  forCrafts,
  isCraft,
  nextForest,
  productivity,
  townCost,
  unlockAt,
  emptyStock,
} from "./levels.ts";
export * from "./levels.ts";
import {
  ACTIVE_TICKS,
  ACTIVE_TAPS,
  GEM_LEVEL,
  GEM_STRENGTH_STEP,
} from "./gems.ts";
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
  isForestPlot,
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
export * from "./balance.ts";

export const coins = (gold: number): Resources => ({ gold, wood: 0, food: 0 });
export const RESOURCE_KEYS = ["gold", "wood", "food"] as const;
export function capacity(s: State, r: Resource) {
  if (r === "gold") return Number.MAX_SAFE_INTEGER;
  if (r === "food") return productivity(s.level).foodCapacity;
  const racks = s.improvements.racks * RACK_CAPACITY;
  if (s.level > 11) return productivity(s.level).woodCapacity + racks;
  if (s.level < WOOD_LEVEL) return 0;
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

// Spoilage rounds down before the harvest. From empty, a fractional yield
// oscillates around the first whole loss above it (e.g. 7.5 → about 160).
// This is a forecast for active play, never a limit for payments or saves.
export const foodReserve = (s: State, harvest: number) =>
  Math.round(Math.ceil(harvest) / foodDecay(s));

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
export const buildCost = (s: State, b: Buildable) => chapterPrice(s, COSTS[b]);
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
  if (
    !t.revealed ||
    t.building ||
    t.partOf !== undefined ||
    getTile(s, t.x, t.y) !== t
  )
    return [];
  let options: Buildable[] = [];
  if (isMountain(t)) options = ["quarry"];
  else if (t.terrain === "vein")
    options = isGemSite(t) ? ["gemMine"] : ["mine", "royalMine"];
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
export function buildError(
  s: State,
  t: Tile,
  b: Buildable,
  replace = false,
): string | null {
  if (s.level < UNLOCK[b]) return `Откроется на уровне ${UNLOCK[b]}.`;
  if (!t.revealed || getTile(s, t.x, t.y) !== t)
    return "Сначала исследуйте землю.";
  if (b === "road") {
    const error = roadSiteError(t);
    if (error) return error;
  }
  if (t.building && !(replace && b === "road" && canReplaceWithRoad(t)))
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
  if (isGoldMine(b) && (t.terrain !== "vein" || isGemSite(t)))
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
  const cost = buildCost(s, b);
  if (!canAfford(s, cost))
    return cost.gems ? PAYMENT_ERROR.decoration : PAYMENT_ERROR.build;
  return null;
}
export function build(
  s: State,
  t: Tile,
  b: Buildable,
  replace = false,
): string | null {
  const error = buildError(s, t, b, replace);
  if (error) return error;
  if (b === "road") {
    const blocked = prepareGround(s, [t]);
    if (blocked) return blocked;
  }
  pay(s, buildCost(s, b));
  delete t.fallow;
  delete t.tier;
  delete t.ruined;
  delete t.forestLevel;
  if (b === "forest") {
    t.terrain = "forest";
    t.planted = true;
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

export function stats(s: State) {
  const base = economy(s);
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

export function advance(s: State, seconds: number, offline = false): Resources {
  const gained = coins(0);
  if (!Number.isFinite(seconds) || seconds <= 0) return gained;
  const time = offline ? Math.min(seconds, offlineCap(s)) : seconds;
  const clock = offline ? "idleMs" : "tickMs";
  const elapsed = s[clock] + Math.round(time * 1000);
  if (!Number.isSafeInteger(elapsed)) return gained;
  const ticks = Math.floor(elapsed / (1000 * TICK_SECONDS));
  s[clock] = elapsed % (1000 * TICK_SECONDS);
  if (!ticks) return gained;
  if (!offline) s.gems.ticks = Math.min(ACTIVE_TICKS, s.gems.ticks + ticks);
  const { baseIncome, population, materialBase } = stats(s);
  const factor = offline ? offlineRate(s) : 1;
  // Never discard an old stockpile or confiscate wood after a mill is removed.
  const woodLimit = Math.max(s.resources.wood, capacity(s, "wood"));
  const decay = foodDecay(s);
  // Use the stock shown at the start of each cycle. Spoilage and harvest
  // change the next payment, including during offline catch-up. Only scan
  // the map once and batch the rest when the granary reaches equilibrium.
  const before = { ...s.resources };
  for (let i = 0; i < ticks; i++) {
    const stock = s.resources.food;
    const { percent } = foodSupply(s.level, population, stock);
    const income = suppliedIncome(baseIncome, percent);
    const next = Math.min(
      capacity(s, "food"),
      afterHarvest(stock, income.food * factor, decay),
    );
    const count = next === stock ? ticks - i : 1;
    for (const r of ["gold", "wood"] as const) {
      s.resources[r] = Math.min(
        r === "wood" ? woodLimit : Number.MAX_SAFE_INTEGER,
        roundStock(s.resources[r] + income[r] * factor * count),
      );
    }
    for (const m of MATERIALS) {
      if (!materialBase[m]) continue;
      const gain = adjustedRate(materialBase[m], percent) * factor * count;
      s.materials[m] = Math.min(
        Number.MAX_SAFE_INTEGER,
        roundStock(s.materials[m] + gain),
      );
    }
    s.resources.food = next;
    if (next === stock) break;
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
  return strength(s, rank) * factor * (trial?.burst ?? 1);
}

export function plotWork(t: Tile) {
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

export function exploration(s: State, t: Tile) {
  t = townCentre(s, t);
  const total = plotWork(t);
  const done = t.revealed ? total : (t.work ?? 0);
  const points = total - done;
  const power = landStrength(s, t);
  const left = Math.ceil(points / power);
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

export function reveal(s: State, t: Tile): string | null {
  const error = revealError(s, t);
  if (error) return error;
  t = townCentre(s, t);
  const { done, total, step, cost } = exploration(s, t);
  pay(s, cost);
  const work = done + step;
  if (work < total) {
    t.work = work;
    return null;
  }
  delete t.work;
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
    (s.powerTrial?.burst ?? 1)
  );
}
export function settlementTapGold(s: State, t: Tile, villages?: number) {
  const town = townCentre(s, t);
  const capital = town.building === "manor";
  return tapGold(s, capital ? s.level : (town.rank ?? 1), capital, villages);
}
export const villageStep = (s: State, power = strength(s)) =>
  power * (s.improvements.training ? 3 : 1) * (s.powerTrial?.burst ?? 1);
export function villageNeed(s: State, t: Tile) {
  const rank = townCentre(s, t).rank ?? 1;
  if (rank >= LEVEL_CAP) return 0;
  return Math.max(
    1,
    tuning.villageWork +
      (rank - 1) * tuning.villageWorkPerLevel -
      5 * s.improvements.guild,
  );
}
export function villageProgress(s: State, t: Tile) {
  t = townCentre(s, t);
  const total = villageNeed(s, t);
  const done = Math.min(total, t.taps ?? 0);
  return { total, done, left: Math.ceil((total - done) / villageStep(s)) };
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
        : gold > 1e4
          ? 100
          : 1;
  return { ...base, gold: Math.round(gold / step) * step };
}
export function villageCost(s: State, t: Tile): Price {
  const rank = townCentre(s, t).rank ?? 1;
  return rank >= LEVEL_CAP ? coins(0) : promotionPrice(s, townCost(rank));
}

export function tapSettlement(s: State, t: Tile): string | null {
  if (t.building !== "manor" && t.building !== "village")
    return "Выберите поселение.";
  const roads = network(s);
  if (getTile(s, t.x, t.y) !== t || !isConnected(s, t, roads))
    return "Сначала соедините деревню с поместьем.";
  t = townCentre(s, t);
  collectGold(s, settlementTapGold(s, t, connectedVillages(s, roads)));
  // The chronicle counts actual presses. Only village development uses power.
  s.settlementTaps++;
  s.gems.taps = Math.min(ACTIVE_TAPS, s.gems.taps + 1);
  const village = t.building === "village";
  const goal = village ? villageNeed(s, t) : FIRST_TASK_TAPS;
  if (!goal) return null;
  t.taps = Math.min(goal, (t.taps ?? 0) + (village ? villageStep(s) : 1));
  return null;
}
export function villageError(s: State, t: Tile): string | null {
  if (t.building !== "village" || !isConnected(s, t))
    return "Деревне нужна дорога.";
  t = townCentre(s, t);
  if ((t.rank ?? 1) >= LEVEL_CAP) return "Деревня достигла предела этой главы.";
  if ((t.rank ?? 1) >= s.level) return "Сначала повысьте уровень поместья.";
  if ((t.taps ?? 0) < villageNeed(s, t))
    return "Нажимайте на деревню, чтобы развить её.";
  if (!canAfford(s, villageCost(s, t))) return PAYMENT_ERROR.village;
  return null;
}
export function upgradeVillage(s: State, t: Tile): string | null {
  const error = villageError(s, t);
  if (error) return error;
  t = townCentre(s, t);
  pay(s, villageCost(s, t));
  t.rank = (t.rank ?? 1) + 1;
  t.taps = 0;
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
  if (s.level >= LEVEL_CAP) return;
  const ranks = Object.values(s.improvements).reduce(
    (a, b) => a + b,
    s.gems.rank,
  );
  switch (s.level) {
    case 1:
      return {
        title: "Казна поместья",
        description:
          "Нажмите на поместье 40 раз. Каждое нажатие приносит золото.",
        label: "Нажатия",
        current: getTile(s, 0, 0)!.taps ?? 0,
        target: FIRST_TASK_TAPS,
        unlock: "Дороги, малый лес и кошель",
      };
    case 2:
      return {
        title: "Земли за туманом",
        description:
          "Откройте 16 клеток или купите 6 улучшений. В счёт идут все открытые земли.",
        label: "Земли",
        current: s.explored,
        target: 16,
        alternate: { label: "Улучшения", current: ranks, target: 6 },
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
        description:
          "Доведите число открытых земель до 80. Для дальней разведки улучшайте силу.",
        label: "Земли",
        current: s.explored,
        target: 80,
        unlock: "Пшеничная ферма",
      };
    case 6:
      return {
        title: "Баронские земли",
        description:
          "Доведите пять поселений до 4-го уровня. Поместье входит в число пяти. Фермы дадут еду.",
        label: "Поселения ур. 4",
        current: info.villages4 + 1,
        target: 5,
      };
    case HEART_LEVEL:
      return {
        title: "Сердце долины",
        description:
          "Откройте все земли в радиусе четырёх клеток от поместья или купите 10 улучшений.",
        label: "Улучшения",
        current: ranks,
        target: 10,
        alternate: {
          label: "Радиус 4",
          current: heart(s).filter((t) => t.revealed).length,
          target: 41,
        },
        unlock: "Лесопилка и королевская шахта",
      };
    case 8:
      return {
        title: "Королевский замок",
        description:
          "Соедините и повысьте семь поселений до 5-го уровня. Столица тоже считается.",
        label: "Поселения ур. 5",
        current: info.villages5 + 1,
        target: 7,
        unlock: "Двуручная пила и горное дело",
      };
    case 9:
      return {
        title: "Земли короны",
        description:
          "Найдите и откройте десять поселений, включая столицу. Подключать их все дорогами не обязательно.",
        label: "Поселения",
        current: s.tiles.filter((t) => t.revealed && isTownCentre(t)).length,
        target: 10,
        unlock: "Гильдия и старшие мастера",
      };
    case GROVE_LEVEL:
      return {
        title: "Королевская роща",
        description:
          "Откройте или посадите 20 клеток леса в пределах 5 клеток от столицы, включая диагонали.",
        label: "Лес у столицы",
        current: grove(s).filter(isForestPlot).length,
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

const afterHarvest = (stock: number, harvest: number, decay: number) =>
  roundStock(stock - Math.floor(stock * decay) + harvest);

// Active harvests until an upgrade can be paid for, assuming no changes to
// the fields. The next tick spoils existing food before adding the harvest.
export function harvestsToStock(
  stock: number,
  harvest: number,
  target: number,
  decay: number = FOOD_DECAY,
) {
  let count = 0;
  while (stock < target) {
    const next = afterHarvest(stock, harvest, decay);
    if (next <= stock) return null;
    stock = next;
    count++;
  }
  return count;
}

// With integer spoilage, the last harvest before reaching the price must still be positive.
export const fieldsForStock = (food: number, decay: number = FOOD_DECAY) =>
  food > 0 ? Math.floor((food - 1) * decay) + 1 : 0;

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
export function upgrade(s: State): string | null {
  const error = upgradeError(s);
  if (error) return error;
  pay(s, upgradeCost(s));
  s.level++;
  return null;
}

export const manorArt = (s: State) => `manor${Math.min(9, s.level)}`;
