import {
  type State,
  key,
  getTile,
  directions,
  roadAccess,
  streetLink,
  type Tile,
  isSettlement,
  isPassage,
  network,
  tileIndex,
} from "./world.ts";

// A single breadth-first traversal gives a shortest path to every connected
// village. Keep complete paths, including the part outside the camera.
export function villagePaths(s: State): Tile[][] {
  const previous = new Map<Tile, Tile>();
  network(s, previous, null); // No villagers walking across open water.
  const routes: Tile[][] = [];
  for (const end of previous.keys()) {
    if (end.building !== "village" || end.partOf !== undefined) continue;
    const path: Tile[] = [];
    for (let t: Tile | undefined = end; t; t = previous.get(t)) path.push(t);
    routes.push(path.reverse());
  }
  return routes;
}
export interface Journey {
  path: Tile[];
  offset: number;
  stepMs: number;
  outfit: number;
}
const pause = 0.45;
export const outfitCount = 4;
// A dedicated costume, never drawn from the random villager rotation.
export const PRIEST_OUTFIT = outfitCount;
// Starting together at the connected settlements finds the nearest destination
// for every junction in a single pass. Use the same links as the road planner.
export function nearestTowns(
  s: State,
  roads: ReadonlySet<string>,
  includeManor = false,
) {
  const queue = s.tiles.filter(
    (t) =>
      (t.building === "village" || (includeManor && t.building === "manor")) &&
      roads.has(key(t.x, t.y)),
  );
  const steps = new Map<Tile, { next?: Tile; distance: number }>();
  for (const t of queue) steps.set(t, { distance: 0 });
  for (let i = 0; i < queue.length; i++) {
    const t = queue[i];
    const distance = steps.get(t)!.distance + 1;
    for (const [dx, dy] of directions) {
      const n = getTile(s, t.x + dx, t.y + dy);
      if (!n || steps.has(n) || !roads.has(key(n.x, n.y)) || !streetLink(t, n))
        continue;
      steps.set(n, { next: t, distance });
      queue.push(n);
    }
  }
  return steps;
}

export function pathToTown(
  s: State,
  t: Tile,
  roads: ReadonlySet<string>,
  routes: ReturnType<typeof nearestTowns>,
  sideRoadOnly = false,
) {
  let entrance: Tile | undefined;
  for (const [dx, dy] of directions) {
    const n = getTile(s, t.x + dx, t.y + dy);
    if (!n || !routes.has(n)) continue;
    // Mines and chapels may connect directly to the manor. Farms and mills
    // require a side entrance off a road or village street.
    if (sideRoadOnly ? !roadAccess(t, n, roads) : !streetLink(t, n)) continue;
    if (!entrance || routes.get(n)!.distance < routes.get(entrance)!.distance)
      entrance = n;
  }
  if (!entrance) return;
  const path = [t];
  for (let n: Tile | undefined = entrance; n; n = routes.get(n)!.next)
    path.push(n);
  return path;
}

export function chapelWalks(s: State, roads = network(s)) {
  const chapels = s.tiles.filter(
    (t) => t.building === "chapel" && t.revealed && !t.ruined,
  );
  if (!chapels.length) return [];
  const destinations = nearestTowns(s, roads, true);
  const walks: Journey[] = [];
  for (const t of chapels) {
    const path = pathToTown(s, t, roads, destinations);
    if (!path) continue;
    const seed = tileIndex(t.x, t.y);
    walks.push({
      path,
      offset: ((seed * 37) % 113) / 113,
      stepMs: 2020 + (seed % 200),
      outfit: PRIEST_OUTFIT,
    });
  }
  return walks;
}

// Use stable, staggered departures. Panning, zooming and collecting gold
// should not reset travellers or make them change into a new outfit.
export function journeys(s: State) {
  const result: Journey[] = [];
  for (const path of villagePaths(s)) {
    const end = path.at(-1)!;
    const seed = tileIndex(end.x, end.y);
    const count = Math.min(3, Math.ceil((path.length - 1) / 5));
    for (let i = 0; i < count; i++) {
      const n = (seed * 37 + i * 73) % 193;
      result.push({
        path,
        offset: (((seed * 71) % 101) / 101 + i / count) % 1,
        stepMs: 1550 + 3 * n,
        outfit: (seed + i) % outfitCount,
      });
    }
  }
  return result;
}

// A tile starts halfway between road centres. Reach the deck before
// crossing that seam and stay at full height across adjacent spans.
export function bridgeLevel(a: Tile, b: Tile, t: number) {
  const approach = b.building === "bridge" ? t : 0;
  const exit = a.building === "bridge" ? 1 - t : 0;
  return Math.min(1, 2 * (approach + exit));
}

// The time parameter counts tile lengths. A villager steps inside a settlement
// at either end of the journey, rests briefly, then walks the route in reverse.
export function travelAt(trip: Journey, ms: number) {
  const { path, offset, stepMs } = trip;
  const length = path.length - 1;
  const period = 2 * (length + pause);
  const phase = (ms / stepMs + offset * period) % period;
  const back = phase >= length + pause;
  const distance = back
    ? Math.max(0, period - pause - phase)
    : Math.min(length, phase);
  const index = Math.min(Math.floor(distance), length - 1);
  const a = path[index],
    b = path[index + 1],
    t = distance - index;
  const dx = b.x - a.x,
    dy = b.y - a.y;
  const towardRight = back ? dx < dy : dx > dy;
  const doorway = Math.min(
    isSettlement(a) || isPassage(a) ? t : 1,
    isSettlement(b) || isPassage(b) ? 1 - t : 1,
  );
  const deck = bridgeLevel(a, b, t);
  return {
    x: a.x + dx * t,
    y: a.y + dy * t,
    alpha:
      isSettlement(a) && isSettlement(b)
        ? 0
        : Math.min(1, Math.max(0, (doorway - 0.22) / 0.2)),
    towardRight,
    // Diagonal screen movement towards or away from the camera. Horizontal
    // mirroring handles the other two directions on the isometric grid.
    view: (back ? -(dx + dy) : dx + dy) < 0 ? (1 as const) : (3 as const),
    deck,
    frame: Math.floor((ms + offset * 1000) / 75) % 8,
  };
}
