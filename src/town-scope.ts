import {
  area,
  distance,
  getTile,
  isConnected,
  isTownCentre,
  townCells,
  townCentre,
  type Tile,
  type State,
} from "./world.ts";
import { SPECIALTY_RADIUS, isForestPlot, type economy } from "./economy.ts";

export const GROVE_RADIUS = 5;
export const HEART_RADIUS = 4;
export const grove = (s: State) => area(s, getTile(s, 0, 0)!, GROVE_RADIUS);
export const heart = (s: State) =>
  area(s, getTile(s, 0, 0)!, HEART_RADIUS).filter(
    (t) => distance(t) <= HEART_RADIUS,
  );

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
): TownScope {
  const town = townCentre(s, selected);
  const active = isConnected(s, town, info.roads);
  const lot = townCells(s, town);
  if (town.specialty === "gold") return { zone: lot, marked: [], active };
  const zone = new Set(lot.flatMap((t) => area(s, t, SPECIALTY_RADIUS)));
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
          (s.level === 9 ||
            (isConnected(s, t, info.roads) &&
              (t.building === "manor" || (t.rank ?? 1) >= need))),
      );
      return { zone: [], marked, active: true };
    }
    case 4:
      return { zone: [], marked: visible.filter(isForestPlot), active: true };
    case 7:
      return { zone: heart(s), marked: [], active: true };
    case 10: {
      const zone = grove(s);
      return { zone, marked: zone.filter(isForestPlot), active: true };
    }
  }
}
