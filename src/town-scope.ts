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

export const CHAPTER_RADIUS = 6;

// A village also has a separate area where its profession helps producers.
// Task hints, outlines and checkmarks all use the task centred on the hub.
export function nearbyTask(rank: number, hub: Tile) {
  if (rank === HEART_LEVEL && hub.building === "village")
    return { radius: HEART_RADIUS, nature: false };
  if (rank === GROVE_LEVEL) return { radius: GROVE_RADIUS, nature: true };
  if (rank === 16) return { radius: CHAPTER_RADIUS, nature: false };
  if (rank === 21 && Math.max(Math.abs(hub.x), Math.abs(hub.y)) + CHAPTER_RADIUS <= WORLD_RADIUS)
    return { radius: CHAPTER_RADIUS, nature: true };
}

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
  const target = task && nearbyTask(town.rank ?? 1, town);
  if (target) return taskScope(s, town, target, active);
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

function taskScope(
  s: State, hub: Tile, target: NonNullable<ReturnType<typeof nearbyTask>>, active: boolean,
) {
  const zone = area(s, hub, target.radius);
  return { zone, marked: zone.filter(target.nature ? isNaturePlot : t => t.revealed), active };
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
    default: {
      const hub = getTile(s, 0, 0)!;
      const target = nearbyTask(s.level, hub);
      if (target) return taskScope(s, hub, target, true);
    }
  }
}
