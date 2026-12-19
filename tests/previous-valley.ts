import { startFinds } from "../src/finds.ts";
import { startingTerrain } from "../src/world.ts";

// Pre-existing campaigns keep the shoreline, settlements and finds of v5.
export function previousValley(now: number, seed: number) {
  const state = startingTerrain(now, seed, 5);
  startFinds(state);
  return state;
}
