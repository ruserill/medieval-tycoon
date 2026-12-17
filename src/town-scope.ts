import {
  area,
  getTile,
  isConnected,
  isTownCentre,
  townCells,
  townCentre,
  type Tile,
  type State,
} from "./world.ts";
import {
  specialtyRadius,
  HEART_RADIUS,
  GROVE_RADIUS,
  HEART_LEVEL,
  GROVE_LEVEL,
} from "./balance.ts";
import { WORLD_RADIUS } from "./regions.ts";
import { isForestPlot, type economy } from "./economy.ts";

export const grove = (s: State, hub = getTile(s, 0, 0)!) =>
  area(s, hub, GROVE_RADIUS);
export const heart = (s: State, hub = getTile(s, 0, 0)!) =>
  area(s, hub, HEART_RADIUS);
// Uncharted neighbours are still required. Clip only at the world edge.
export function heartSize(hub: Tile) {
  const size = (n: number) =>
    1 +
    Math.min(HEART_RADIUS, WORLD_RADIUS - n) +
    Math.min(HEART_RADIUS, WORLD_RADIUS + n);
  return size(hub.x) * size(hub.y);
}
export const isNaturePlot = (t: Tile) =>
  isForestPlot(t) || (t.revealed && t.terrain === "water");

type MapInfo = Pick<ReturnType<typeof economy>, "roads" | "plots">;
export type TownScope = {
  // For global tasks the camera supplies only visible tiles, never a fake radius.
  zone: Tile[];
  marked: Tile[];
  active: boolean;
};

export function villageScope(
  s: State,
  selected: Tile,
  info: MapInfo,
  task = false,
): TownScope {
  const town = townCentre(s, selected);
  const active = isConnected(s, town, info.roads);
  if (task && (town.rank === HEART_LEVEL || town.rank === GROVE_LEVEL)) {
    const forest = town.rank === GROVE_LEVEL;
    const zone = forest ? grove(s, town) : heart(s, town);
    return {
      zone,
      marked: forest
        ? zone.filter(isNaturePlot)
        : zone.filter((t) => t.revealed),
      active,
    };
  }
  const lot = townCells(s, town);
  const radius = specialtyRadius(town.rank);
  if (!radius) return { zone: lot, marked: [], active: false };
  if (town.specialty === "gold") return { zone: lot, marked: [], active };
  const zone = new Set(lot.flatMap((t) => area(s, t, radius)));
  const marked = new Set<Tile>();
  if (active && town.specialty) {
    const building = town.specialty === "food" ? "farm" : "lumber";
    // Count producers once, and only if a working plot actually got a bonus.
    for (const { producer, bonus } of info.plots.values()) {
      if (bonus && producer.building === building && zone.has(producer))
        marked.add(producer);
    }
  }
  return {
    zone: [...zone],
    marked: [...marked],
    active: active && !!town.specialty,
  };
}

export function capitalScope(
  s: State,
  info: MapInfo,
  visible: Tile[],
): TownScope | undefined {
  switch (s.level) {
    case 2:
    case 5:
      return {
        zone: visible.filter((t) => t.revealed),
        marked: [],
        active: true,
      };
    case 3:
    case 6:
    case 8:
    case 9: {
      const need = s.level === 6 ? 4 : s.level === 8 ? 5 : 1;
      const marked = visible.filter(
        (t) =>
          t.revealed &&
          isTownCentre(t) &&
          (s.level === 3
            ? isConnected(s, t, info.roads)
            : t.building === "manor" || (t.rank ?? 1) >= need),
      );
      return { zone: [], marked, active: true };
    }
    case 4:
      return { zone: [], marked: visible.filter(isForestPlot), active: true };
    case GROVE_LEVEL: {
      const zone = grove(s);
      return { zone, marked: zone.filter(isNaturePlot), active: true };
    }
  }
}
