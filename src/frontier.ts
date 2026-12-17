import type { Region, Terrain, Tile } from "./world.ts";
import { CHUNKS, chunkId, inValley, WORLD_RADIUS } from "./regions.ts";

// Stable samples in world space. A river, forest or town must not change
// because a player reached it from the other bank or reloaded a save.
export function sample(x: number, y: number, salt: number) {
  let n = Math.imul(x, 0x45d9f3b) ^ Math.imul(y, 0x119de1f3) ^ salt;
  n = Math.imul(n ^ (n >>> 16), 0x7feb352d);
  n = Math.imul(n ^ (n >>> 15), 0x846ca68b);
  return (n ^ (n >>> 16)) >>> 0;
}

export function country(x: number, y: number): Region {
  const relief = Math.sin(x / 12 + y / 22) + Math.cos(y / 10 - x / 25);
  return relief > 0.8 ? "highlands" : relief < -0.65 ? "pines" : "valley";
}

// A continuation of the valley river and its meandering sister rivers.
// Consecutive rows share a bank. Rapids narrow to one cell at fords.
function river(x: number, y: number) {
  const course = Math.round((x - 5) / 71);
  const reach = 5 + course * 71;
  const bend =
    course === 0
      ? 2 * Math.sin(y / 4) +
        10 * Math.sin((Math.sign(y) * Math.max(0, Math.abs(y) - 25)) / 21)
      : 9 * Math.sin(y / 17 + course * 2) + 4 * Math.sin(y / 10 - course);
  const bank = reach + Math.round(bend);
  return x === bank || (x === bank + 1 && (y + course * 3) % 13 !== 0);
}

export function outerTerrain(x: number, y: number): Terrain {
  if (river(x, y)) return "water";
  const region = country(x, y);
  const roll = sample(x, y, 731) % 1000;
  if (roll < (region === "highlands" ? 13 : 4)) return "vein";
  if (roll < (region === "highlands" ? 195 : 56)) return "hill";
  // Groves have a shared canopy density, with individual clearings.
  const grove = Math.sin(x / 3.2 + y / 2.4) + Math.cos(y / 2.5 - x / 4.1);
  const cover = region === "pines" ? 330 : region === "highlands" ? 95 : 135;
  return sample(x, y, 991) % 1000 < cover + 108 * grove ? "forest" : "grass";
}

export const hasOuterSite = (x: number, y: number) =>
  sample(x, y, 492) % 105 === 0;
export function landmarkRoll(x: number, y: number) {
  if (x === -4 && y === -2) return "chapel";
  if (x === 2 && y === -4) return "windmill";
  const seed = Math.abs(137 * x + 73 * y + x * y * 17);
  // Keep the original three-way roll. Vacated sites stay meadows, so
  // removing an old building type cannot reshuffle mills or chapels.
  const roll = inValley(x, y)
    ? Math.abs(x) + Math.abs(y) > 8 && seed % 31 === 0
      ? (seed / 31) % 3
      : undefined
    : hasOuterSite(x, y)
      ? seed % 3
      : undefined;
  if (roll === 0) return "chapel";
  if (roll === 2) return "windmill";
}

export const townExclusion = (d: number) =>
  d <= 30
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

type Point = Pick<Tile, "x" | "y">;
function yard(x: number, y: number) {
  const c = CHUNKS[chunkId(x, y)];
  if (x + 1 > c.right || y + 1 > c.bottom) return false;
  for (let i = x; i <= x + 1; i++) {
    for (let j = y; j <= y + 1; j++) {
      if (outerTerrain(i, j) !== "grass" || hasOuterSite(i, j)) return false;
    }
  }
  // Reserve at least one unobstructed approach to the village street.
  return [
    [x - 1, y],
    [x, y - 1],
    [x + 2, y],
    [x, y + 2],
  ].some(
    ([i, j]) =>
      Math.abs(i) <= WORLD_RADIUS &&
      Math.abs(j) <= WORLD_RADIUS &&
      !inValley(i, j) &&
      outerTerrain(i, j) === "grass" &&
      !hasOuterSite(i, j),
  );
}

// Plan only centre coordinates, once, in increasing distance order. Checking
// neighbours before materialising charts prevents duplicates at a seam.
export function planVillages(valley: Point[]) {
  // No rule can look further than 25 squares. Use a one-bucket border
  // so even a candidate on a world corner can inspect its 3×3 vicinity.
  const span = 26;
  const stride = Math.ceil((2 * WORLD_RADIUS + 1) / span) + 2;
  const bucket = (n: number) => 1 + Math.floor((n + WORLD_RADIUS) / span);
  const buckets: Point[][] = Array.from({ length: stride * stride }, () => []);
  const index = (x: number, y: number) => bucket(x) + bucket(y) * stride;
  const remember = (site: Point) => buckets[index(site.x, site.y)].push(site);
  for (const p of valley) remember(p);
  const nearby = [
    -stride - 1,
    -stride,
    -stride + 1,
    -1,
    0,
    1,
    stride - 1,
    stride,
    stride + 1,
  ];
  const result = new Map<number, Point[]>();
  const candidates: { x: number; y: number; d: number; priority: number }[] =
    [];
  for (let y = -WORLD_RADIUS; y < WORLD_RADIUS; y += 3) {
    for (let x = -WORLD_RADIUS; x < WORLD_RADIUS; x += 3) {
      const priority = sample(x, y, 168);
      const a = x + (priority % 3),
        b = y + ((priority >>> 8) % 3);
      if (a >= WORLD_RADIUS || b >= WORLD_RADIUS || inValley(a, b)) continue;
      candidates.push({ x: a, y: b, d: Math.abs(a) + Math.abs(b), priority });
    }
  }
  candidates.sort((a, b) => a.d - b.d || a.priority - b.priority);
  next: for (const { x, y, d, priority } of candidates) {
    const radius = townExclusion(d);
    const here = index(x, y);
    for (const offset of nearby)
      for (const p of buckets[here + offset]) {
        const dx = Math.abs(p.x - x),
          dy = Math.abs(p.y - y);
        const gap = Math.max(dx, dy);
        if (gap > 25) continue;
        if (
          gap <= radius ||
          !dx ||
          !dy ||
          (d < 200 && gap <= 18 && Math.min(dx, dy) === 1) ||
          (gap <= radius + 5 && (priority & 3) !== 0)
        )
          continue next;
      }
    if (!yard(x, y)) continue;
    const id = chunkId(x, y);
    const centers = result.get(id) ?? [];
    const site = { x, y };
    remember(site);
    centers.push(site);
    result.set(id, centers);
  }
  return result;
}
