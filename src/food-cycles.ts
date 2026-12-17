import type { State } from "./world.ts";
import { sample } from "./frontier.ts";

// The current chapter has neither silos nor storage research #74.
export const minimumFood = (silos = 0, storageRanks = 0) =>
  250 * silos + 5000 * storageRanks;

// Work in thousandths so the comparison at 2 and half-unit rounding are
// independent of binary representations of 0.045, 0.055, etc.
export function spoilUnits(
  stock: number,
  perThousand: number,
  offline = false,
  premium = 0,
  minimum = 0,
) {
  if (stock <= minimum || stock <= premium) return 0;
  const raw = ((stock - minimum) * perThousand) / 1000;
  const loss = Math.round(raw);
  return (offline ? raw : loss) < 2 ? 0 : loss;
}

// One reproducible draw per harvest. Looking at the forecast, saving and
// restoring, or batching several cycles must not reroll the next loss.
export function spoilRate(s: State, offset = 0) {
  if (s.improvements.cellar) return 10;
  const seed = s.classicCharts ? 0 : (s.worldSeed ?? 0);
  return 45 + (sample(seed, (s.harvests ?? 0) + offset, 0x59de4c8f) % 11);
}
export function foodLoss(s: State, offline = false) {
  return spoilUnits(s.resources.food, spoilRate(s), offline, s.premiumFood);
}
export function trimProtection(s: State) {
  if (s.premiumFood && s.premiumFood > s.resources.food) {
    if (s.resources.food > 0) s.premiumFood = s.resources.food;
    else delete s.premiumFood;
  }
}

export function offlineCycles(
  elapsed: number,
  cap: number,
  rate: number,
  tick: number,
  fullMinutes = 0,
) {
  const away = Number.isFinite(elapsed) ? Math.max(0, Math.round(elapsed)) : 0;
  const seconds = Math.min(cap, away);
  const rounded = Math.round(seconds / tick);
  const cycles = rounded > 3 ? rounded : 0;
  const full = Math.min(cycles, Math.round((fullMinutes * 60) / tick));
  const equivalent = full + (cycles - full) * rate;
  return {
    away,
    seconds,
    cycles,
    equivalent,
    harvests: Math.round(equivalent),
  };
}
