import type { Tile } from "./world.ts";
import { sample } from "./frontier.ts";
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
for (const [x, y] of [[-1, -1], ...FIXED_TOWNS]) {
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
function river(x: number, y: number) {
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
export function generateTile(seed: number, x: number, y: number): Tile {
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
  if (deposits.has(id)) return tile("vein", "downs");
  if (gemSites.has(id)) return tile("vein", "downs");
  const market = marketLand.has(id);
  const salt = (n: number) => sample(x, y, seed ^ n) % 10000;
  const northland = y < -24 && x > 25 && x < 25 + (-y - 24) * 0.69;
  const sea = fringe(x, y);
  const islet = (d >= 20 && zone("island", x, y)) || market;
  const fjord =
    d >= 151 && sea > 0 && Math.sin(x / 6 + y / 7) + Math.cos(y / 11) > 1.65;
  const dunes = d >= 21 && zone("sand", x, y);
  const mountains = d >= 69 && zone("mountain", x, y);
  const marsh = d >= 42 && zone("marsh", x, y);
  const moor = d >= 239 && zone("moor", x, y);
  if (d >= 14 && zone("lake", x, y) && !market) return tile("water", "lake");
  if (!market && dunes && salt(21) < 8500) return tile("grass", "sand");
  if (!market && marsh && salt(22) < 8500) return tile("grass", "marsh");
  if (!market && mountains)
    return tile("hill", salt(23) < 8500 ? "mountain" : "downs");
  if (!market && moor && salt(24) < 8500) return tile("grass", "moor");
  if (
    !northland &&
    !islet &&
    !fjord &&
    sea > 0 &&
    (sea > 2 || salt(30) < sea * 3500)
  )
    return tile("water", "sea");
  if (!market && river(x, y)) return tile("water", "river");
  if (!northland && !islet && !fjord && sea >= 1) return tile("grass", "coast");
  if (d > 50 && salt(31) < 85) return tile("grass", "marsh");
  if (d > 130 && salt(32) < 150) return tile("grass", "moor");
  if (d > 30 && salt(33) < (x < 0 || y > 0 ? 1100 : 600))
    return tile("hill", "mountain");
  if (d > 15 && salt(34) < 65) return tile("vein", "downs");
  if (d > 4 && salt(35) < 460) return tile("hill", "downs");
  if (salt(36) < forestChance(d) * 100) return tile("forest", "grove");
  return tile("grass", fjord ? "fjord" : islet ? "island" : "meadow");
}

export function fixedIn(id: number) {
  return FIXED_TOWNS.filter(([x, y]) => chunkId(x, y) === id);
}
