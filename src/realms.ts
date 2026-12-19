import type { Tile } from "./world.ts";
import { bogAtSea, hillOdds, mountainOdds, terrainBand } from "./biome-zones.ts";
import { hillGroups } from "./hill-groups.ts";
import { coast } from "./coast.ts";
import { landmarkRoll, sample } from "./frontier.ts";
import { townZone } from "./find-zones.ts";
import { WORLD_RADIUS, chunkId, inWorld, tileIndex } from "./regions.ts";

// Coordinates in this module are always world coordinates. Geography is
// shared, while small features and the chance to found a village use the
// permanent seed of a single campaign. Camera movement never rolls a site.
type Point = Pick<Tile, "x" | "y">;
// This version also governs plots that have never been loaded or surveyed.
export type Geography = 1 | 2 | 3 | 4 | 5 | 6;
export const CURRENT_GEOGRAPHY: Geography = 6;
export type Biome =
  | "coast"
  | "sea"
  | "lake"
  | "island"
  | "sand"
  | "marsh"
  | "mountain"
  | "moor"
  | "fjord"
  | "river"
  | "grove"
  | "downs"
  | "meadow";
export const BIOME_NAME: Record<Biome, string> = {
  coast: "Побережье",
  sea: "Открытое море",
  lake: "Озёрный край",
  island: "Острова",
  sand: "Песчаные дюны",
  marsh: "Болотистая низина",
  mountain: "Горный хребет",
  moor: "Вересковая пустошь",
  fjord: "Фьорды",
  river: "Речная долина",
  grove: "Лесная опушка",
  downs: "Нагорье",
  meadow: "Тихая долина",
};
export type Coordinate = readonly [number, number];
export const firstVillages: readonly Coordinate[] = [
  [0, 4],
  [5, -2],
];
// Thirteen original groups of four hamlets round a common market. The
// nearest settlement centre is 145 taxicab steps from the capital.
export const MARKETS: readonly Coordinate[] = [
  [62, -91],
  [-101, -71],
  [-19, -179],
  [101, -158],
  [187, -94],
  [-183, -169],
  [-173, 10],
  [-118, 106],
  [25, 189],
  [-153, 194],
  [155, 10],
  [174, 122],
  [198, 195],
];
export const DISTANT_TOWNS: readonly Coordinate[] = MARKETS.flatMap(
  ([x, y]) =>
    [
      [x - 4, y - 4],
      [x + 4, y - 4],
      [x - 4, y + 4],
      [x + 4, y + 4],
    ] as const,
);
export const FIXED_TOWNS = [...firstVillages, ...DISTANT_TOWNS];
const fixedCentres = new Set(FIXED_TOWNS.map(([x, y]) => tileIndex(x, y)));
export const isFixedTown = ({ x, y }: Point) =>
  fixedCentres.has(tileIndex(x, y));
const greatCities: readonly Coordinate[] = [
  [8, 160],
  [224, -8],
  [108, -216],
];
const fixedYards = new Set<number>();
// Reserve the full ring around each 2×2 courtyard, including corners. This
// set exists before loading any sector, so sector order never affects gold.
const fixedYardMargin = new Set<number>();
for (const [x, y] of [[-1, -1], ...FIXED_TOWNS]) {
  for (let i = x - 1; i <= x + 2; i++)
    for (let j = y - 1; j <= y + 2; j++) fixedYardMargin.add(tileIndex(i, j));
  for (const i of [x, x + 1])
    for (const j of [y, y + 1]) fixedYards.add(tileIndex(i, j));
}
const deposits = new Set(
  [
    [4, 4],
    [6, 9],
    [-4, -6],
    [-2, 9],
  ].map(([x, y]) => tileIndex(x, y)),
);
// Only eight of the ten longitudinal bands intersect this edition of the
// world. The latitudes are original. No deposit can be paved or removed.
export const GEM_SITES = [
  [-8, 11, 5],
  [131, -92, 2],
  [206, 15, 1],
  [-32, -17, 3],
  [-176, 51, 1],
  [-214, -78, 4],
  [-143, 52, 2],
  [-38, 107, 4],
  [244, -73, 5],
  [240, 106, 3],
] as const;
const gemSites = new Map<number, number>(
  GEM_SITES.filter(([x]) => Math.abs(x) <= WORLD_RADIUS).map(([x, y, n]) => [
    tileIndex(x, y),
    n,
  ]),
);
export const gemYield = (t: Point) => gemSites.get(tileIndex(t.x, t.y)) ?? 0;
const marketLand = new Set<number>();
for (const [cx, cy] of MARKETS) {
  for (let dy = -15; dy <= 15; dy++)
    for (let dx = -15; dx <= 15; dx++) {
      if (dx * dx + dy * dy <= 168 + (sample(cx + dx, cy + dy, 703) % 42))
        marketLand.add(tileIndex(cx + dx, cy + dy));
    }
}
const within = ({ x, y }: Point, [a, b]: Coordinate, r: number) =>
  Math.max(Math.abs(x - a), Math.abs(y - b)) <= r;
// The longest same-line check also covers the largest outer square (20 + 5).
export const TOWN_SEARCH_RADIUS = 25;
export const townRadius = (d: number) =>
  d <= 6
    ? 3
    : d <= 12
      ? 4
      : d <= 20
        ? 5
        : d <= 30
          ? 6
          : d <= 40
            ? 8
            : d <= 100
              ? 10
              : d <= 150
                ? 12
                : d <= 200
                  ? 15
                  : 20;

// Physical reservations apply even in deep fog. A courtyard anchored in a
// fixed yard's margin cannot clear the minimum midpoint radius in any rotation.
function reservedTownSite(p: Point) {
  const [x, y] = firstVillages[0];
  return (
    Math.abs(p.x - x) + Math.abs(p.y - y) < 6 ||
    fixedYardMargin.has(tileIndex(p.x, p.y))
  );
}

export function townChance(
  p: Point,
  others: Iterable<Point>,
  geography: Geography = CURRENT_GEOGRAPHY,
): 0 | 0.25 | 1 {
  if (
    Math.max(Math.abs(p.x), Math.abs(p.y)) > 290 ||
    (geography >= 6 && reservedTownSite(p)) ||
    MARKETS.some((c) => within(p, c, 15)) ||
    greatCities.some((c) => within(p, c, 10))
  )
    return 0;
  const d = Math.abs(p.x) + Math.abs(p.y);
  const r = townRadius(d);
  let first: Point | undefined;
  let nearLegacyTown = false;
  for (const other of others) {
    const dx = Math.abs(p.x - other.x),
      dy = Math.abs(p.y - other.y);
    const gap = Math.max(dx, dy),
      line = Math.min(dx, dy);
    if (gap > TOWN_SEARCH_RADIUS) continue;
    if (
      gap <= r ||
      (d > 8 && line === 0) ||
      (d > 20 && d < 200 && gap <= 18 && line === 1)
    )
      return 0;
    if (gap > r + 5) continue;
    // On earlier maps any qualifying neighbour lowers the chance.
    if (geography < 6) {
      if (line !== 1) nearLegacyTown = true;
      continue;
    }
    // The outer square is scanned by x, then y, independent of chart order.
    // A later town can still veto the site through any of the checks above.
    if (
      !first ||
      other.x < first.x ||
      (other.x === first.x && other.y < first.y)
    )
      first = other;
  }
  if (geography < 6) return nearLegacyTown ? 0.25 : 1;
  if (!first) return 1;
  return Math.abs(first.x - p.x) <= 1 || Math.abs(first.y - p.y) <= 1
    ? 0
    : 0.25;
}

export function acceptsTown(
  seed: number,
  t: Point,
  others: Iterable<Point>,
  geography: Geography = CURRENT_GEOGRAPHY,
) {
  const probability = townChance(t, others, geography);
  return (
    probability === 1 ||
    (probability === 0.25 && sample(t.x, t.y, seed ^ 0x754afc33) % 4 === 0)
  );
}
export const forestChance = (d: number) => (d <= 25 ? 35 : 15);
export const initialSeed = () => crypto.getRandomValues(new Uint32Array(1))[0];

// Original provinces use the documented counts and nearest distances. Bin
// their circles once so generating a chart touches only local features.
type Zone = "lake" | "island" | "marsh" | "sand" | "mountain" | "moor";
type Circle = { x: number; y: number; r: number };
const zones: Record<Zone, Map<number, Circle[]>> = {
  lake: new Map(),
  island: new Map(),
  marsh: new Map(),
  sand: new Map(),
  mountain: new Map(),
  moor: new Map(),
};
function circles(
  name: Zone,
  count: number,
  first: Circle,
  small: number,
  big: number,
  min: number,
  salt: number,
) {
  for (let n = 0, id = 0; n < count; id++) {
    const x = (sample(id, 1, salt) % 461) - 230,
      y = (sample(id, 2, salt) % 461) - 230;
    const r = small + (sample(id, 3, salt) % (big + 1 - small));
    if (n && Math.abs(x) + Math.abs(y) < min + Math.ceil(Math.SQRT2 * r))
      continue;
    const c = !n ? first : { x, y, r };
    n++;
    for (
      let j = Math.max(-230, c.y - c.r);
      j <= Math.min(230, c.y + c.r);
      j++
    ) {
      const line = zones[name].get(j) ?? [];
      line.push(c);
      zones[name].set(j, line);
    }
  }
}
circles("island", 211, { x: 10, y: 15, r: 6 }, 2, 25, 48, 1001);
circles("lake", 55, { x: 9, y: -7, r: 2 }, 2, 7, 30, 1002);
circles("sand", 43, { x: -10, y: 16, r: 4 }, 4, 16, 30, 1003);
circles("marsh", 71, { x: 21, y: -27, r: 5 }, 2, 9, 47, 1004);
circles("mountain", 16, { x: -46, y: 39, r: 12 }, 8, 22, 82, 1005);
circles("moor", 53, { x: 125, y: -130, r: 12 }, 3, 13, 239, 1006);
function zone(kind: Zone, x: number, y: number) {
  return (
    zones[kind]
      .get(y)
      ?.some((c) => (x - c.x) ** 2 + (y - c.y) ** 2 <= c.r ** 2) ?? false
  );
}
function legacyRiver(x: number, y: number) {
  // Crossings north of the manor and to the south-west of the first road.
  const north =
    -4 - Math.round(Math.abs(x) * 0.19 + 1.4 * (1 - Math.cos(x / 3)));
  if (y === north || (y === north - 1 && Math.abs(x) % 7 < 4)) return true;
  const west = -5 - Math.round(1.7 * Math.sin(y / 3));
  if (y > north && y <= 18 && (x === west || (y > 5 && x === west - 1)))
    return true;
  if (Math.abs(x) + Math.abs(y) <= 26) return false;
  const branch = Math.round((x - 18) / 66);
  const bank =
    18 +
    66 * branch +
    Math.round(7 * Math.sin(y / 11 + branch) + 5 * Math.sin(y / 23));
  return x === bank || (x === bank + 1 && y % 11 !== 0);
}
function fringe(x: number, y: number) {
  return Math.max(
    x - 25,
    y - 15 + Math.round(0.18 * x),
    -45 + Math.round(0.65 * y) - x,
  );
}
// A bend owns a cell. Joining successive points along the axes, instead of
// rounding the two banks independently, leaves a single, continuous channel.
// The courses are built once, before random features or charts are rolled.
const channels = new Map<number, Coordinate>();
function channel(x: number, y: number) {
  channels.set(tileIndex(x, y), [x, y]);
}
function trace(...points: Coordinate[]) {
  let [x, y] = points[0];
  channel(x, y);
  for (const [a, b] of points.slice(1)) {
    if (a !== x && b !== y) throw new Error("Diagonal river reach");
    const dx = Math.sign(a - x),
      dy = Math.sign(b - y);
    while (x !== a || y !== b) {
      x += dx;
      y += dy;
      channel(x, y);
    }
  }
}
function tributary(x: number, end: number, outlet = x) {
  const points: Coordinate[] = [[x, -WORLD_RADIUS]];
  let a = x;
  for (
    let y = -WORLD_RADIUS + 6;
    y < end - 4;
    y += 4 + (sample(x, y, 23) % 7)
  ) {
    points.push([a, y]);
    a = x + (sample(x, y, 61) % 13) - 6;
    points.push([a, y]);
  }
  trace(...points, [a, end], [outlet, end]);
}
tributary(3, -23, 1);
trace([1, -23], [1, -13], [2, -13], [2, -12], [3, -12], [3, -5]);
trace(
  [-62, -20],
  [-45, -20],
  [-45, -18],
  [-34, -18],
  [-34, -21],
  [-24, -21],
  [-24, -17],
  [-16, -17],
  [-16, -15],
  [-10, -15],
  [-10, -16],
  [-7, -16],
  [-7, -17],
  [-5, -17],
  [-5, -11],
  [-1, -11],
  [-1, -8],
  [-6, -8],
  [-6, -5],
  [-2, -5],
  [-2, -4],
  [1, -4],
  [1, -5],
  [5, -5],
  [5, -6],
  [8, -6],
);
// Lake outlet, routed around the eastern village's full 2×2 courtyard.
trace(
  [8, -6],
  [8, -2],
  [7, -2],
  [7, 0],
  [6, 0],
  [6, 5],
  [5, 5],
  [5, 10],
  [2, 10],
  [2, 12],
  [-1, 12],
  [-1, 14],
  [0, 14],
  [0, 18],
);
tributary(-147, -126, -141);
tributary(-76, -30);
tributary(36, 0);
tributary(76, -30);
tributary(137, -99);

// The old island circles and lake priority are part of the save format:
// even a lake on the old ocean must regenerate with its original label.
function legacyCoast(
  seed: number, x: number, y: number, d: number, geography: Geography, market: boolean,
) {
  if (!market && d >= 14 && zone("lake", x, y)) return "lake";
  const sea = fringe(x, y);
  if (d >= 151 && sea > 0 && Math.sin(x / 6 + y / 7) + Math.cos(y / 11) > 1.65)
    return "fjord";
  if (market || (d >= 20 && zone("island", x, y))) return "island";
  if (sea <= 0 || (y < -24 && x > 25 && x < 25 + (-y - 24) * 0.69))
    return "meadow";
  const chance = geography >= 4 ? (sea === 1 ? 5000 : 9000) : sea * 3500;
  return sea > 2 || sample(x, y, seed ^ 30) % 10000 < chance ? "sea" : "coast";
}

// The coast checks every plot. A single mask keeps that pass independent
// of chart order without probing four sets for every square of the world.
let drySites: Uint8Array | undefined;
function reservedDry(id: number) {
  if (!drySites) {
    // The original 50×50 chart occupies its own ID range.
    drySites = new Uint8Array(tileIndex(WORLD_RADIUS, WORLD_RADIUS) + 1);
    for (const sites of [fixedYards, marketLand, gemSites, deposits])
      for (const site of sites.keys()) drySites[site] = 1;
  }
  return drySites[id] === 1;
}

// Name the banks of narrow northern inlets without changing the coastline.
function fjordBank(seed: number, x: number, y: number) {
  return shoreSteps.some(([dx, dy]) => {
    for (let step = 1; step <= 7; step++) {
      const u = x + step * dx, v = y + step * dy;
      if (!inWorld(u) || !inWorld(v)) break;
      const bank = coast(seed, u, v, reservedDry);
      if (bank !== "sea") return step > 1 && (bank === "meadow" || bank === "coast");
    }
    return false;
  });
}

function baseTile(
  seed: number,
  x: number,
  y: number,
  geography: Geography,
  oldMouth = false,
): Tile {
  const d = Math.abs(x) + Math.abs(y),
    id = tileIndex(x, y);
  const tile = (terrain: Tile["terrain"], biome: Biome): Tile => ({
    x,
    y,
    terrain,
    biome,
    revealed: false,
  });
  if (
    fixedYards.has(id) ||
    (x === 0 && y >= 1 && y <= 3) ||
    (y === 0 && x > 0 && x <= 5) ||
    (x === 5 && y === -1)
  )
    return tile("grass", "meadow");
  // Use the same biome for a retired seam so saved discoveries remain valid.
  const gold = () => tile(fixedYardMargin.has(id) ? "grass" : "vein", "downs");
  if (deposits.has(id)) return gold();
  if (gemSites.has(id)) return tile("vein", "downs");
  const market = marketLand.has(id);
  const salt = (n: number) => sample(x, y, seed ^ n) % 10000;
  const shore = geography >= 6
    ? coast(seed, x, y, reservedDry)
    : legacyCoast(seed, x, y, d, geography, market);
  const ordinary = shore === "fjord" ? "fjord"
    : market || shore === "island" ? "island" : "meadow";
  const mountain = () =>
    tile(geography === 1 ? "hill" : "mountain", "mountain");
  const swamp = (rocks: boolean): Tile => rocks
    ? { ...tile("grass", "marsh"), soil: "rockSwamp" }
    : tile("grass", "marsh");
  const water = (body: "lake" | "sea") =>
    geography >= 4 && bogAtSea(id, salt(59)) ? swamp(salt(60) < 3500) : tile("water", body);
  if (shore === "lake") return water("lake");
  if (geography >= 4 && shore === "sea") return water("sea");
  if (geography >= 2 && channels.has(id)) {
    // The sea owns the irregular first two coastal rows too. A channel can
    // cut through land, but must never override an existing ocean cell.
    return tile("water", shore === "sea" && (!oldMouth || fringe(x, y) > 2) ? "sea" : "river");
  }
  if (geography >= 4 && d > 15) {
    // Random rolls are stable per plot, including when generating an adjacent
    // chart first. Dry and mountain bands exclude ordinary random land.
    const band = terrainBand(id);
    const desert = (): Tile => ({ ...tile("grass", "sand"), soil: "desert" });
    if (band === "bogCentre") return swamp(false);
    if (band === "bogInner") {
      if (salt(51) < 3500) return swamp(true);
      if (salt(52) < 7500) return swamp(false);
    }
    if (band === "bogOuter" && salt(52) < 3500) return swamp(false);
    const dry = band === "dry" || band === "arid";
    if (!dry && band !== "range") {
      if (d > 50 && salt(31) < 85) return swamp(false);
      if (d > 75 && salt(53) < 85) return swamp(true);
    }
    if (salt(34) < 65) return gold();
    if (dry) {
      if (band === "dry" && salt(21) >= 8500) return tile("grass", "meadow");
      return salt(54) < 5000 ? desert() : tile("grass", "sand");
    }
    if (band === "range")
      return salt(23) < 8500 ? mountain() : tile("hill", "downs");
    if (shore === "coast" && !market) return tile("grass", "coast");
    if (d > 130 && (salt(32) < 150 || (d >= 239 && zone("moor", x, y) && salt(24) < 8500)))
      return tile("grass", "moor");
    if (salt(36) < forestChance(d) * 100) return tile("forest", "grove");
    if (salt(35) < hillOdds(x, y, d)) return tile("hill", "downs");
    if (salt(33) < mountainOdds(x, y, d)) return mountain();
    if (!band && d > 50) {
      if (salt(55) < 800) return desert();
      if (salt(56) < 500) return tile("grass", "sand");
    }
    if (geography >= 6 && ordinary === "meadow" && y < 0 && d >= 151 && fjordBank(seed, x, y))
      return tile("grass", "fjord");
    return tile("grass", ordinary);
  }
  // Old saves must still reproduce unopened plots, borders and paid work.
  const dunes = d >= 21 && zone("sand", x, y);
  const mountains = d >= 69 && zone("mountain", x, y);
  const marsh = d >= 42 && zone("marsh", x, y);
  const moor = d >= 239 && zone("moor", x, y);
  if (!market && dunes && salt(21) < 8500) return tile("grass", "sand");
  if (!market && marsh && salt(22) < 8500) return tile("grass", "marsh");
  if (!market && mountains)
    return salt(23) < 8500 ? mountain() : tile("hill", "downs");
  if (!market && moor && salt(24) < 8500) return tile("grass", "moor");
  if (shore === "sea") return tile("water", "sea");
  if (geography === 1 && !market && legacyRiver(x, y))
    return tile("water", "river");
  if (shore === "coast" && !market) return tile("grass", "coast");
  if (d > 50 && salt(31) < 85) return tile("grass", "marsh");
  if (d > 130 && salt(32) < 150) return tile("grass", "moor");
  if (d > 30 && salt(33) < (x < 0 || y > 0 ? 1100 : 600)) return mountain();
  if (d > 15 && salt(34) < 65) return gold();
  if (d > 4 && salt(35) < 460) return tile("hill", "downs");
  if (salt(36) < forestChance(d) * 100) return tile("forest", "grove");
  return tile("grass", ordinary);
}

// Follow the sea upstream through cells without two banks. Read both sides
// of sector boundaries from the same raw map, never from explored tiles.
const shoreSteps = [[1, 0], [0, 1], [-1, 0], [0, -1]] as const;
type Outlet = "sea" | "lake";
function riverOutlets(seed: number, version: Geography) {
  const outlets = new Map<number, Outlet>();
  const reaches = new Map<number, Tile[]>();
  const raw = (x: number, y: number) => baseTile(seed, x, y, version);
  const body = (t: Tile) => outlets.get(tileIndex(t.x, t.y)) ?? t.biome;
  for (const [id, [x, y]] of channels) {
    if (version < 6 && fringe(x, y) < 0) continue;
    if (raw(x, y).biome !== "river") continue;
    reaches.set(id, shoreSteps.map(([dx, dy]) => raw(x + dx, y + dy)));
  }

  // A v6 lake is enclosed when the coastline is built. Only a widened
  // river mouth can turn it into a bay. Flood across shared sides, not
  // diagonals or the stretches of river that still have two banks.
  function openBay(start: Tile) {
    const queue = [start];
    outlets.set(tileIndex(start.x, start.y), "sea");
    for (const t of queue) {
      for (const [dx, dy] of shoreSteps) {
        const x = t.x + dx, y = t.y + dy;
        if (!inWorld(x) || !inWorld(y)) continue;
        const id = tileIndex(x, y);
        if (outlets.get(id) === "sea") continue;
        const next = raw(x, y);
        if (body(next) !== "lake") continue;
        outlets.set(id, "sea");
        queue.push(next);
      }
    }
  }

  let changed;
  do {
    changed = false;
    for (const [id, neighbours] of reaches) {
      let water = 0, rivers = 0, sea = false;
      for (const n of neighbours) {
        if (n.terrain !== "water") continue;
        water++;
        const biome = body(n);
        if (biome === "sea") sea = true;
        else if (biome === "river") rivers++;
      }
      if (sea && (water > 2 || !rivers)) {
        outlets.set(id, "sea");
        if (version >= 6) {
          for (const n of neighbours) if (body(n) === "lake") openBay(n);
        }
      } else if (version >= 6 && !sea && !rivers && water > 0) {
        outlets.set(id, "lake");
      } else continue;
      reaches.delete(id);
      changed = true;
    }
  } while (changed);
  return outlets;
}

let mouths: { seed: number; version: Geography; outlets: Map<number, Outlet> } | undefined;
function coastalTile(seed: number, x: number, y: number, geography: Geography) {
  const tile = baseTile(seed, x, y, geography);
  if (geography < 2 || (tile.biome !== "river" && tile.biome !== "lake")) return tile;
  if (geography < 6 && (tile.biome === "lake" || fringe(x, y) < 0)) return tile;
  const version = geography >= 4 ? geography : 2;
  if (mouths?.seed !== seed || mouths.version !== version) {
    mouths = { seed, version, outlets: riverOutlets(seed, version) };
  }
  tile.biome = mouths.outlets.get(tileIndex(x, y)) ?? tile.biome;
  return tile;
}

// Only used to recognise the exact former channel when loading a saved
// river plot now belonging to the sea. Other biome mismatches stay invalid.
export function formerChannel(seed: number, { x, y }: Point) {
  return baseTile(seed, x, y, 2, true).biome === "river";
}

// Keep only the handful of substitutions per chart, never mutable game tiles.
// Data from a different campaign cannot affect the result of a fresh roll.
let hillSeed: number | undefined;
let hillVersion: Geography | undefined;
const groups = new Map<number, ReturnType<typeof hillGroups>>();

function groundBeforeRifts(
  seed: number,
  x: number,
  y: number,
  geography: Geography,
): Tile {
  const tile = coastalTile(seed, x, y, geography);
  if (
    geography < 3 ||
    Math.abs(x) + Math.abs(y) <= 15 ||
    (tile.biome !== "grove" &&
      tile.biome !== "meadow" &&
      tile.terrain !== "hill")
  )
    return tile;
  const id = chunkId(x, y);
  if (hillSeed !== seed || hillVersion !== geography) {
    hillVersion = geography;
    groups.clear();
    hillSeed = seed;
  }
  let layout = groups.get(id);
  if (!layout) {
    layout = hillGroups(
      seed,
      id,
      (x, y) => baseTile(seed, x, y, geography),
      (x, y) =>
        fixedYards.has(tileIndex(x, y)) ||
        (geography >= 4 ? !!terrainBand(tileIndex(x, y)) :
          Math.abs(x) + Math.abs(y) >= 69 && zone("mountain", x, y)),
      geography >= 6 ? "starter" : "legacy",
    );
    groups.set(id, layout);
  }
  const replacement = layout.get(tileIndex(x, y));
  if (replacement) Object.assign(tile, replacement);
  return tile;
}

// BIOMES_GENERATION §6. The second roll selects the size of an existing
// rift, not a second chance to create one. One roll per coordinate and seed.
export function riftRoll(seed: number, x: number, y: number) {
  const d = Math.abs(x) + Math.abs(y);
  if (d < 46) return;
  const chance = x < 0 && y > 0 ? 0.045 * Math.abs((d - 200) * 0.012) : 0.01;
  if (sample(x, y, seed ^ 1101) / 2 ** 32 >= chance) return;
  return d >= 66 && sample(x, y, seed ^ 1102) / 2 ** 32 < (5 + 0.05 * d) / 100
    ? "largeRift" : "smallRift";
}

export function generateTile(
  seed: number,
  x: number,
  y: number,
  geography: Geography = CURRENT_GEOGRAPHY,
): Tile {
  // Keep the entire v4 relief and its hill clusters stable. Only ordinary
  // open ground and the late random sand/desert rolls can give way to a rift.
  const t = groundBeforeRifts(seed, x, y, geography === 5 ? 4 : geography);
  if (geography < 5 || t.terrain !== "grass" ||
      (t.biome !== "meadow" && t.biome !== "island" && t.biome !== "fjord" && t.biome !== "sand"))
    return t;
  const soil = riftRoll(seed, x, y);
  if (!soil) return t;
  const id = tileIndex(x, y);
  if (fixedYards.has(id) || marketLand.has(id) || terrainBand(id) ||
      townZone(t) || landmarkRoll(x, y)) return t;
  t.biome = "meadow";
  t.soil = soil;
  return t;
}

// Only a former gold roll can give natural grass in the downs biome.
export function retiredGoldVein(original: Tile) {
  return (
    original.terrain === "grass" &&
    original.biome === "downs" &&
    fixedYardMargin.has(tileIndex(original.x, original.y))
  );
}

export function fixedIn(id: number) {
  return FIXED_TOWNS.filter(([x, y]) => chunkId(x, y) === id);
}
