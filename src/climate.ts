import { CHARCOAL, LILIES } from "./balance.ts";

// POLLUTION_ENERGY.md, ordinary world through level 23. Heat is a
// connected supply, never a resource which accumulates between cycles.
export const SMOKE_LEVEL = 12;
export const SMOKE_LIMIT = 100000;
export const INITIAL_SMOKE = SMOKE_LIMIT + 5;
export const townHeat = (rank: number) => rank <= 20 ? 0 : 30 * (rank - 19);
export const townSmoke = (rank: number) => rank <= 20 ? 0 : 30 + 10 * (rank - 20);
export const heatForLevel = (rank: number) => townHeat(rank + 1) - townHeat(rank);

const penalties = [
  [0, 0, 95], [50, 50, 90], [100, 100, 85], [200, 200, 80],
  [500, 400, 75], [750, 600, 70], [1000, 1000, 65], [1500, 1500, 60],
  [2000, 2000, 55], [3000, 2500, 50], [5000, 3500, 40],
] as const;

export function climateFactor(level: number, smoke: number, free: number) {
  if (level < SMOKE_LEVEL) return 1;
  for (let i = penalties.length - 1; i >= 0; i--) {
    const [excess, deficit, percentage] = penalties[i];
    if (smoke > SMOKE_LIMIT + excess || free < -deficit) return percentage / 100;
  }
  return smoke <= 0 ? 1.1 : 1;
}

export const climateCounts = () => ({
  quarries: 0, ports: 0, yards: 0, activeYards: 0,
  lilies: 0, forestCover: 0, townSmoke: 0, demand: 0,
});

export function climateReport(level: number, counts: ReturnType<typeof climateCounts>) {
  const sources = {
    quarries: 2 * counts.quarries, ports: 5 * counts.ports,
    yards: CHARCOAL.smoke * counts.yards, towns: counts.townSmoke,
    forests: -counts.forestCover, lilies: LILIES.smoke * counts.lilies,
  };
  const smoke = Math.max(0, Object.values(sources).reduce((sum, n) => sum + n, INITIAL_SMOKE));
  const heat = counts.activeYards * CHARCOAL.heat;
  const free = heat - counts.demand;
  const factor = climateFactor(level, smoke, free);
  return { ...counts, sources, smoke, heat, free, factor, effect: Math.round(100 * factor) - 100 };
}

export function heatError(rank: number, free: number) {
  if (rank < 20 || rank >= 23) return null;
  const cost = heatForLevel(rank);
  if (!cost || cost <= free) return null;
  return `Для повышения нужно ${cost} тепла. Не хватает ${cost - free}. Подключите угольный двор.`;
}
