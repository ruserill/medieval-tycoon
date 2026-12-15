import type { Improvement } from "./balance.ts";
import { TEST_BALANCE, SCOUT_RADIUS, RUIN_RADIUS } from "./balance.ts";

export type Resource = "gold" | "wood" | "food";
export type Resources = Record<Resource, number>;
export type Terrain = "grass" | "forest" | "water" | "hill" | "vein";
export type Building =
  | "manor"
  | "village"
  | "road"
  | "bridge"
  | "farm"
  | "lumber"
  | "house"
  | "tower"
  | "mine";
export type Buildable =
  | Exclude<Building, "manor" | "village" | "bridge">
  | "forest";
export interface Tile {
  x: number;
  y: number;
  terrain: Terrain;
  revealed: boolean;
  building?: Building;
  bridgeAxis?: "x" | "y";
  work?: number;
  planted?: boolean;
  // Only an explicit choice to leave an otherwise farmable plot empty.
  fallow?: true;
  rank?: number;
  // Saved as "taps" for compatibility. Villages store development points,
  // while the manor tracks actual taps for the introductory quest.
  taps?: number;
}
export interface State {
  version: 2;
  resources: Resources;
  // Collected once per hill. Unlike basic resources, clay has no periodic rate.
  clay: number;
  level: number;
  tiles: Tile[];
  explored: number;
  settlementTaps: number;
  improvements: Record<Improvement, number>;
  tickMs: number;
  idleMs: number;
  lastSaved: number;
}

// The even-sided playtest board has its manor at (0,0), one of the four central squares.
export const MAP_SIZE = 50;
export const MAP_MIN = -Math.floor(MAP_SIZE / 2);
export const MAP_MAX = MAP_MIN + MAP_SIZE - 1;
export const OLD_RADIUS = 6;
export const key = (x: number, y: number) => `${x},${y}`;
const inBounds = (n: number) =>
  Number.isInteger(n) && n >= MAP_MIN && n <= MAP_MAX;
export const tileIndex = (x: number, y: number) =>
  (y - MAP_MIN) * MAP_SIZE + x - MAP_MIN;
export const getTile = (s: State, x: number, y: number): Tile | undefined =>
  inBounds(x) && inBounds(y) ? s.tiles[tileIndex(x, y)] : undefined;
export const directions = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;
export const distance = (t: Tile) => Math.abs(t.x) + Math.abs(t.y);
export const canReveal = (s: State, t: Tile) =>
  !t.revealed &&
  directions.some(([dx, dy]) => getTile(s, t.x + dx, t.y + dy)?.revealed);

function terrainAt(x: number, y: number): Terrain {
  const bank = 5 + Math.round(2 * Math.sin(y / 4));
  const river =
    Math.abs(y) <= OLD_RADIUS
      ? x === 5 || (x === 4 && y <= -3) || (x === 6 && y >= 3)
      : (x === bank || x === bank + 1) && Math.abs(y) % 12 !== 8;
  if (river) return "water";
  if (x === 0 && Math.abs(y) <= 4) return "grass";
  if (x === 1 && y === 1) return "grass";
  if (x === -1 && y === 1) return "forest";
  if (x === -2 && y === 2) return "hill";
  if (x === 2 && y === -2) return "vein";
  const n = Math.abs((x * 73 + y * 137 + x * y * 31 + 401) % 17);
  if (Math.abs(x) + Math.abs(y) > 4) {
    const stone = Math.abs((x * 337 + y * 43 + x * y * 13 + 19) % 89);
    if (stone < 3) return "vein";
    if (stone < 11) return "hill";
  }
  return n < 6 ? "forest" : "grass";
}
export function newGame(now = Date.now()): State {
  const tiles: Tile[] = [];
  for (let y = MAP_MIN; y <= MAP_MAX; y++) {
    for (let x = MAP_MIN; x <= MAP_MAX; x++) {
      tiles.push({
        x,
        y,
        terrain: terrainAt(x, y),
        revealed: x === 0 && y === 0,
      });
    }
  }
  const s: State = {
    version: 2,
    resources: { ...TEST_BALANCE.start },
    clay: 0,
    level: 1,
    tiles,
    explored: 1,
    settlementTaps: 0,
    improvements: {
      purse: 0,
      guild: 0,
      ledger: 0,
      discount: 0,
      earthworks: 0,
      strength: 0,
      cartography: 0,
      scouts: 0,
    },
    tickMs: 0,
    idleMs: 0,
    lastSaved: now,
  };
  const place = (x: number, y: number, building: "manor" | "village") =>
    Object.assign(getTile(s, x, y)!, { terrain: "grass", building });
  // Keep the four villages of the old map and distribute others across the new land.
  for (let row = -3; row <= 3; row++) {
    for (let col = -3; col <= 3; col++) {
      const x = col * 7 + ((row * 13 + col * 17) % 3);
      const y = row * 7 + ((row * 17 - col * 13) % 3);
      if (Math.max(Math.abs(x), Math.abs(y)) <= OLD_RADIUS) continue;
      if (getTile(s, x, y)?.terrain !== "water") place(x, y, "village");
    }
  }
  place(0, 0, "manor");
  place(-3, 0, "village");
  place(3, -1, "village");
  place(0, 4, "village");
  place(-4, 3, "village");
  return s;
}

export const isRoute = (t: Tile) =>
  t.building === "road" || t.building === "bridge";
export const isSettlement = (t: Tile) =>
  t.building === "manor" || t.building === "village";
export const canDemolish = (t: Tile) =>
  t.revealed && !!t.building && !isSettlement(t);
// The street through a settlement can join several roads at no extra cost.
export const carriesRoad = (t: Tile) => isRoute(t) || isSettlement(t);
// Bridges have two ends. A road on the bank beside the deck cannot enter sideways.
export function routeLink(a: Tile, b: Tile) {
  const axis = a.x === b.x ? "y" : "x";
  return (
    Math.abs(a.x - b.x) + Math.abs(a.y - b.y) === 1 &&
    (!a.bridgeAxis || a.bridgeAxis === axis) &&
    (!b.bridgeAxis || b.bridgeAxis === axis)
  );
}

// Only the manor supplies an initial connection. Detached villages stay idle.
export function network(s: State, previous?: Map<Tile, Tile>): Set<string> {
  const connected = new Set<string>(["0,0"]);
  const queue = [getTile(s, 0, 0)!];
  for (let i = 0; i < queue.length; i++) {
    const t = queue[i];
    for (const [dx, dy] of directions) {
      const next = getTile(s, t.x + dx, t.y + dy);
      if (!next?.revealed || !carriesRoad(next) || !routeLink(t, next))
        continue;
      const k = key(next.x, next.y);
      if (connected.has(k)) continue;
      connected.add(k);
      previous?.set(next, t);
      queue.push(next);
    }
  }
  return connected;
}

// A village street can serve an adjacent farm or mill. The manor still needs
// an approach road, and a bridge is not a building site entrance.
export function roadAccess(t: Tile, n: Tile, roads: ReadonlySet<string>) {
  return (
    n.revealed &&
    (n.building === "road" || n.building === "village") &&
    routeLink(t, n) &&
    roads.has(key(n.x, n.y))
  );
}
export function hasRoad(s: State, t: Tile, roads = network(s)) {
  return directions.some(([dx, dy]) => {
    const n = getTile(s, t.x + dx, t.y + dy);
    return n && roadAccess(t, n, roads);
  });
}

export function isConnected(s: State, t: Tile, roads = network(s)): boolean {
  if (!t.revealed) return false;
  if (t.building === "farm" || t.building === "lumber")
    return hasRoad(s, t, roads);
  if (carriesRoad(t)) return roads.has(key(t.x, t.y));
  return besideNetwork(s, t, roads);
}
export function besideNetwork(s: State, t: Tile, roads: ReadonlySet<string>) {
  return directions.some(([dx, dy]) => {
    const n = getTile(s, t.x + dx, t.y + dy);
    return !!n && roads.has(key(n.x, n.y)) && routeLink(t, n);
  });
}

export function area(s: State, center: Tile, radius: number) {
  const tiles: Tile[] = [];
  for (let x = center.x - radius; x <= center.x + radius; x++) {
    for (let y = center.y - radius; y <= center.y + radius; y++) {
      const tile = getTile(s, x, y);
      if (tile) tiles.push(tile);
    }
  }
  return tiles;
}

export const ruinRadius = (s: State) =>
  RUIN_RADIUS + s.improvements.cartography;
export const towerRadius = (s: State) => SCOUT_RADIUS + s.improvements.scouts;

export function scoutedTiles(s: State, roads = network(s), except?: Tile) {
  const visible = new Set<Tile>();
  for (const t of s.tiles) {
    if (
      t === except ||
      t.building !== "tower" ||
      (!s.improvements.scouts && !isConnected(s, t, roads))
    )
      continue;
    for (const n of area(s, t, towerRadius(s))) {
      if (!n.revealed) visible.add(n);
    }
  }
  return visible;
}

export type RuinKind = Terrain | "village";
export const ruinKind = (tile: Tile): RuinKind =>
  tile.building === "village" ? "village" : tile.terrain;

// Each ring starts at the last one. Only restored tiles seed the first ring.
// Tower vision is added last so cartography never spreads from a tower's edge.
export type RuinSight = number | "tower";
export function visibleRuins(s: State, roads = network(s), except?: Tile) {
  const ruins = new Map<Tile, RuinSight>();
  let front = s.tiles.filter((t) => t.revealed);
  const radius = ruinRadius(s);
  for (let step = 1; step <= radius && front.length; step++) {
    const next: Tile[] = [];
    for (const t of front) {
      for (const [dx, dy] of directions) {
        const n = getTile(s, t.x + dx, t.y + dy);
        if (!n || n.revealed || ruins.has(n)) continue;
        ruins.set(n, step);
        next.push(n);
      }
    }
    front = next;
  }
  for (const t of scoutedTiles(s, roads, except)) ruins.set(t, "tower");
  return ruins;
}

// Only the selected hill's contribution. The comparison is the same before
// construction and before demolition. No visibility changes are committed.
export function towerPreview(s: State, t: Tile, roads = network(s)) {
  const otherSight = visibleRuins(s, roads, t);
  const extra = area(s, t, towerRadius(s)).filter(
    (n) => !n.revealed && !otherSight.has(n),
  );
  return {
    active: Boolean(s.improvements.scouts) || isConnected(s, t, roads),
    extra,
  };
}
