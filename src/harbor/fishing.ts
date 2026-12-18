import { SHIPYARD } from "../balance.ts";
import { sample } from "../frontier.ts";
import {
  area, directions, distance, getTile, isOpenWater, key, network,
  type Fish, type State, type Tile,
} from "../world.ts";

// FISH_GENERATION.md and fish_zones.csv (5ce733c). Check real water first:
// the valley has its own islands and lakes. A zone never floods dry land.
const zones = [
  [48, 27, 1.5],
  [-33, -56, 1.5],
  [-32, 74, 2.5],
  [71, 60, 1.5],
  [-114, 30, 2.0],
  [142, -53, 2.0],
  [-54, 183, 3.0],
  [75, 166, 3.0],
  [143, 107, 2.5],
  [-175, -77, 3.0],
  [204, 49, 1.5],
  [-266, 13, 2.5],
  [281, -22, 2.5],
  [12, 323, 2.5],
  [342, 28, 2.5],
  [119, 259, 2.5],
  [86, 301, 2.5],
  [314, 84, 2.5],
  [103, -302, 2.5],
  [-237, -190, 2.0],
  [-256, 180, 2.5],
  [341, -125, 2.5],
  [-320, -149, 2.5],
  [280, -209, 2.5],
  [228, -263, 2.5],
  [-248, -248, 3.0],
  [261, 239, 2.5],
  [216, 302, 2.5],
  [-277, 281, 2.5],
  [-255, 339, 2.5],
  [-304, -301, 2.5],
  [343, 317, 2.5],
] as const;

export const FISH_LABEL: Record<Fish, string> = {
  small: "Мелкая рыба", medium: "Средняя рыба", big: "Крупная рыба", huge: "Огромная рыба",
};
export const CATCH: Record<Fish, number> = { small: 1, medium: 2, big: 4, huge: 0 };
export const largeFish = (t: Tile) => t.fish === "big" || t.fish === "huge";

// A stable roll per coordinate, independent of the order of chart discovery.
// Before full restoration the result must neither be drawn nor pay income.
export function fishRoll(s: State, t: Tile): Fish | undefined {
  if (!isOpenWater(t) || t.find === "wreck-ship" || t.find === "wreck-boat") return;
  const { x, y } = t;
  const roll = (id: number, percent: number) =>
    sample(x, y, (s.worldSeed ?? 0) ^ Math.imul(id, 0x78dde6c5)) % 100 < percent;
  let zoneSmall = false;
  for (const [cx, cy, r] of zones) {
    if (Math.abs(x - cx) > r || Math.abs(y - cy) > r) continue;
    const squared = (x - cx) ** 2 + (y - cy) ** 2;
    if (squared > r * r) continue;
    if (!squared || roll(1, 8)) return "huge";
    if (roll(2, 50)) return "big";
    if (squared <= 1 || roll(3, 80)) return "medium";
    zoneSmall = true;
    break;
  }
  const d = distance(t);
  if (d > 140 && roll(4, 2)) return "huge";
  if (d > 75 && roll(5, 5)) return "big";
  if (zoneSmall || roll(6, 20)) return "small";
  if (d > 30 && roll(7, 10)) return "medium";
}

export function restoreWater(s: State, t: Tile) {
  if (!isOpenWater(t) || !t.revealed || t.fish || t.building || t.find) return;
  const fish = fishRoll(s, t);
  const shore = directions.some(([dx, dy]) => {
    const n = getTile(s, t.x + dx, t.y + dy);
    return !n || !isOpenWater(n);
  });
  if (fish && !(shore && fish === "huge")) t.fish = fish;
  // A small wreck is rolled when the plot is restored. Only the smallest
  // shoal can be replaced. On the bank there is a second independent roll.
  if (s.finds && (!t.fish || t.fish === "small")) {
    const roll = (id: number) => sample(t.x, t.y, (s.worldSeed ?? 0) ^ id) % 100;
    if (roll(0x169de80) < 7 || (shore && roll(0x561abf5) < 14)) {
      delete t.fish;
      t.find = "wreck-boat";
    }
  }
}

// SendShipTo initially counts a launch even in a separate lake. A successful
// construction, demolition or reload recalculates supply. Autosaves, UI
// previews, other boats and harvest ticks must not consume this temporary
// state. Never add a fictitious road or a water route for a single boat.
const departures = new WeakMap<State, Set<Tile>>();
export function recheckFleet(s: State) {
  departures.delete(s);
}

export const FISHING_RADIUS = 1;
export const fishingRadius = (s: State) => FISHING_RADIUS + s.improvements.fishingNets;
export function fishingYield(s: State, t: Tile) {
  let total = 0;
  for (const cell of area(s, t, fishingRadius(s)))
    if (cell.revealed && isOpenWater(cell) && cell.fish)
      total += CATCH[cell.fish];
  return total;
}

export function fleet(s: State, roads?: ReadonlySet<string>, sea?: ReadonlySet<Tile>) {
  if (!roads || !sea) {
    const waters = new Set<Tile>();
    roads = network(s, undefined, waters);
    sea = waters;
  }
  const working = new Set<Tile>();
  let ports = 0, connected = 0, boats = 0, harvest = 0;
  if (s.level >= SHIPYARD.level) {
    for (const cell of s.tiles) {
      if (!cell.revealed) continue;
      if (cell.building === "shipyard") {
        ports++;
        if (roads.has(key(cell.x, cell.y))) connected++;
      }
      if (!cell.boat) continue;
      boats++;
      if (sea.has(cell) || departures.get(s)?.has(cell)) {
        working.add(cell);
        harvest += fishingYield(s, cell);
      }
    }
  }
  const slots = connected * (1 + s.improvements.shipSlots);
  return { ports, connected, boats, used: working.size, slots, working, sea, harvest,
    radius: ports ? SHIPYARD.reach + connected : 0 };
}

export function boatError(s: State, t: Tile, ships = fleet(s)) {
  if (s.level < SHIPYARD.boatLevel) return "Рыбалка открывается с 16-го уровня.";
  if (!t.revealed || getTile(s, t.x, t.y) !== t || !isOpenWater(t))
    return "Выберите открытую клетку моря или озера.";
  if (t.boat || t.find || t.building) return "Клетка занята.";
  if (t.fish === "huge") return "Для огромной рыбы нужна лодка побольше.";
  if (!ships.slots) return "Подключите малую верфь к замку.";
  if (ships.used >= ships.slots) return "Все лодки заняты. Верните одну или подключите ещё одну верфь.";
  return null;
}
export function sendBoat(s: State, t: Tile) {
  const ships = fleet(s);
  const error = boatError(s, t, ships);
  if (error) return error;
  t.boat = true;
  if (!ships.sea.has(t)) {
    const launched = departures.get(s) ?? new Set<Tile>();
    launched.add(t);
    departures.set(s, launched);
  }
  return null;
}
export function recallBoat(s: State, t: Tile) {
  if (!t.revealed || !t.boat || getTile(s, t.x, t.y) !== t) return "Здесь нет лодки.";
  departures.get(s)?.delete(t);
  delete t.boat;
  return null;
}
