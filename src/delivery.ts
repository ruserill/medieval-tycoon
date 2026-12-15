import {
  type Resource,
  type State,
  type Tile,
  directions,
  getTile,
  key,
  network,
  productionTiles,
  roadAccess,
  routeLink,
  tileIndex,
} from "./game.ts";

import { bridgeLevel } from "./traffic.ts";

export interface Delivery {
  path: Tile[];
  cargo: Resource;
  stepMs: number;
  offset: number;
}

// Starting together at the connected villages finds the nearest destination
// for every junction in a single pass. Never take a shortcut through a yard.
function villageRoutes(s: State, roads: ReadonlySet<string>) {
  const queue = s.tiles.filter(
    (t) => t.building === "village" && roads.has(key(t.x, t.y)),
  );
  const steps = new Map<Tile, { next?: Tile; distance: number }>();
  for (const t of queue) steps.set(t, { distance: 0 });
  for (let i = 0; i < queue.length; i++) {
    const t = queue[i];
    const distance = steps.get(t)!.distance + 1;
    for (const [dx, dy] of directions) {
      const n = getTile(s, t.x + dx, t.y + dy);
      if (!n || steps.has(n) || !roads.has(key(n.x, n.y)) || !routeLink(t, n))
        continue;
      steps.set(n, { next: t, distance });
      queue.push(n);
    }
  }
  return steps;
}

export function deliveries(s: State, roads = network(s)): Delivery[] {
  const result: Delivery[] = [];
  const routes = villageRoutes(s, roads);
  if (!routes.size) return result;
  for (const t of s.tiles) {
    const b = t.building;
    if (!t.revealed || (b !== "farm" && b !== "lumber" && b !== "mine"))
      continue;
    if (b !== "mine" && !productionTiles(s, t, b).length) continue;
    let entrance: Tile | undefined;
    for (const [dx, dy] of directions) {
      const n = getTile(s, t.x + dx, t.y + dy);
      if (!n || !routes.has(n)) continue;
      // A mine may be connected directly to the manor. Farms and mills
      // require a side entrance off a road or village street.
      if (b === "mine" ? !routeLink(t, n) : !roadAccess(t, n, roads)) continue;
      if (!entrance || routes.get(n)!.distance < routes.get(entrance)!.distance)
        entrance = n;
    }
    if (!entrance) continue;
    const path = [t];
    for (let n: Tile | undefined = entrance; n; n = routes.get(n)!.next)
      path.push(n);
    const seed = tileIndex(t.x, t.y);
    result.push({
      path,
      cargo: b === "farm" ? "food" : b === "lumber" ? "wood" : "gold",
      stepMs: 970 + ((seed * 47) % 181),
      offset: ((seed * 59) % 101) / 101,
    });
  }
  return result;
}

const pauseMs = 430;
const emptySpeed = 1.2;
export function deliveryPeriod(trip: Delivery) {
  const outward = (trip.path.length - 1) * trip.stepMs;
  return outward + outward / emptySpeed + 2 * pauseMs;
}

// Purely visual. The road is traversed in reverse after unloading. Use the
// same travelled distance for footfalls and wheel rotation, even on the
// faster return leg. Time and the source seed survive all camera redraws.
export function deliveryAt(trip: Delivery, ms: number) {
  const { path, stepMs, offset } = trip;
  const length = path.length - 1;
  const period = deliveryPeriod(trip);
  const phase = (ms + offset * period) % period;
  const returning = phase >= length * stepMs + pauseMs;
  const travelled = Math.min(
    length,
    returning
      ? ((phase - length * stepMs - pauseMs) * emptySpeed) / stepMs
      : phase / stepMs,
  );
  const progress = returning ? length - travelled : travelled;
  const index = Math.min(length - 1, Math.floor(progress));
  const a = path[index],
    b = path[index + 1];
  const t = progress - index;
  const dx = b.x - a.x,
    dy = b.y - a.y;
  // Blend the heading at a corner without leaving the road centreline.
  const turn = 0.24;
  let vx = dx,
    vy = dy;
  if (t < turn && index > 0) {
    const prev = path[index - 1],
      k = (turn - t) / (2 * turn);
    vx += k * (a.x - prev.x - dx);
    vy += k * (a.y - prev.y - dy);
  } else if (t > 1 - turn && index + 2 < path.length) {
    const next = path[index + 2],
      k = (t + turn - 1) / (2 * turn);
    vx += k * (next.x - b.x - dx);
    vy += k * (next.y - b.y - dy);
  }
  const sign = returning ? -1 : 1;
  const horizontal = (vx - vy) * sign;
  const vertical = (vx + vy) * sign;
  const view =
    2 + Math.round((Math.atan2(vertical, Math.abs(horizontal)) * 4) / Math.PI);
  const doorway = Math.min(
    progress,
    length - progress,
    a.building === "manor" ? t : 1,
    b.building === "manor" ? 1 - t : 1,
  );
  return {
    x: a.x + dx * t,
    y: a.y + dy * t,
    deck: bridgeLevel(a, b, t),
    alpha:
      a.building === "manor" && b.building === "manor"
        ? 0
        : Math.min(1, Math.max(0, (doorway - 0.08) / 0.24)),
    loaded: !returning,
    flip: horizontal < 0,
    view,
    frame: Math.floor(travelled * 4 * 8) % 8,
  };
}
