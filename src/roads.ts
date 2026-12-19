import {
  type Tile,
  type Price,
  coins,
  PAVING,
  pavingCost,
  isRoute,
  stats,
  isPassage,
  isOpenWater,
  usesHomesteads,
  workGroup,
  passageError,
  roadNode,
  type State,
  COSTS,
  FLATTEN_GOLD,
  UNLOCK,
  directions,
  isConnected,
  townCentre,
  IMPROVEMENTS,
  network,
  key,
  routeLink,
  getTile,
  carriesRoad,
  canReplaceWithRoad,
  roadSiteError,
  earthworksPlan,
  prepareGround,
  recheckFleet,
} from "./game.ts";

export type Axis = "x" | "y";
interface RoadOptions {
  paved?: boolean;
  bend?: Axis;
  replace?: boolean;
  hire?: boolean;
}

export interface RoadPlan {
  path: Tile[];
  sites: Tile[];
  bridges: number;
  price: number;
  paved: boolean;
  stone: number;
  earthworks: ReturnType<typeof earthworksPlan>;
  axis: Axis;
  turn?: Tile;
  error: string | null;
}

export function roadPrice(plan: RoadPlan): Price {
  return plan.stone ? { ...coins(plan.price), stone: plan.stone } : coins(plan.price);
}

export function endpointError(
  s: State,
  t: Tile,
  replace = false,
  end = false,
): string | null {
  if (s.level < UNLOCK.road) return "Дороги открываются на втором уровне.";
  if (getTile(s, t.x, t.y) !== t || !t.revealed)
    return "Выберите открытую клетку.";
  if (t.building === "shipyard") return null;
  if (isOpenWater(t)) return "Мост можно построить только через реку.";
  if (t.terrain === "water" && !end)
    return "Начните дорогу на суше. На реке можно закончить путь мостом.";
  if (isPassage(t) && !replace) return null;
  const protectedSite = roadSiteError(t);
  if (protectedSite) return protectedSite;
  if (t.building && !carriesRoad(t) && !(replace && canReplaceWithRoad(t)))
    return "Здесь стоит здание. Выберите другую точку.";
  return null;
}

// Both banks must exist, but a road ending on the river does not buy or
// clear the opposite bank. The last step fixes the direction after a turn.
function oppositeBank(s: State, prev: Tile, water: Tile) {
  return getTile(s, 2 * water.x - prev.x, 2 * water.y - prev.y);
}

// Price all cells once, including a shared corner. A span must be straight.
// A legacy wide crossing can still carry traffic. New spans always
// need land at both ends of a single water tile.
function tooWide(prev: Tile | undefined, t: Tile) {
  return (
    prev?.terrain === "water" &&
    t.terrain === "water" &&
    (prev.building !== "bridge" || t.building !== "bridge")
  );
}

function pricePath(
  s: State,
  path: Tile[],
  replace = false,
  turn?: Tile,
  paved = false,
): RoadPlan {
  const plan: RoadPlan = {
    path,
    sites: [],
    bridges: 0,
    price: 0,
    paved,
    stone: 0,
    earthworks: earthworksPlan(s, []),
    axis: path.length > 1 && path[0].x !== path[1].x ? "x" : "y",
    turn,
    error: null,
  };
  const fail = (error: string) => ({ ...plan, error });
  if (paved && s.level < PAVING.level)
    return fail("Мощение доступно с 12-го уровня.");
  const error = endpointError(s, path[0], replace) ??
    endpointError(s, path.at(-1)!, replace, true);
  if (error) return fail(error);
  for (const [i, t] of path.entries()) {
    if (!t.revealed)
      return fail("Впереди туман. Сначала исследуйте весь путь.");
    const prev = path[i - 1],
      next = path[i + 1];
    if (
      t.terrain === "water" &&
      prev &&
      next &&
      prev.x !== next.x &&
      prev.y !== next.y
    )
      return fail("Поворот возможен только на суше.");
    if (isOpenWater(t) && !carriesRoad(t))
      return fail("Мост можно построить только через реку.");
    if (tooWide(prev, t))
      return fail(
        "Мост можно построить только через одну клетку воды. Найдите узкое место между берегами.",
      );
    if (!next && prev && t.terrain === "water" && !t.building) {
      const bank = oppositeBank(s, prev, t);
      if (!bank?.revealed) return fail("Сначала откройте противоположный берег.");
      if (bank.terrain === "water")
        return fail("Мост можно построить только через одну клетку воды.");
    }
    if (prev && !routeLink(prev, t))
      return fail("Нельзя пересекать мост поперёк.");
    if (replace && isPassage(t) && path.length > 1)
      return fail(
        roadSiteError(t) ||
          "Путь перекрыт постройкой. Заменять здания целой линией нельзя.",
      );
    const passage = prev && passageError(prev, t);
    if (passage) return fail(passage);
    if (paved && isRoute(t) && !t.paved && !isOpenWater(t)) {
      plan.sites.push(t);
      if (t.building === "bridge") plan.bridges++;
      continue;
    }
    if (carriesRoad(t) || (isPassage(t) && !replace)) continue;
    const protectedSite = roadSiteError(t);
    if (protectedSite) return fail(protectedSite);
    if (t.building && !replace)
      return fail("Путь перекрыт постройкой. Выберите другую точку.");
    plan.sites.push(t);
    if (t.terrain === "water") plan.bridges++;
  }
  plan.earthworks = earthworksPlan(s, plan.sites);
  const cost: Price = paved ? pavingCost(plan.sites.length, plan.bridges)
    : coins(plan.sites.length * COSTS.road.gold);
  plan.price = cost.gold + plan.earthworks.price;
  plan.stone = cost.stone ?? 0;
  if (plan.earthworks.locked)
    return fail("Для расчистки холмов нужны землекопы с 5-го уровня.");
  if (!plan.sites.length) return fail("Эти точки уже соединены.");
  if (s.materials.stone < plan.stone)
    return fail(`На весь путь нужно ${plan.stone.toLocaleString("ru-RU")} камня.`);
  if (s.resources.gold < plan.price)
    return fail(
      `${plan.earthworks.price ? "С землекопами" : "На весь путь"} нужно ${plan.price.toLocaleString("ru-RU")} золота.`,
    );
  return plan;
}

function segments(
  s: State,
  from: Tile,
  to: Tile,
  bend: Axis,
  replace: boolean,
  paved = false,
) {
  // Validate caller-supplied references before looking up intermediate cells.
  if (endpointError(s, from, replace) || endpointError(s, to, replace, true))
    return pricePath(s, [from, to], replace, undefined, paved);
  const path = [from];
  const fog = () => ({
    ...pricePath(s, [from], false, undefined, paved),
    error: "Впереди туман. Сначала исследуйте весь путь.",
  });
  const bent = from.x !== to.x && from.y !== to.y;
  const turn = bent
    ? getTile(s, bend === "x" ? to.x : from.x, bend === "x" ? from.y : to.y)
    : undefined;
  // A pair of visited charts need not have their shared corner charted.
  if (bent && !turn) return fog();
  for (const end of turn ? [turn, to] : [to]) {
    const start = path.at(-1)!;
    const dx = Math.sign(end.x - start.x),
      dy = Math.sign(end.y - start.y);
    const length = Math.abs(end.x - start.x) + Math.abs(end.y - start.y);
    for (let i = 1; i <= length; i++) {
      const tile = getTile(s, start.x + dx * i, start.y + dy * i);
      if (!tile) return fog();
      path.push(tile);
    }
  }
  return pricePath(s, path, replace, turn, paved);
}

export function roadVariants(s: State, from: Tile, to: Tile, paved = false) {
  return (["x", "y"] as const).map((bend) =>
    segments(s, from, to, bend, false, paved),
  );
}

export function planRoad(
  s: State,
  from: Tile,
  to: Tile,
  options: RoadOptions = {},
): RoadPlan {
  const replace = !!options.replace;
  if (options.bend || from.x === to.x || from.y === to.y)
    return segments(s, from, to, options.bend ?? "x", replace, options.paved);
  // Suggest a usable, affordable route. The player chooses before anything is built.
  return roadVariants(s, from, to, options.paved).sort(
    (a, b) =>
      Number(!!a.error) - Number(!!b.error) ||
      Number(!a.sites.length || !a.price) -
        Number(!b.sites.length || !b.price) ||
      a.price - b.price,
  )[0];
}

// Without a road start, the river card offers complete bank-to-bank routes.
export function bridgePlans(s: State, water: Tile, paved = false) {
  const options: RoadPlan[] = [];
  if (
    !water.revealed ||
    water.terrain !== "water" ||
    isOpenWater(water) ||
    water.building ||
    getTile(s, water.x, water.y) !== water ||
    s.level < UNLOCK.road
  )
    return options;
  for (const axis of ["x", "y"] as const) {
    const dx = axis === "x" ? 1 : 0;
    const dy = 1 - dx;
    const a = getTile(s, water.x - dx, water.y - dy);
    const b = getTile(s, water.x + dx, water.y + dy);
    if (!a?.revealed || !b?.revealed || a.terrain === "water" || b.terrain === "water")
      continue;
    const plan = planRoad(s, a, b, { paved });
    // Keep an affordable and an unaffordable quote equally discoverable.
    // Blocked terrain and protected banks never offer a purchase.
    if (plan.price && !plan.earthworks.locked && plan.bridges >= 1 && plan.sites.includes(water))
      options.push(plan);
  }
  return options.sort((a, b) => a.price - b.price);
}

// Only the river's own quote belongs to its marker. A longer route can
// include work on the other side and has its own separate price.
export function bridgePreviews(choices: ReadonlyMap<Tile, RoadPlan>) {
  const crossings = new Map<Tile, RoadPlan>();
  for (const [t, plan] of choices)
    if (t.terrain === "water" && !t.building) crossings.set(t, plan);
  return crossings;
}

// The second leg of a bent road can have a different axis from the first.
function spanAxis(path: Tile[], i: number): Axis {
  return path[i - 1].x === path[i].x ? "y" : "x";
}

export function plannedSpans(plan: RoadPlan) {
  const spans = new Map<Tile, Axis>();
  if (!plan.error && plan.bridges) {
    for (const [i, t] of plan.path.entries()) {
      if (t.terrain === "water" && !t.building)
        spans.set(t, spanAxis(plan.path, i));
    }
  }
  return spans;
}

function commit(s: State, plan: RoadPlan, hire = false) {
  if (plan.error) return plan;
  const error = prepareGround(s, plan.sites, hire);
  if (error) return { ...plan, error };
  s.resources.gold -= plan.price - plan.earthworks.price;
  s.materials.stone -= plan.stone;
  recheckFleet(s);
  // Only mutate the cells in the quote. A through-building keeps all its data.
  let site = 0;
  for (const [i, t] of plan.path.entries()) {
    if (t !== plan.sites[site]) continue;
    site++;
    if (plan.paved) t.paved = true;
    if (isRoute(t)) continue;
    delete t.tier;
    delete t.ruined;
    if (t.terrain === "water") {
      t.building = "bridge";
      t.bridgeAxis = spanAxis(plan.path, i);
      if (i === plan.path.length - 1) {
        const prev = plan.path[i - 1];
        if (!carriesRoad(oppositeBank(s, prev, t)!))
          t.bridgeEnd = t[t.bridgeAxis] > prev[t.bridgeAxis] ? 1 : -1;
      }
    } else t.building = "road";
  }
  return plan;
}

export function buildRoad(
  s: State,
  from: Tile,
  to: Tile,
  options: RoadOptions = {},
): RoadPlan {
  const plan = planRoad(s, from, to, options);
  if (plan.turn && !options.bend && !plan.error)
    return { ...plan, error: "Выберите один из двух поворотов." };
  return commit(s, plan, options.hire);
}

// Price labels on all unobstructed endpoints are also the touch preview.
export function roadChoices(s: State, from: Tile, paved = false) {
  const choices = new Map<Tile, RoadPlan>();
  for (const [dx, dy] of directions) {
    for (let i = 1; ; i++) {
      const to = getTile(s, from.x + i * dx, from.y + i * dy);
      if (!to?.revealed) break;
      if (to.bridgeAxis && to.bridgeAxis !== (dx ? "x" : "y")) break;
      if (to.building === "bridge") continue;
      if (endpointError(s, to, false, true)) break;
      const plan = planRoad(s, from, to, { paved });
      if (!plan.error) choices.set(to, plan);
    }
  }
  return choices;
}

// Search from the selected, disconnected place. Existing streets are free.
// Traverse a legal crossing to the opposite bank in one step so the search
// cannot turn in the middle or treat the side of a bridge as an entrance.
function repairPath(
  s: State,
  origin: Tile,
  roads: ReadonlySet<string>,
  allowQuarry: boolean,
  avoid?: ReadonlySet<Tile>,
) {
  type Step = {
    tile: Tile;
    sites: number;
    hills: number;
    forests: number;
    length: number;
    via: Tile[];
    parent?: Step;
    sequence: number;
  };
  // A new crew is paid once, dealt with by the two searches in repairPlan.
  // Individual hills are priced on every edge, unless grading is free.
  const hillCost = s.improvements.grading ? 0 : FLATTEN_GOLD;
  const price = (a: Step) => a.sites * COSTS.road.gold + a.hills * hillCost;
  const compare = (a: Step, b: Step) =>
    price(a) - price(b) ||
    a.hills - b.hills ||
    a.forests - b.forests ||
    a.length - b.length;
  const best = new Map<Tile, Step>();
  const queue: Step[] = [];
  // Dijkstra's frontier can span several charts. Use a binary min-heap
  // with the same newest-first tie break as the old stable sort and pop.
  let sequence = 0;
  const priority = (a: Step, b: Step) =>
    compare(a, b) || b.sequence - a.sequence;
  function enqueue(next: Step) {
    let i = queue.length;
    while (i > 0) {
      const parent = Math.floor((i - 1) / 2);
      if (priority(queue[parent], next) <= 0) break;
      queue[i] = queue[parent];
      i = parent;
    }
    queue[i] = next;
  }
  function take() {
    const current = queue[0];
    const last = queue.pop()!;
    if (queue.length) {
      let i = 0;
      while (i * 2 + 1 < queue.length) {
        let child = i * 2 + 1;
        if (
          child + 1 < queue.length &&
          priority(queue[child + 1], queue[child]) < 0
        )
          child++;
        if (priority(last, queue[child]) <= 0) break;
        queue[i] = queue[child];
        i = child;
      }
      queue[i] = last;
    }
    return current;
  }
  // A repair may enter a cluster through any member, even when the
  // selected building is surrounded on all four sides.
  for (const tile of workGroup(s, origin)) {
    const first = { tile, sites: 0, hills: 0, forests: 0, length: 0, via: [tile], sequence: sequence++ };
    best.set(tile, first);
    enqueue(first);
  }
  while (queue.length) {
    const step = take();
    const a = step.tile;
    if (best.get(a) !== step) continue;
    if (roads.has(key(a.x, a.y))) {
      const path: Tile[] = [];
      for (let part: Step | undefined = step; part; part = part.parent)
        path.push(...part.via.slice().reverse());
      if (!carriesRoad(origin)) path.pop();
      return pricePath(s, path);
    }
    for (const [dx, dy] of directions) {
      let prev = a;
      const via: Tile[] = [];
      for (;;) {
        const n = getTile(s, prev.x + dx, prev.y + dy);
        if (
          !n?.revealed ||
          avoid?.has(n) ||
          tooWide(prev, n) ||
          !routeLink(prev, n) ||
          passageError(prev, n) ||
          (isOpenWater(n) && !carriesRoad(n)) ||
          (!isPassage(n) && n.building !== "shipyard" && roadSiteError(n)) ||
          (n.building && !roadNode(n))
        )
          break;
        if (
          !n.building &&
          n.terrain === "hill" &&
          (!allowQuarry || earthworksPlan(s, [n]).locked)
        )
          break;
        if (!step.parent && !carriesRoad(a)) {
          if (n.terrain === "water") break;
          if (
            usesHomesteads(a.building) &&
            n.building === "manor" &&
            !n.street
          )
            break;
        }
        via.push(n);
        if (n.terrain === "water" && n.building !== "shipyard") {
          prev = n;
          continue;
        }
        const next: Step = {
          tile: n,
          via,
          parent: step,
          sequence: ++sequence,
          sites: step.sites + via.filter((t) => !roadNode(t)).length,
          hills: step.hills + Number(!n.building && n.terrain === "hill"),
          forests: step.forests + Number(n.terrain === "forest"),
          length: step.length + via.length,
        };
        const old = best.get(n);
        if (!old || compare(next, old) < 0) {
          enqueue(next);
          best.set(n, next);
        }
        break;
      }
    }
  }
}

function cheapestRepair(s: State, origin: Tile, roads: Set<string>) {
  if (
    s.level < UNLOCK.road ||
    getTile(s, origin.x, origin.y) !== origin ||
    !origin.revealed ||
    !origin.building ||
    origin.building === "bridge" ||
    isConnected(s, origin, roads) ||
    (origin.building === "tower" && s.improvements.scouts)
  )
    return;
  if (origin.ruined) return;
  origin = townCentre(s, origin);
  if (s.improvements.earthworks || s.improvements.grading)
    return repairPath(s, origin, roads, true);
  const easy = repairPath(s, origin, roads, false);
  // Only an unusually long detour could justify a new crew.
  if (easy && easy.price < IMPROVEMENTS.earthworks.price) return easy;
  const direct = repairPath(s, origin, roads, true);
  return direct && (!easy || direct.price < easy.price) ? direct : easy;
}
// Only auto-connects may detour. Never reroute a player's chosen endpoints.
// A short path around wheat is worth up to six more ordinary road plots.
export function repairPlan(
  s: State,
  origin: Tile,
  roads = network(s),
  fields?: ReadonlySet<Tile>,
) {
  const plan = cheapestRepair(s, origin, roads);
  if (!plan || origin.building !== "windmill") return plan;
  const wheat = fields ?? stats(s).fields;
  if (!plan.sites.some((t) => wheat.has(t))) return plan;
  const around = repairPath(s, origin, roads, false, wheat);
  return around && around.price <= plan.price + 6 * COSTS.road.gold
    ? around
    : plan;
}

export function repairRoad(s: State, origin: Tile) {
  const plan = repairPlan(s, origin);
  return plan ? commit(s, plan, true) : undefined;
}
