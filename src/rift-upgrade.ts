import { generateTile, riftRoll } from "./realms.ts";
import { riftPlot } from "./soil.ts";
import { slotForIndex, tileIndex } from "./regions.ts";
import type { State } from "./world.ts";

// Keep already discovered terrain, paid survey work, finds and all four
// squares of a village. The list stores only actual conflicts with a new
// rift, not a second map. Rifts never change the surrounding terrain.
export function upgradeRiftLand(s: State) {
  if (s.geography !== 4 || s.worldSeed === undefined) return false;
  const kept: number[] = [];
  for (let i = 0; i < s.tiles.length; i++) {
    const t = s.tiles[i];
    if (!t.biome || !riftRoll(s.worldSeed, t.x, t.y)) continue;
    const next = generateTile(s.worldSeed, t.x, t.y, 5);
    if (!riftPlot(next)) continue;
    if (t.revealed || t.work || t.find || t.building || t.partOf !== undefined)
      kept.push(tileIndex(t.x, t.y));
    else s.tiles[i] = next;
  }
  if (kept.length) s.preRiftLand = kept;
  s.geography = 5;
  return true;
}

// Restore the old ground before validating lots, buildings and survey costs.
export function restorePreRiftLand(s: State, ids: unknown) {
  if (ids === undefined) return true;
  if (s.geography !== 5 || s.worldSeed === undefined ||
      !Array.isArray(ids) || ids.length > s.tiles.length) return false;
  for (const id of ids) {
    const i = slotForIndex(s, id);
    const t = s.tiles[i];
    // A duplicate no longer points at a rift and is rejected as well.
    if (!t || !riftPlot(t)) return false;
    s.tiles[i] = generateTile(s.worldSeed, t.x, t.y, 4);
  }
  s.preRiftLand = ids;
  return true;
}
