import {
  type State,
  type Tile,
  isSettlement,
  network,
  tileIndex,
} from "./world.ts";

// A single breadth-first traversal gives a shortest path to every connected
// village. Keep complete paths, including the part outside the camera.
export function villagePaths(s: State): Tile[][] {
  const previous = new Map<Tile, Tile>();
  network(s, previous);
  const routes: Tile[][] = [];
  for (const end of previous.keys()) {
    if (end.building !== "village") continue;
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
    isSettlement(a) ? t : 1,
    isSettlement(b) ? 1 - t : 1,
  );
  const deck =
    (a.building === "bridge" ? 1 - t : 0) + (b.building === "bridge" ? t : 0);
  return {
    x: a.x + dx * t,
    y: a.y + dy * t,
    alpha: Math.min(1, Math.max(0, (doorway - 0.22) / 0.2)),
    towardRight,
    deck,
    frame: Math.floor((ms + offset * 1000) / 135) % 4,
  };
}
