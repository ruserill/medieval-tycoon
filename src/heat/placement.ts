import { sample } from "../frontier.ts";
import { getTile, isOpenWater, type State, type Tile } from "../world.ts";

// Both approved animations loop every four seconds. Keep artwork deterministic
// and separate from any action or cost of placing a building.
export const HEAT_FRAMES = 40;
export const HEAT_FRAME_MS = 100;
export const HEAT_ATLASES = {
  lilies: { width: 72, height: 34, pivot: [37, 15], columns: 28 },
  yard: { width: 112, height: 119, pivot: [56, 98], columns: 8 },
} as const;

// Row order in the packed art. Each shape has three consecutive 40-frame
// sequences. An inside corner needs a dry headland for the smaller cluster.
const groups = [
  "sprites/5", "sprites/10", "sprites/3", "sprites/6", "sprites/9", "sprites/12",
  "banks/3", "banks/6", "banks/9", "banks/12", "banks/7", "banks/11", "banks/13", "banks/14",
] as const;
const variants = ["K01", "K02", "K03"] as const;
type Bank = (typeof groups)[number];
type Neighbourhood = (x: number, y: number) => Tile | undefined;

export function bankShape(at: Neighbourhood, x: number, y: number, display = false): Bank | undefined {
  const t = at(x, y);
  // Match construction on legacy rivers without a biome. The renderer
  // can inspect an existing planting, but a second planting stays blocked.
  if (!t?.revealed || t.terrain !== "water" || isOpenWater(t) || t.bridgeAxis || t.find ||
      (t.building && !(display && t.building === "lilies"))) return;
  // Water, including water under a bridge, clockwise from the lower right.
  const right = at(x + 1, y), left = at(x, y + 1);
  const mask = (right?.terrain === "water" ? 1 : 0) | (left?.terrain === "water" ? 2 : 0)
             | (at(x - 1, y)?.terrain === "water" ? 4 : 0) | (at(x, y - 1)?.terrain === "water" ? 8 : 0);
  const rightRail = right?.revealed && right.bridgeAxis === "y";
  const leftRail = left?.revealed && left.bridgeAxis === "x";
  switch (mask) {
    // On the old maps even a single river cell can have four dry banks.
    // Use two opposing clusters, clear of the nearest diagonal bridge.
    case 0: return at(x + 1, y + 1)?.bridgeAxis === "x" ? "sprites/10" : "sprites/5";
    case 1: case 4: case 5: return "sprites/5";
    case 2: case 8: case 10: return "sprites/10";
    case 3: case 6: case 9: case 12: {
      // Avoid drawing the inner group over a bridge rail on the near arm.
      if (((mask & 1) && rightRail) || ((mask & 2) && leftRail)) return `banks/${mask}`;
      const cape = at(x + (mask & 1 ? 1 : -1), y + (mask & 2 ? 1 : -1));
      return cape && cape.terrain !== "water" ? `sprites/${mask}` : `banks/${mask}`;
    }
    case 7: case 11: case 13: case 14: return `banks/${mask}`;
    case 15: {
      // Favour a dry corner. At a river mouth all eight neighbours can
      // be water. The compact far group also fits clear of every bridge.
      const dry = (a: number, b: number) => {
        const n = at(a, b);
        return n && n.terrain !== "water";
      };
      if (dry(x - 1, y - 1)) return "banks/3";
      if (!rightRail && dry(x + 1, y - 1)) return "banks/6";
      if (!leftRail && dry(x - 1, y + 1)) return "banks/9";
      if (!leftRail && !rightRail && dry(x + 1, y + 1)) return "banks/12";
      return "banks/3";
    }
  }
}

export function lilyPlacement(s: State, { x, y }: Pick<Tile, "x" | "y">, display = false) {
  const shape = bankShape((a, b) => getTile(s, a, b), x, y, display);
  if (!shape) return;
  const seed = s.worldSeed ?? 0;
  const index = sample(x, y, seed ^ 0x13c6a9da) % variants.length;
  return {
    shape,
    variant: variants[index],
    firstFrame: (groups.indexOf(shape) * variants.length + index) * HEAT_FRAMES,
    phase: sample(x, y, seed ^ 0x457bcc9a) % HEAT_FRAMES,
  };
}

export function heatFrame(timeMs: number, firstFrame = 0, phase = 0) {
  return firstFrame + ((Math.floor(timeMs / HEAT_FRAME_MS) + phase) % HEAT_FRAMES);
}
