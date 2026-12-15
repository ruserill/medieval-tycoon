import {
  type Tile,
  type State,
  COSTS,
  UNLOCK,
  directions,
  getTile,
  isRoute,
  isSettlement,
} from "./game.ts";

export interface RoadPlan {
  path: Tile[];
  sites: Tile[];
  bridges: number;
  price: number;
  axis: "x" | "y";
  error: string | null;
}

export function endpointError(s: State, t: Tile): string | null {
  if (s.level < UNLOCK.road) return "Дороги открываются на втором уровне.";
  if (getTile(s, t.x, t.y) !== t || !t.revealed)
    return "Выберите открытую клетку.";
  if (t.terrain === "water")
    return "Для моста нужны две точки на суше по разным берегам.";
  if (t.building && !isRoute(t) && !isSettlement(t))
    return "Здесь стоит здание. Выберите другую точку.";
  return null;
}

// A plan is read-only. Recompute it on the second tap, even if a preview was drawn.
export function planRoad(s: State, from: Tile, to: Tile): RoadPlan {
  const dx = Math.sign(to.x - from.x),
    dy = Math.sign(to.y - from.y);
  const plan: RoadPlan = {
    path: [],
    sites: [],
    bridges: 0,
    price: 0,
    axis: dx ? "x" : "y",
    error: null,
  };
  const fail = (error: string) => ({ ...plan, error });
  const firstError = endpointError(s, from);
  if (firstError) return fail(firstError);
  if (dx && dy)
    return fail(
      "Выберите клетку в том же ряду. Для поворота начните новый участок.",
    );
  const lastError = endpointError(s, to);
  if (lastError) return fail(lastError);
  const length = Math.abs(to.x - from.x) + Math.abs(to.y - from.y);
  for (let i = 0; i <= length; i++) {
    const t = getTile(s, from.x + i * dx, from.y + i * dy)!;
    plan.path.push(t);
    if (!t.revealed)
      return fail("Впереди туман. Сначала исследуйте весь путь.");
    if (isRoute(t)) {
      if (t.bridgeAxis && t.bridgeAxis !== plan.axis)
        return fail("Нельзя пересекать мост поперёк.");
      continue;
    }
    if (isSettlement(t) && (i === 0 || i === length)) continue;
    if (t.building)
      return fail("Путь перекрыт постройкой. Выберите другую точку.");
    plan.sites.push(t);
    if (t.terrain === "water") plan.bridges++;
  }
  plan.price = plan.sites.length * COSTS.road.gold;
  if (!plan.sites.length) return fail("Эти точки уже соединены.");
  if (s.resources.gold < plan.price)
    return fail(`На весь путь нужно ${plan.price} золота.`);
  return plan;
}

export function buildRoad(s: State, from: Tile, to: Tile): RoadPlan {
  const plan = planRoad(s, from, to);
  if (plan.error) return plan;
  s.resources.gold -= plan.price;
  for (const t of plan.sites) {
    if (t.terrain === "water") {
      t.building = "bridge";
      t.bridgeAxis = plan.axis;
    } else {
      t.building = "road";
      t.terrain = "grass";
      delete t.planted;
    }
  }
  return plan;
}

// Price labels on all unobstructed endpoints are also the touch preview.
export function roadChoices(s: State, from: Tile) {
  const choices = new Map<Tile, RoadPlan>();
  for (const [dx, dy] of directions) {
    for (let i = 1; ; i++) {
      const to = getTile(s, from.x + i * dx, from.y + i * dy);
      if (!to?.revealed) break;
      if (to.bridgeAxis && to.bridgeAxis !== (dx ? "x" : "y")) break;
      if (to.terrain === "water") continue;
      if (endpointError(s, to)) break;
      const plan = planRoad(s, from, to);
      if (!plan.error) choices.set(to, plan);
      if (isSettlement(to)) break;
    }
  }
  return choices;
}
