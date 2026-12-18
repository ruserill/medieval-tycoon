import {
  ACTOR_ORDER, BOAT_OFFSET, FISH_OFFSETS, INSHORE_BOAT, INSHORE_FISH,
  FISH_START, type Stock,
} from "./placement";

type Coord = { x: number; y: number };
export type Site = Coord & { id: Stock; boat?: boolean; phase?: number };
type Water = "stock" | "inshore" | "west-stock";
type Boat = "seiner" | "west-seiner";
type Mode = "open" | "inshore" | "market" | "free";
type Offset = readonly [number, number];
export type Spot = Coord & {
  id: Stock;
  mode: Mode;
  first: number;
  phase: number;
  fish: Water;
  boat: Boat | null;
  fishOffset: Offset;
  boatOffset: Offset;
};

const key = (x: number, y: number) => x + "," + y;

// Compute only when the set of sites changes. Use all site coordinates,
// including idle shoals just outside the viewport. A pan or a boat toggle
// must not move any neighbouring vessel or alter a cell's contents.
export function plan(sites: readonly Site[], wharves: readonly Coord[]): Spot[] {
  const quays = new Set(wharves.map(({ x, y }) => key(x, y)));
  const pools = new Set(sites.map(({ x, y }) => key(x, y)));
  if (pools.size !== sites.length) throw Error("Duplicate fishing site");

  function modeAt({x, y, boat}: Site): Mode {
    if (quays.has(key(x, y))) throw Error("A wharf cannot share the boat cell");
    if (boat === false) return "free";
    // The fish market faces the front-left diamond in this projection.
    if (quays.has(key(x, y - 1))) return "market";
    for (let dx = -1; dx <= 1; dx++)
      for (let dy = -1; dy <= 1; dy++) {
        if (dx === 0 && dy === 0) continue;
        const adjacent = key(x + dx, y + dy);
        if (pools.has(adjacent) || quays.has(adjacent)) return "inshore";
      }
    return "open";
  }

  return sites.map((site): Spot => {
    const {x, y, id, phase = 0} = site;
    const mode = modeAt(site);
    return {
      x, y, id, mode, first: FISH_START[id], phase,
      fish: mode === "market" ? "west-stock" : mode === "inshore" ? "inshore" : "stock",
      boat: mode === "market" ? "west-seiner" : mode === "free" ? null : "seiner",
      boatOffset: mode === "open" ? BOAT_OFFSET : INSHORE_BOAT,
      fishOffset: mode === "open" ? FISH_OFFSETS[id] : INSHORE_FISH,
    };
  }).sort(ACTOR_ORDER);
}
