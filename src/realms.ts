import type { Tile } from "./world.ts";
import { bogAtSea, hillOdds, mountainOdds, terrainBand } from "./biome-zones.ts";
import { hillGroups } from "./hill-groups.ts";
import { landmarkRoll, sample } from "./frontier.ts";
import { townZone } from "./find-zones.ts";
import { WORLD_RADIUS, chunkId, tileIndex } from "./regions.ts";

// Coordinates in this module are always world coordinates. Geography is
// shared, while small features and the chance to found a village use the
// permanent seed of a single campaign. Camera movement never rolls a site.
type Point = Pick<Tile, "x" | "y">;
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
const greatCities: readonly Coordinate[] = [
  [8, 160],
  [224, -8],
  [108, -216],
];
const fixedYards = new Set<number>();
// Reserve the full ring around each 2×2 courtyard, including corners. This
// set exists before loading any sector, so sector order never affects gold.
const fixedGoldMargin = new Set<number>();
for (const [x, y] of [[-1, -1], ...FIXED_TOWNS]) {
  for (let i = x - 1; i <= x + 2; i++)
    for (let j = y - 1; j <= y + 2; j++) fixedGoldMargin.add(tileIndex(i, j));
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

export function townChance(p: Point, others: Iterable<Point>): 0 | 0.25 | 1 {
  const d = Math.abs(p.x) + Math.abs(p.y);
  if (
    Math.max(Math.abs(p.x), Math.abs(p.y)) > 290 ||
    MARKETS.some((c) => within(p, c, 15)) ||
    greatCities.some((c) => within(p, c, 10))
  )
    return 0;
  const r = townRadius(d);
  let near = false;
  for (const other of others) {
    const dx = Math.abs(p.x - other.x),
      dy = Math.abs(p.y - other.y);
    const gap = Math.max(dx, dy),
      line = Math.min(dx, dy);
    if (gap > 25) continue;
    if (
      gap <= r ||
      (d > 8 && line === 0) ||
      (d > 20 && d < 200 && gap <= 18 && line === 1)
    )
      return 0;
    if (gap <= r + 5 && line !== 1) near = true;
  }
  return near ? 0.25 : 1;
}

export function acceptsTown(seed: number, t: Point, others: Iterable<Point>) {
  const probability = townChance(t, others);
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
// A sparse save regenerates unseen land from this version, including at a
// chart seam. Old kingdoms retain their original banks and crossings.
export type Geography = 1 | 2 | 3 | 4 | 5;
export const CURRENT_GEOGRAPHY: Geography = 5;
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
const channels = new Set<number>();
const coastalChannels = new Map<number, Coordinate>();
function channel(x: number, y: number) {
  const id = tileIndex(x, y);
  channels.add(id);
  if (fringe(x, y) >= 0) coastalChannels.set(id, [x, y]);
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
  const gold = () => tile(fixedGoldMargin.has(id) ? "grass" : "vein", "downs");
  if (deposits.has(id)) return gold();
  if (gemSites.has(id)) return tile("vein", "downs");
  const market = marketLand.has(id);
  const salt = (n: number) => sample(x, y, seed ^ n) % 10000;
  const northland = y < -24 && x > 25 && x < 25 + (-y - 24) * 0.69;
  const sea = fringe(x, y);
  const islet = (d >= 20 && zone("island", x, y)) || market;
  const fjord =
    d >= 151 && sea > 0 && Math.sin(x / 6 + y / 7) + Math.cos(y / 11) > 1.65;
  const mountain = () =>
    tile(geography === 1 ? "hill" : "mountain", "mountain");
  const swamp = (rocks: boolean): Tile => rocks
    ? { ...tile("grass", "marsh"), soil: "rockSwamp" }
    : tile("grass", "marsh");
  const water = (body: "lake" | "sea") =>
    geography >= 4 && bogAtSea(id, salt(59)) ? swamp(salt(60) < 3500) : tile("water", body);
  if (d >= 14 && zone("lake", x, y) && !market) return water("lake");
  const ocean =
    !northland && !islet && !fjord && sea > 0 &&
    (sea > 2 || salt(30) < (geography >= 4 ? (sea === 1 ? 5000 : 9000) : sea * 3500));
  if (geography >= 4 && ocean) return water("sea");
  if (geography >= 2 && channels.has(id)) {
    // The sea owns the irregular first two coastal rows too. A channel can
    // cut through land, but must never override an existing ocean cell.
    return tile("water", ocean && (!oldMouth || sea > 2) ? "sea" : "river");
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
    if (!northland && !islet && !fjord && sea >= 1) return tile("grass", "coast");
    if (d > 130 && (salt(32) < 150 || (d >= 239 && zone("moor", x, y) && salt(24) < 8500)))
      return tile("grass", "moor");
    if (salt(36) < forestChance(d) * 100) return tile("forest", "grove");
    if (salt(35) < hillOdds(x, y, d)) return tile("hill", "downs");
    if (salt(33) < mountainOdds(x, y, d)) return mountain();
    if (!band && d > 50) {
      if (salt(55) < 800) return desert();
      if (salt(56) < 500) return tile("grass", "sand");
    }
    return tile("grass", fjord ? "fjord" : islet ? "island" : "meadow");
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
  if (ocean) return tile("water", "sea");
  if (geography === 1 && !market && legacyRiver(x, y))
    return tile("water", "river");
  if (!northland && !islet && !fjord && sea >= 1) return tile("grass", "coast");
  if (d > 50 && salt(31) < 85) return tile("grass", "marsh");
  if (d > 130 && salt(32) < 150) return tile("grass", "moor");
  if (d > 30 && salt(33) < (x < 0 || y > 0 ? 1100 : 600)) return mountain();
  if (d > 15 && salt(34) < 65) return gold();
  if (d > 4 && salt(35) < 460) return tile("hill", "downs");
  if (salt(36) < forestChance(d) * 100) return tile("forest", "grove");
  return tile("grass", fjord ? "fjord" : islet ? "island" : "meadow");
}

// A channel can also enter open water through a gap in the coast. Follow
// the sea upstream through cells without two banks. Stop at a narrow reach,
// keeping bends and inland junctions intact. Use raw geography on both sides
// of chart boundaries, regardless of which charts the player has explored.
let mouthSeed: number | undefined;
let mouthVersion: Geography | undefined;
const mouths = new Set<number>();
function openMouth(seed: number, x: number, y: number, source: Geography) {
  if (fringe(x, y) < 0) return false;
  const version = source >= 4 ? source : 2;
  if (mouthSeed !== seed || version !== mouthVersion) {
    mouthVersion = version;
    mouthSeed = seed;
    mouths.clear();
    const reaches = new Map<number, Tile[]>();
    for (const [id, [a, b]] of coastalChannels) {
      if (baseTile(seed, a, b, version).biome !== "river") continue;
      reaches.set(id, [
        baseTile(seed, a + 1, b, version),
        baseTile(seed, a, b + 1, version),
        baseTile(seed, a - 1, b, version),
        baseTile(seed, a, b - 1, version),
      ]);
    }
    let changed;
    do {
      changed = false;
      for (const [id, neighbours] of reaches) {
        let water = 0, rivers = 0, sea = false;
        for (const n of neighbours) {
          if (n.terrain !== "water") continue;
          water++;
          if (n.biome === "sea" || mouths.has(tileIndex(n.x, n.y))) sea = true;
          else if (n.biome === "river") rivers++;
        }
        if (sea && (water > 2 || !rivers)) {
          mouths.add(id);
          reaches.delete(id);
          changed = true;
        }
      }
    } while (changed);
  }
  return mouths.has(tileIndex(x, y));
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
  const tile = baseTile(seed, x, y, geography);
  if (geography >= 2 && tile.biome === "river" && openMouth(seed, x, y, geography))
    tile.biome = "sea";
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
  const t = groundBeforeRifts(seed, x, y, geography >= 4 ? 4 : geography);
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
    fixedGoldMargin.has(tileIndex(original.x, original.y))
  );
}

export function fixedIn(id: number) {
  return FIXED_TOWNS.filter(([x, y]) => chunkId(x, y) === id);
}
