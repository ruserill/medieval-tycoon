export type Resource = "gold" | "wood" | "food";
export type Resources = Record<Resource, number>;
export type Terrain = "grass" | "forest" | "water";
export type Building =
  | "manor"
  | "village"
  | "road"
  | "farm"
  | "lumber"
  | "house";
export type Buildable = Exclude<Building, "manor" | "village">;
export interface Tile {
  x: number;
  y: number;
  terrain: Terrain;
  revealed: boolean;
  building?: Building;
}
export interface State {
  version: 1;
  resources: Resources;
  level: number;
  tiles: Tile[];
  claimed: string[];
  explored: number;
  lastSaved: number;
}
export const SAVE_KEY = "quiet-valley.v1";
export const MAP_RADIUS = 6;
export const OFFLINE_CAP = 8 * 60 * 60;
export const COSTS: Record<Buildable, Resources> = {
  road: { gold: 8, wood: 2, food: 0 },
  farm: { gold: 65, wood: 15, food: 0 },
  lumber: { gold: 80, wood: 25, food: 0 },
  house: { gold: 50, wood: 20, food: 0 },
};
export const BUILDINGS: Record<
  Building,
  { name: string; description: string }
> = {
  manor: {
    name: "Ваше поместье",
    description: "Сердце будущего королевства. Здесь начинается каждая дорога.",
  },
  village: {
    name: "Старая деревня",
    description:
      "Жители ждут дорогу к поместью. Подключите деревню — и здесь снова закипит жизнь.",
  },
  road: {
    name: "Просёлочная дорога",
    description:
      "Соединяет жителей и мастерские с поместьем. Проложите путь к новым деревням.",
  },
  farm: {
    name: "Пшеничная ферма",
    description:
      "Золотые поля кормят долину. Производит 36 еды в минуту при подключении к дороге.",
  },
  lumber: {
    name: "Лесопилка",
    description:
      "Местные мастера заготавливают древесину. Производит 42 дерева в минуту при подключении к дороге.",
  },
  house: {
    name: "Дом поселенца",
    description:
      "Уютный дом для новой семьи. Даёт 8 жителей и 60 монет в минуту при подключении к дороге.",
  },
};
export const key = (x: number, y: number) => `${x},${y}`;
export const getTile = (s: State, x: number, y: number) =>
  s.tiles.find((t) => t.x === x && t.y === y);
export const adjacent = (a: Tile, b: Tile) =>
  Math.abs(a.x - b.x) + Math.abs(a.y - b.y) === 1;
export const capacity = (s: State) => 5000 * s.level;

export function newGame(now = Date.now()): State {
  const tiles: Tile[] = [];
  for (let y = -MAP_RADIUS; y <= MAP_RADIUS; y++) {
    for (let x = -MAP_RADIUS; x <= MAP_RADIUS; x++) {
      const n = Math.abs((x * 73 + y * 137 + x * y * 31 + 401) % 17);
      const river = x === 5 || (x === 4 && y <= -3) || (x === 6 && y >= 3);
      const terrain: Terrain = river ? "water" : n < 6 ? "forest" : "grass";
      tiles.push({ x, y, terrain, revealed: Math.abs(x) + Math.abs(y) <= 3 });
    }
  }
  const s: State = {
    version: 1,
    resources: { gold: 360, wood: 95, food: 45 },
    level: 1,
    tiles,
    claimed: [],
    explored: 0,
    lastSaved: now,
  };
  const place = (x: number, y: number, building: Building) =>
    Object.assign(getTile(s, x, y)!, { terrain: "grass", building });
  place(0, 0, "manor");
  place(0, 1, "road");
  place(0, 2, "road");
  place(-3, 0, "village");
  place(3, -1, "village");
  place(0, 4, "village");
  place(-4, 3, "village");
  getTile(s, 1, 1)!.terrain = "grass";
  getTile(s, -1, 1)!.terrain = "forest";
  return s;
}

// Roads carry connectivity; a house or workshop never carries a road through itself.
export function network(s: State): Set<string> {
  const connected = new Set<string>(["0,0"]);
  const queue = [getTile(s, 0, 0)!];
  const byKey = new Map(s.tiles.map((t) => [key(t.x, t.y), t]));
  while (queue.length) {
    const tile = queue.shift()!;
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const k = key(tile.x + dx, tile.y + dy);
      const next = byKey.get(k);
      if (next?.revealed && next.building === "road" && !connected.has(k)) {
        connected.add(k);
        queue.push(next);
      }
    }
  }
  return connected;
}

export function isConnected(s: State, t: Tile, roads = network(s)): boolean {
  if (!t.revealed) return false;
  return (
    roads.has(key(t.x, t.y)) ||
    [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ].some(([dx, dy]) => roads.has(key(t.x + dx, t.y + dy)))
  );
}

export function stats(s: State) {
  const roads = network(s);
  const income: Resources = {
    gold: 1.4 * s.level,
    wood: 0.2 * s.level,
    food: 0.15 * s.level,
  };
  let population = 8 * s.level;
  let villages = 0;
  for (const t of s.tiles) {
    if (!isConnected(s, t, roads)) continue;
    if (t.building === "village") {
      population += 12;
      income.gold += 1.5;
      villages++;
    }
    if (t.building === "house") {
      population += 8;
      income.gold += 1;
    }
    if (t.building === "farm") income.food += 0.6;
    if (t.building === "lumber") income.wood += 0.7;
  }
  return { income, population, villages, roads };
}

export function advance(s: State, seconds: number): Resources {
  const elapsed = Math.min(
    OFFLINE_CAP,
    Math.max(0, Number.isFinite(seconds) ? seconds : 0),
  );
  const { income } = stats(s);
  const gained = { gold: 0, wood: 0, food: 0 };
  for (const r of ["gold", "wood", "food"] as const) {
    gained[r] = Math.min(
      income[r] * elapsed,
      Math.max(0, capacity(s) - s.resources[r]),
    );
    s.resources[r] += gained[r];
  }
  return gained;
}

export const canAfford = (s: State, cost: Resources) =>
  (Object.keys(cost) as Resource[]).every((r) => s.resources[r] >= cost[r]);
function pay(s: State, cost: Resources) {
  for (const r of Object.keys(cost) as Resource[]) s.resources[r] -= cost[r];
}
export const revealCost = (t: Tile): Resources => ({
  gold: 18 + (Math.abs(t.x) + Math.abs(t.y)) * 5,
  wood: 0,
  food: 0,
});
export function canReveal(s: State, t: Tile) {
  return !t.revealed && s.tiles.some((n) => n.revealed && adjacent(t, n));
}
export function reveal(s: State, t: Tile): string | null {
  if (!canReveal(s, t)) return "Начните с земли у границы ваших владений.";
  if (!canAfford(s, revealCost(t)))
    return "Нужно немного больше монет. Поместье продолжает приносить доход.";
  pay(s, revealCost(t));
  t.revealed = true;
  s.explored++;
  return null;
}

export function buildError(
  s: State,
  t: Tile,
  building: Buildable,
): string | null {
  if (!t.revealed) return "Сначала исследуйте эту землю.";
  if (t.building) return "На этой клетке уже есть постройка.";
  if (t.terrain === "water") return "Река остаётся свободной. Стройте на суше.";
  if (building === "lumber" && t.terrain !== "forest")
    return "Для лесопилки выберите клетку с лесом.";
  if ((building === "farm" || building === "house") && t.terrain !== "grass")
    return "Для этой постройки нужен свободный луг.";
  if (!canAfford(s, COSTS[building]))
    return "Пока не хватает ресурсов. Они накапливаются даже в ваше отсутствие.";
  return null;
}
export function build(s: State, t: Tile, building: Buildable): string | null {
  const error = buildError(s, t, building);
  if (error) return error;
  pay(s, COSTS[building]);
  t.building = building;
  if (building === "road") t.terrain = "grass";
  return null;
}

export const upgradeCost = (s: State): Resources => ({
  gold: 200 * s.level ** 2,
  wood: 80 * s.level ** 2,
  food: 40 * s.level ** 2,
});
export function upgradeError(s: State): string | null {
  if (s.level >= 4)
    return "Ваш замок достиг вершины развития в этой версии. Продолжайте обустраивать долину!";
  if (stats(s).villages < s.level)
    return `Соедините с поместьем деревни: ${stats(s).villages} / ${s.level}.`;
  if (!s.tiles.some((t) => t.building === "farm" && isConnected(s, t)))
    return "Постройте ферму рядом с дорогой к поместью.";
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

export const LEVEL_NAMES = ["Поместье", "Усадьба", "Крепость", "Замок"];
export interface Quest {
  id: string;
  title: string;
  description: string;
  goal: number;
  progress: (s: State) => number;
  reward: Resources;
}
export const QUESTS: Quest[] = [
  {
    id: "explore",
    title: "За знакомым горизонтом",
    description: "Исследуйте 3 клетки на краю открытой земли.",
    goal: 3,
    progress: (s) => s.explored,
    reward: { gold: 90, wood: 20, food: 0 },
  },
  {
    id: "village",
    title: "Дорога к соседям",
    description:
      "Проложите дорогу к старой деревне слева от поместья. Соединения идут по сторонам клеток.",
    goal: 1,
    progress: (s) => stats(s).villages,
    reward: { gold: 120, wood: 30, food: 20 },
  },
  {
    id: "farm",
    title: "Первый урожай",
    description: "Постройте ферму на лугу рядом с подключённой дорогой.",
    goal: 1,
    progress: (s) =>
      s.tiles.filter((t) => t.building === "farm" && isConnected(s, t)).length,
    reward: { gold: 100, wood: 25, food: 40 },
  },
  {
    id: "lumber",
    title: "Дело мастера",
    description: "Постройте лесопилку в лесу рядом с подключённой дорогой.",
    goal: 1,
    progress: (s) =>
      s.tiles.filter((t) => t.building === "lumber" && isConnected(s, t))
        .length,
    reward: { gold: 100, wood: 50, food: 20 },
  },
  {
    id: "upgrade",
    title: "Дом для большой мечты",
    description: "Улучшите поместье до усадьбы. Выберите его в центре карты.",
    goal: 2,
    progress: (s) => s.level,
    reward: { gold: 180, wood: 60, food: 50 },
  },
  {
    id: "people",
    title: "Долина оживает",
    description: "Достигните населения 50: стройте дома и подключайте деревни.",
    goal: 50,
    progress: (s) => stats(s).population,
    reward: { gold: 250, wood: 100, food: 100 },
  },
];
export const activeQuest = (s: State) =>
  QUESTS.find((q) => !s.claimed.includes(q.id));
export function claimQuest(s: State): boolean {
  const q = activeQuest(s);
  if (!q || q.progress(s) < q.goal) return false;
  s.claimed.push(q.id);
  for (const r of Object.keys(q.reward) as Resource[])
    s.resources[r] = Math.min(capacity(s), s.resources[r] + q.reward[r]);
  return true;
}

// Validate untrusted browser storage before letting it reach the economy or renderer.
export function parseSave(raw: string): State | null {
  try {
    const s = JSON.parse(raw) as State;
    const base = newGame(0);
    if (
      !s ||
      s.version !== 1 ||
      !Number.isInteger(s.level) ||
      s.level < 1 ||
      s.level > 4
    )
      return null;
    if (
      !s.resources ||
      !(["gold", "wood", "food"] as const).every(
        (r) =>
          Number.isFinite(s.resources[r]) &&
          s.resources[r] >= 0 &&
          s.resources[r] <= capacity(s),
      )
    )
      return null;
    if (
      !Number.isFinite(s.lastSaved) ||
      s.lastSaved < 0 ||
      !Number.isInteger(s.explored) ||
      s.explored < 0 ||
      s.explored > base.tiles.length
    )
      return null;
    if (
      !Array.isArray(s.claimed) ||
      new Set(s.claimed).size !== s.claimed.length ||
      !s.claimed.every((id) => QUESTS.some((q) => q.id === id))
    )
      return null;
    if (!Array.isArray(s.tiles) || s.tiles.length !== base.tiles.length)
      return null;
    const seen = new Set<string>();
    for (const t of s.tiles) {
      if (
        !t ||
        !Number.isInteger(t.x) ||
        !Number.isInteger(t.y) ||
        Math.abs(t.x) > MAP_RADIUS ||
        Math.abs(t.y) > MAP_RADIUS ||
        typeof t.revealed !== "boolean"
      )
        return null;
      const k = key(t.x, t.y);
      if (seen.has(k)) return null;
      seen.add(k);
      if (
        !["grass", "forest", "water"].includes(t.terrain) ||
        (t.building !== undefined && !Object.hasOwn(BUILDINGS, t.building))
      )
        return null;
      const original = getTile(base, t.x, t.y)!;
      if (
        (original.building === "manor" || original.building === "village") &&
        t.building !== original.building
      )
        return null;
      if (t.building === "manor" && k !== "0,0") return null;
      if (t.building === "village" && original.building !== "village")
        return null;
      if (t.building && t.terrain === "water") return null;
      if (
        t.building &&
        !["manor", "village"].includes(t.building) &&
        !t.revealed
      )
        return null;
      if (original.revealed && !t.revealed) return null;
    }
    return s;
  } catch {
    return null;
  }
}

export function restore(
  raw: string | null,
  now = Date.now(),
): { state: State; offline: Resources; seconds: number; invalid: boolean } {
  const saved = raw ? parseSave(raw) : null;
  const state = saved ?? newGame(now);
  const seconds = saved
    ? Math.min(OFFLINE_CAP, Math.max(0, (now - state.lastSaved) / 1000))
    : 0;
  const offline = advance(state, seconds);
  state.lastSaved = now;
  return { state, offline, seconds, invalid: !!raw && !saved };
}
