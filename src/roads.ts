import {
  type Tile,
  type State,
  COSTS,
  UNLOCK,
  directions,
  getTile,
  carriesRoad,
  canReplaceWithRoad,
  earthworksPlan,
  prepareGround,
} from "./game.ts";

interface RoadOptions {
  replace?: boolean;
  hire?: boolean;
}

export interface RoadPlan {
  path: Tile[];
  sites: Tile[];
  bridges: number;
  price: number;
  earthworks: ReturnType<typeof earthworksPlan>;
  axis: "x" | "y";
  error: string | null;
}

export function endpointError(
  s: State,
  t: Tile,
  replace = false,
): string | null {
  if (s.level < UNLOCK.road) return "Дороги открываются на втором уровне.";
  if (getTile(s, t.x, t.y) !== t || !t.revealed)
    return "Выберите открытую клетку.";
  if (t.terrain === "water")
    return "Для моста нужны две точки на суше по разным берегам.";
  if (t.building && !carriesRoad(t) && !(replace && canReplaceWithRoad(t)))
    return "Здесь стоит здание. Выберите другую точку.";
  return null;
}

// A plan is read-only. Recompute it on the second tap, even if a preview was drawn.
export function planRoad(
  s: State,
  from: Tile,
  to: Tile,
  options: RoadOptions = {},
): RoadPlan {
  const dx = Math.sign(to.x - from.x),
    dy = Math.sign(to.y - from.y);
  const plan: RoadPlan = {
    path: [],
    sites: [],
    bridges: 0,
    price: 0,
    earthworks: earthworksPlan(s, []),
    axis: dx ? "x" : "y",
    error: null,
  };
  const fail = (error: string) => ({ ...plan, error });
  // Replacing a building is an explicit single-tile action only.
  const replace = !!options.replace && from === to && canReplaceWithRoad(from);
  const firstError = endpointError(s, from, replace);
  if (firstError) return fail(firstError);
  if (dx && dy)
    return fail(
      "Выберите клетку в том же ряду. Для поворота начните новый участок.",
    );
  const lastError = endpointError(s, to, replace);
  if (lastError) return fail(lastError);
  const length = Math.abs(to.x - from.x) + Math.abs(to.y - from.y);
  for (let i = 0; i <= length; i++) {
    const t = getTile(s, from.x + i * dx, from.y + i * dy)!;
    plan.path.push(t);
    if (!t.revealed)
      return fail("Впереди туман. Сначала исследуйте весь путь.");
    if (carriesRoad(t)) {
      if (t.bridgeAxis && t.bridgeAxis !== plan.axis)
        return fail("Нельзя пересекать мост поперёк.");
      continue;
    }
    if (t.building && !replace)
      return fail("Путь перекрыт постройкой. Выберите другую точку.");
    plan.sites.push(t);
    if (t.terrain === "water") plan.bridges++;
  }
  plan.earthworks = earthworksPlan(s, plan.sites);
  plan.price = plan.sites.length * COSTS.road.gold + plan.earthworks.price;
  if (!plan.sites.length) return fail("Эти точки уже соединены.");
  if (s.resources.gold < plan.price)
    return fail(
      `${plan.earthworks.price ? "С землекопами" : "На весь путь"} нужно ${plan.price.toLocaleString("ru-RU")} золота.`,
    );
  return plan;
}

export function buildRoad(
  s: State,
  from: Tile,
  to: Tile,
  options: RoadOptions = {},
): RoadPlan {
  const plan = planRoad(s, from, to, options);
  if (plan.error) return plan;
  const error = prepareGround(s, plan.sites, options.hire);
  if (error) return { ...plan, error };
  s.resources.gold -= plan.price - plan.earthworks.price;
  for (const t of plan.sites) {
    if (t.terrain === "water") {
      t.building = "bridge";
      t.bridgeAxis = plan.axis;
    } else {
      t.building = "road";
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
    }
  }
  return choices;
}
