import { inWorld, tileIndex } from "./regions.ts";

// BIOMES_GENERATION.md, c3ff875. Only active circles intersecting this
// kingdom (including those centred beyond the edge). Distances inside
// circles are Euclidean. Chapter thresholds still use |x| + |y|.
type Zone = "desert" | "mountain" | "swamp" | "sea_swamp";
type Circle = [x: number, y: number, radius: number, strong?: true];
const circles: Record<Zone, Circle[]> = {
  desert: [
    [-10, 16, 4], [-39, -7, 6], [16, -45, 7],
    [-112, 129, 11], [-91, 224, 11], [151, 209, 8],
    [138, 234, 7], [221, -22, 7], [50, -238, 35],
    [34, -101, 12], [-41, -108, 13], [50, 80, 5],
    [-71, 107, 6], [135, -118, 5], [224, 193, 9, true],
  ],
  swamp: [
    [-16, -51, 12], [-57, -25, 5], [18, -24, 5],
    [-40, 7, 6], [68, -85, 15], [215, -127, 20],
    [-16, -232, 28], [185, 183, 11], [14, 171, 8],
    [103, 17, 13],
  ],
  sea_swamp: [
    [155, -26, 6], [235, 50, 8], [190, 120, 10],
    [107, 175, 7], [3, 185, 6], [-44, 143, 3],
    [-122, 19, 3], [-158, -63, 4], [-235, -165, 9],
  ],
  mountain: [
    [23, -58, 4.5], [-42, -48, 5.5], [-38, 31, 3.5],
    [-1, 74, 4], [-63, 95, 4], [-1, -91, 5],
    [118, -100, 3.5], [62, 129, 4], [101, 40, 5],
    [81, -157, 5], [-96, -79, 7], [-2, 146, 7],
  ],
};

type Band = "dry" | "arid" | "range" | "bogCentre" | "bogInner" | "bogOuter" |
  "seaCentre" | "seaInner" | "seaOuter";
const land = new Map<number, Band>();
const sea = new Map<number, Band>();
const mountainMargin = new Set<number>();

// Store only the band, once. Generation, peeking over sector borders and
// loading saves must use the same boundaries, including fractional radii.
for (const kind of Object.keys(circles) as Zone[]) {
  for (const [cx, cy, r, strong] of circles[kind]) {
    const world = kind === "sea_swamp" ? sea : land;
    const limit = Math.ceil(r) + Number(kind === "mountain");
    for (let x = cx - limit; x <= cx + limit; x++)
      for (let y = cy - limit; y <= cy + limit; y++) {
        if (!inWorld(x) || !inWorld(y)) continue;
        const d = Math.hypot(x - cx, y - cy);
        const id = tileIndex(x, y);
        if (kind === "mountain" && d <= r + 1) mountainMargin.add(id);
        if (d >= r || world.has(id)) continue;
        world.set(id, kind === "desert" ? strong ? "arid" : "dry" :
          kind === "mountain" ? "range" : kind === "swamp"
            ? d < 0.1 * r ? "bogCentre" : d < 0.3 * r ? "bogInner" : "bogOuter"
            : d <= 0.65 * r ? "seaCentre" : d < 0.8 * r ? "seaInner" : "seaOuter");
      }
  }
}

export const terrainBand = (id: number) => land.get(id);
export const nearRange = (x: number, y: number) => mountainMargin.has(tileIndex(x, y));
export const bogAtSea = (id: number, roll: number) => {
  const band = sea.get(id);
  return band === "seaCentre" || (band === "seaInner" && roll < 8000) ||
    (band === "seaOuter" && roll < 4000);
};

export function hillOdds(x: number, y: number, d: number) {
  if (d <= 4) return 0;
  if (d < 25) return 600;
  let k = 0.5;
  if (x < 0) k = 1 - x * 0.011 + Math.min(0, y + 150) * 0.031;
  if (y < -100 && x > 100) k += Math.abs(d - 200) * 0.025;
  return 1200 * k;
}

export function mountainOdds(x: number, y: number, d: number) {
  if (d <= 30) return 0;
  return 1200 * ((x < 0 ? 1 - x * 0.007 : 0.5) + (y < 0 ? d * 0.007 : 0));
}
