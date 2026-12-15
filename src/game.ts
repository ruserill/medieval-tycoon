import {
  type Buildable,
  type Building,
  type Resource,
  type Resources,
  type State,
  type Tile,
  area,
  hasRoad,
  canReveal,
  distance,
  getTile,
  isConnected,
  network,
} from "./world.ts";
import {
  DISCOVERY_GOLD,
  FARM_RADIUS,
  FIRST_TASK_TAPS,
  FOOD_DECAY,
  IMPROVEMENTS,
  type Improvement,
  landPrice,
  landWork,
  MINE_INCOME,
  OFFLINE_CAP,
  OFFLINE_FACTOR,
  TEST_BALANCE as tuning,
  TICK_SECONDS,
  VILLAGE_POPULATION,
} from "./balance.ts";

export * from "./world.ts";
export * from "./balance.ts";

export const coins = (gold: number): Resources => ({ gold, wood: 0, food: 0 });
export const RESOURCE_KEYS = ["gold", "wood", "food"] as const;
export const capacity = (s: State, r: Resource) =>
  r === "gold" ? Number.MAX_SAFE_INTEGER : tuning.storagePerLevel * s.level;
export const canAfford = (s: State, cost: Resources) =>
  RESOURCE_KEYS.every((r) => s.resources[r] >= cost[r]);
function pay(s: State, cost: Resources) {
  for (const r of RESOURCE_KEYS) s.resources[r] -= cost[r];
}
function collectGold(s: State, gold: number) {
  s.resources.gold = Math.min(capacity(s, "gold"), s.resources.gold + gold);
}

export const COSTS: Record<Buildable, Resources> = {
  road: coins(8),
  forest: coins(700),
  tower: coins(2000),
  mine: coins(8000),
  farm: coins(3000),
  lumber: { gold: 80, wood: 25, food: 0 },
  house: { gold: 50, wood: 20, food: 0 },
};
export const UNLOCK: Record<Buildable, number> = {
  road: 2,
  forest: 2,
  tower: 3,
  mine: 5,
  farm: 6,
  lumber: 9,
  house: 2,
};
export const BUILDINGS: Record<
  Building | "forest",
  { name: string; description: string }
> = {
  manor: {
    name: "Поместье",
    description:
      "Нажимайте на поместье, чтобы собирать золото и развивать королевство.",
  },
  village: {
    name: "Деревня",
    description:
      "Проведите дорогу от поместья до соседней клетки. Деревня даст 35 жителей и доход.",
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
    name: "Малый лес",
    description:
      "Растёт на лугу. Приносит 1 золото каждые 9 секунд и учитывается в задании на леса.",
  },
  tower: {
    name: "Дозорная башня",
    description:
      "На холме у дороги. Показывает земли и деревни в радиусе четырёх клеток.",
  },
  mine: {
    name: "Золотая шахта",
    description:
      "На золотой жиле у дороги. Приносит 165 золота каждые 9 секунд.",
  },
  farm: {
    name: "Пшеничная ферма",
    description:
      "На лугу у дороги. Каждый свободный луг из восьми соседних клеток даёт 1 еду за 9 секунд.",
  },
  lumber: {
    name: "Лесопилка",
    description: `На лугу у дороги. Каждый лес в восьми соседних клетках даёт ${tuning.woodPerForest} древесины за 9 секунд.`,
  },
  house: {
    name: "Дом поселенца",
    description: "На лугу у дороги. Даёт 8 жителей и 9 золота каждые 9 секунд.",
  },
};
export const canReplaceWithRoad = (t: Tile) =>
  t.revealed &&
  !!t.building &&
  !["manor", "village", "road", "bridge"].includes(t.building);
export function buildError(
  s: State,
  t: Tile,
  b: Buildable,
  replace = false,
): string | null {
  if (s.level < UNLOCK[b]) return `Откроется на уровне ${UNLOCK[b]}.`;
  if (!t.revealed) return "Сначала исследуйте землю.";
  if (t.building && !(replace && b === "road" && canReplaceWithRoad(t)))
    return "На этой клетке уже есть постройка.";
  if (t.terrain === "water")
    return "Для моста выберите два берега в режиме дороги.";
  if ((b === "lumber" || b === "farm") && t.terrain !== "grass")
    return "Выберите свободный луг.";
  if ((b === "lumber" || b === "farm") && !hasRoad(s, t))
    return "Нужна дорога к поместью по стороне клетки. Диагональ не подходит.";
  if (b === "lumber" && !productionTiles(s, t, b).length)
    return "Выберите луг рядом с открытым лесом.";
  if (b === "tower" && t.terrain !== "hill") return "Поставьте башню на холме.";
  if (b === "mine" && t.terrain !== "vein") return "Найдите золотую жилу.";
  if ((b === "forest" || b === "house") && t.terrain !== "grass")
    return "Выберите свободный луг.";
  if (!canAfford(s, COSTS[b])) return "Не хватает ресурсов для строительства.";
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
  pay(s, COSTS[b]);
  if (b === "forest") {
    t.terrain = "forest";
    t.planted = true;
  } else {
    t.building = b;
    if (b === "road") t.terrain = "grass";
    delete t.planted;
  }
  return null;
}

export type Producer = "farm" | "lumber";
export function productionTiles(s: State, center: Tile, building: Producer) {
  const terrain = building === "farm" ? "grass" : "forest";
  return area(s, center, FARM_RADIUS).filter(
    (t) => t !== center && t.revealed && !t.building && t.terrain === terrain,
  );
}

// Each plot is worked just once even when several producers are in reach.
export function stats(s: State) {
  const roads = network(s);
  const fields = new Set<Tile>();
  const timber = new Set<Tile>();
  const income = { gold: 0, wood: tuning.baseWood, food: 0 };
  let settlementGold = tuning.baseGold;
  let population = tuning.population;
  let villages = 0,
    forests = 0,
    villages4 = 0,
    villages5 = 0;
  for (const t of s.tiles) {
    if (!t.revealed) continue;
    if (t.terrain === "forest" && !t.building) forests++;
    if (t.planted) income.gold++;
    if (!t.building || !isConnected(s, t, roads)) continue;
    switch (t.building) {
      case "village": {
        const rank = t.rank ?? 1;
        villages++;
        if (rank >= 4) villages4++;
        if (rank >= 5) villages5++;
        population += VILLAGE_POPULATION;
        settlementGold +=
          tuning.villageGold + (rank - 1) * tuning.villageRankGold;
        break;
      }
      case "house":
        population += 8;
        income.gold += 9;
        break;
      case "mine":
        income.gold += MINE_INCOME;
        break;
      case "lumber":
      case "farm": {
        const plots = t.building === "farm" ? fields : timber;
        for (const source of productionTiles(s, t, t.building))
          plots.add(source);
        break;
      }
    }
  }
  income.gold += Math.round(
    settlementGold * (1 + 0.03 * s.improvements.ledger),
  );
  income.food = fields.size;
  income.wood += timber.size * tuning.woodPerForest;
  return {
    income,
    population,
    villages,
    villages4,
    villages5,
    forests,
    fields,
    timber,
    roads,
  };
}

// Preview the marginal harvest, accounting for fields already served and for
// the meadow consumed when a new building replaces a wheat field.
export function productionPreview(
  s: State,
  t: Tile,
  b: Producer,
  info = stats(s),
) {
  const sources = productionTiles(s, t, b);
  const overlap = new Set<Tile>();
  for (const n of area(s, t, 2 * FARM_RADIUS)) {
    if (n === t || n.building !== b || !hasRoad(s, n, info.roads)) continue;
    for (const source of productionTiles(s, n, b)) overlap.add(source);
  }
  const fresh = sources.filter((f) => !overlap.has(f));
  const connected = hasRoad(s, t, info.roads);
  return {
    sources,
    fresh,
    connected,
    food: (b === "farm" ? fresh.length : 0) - (info.fields.has(t) ? 1 : 0),
    wood: b === "lumber" ? fresh.length * tuning.woodPerForest : 0,
  };
}

export function advance(s: State, seconds: number, offline = false): Resources {
  const gained = coins(0);
  if (!Number.isFinite(seconds) || seconds <= 0) return gained;
  const time = offline ? Math.min(seconds, OFFLINE_CAP) : seconds;
  const clock = offline ? "idleMs" : "tickMs";
  const elapsed = s[clock] + Math.round(time * 1000);
  if (!Number.isSafeInteger(elapsed)) return gained;
  const ticks = Math.floor(elapsed / (1000 * TICK_SECONDS));
  s[clock] = elapsed % (1000 * TICK_SECONDS);
  if (!ticks) return gained;
  const { income } = stats(s);
  const factor = offline ? OFFLINE_FACTOR : 1;
  for (const r of RESOURCE_KEYS) {
    const before = s.resources[r];
    const rate = income[r] * factor;
    if (r === "food") {
      // Apply spoilage to existing stock before each harvest, including when catching up.
      let amount = before;
      for (let i = 0; i < ticks; i++) {
        const next = Math.min(
          capacity(s, r),
          amount - Math.floor(amount * FOOD_DECAY) + rate,
        );
        if (next === amount) break;
        amount = next;
      }
      s.resources.food = amount;
    } else {
      s.resources[r] = Math.min(capacity(s, r), before + ticks * rate);
    }
    gained[r] = s.resources[r] - before;
  }
  return gained;
}

export const strength = (s: State) => s.level + s.improvements.strength;
export const revealCost = (s: State, t: Tile) =>
  coins(landPrice(distance(t), t.terrain === "water", s.improvements.discount));
export function exploration(s: State, t: Tile) {
  const total = landWork(distance(t));
  const done = t.revealed ? total : (t.work ?? 0);
  const left = Math.ceil((total - done) / strength(s));
  const cost = revealCost(s, t);
  return { total, done, left, cost, remaining: cost.gold * left };
}
export function revealError(s: State, t: Tile): string | null {
  if (!canReveal(s, t)) return "Начните с земли у границы ваших владений.";
  if (!canAfford(s, revealCost(s, t)))
    return "Не хватает золота. Нажмите на поместье, чтобы пополнить казну.";
  return null;
}
export function reveal(s: State, t: Tile): string | null {
  const error = revealError(s, t);
  if (error) return error;
  const { done, total, cost } = exploration(s, t);
  pay(s, cost);
  const work = done + strength(s);
  if (work < total) {
    t.work = work;
    return null;
  }
  delete t.work;
  t.revealed = true;
  s.explored++;
  if (t.building === "village") collectGold(s, DISCOVERY_GOLD);
  return null;
}

export const tapGold = (s: State) => tuning.tapGold + 5 * s.improvements.purse;
export const villageNeed = (s: State, t: Tile) =>
  Math.max(
    1,
    tuning.villageTaps +
      ((t.rank ?? 1) - 1) * tuning.villageTapsPerLevel -
      5 * s.improvements.guild,
  );
export const villageCost = (t: Tile) =>
  coins(tuning.villageUpgrade * (t.rank ?? 1));

export function tapSettlement(s: State, t: Tile): string | null {
  if (t.building !== "manor" && t.building !== "village")
    return "Выберите поселение.";
  if (!isConnected(s, t)) return "Сначала соедините деревню с поместьем.";
  collectGold(s, tapGold(s));
  s.settlementTaps++;
  const goal = t.building === "manor" ? FIRST_TASK_TAPS : villageNeed(s, t);
  t.taps = Math.min(goal, (t.taps ?? 0) + 1);
  return null;
}
export function villageError(s: State, t: Tile): string | null {
  if (t.building !== "village" || !isConnected(s, t))
    return "Деревне нужна дорога.";
  if ((t.rank ?? 1) >= s.level) return "Сначала повысьте уровень поместья.";
  if ((t.taps ?? 0) < villageNeed(s, t))
    return "Нажимайте на деревню, чтобы развить её.";
  if (!canAfford(s, villageCost(t))) return "Накопите золото для улучшения.";
  return null;
}
export function upgradeVillage(s: State, t: Tile): string | null {
  const error = villageError(s, t);
  if (error) return error;
  pay(s, villageCost(t));
  t.rank = (t.rank ?? 1) + 1;
  t.taps = 0;
  return null;
}
export function improvementError(s: State, id: Improvement): string | null {
  const data = IMPROVEMENTS[id];
  if (s.level < data.level) return `С уровня ${data.level}`;
  if (s.improvements[id] >= data.max) return "Изучено";
  if (s.resources.gold < data.price) return "Мало золота";
  return null;
}
export function buyImprovement(s: State, id: Improvement): string | null {
  const error = improvementError(s, id);
  if (error) return error;
  s.resources.gold -= IMPROVEMENTS[id].price;
  s.improvements[id]++;
  return null;
}

export const LEVEL_NAMES = [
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
export const LEVEL_PRICES = [
  coins(0),
  coins(900),
  coins(1500),
  coins(2500),
  coins(4000),
  { gold: 9000, wood: 0, food: 50 },
  { gold: 20000, wood: 0, food: 120 },
  { gold: 35000, wood: 50, food: 250 },
] as const;

export interface Goal {
  title: string;
  description: string;
  label: string;
  current: number;
  target: number;
  alternate?: { label: string; current: number; target: number };
  unlock?: string;
}

export function levelGoal(s: State, info = stats(s)): Goal | undefined {
  const ranks = Object.values(s.improvements).reduce((a, b) => a + b, 0);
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
        unlock: "Дозорная башня",
      };
    case 3:
      return {
        title: "Торговый тракт",
        description:
          "Соедините дорогами четыре поселения, включая поместье. Соседи дадут новых жителей и золото.",
        label: "Поселения",
        current: info.villages + 1,
        target: 4,
        unlock: "Гильдия и быстрая стройка",
      };
    case 4:
      return {
        title: "Зелёный пояс",
        description:
          "Откройте леса в тумане или посадите их на свободных лугах.",
        label: "Леса",
        current: info.forests,
        target: 25,
        unlock: "Шахта и землемеры",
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
    case 7:
      return {
        title: "Сердце долины",
        description:
          "Откройте все земли в радиусе четырёх клеток от поместья или купите 10 улучшений.",
        label: "Улучшения",
        current: ranks,
        target: 10,
        alternate: {
          label: "Радиус 4",
          current: s.tiles.filter((t) => t.revealed && distance(t) <= 4).length,
          target: 41,
        },
      };
    case 8:
      return {
        title: "Королевский замок",
        description:
          "Повысьте семь поселений до 5-го уровня или нажмите на поселения 300 раз.",
        label: "Поселения ур. 5",
        current: info.villages5 + 1,
        target: 7,
        alternate: { label: "Нажатия", current: s.settlementTaps, target: 300 },
        unlock: "Лесопилка",
      };
  }
}

// With integer spoilage, the last harvest before reaching the price must still be positive.
export const fieldsForStock = (food: number) =>
  food > 0 ? Math.floor((food - 1) * FOOD_DECAY) + 1 : 0;

export function goalMet(goal: Goal) {
  return (
    goal.current >= goal.target ||
    !!(goal.alternate && goal.alternate.current >= goal.alternate.target)
  );
}
export const upgradeCost = (s: State): Resources =>
  LEVEL_PRICES[s.level - 1] ?? coins(0);
export function upgradeError(s: State): string | null {
  const goal = levelGoal(s);
  if (!goal) return "В этой главе замок уже достиг высшего уровня.";
  if (!goalMet(goal)) return "Завершите задание летописи.";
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

export const manorArt = (s: State) => `manor${s.level}`;
