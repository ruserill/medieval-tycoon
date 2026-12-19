import type { Tile } from "./world.ts";
import { landmarkRoll, sample } from "./frontier.ts";
import { CHUNKS, HOME_CHUNK, tileIndex } from "./regions.ts";

type Ground = Pick<Tile, "terrain" | "biome">;
const axes = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
] as const;

// Keep the four working faces separate from natural outcrops. Moving
// hills into an already rocky neighbourhood made dense 3×3 patches.
function clearRing(x: number, y: number, read: (x: number, y: number) => Tile) {
  for (let dx = -2; dx <= 2; dx++) {
    for (let dy = -2; dy <= 2; dy++) {
      if (Math.abs(dx) + Math.abs(dy) <= 1) continue;
      const { terrain } = read(x + dx, y + dy);
      if (terrain === "hill" || terrain === "mountain") return false;
    }
  }
  return true;
}

// Pick natural grass centres. Trade isolated hills for plains or woodland in
// the same chart. No added rocks, cleared woods or edits to rivers/deposits.
export function hillGroups(
  seed: number,
  id: number,
  read: (x: number, y: number) => Tile,
  protectedSite: (x: number, y: number) => boolean,
  layout: "starter" | "legacy",
) {
  const changes = new Map<number, Ground>();
  const starter = layout === "starter";
  if (starter && id !== HOME_CHUNK) return changes;
  const { left, top, right, bottom, width } = CHUNKS[id];
  const height = bottom - top + 1;
  if (width < 10 || height < 10) return changes;
  const donors: Tile[] = [];
  const allowed = (x: number, y: number) =>
    Math.abs(x) + Math.abs(y) > 15 &&
    !protectedSite(x, y) &&
    !landmarkRoll(x, y);
  // A fixed stride through a shuffled starting point keeps the result
  // independent of which bank or chart was discovered first.
  const roll = (i: number, n: number) => sample(id, i, seed ^ n);
  const size = width * height;
  const start = roll(0, 511) % size;
  for (let i = 0; i < size && donors.length < 24; i++) {
    const k = (start + i * 137) % size;
    const x = left + (k % width),
      y = top + Math.floor(k / width);
    const t = read(x, y);
    if (
      t.terrain === "hill" &&
      allowed(x, y) &&
      axes.every(([dx, dy]) => {
        const { terrain } = read(x + dx, y + dy);
        return terrain !== "hill" && (!starter || terrain !== "mountain");
      })
    )
      donors.push(t);
  }
  const centres: Tile[] = [];
  const close = (x: number, y: number, t: Tile, r: number) =>
    Math.max(Math.abs(x - t.x), Math.abs(y - t.y)) <= r;
  // Only the home chart gets one planned crane site in new games.
  // Older saves must still reproduce all their clusters, including corners.
  const count = starter ? 1 : Math.min(4, Math.floor(donors.length / 5));
  for (let i = 0; i < 600 && centres.length < count; i++) {
    const x = left + 2 + (roll(i, 512) % (width - 4));
    const y = top + 2 + (roll(i, 513) % (height - 4));
    if (
      !centres.length &&
      id === HOME_CHUNK &&
      i < 250 &&
      Math.abs(x) + Math.abs(y) > 28
    )
      continue;
    if (!allowed(x, y) || centres.some((c) => close(x, y, c, 7))) continue;
    const centre = read(x, y);
    if (centre.biome !== "meadow" || changes.has(tileIndex(x, y))) continue;
    if (starter && !clearRing(x, y, read)) continue;
    const arms = centres.length === 0 ? 4 : 2 + (roll(i, 515) % 2);
    const turn = starter ? 0 : roll(i, 516) % 4;
    const corners = starter ? 0 : 1 + (roll(i, 517) % Math.min(2, arms - 1));
    const targets: Tile[] = [];
    let clear = true;
    for (let n = 0; n < arms; n++) {
      const [dx, dy] = axes[(n + turn) % 4];
      const approach = read(x + dx * 2, y + dy * 2);
      if (approach.terrain !== "grass" && approach.terrain !== "forest") {
        clear = false;
        break;
      }
      targets.push(read(x + dx, y + dy));
      if (n < corners) {
        const [cx, cy] = axes[(n + turn + 1) % 4];
        targets.push(read(x + dx + cx, y + dy + cy));
      }
    }
    if (
      !clear ||
      targets.some(
        (t) =>
          !allowed(t.x, t.y) ||
          changes.has(tileIndex(t.x, t.y)) ||
          (t.terrain !== "hill" && t.biome !== "meadow" && t.biome !== "grove"),
      )
    )
      continue;
    const swaps = targets.filter((t) => t.terrain !== "hill");
    const sources = donors.filter(
      (t) =>
        !close(x, y, t, 2) &&
        !centres.some((c) => close(t.x, t.y, c, 2)) &&
        !changes.has(tileIndex(t.x, t.y)),
    );
    if (sources.length < swaps.length) continue;
    swaps.forEach((to, j) => {
      const from = sources[j];
      changes.set(tileIndex(from.x, from.y), {
        terrain: to.terrain,
        biome: to.biome,
      });
      changes.set(tileIndex(to.x, to.y), { terrain: "hill", biome: "downs" });
    });
    centres.push(centre);
  }
  return changes;
}
