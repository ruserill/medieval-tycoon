import { inWorld, tileIndex } from "./regions.ts";
import type { Tile } from "./world.ts";

// Only the circles intersecting this chapter (±230). Source and selection
// rules: docs/finds.md. Coordinates refer to the centre of a plot.
const chestCentres = [
  [0, 53], [-58, -26], [-39, -112], [95, 89], [-156, 49],
  [167, -52], [0, -178], [-169, 75], [-136, -147], [100, -180],
  [188, 121], [221, -62], [-77, 218], [-208, -209],
] as const;

type FixedCentre = "ruin-small" | "wreck-caravan";
const towns: [number, number, number, FixedCentre?][] = [
  [-21, -24, 2.5, "ruin-small"],
  [-57, 0, 2.5, "ruin-small"],
  [31, 48, 2.5, "ruin-small"],
  [51, -56, 3, "ruin-small"],
  [-71, 33, 2.5, "wreck-caravan"],
  [12, -80, 2.5, "ruin-small"],
  [89, 38, 2.5, "ruin-small"],
  [-58, -86, 2.5, "ruin-small"],
  [-124, -24, 2.5],
  [76, 111, 2.5],
  [63, -122, 2.5, "ruin-small"],
  [-41, -152, 2.5],
  [-111, -119, 2.5, "ruin-small"],
  [-94, 147, 2.5],
  [-175, 13, 2.5],
  [-175, -43, 2.5],
  [23, 187, 2.5],
  [56, -183, 3.5],
  [191, 21, 2.5, "ruin-small"],
  [-109, -170, 2.5],
  [-158, 133, 2.5],
  [-199, 79, 2.5],
  [170, -146, 2.5],
  [-205, -94, 2.5],
  [90, 207, 2.5],
  [-222, -46, 2.5],
  [210, 100, 2.5],
  [140, -208, 2.5],
  [-143, 228, 2.5],
  [229, 142, 2.5],
  [216, -231, 2.5],
  [231, -221, 2.5],
];

// A radius of 1.25 covers exactly the centre and the four cardinal cells.
const richPlots = new Set<number>();
for (const [x, y] of chestCentres)
  for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]])
    richPlots.add(tileIndex(x + dx, y + dy));

const ruins = new Map<number, "core" | "edge" | FixedCentre>();
for (const [x, y, radius, fixed] of towns) {
  // A centre may lie outside the chapter while its fringe is playable.
  const extent = Math.ceil(radius) - 1;
  for (let dx = -extent; dx <= extent; dx++)
    for (let dy = -extent; dy <= extent; dy++) {
      const square = dx * dx + dy * dy;
      if (square >= radius * radius || !inWorld(x + dx) || !inWorld(y + dy))
        continue;
      const kind = !square && fixed ? fixed : square <= 1 ? "core" : "edge";
      ruins.set(tileIndex(x + dx, y + dy), kind);
    }
}

type Point = Pick<Tile, "x" | "y">;
export const richChestSite = ({ x, y }: Point) => richPlots.has(tileIndex(x, y));
export const townZone = ({ x, y }: Point) => ruins.get(tileIndex(x, y));
