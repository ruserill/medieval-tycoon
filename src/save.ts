import {
  type State,
  type Tile,
  type Improvement,
  advance,
  BUILDINGS,
  capacity,
  canReveal,
  distance,
  FIRST_TASK_TAPS,
  getTile,
  IMPROVEMENTS,
  carriesRoad,
  routeLink,
  landWork,
  LEVEL_NAMES,
  MAP_SIZE,
  newGame,
  OFFLINE_CAP,
  OLD_RADIUS,
  RESOURCE_KEYS,
  TEST_BALANCE,
  TICK_SECONDS,
  tileIndex,
} from "./game.ts";

// The storage key is stable so existing browsers pick up the migration automatically.
export const SAVE_KEY = "quiet-valley.v1";
const oldQuests = ["explore", "village", "farm", "lumber", "upgrade", "people"];
const integer = (n: number, min: number, max: number) =>
  Number.isSafeInteger(n) && n >= min && n <= max;

// Undiscovered tiles are deterministic. Do not write thousands of identical records on each tap.
export function serialize(s: State) {
  return JSON.stringify({
    ...s,
    mapSize: MAP_SIZE,
    tiles: s.tiles.filter((t) => t.revealed || t.work),
  });
}

function validTile(t: Tile, original: Tile, legacy: boolean) {
  if (
    typeof t.revealed !== "boolean" ||
    !["grass", "forest", "water", "hill", "vein"].includes(t.terrain)
  )
    return false;
  if (original.revealed && !t.revealed) return false;
  if (
    t.building !== undefined &&
    (typeof t.building !== "string" ||
      (t.building as string) === "forest" ||
      !Object.hasOwn(BUILDINGS, t.building) ||
      (t.terrain === "water" && t.building !== "bridge"))
  )
    return false;
  if (t.building === "bridge") {
    if (
      legacy ||
      t.terrain !== "water" ||
      (t.bridgeAxis !== "x" && t.bridgeAxis !== "y")
    )
      return false;
  } else if (t.bridgeAxis !== undefined) return false;
  if (original.building && original.building !== t.building) return false;
  if (
    (t.building === "manor" || t.building === "village") &&
    original.building !== t.building
  )
    return false;
  if (t.building && !t.revealed && t.building !== "village") return false;
  if (t.building === "tower" && t.terrain !== "hill") return false;
  if (t.building === "mine" && t.terrain !== "vein") return false;
  if (
    t.fallow !== undefined &&
    (t.fallow !== true || t.terrain !== "grass" || !t.revealed || t.building)
  )
    return false;
  if (t.building === "lumber" && !["grass", "forest"].includes(t.terrain))
    return false;
  if (
    t.planted !== undefined &&
    (t.planted !== true || t.terrain !== "forest" || !t.revealed || t.building)
  )
    return false;
  if (
    t.rank !== undefined &&
    (!t.revealed ||
      t.building !== "village" ||
      !integer(t.rank, 1, LEVEL_NAMES.length))
  )
    return false;
  if (t.taps !== undefined) {
    if (!t.revealed || (t.building !== "manor" && t.building !== "village"))
      return false;
    const max =
      t.building === "manor"
        ? FIRST_TASK_TAPS
        : TEST_BALANCE.villageWork +
          ((t.rank ?? 1) - 1) * TEST_BALANCE.villageWorkPerLevel;
    if (!integer(t.taps, 0, max)) return false;
  }
  if (
    t.work !== undefined &&
    (legacy || t.revealed || !integer(t.work, 1, landWork(distance(t)) - 1))
  )
    return false;
  return true;
}

export function parseSave(raw: string): State | null {
  try {
    const data = JSON.parse(raw);
    if (!data || ![1, 2].includes(data.version) || !Array.isArray(data.tiles))
      return null;
    const legacy = data.version === 1;
    const sparse = !legacy && data.mapSize === MAP_SIZE;
    const oldSize = 2 * OLD_RADIUS + 1;
    if (
      sparse
        ? data.tiles.length > MAP_SIZE ** 2
        : data.tiles.length !== (legacy ? oldSize ** 2 : MAP_SIZE ** 2)
    )
      return null;
    if (
      !integer(data.level, 1, legacy ? 4 : LEVEL_NAMES.length) ||
      !Number.isFinite(data.lastSaved) ||
      data.lastSaved < 0 ||
      !integer(data.explored, 0, legacy ? oldSize ** 2 : MAP_SIZE ** 2)
    )
      return null;

    const s = newGame(data.lastSaved);
    s.level = data.level;
    for (const r of RESOURCE_KEYS) {
      const n = data.resources?.[r];
      if (!Number.isFinite(n) || n < 0 || n > capacity(s, r)) return null;
      s.resources[r] = n;
    }
    if (legacy) {
      if (
        !Array.isArray(data.claimed) ||
        new Set(data.claimed).size !== data.claimed.length ||
        !data.claimed.every((id: string) => oldQuests.includes(id))
      )
        return null;
    } else {
      // Saves made before terrain clearing had neither clay nor the crew.
      if (data.clay !== undefined) {
        if (!integer(data.clay, 0, Number.MAX_SAFE_INTEGER)) return null;
        s.clay = data.clay;
      }
      for (const clock of ["tickMs", "idleMs"] as const) {
        if (!integer(data[clock], 0, TICK_SECONDS * 1000 - 1)) return null;
        s[clock] = data[clock];
      }
      if (!integer(data.settlementTaps, 0, Number.MAX_SAFE_INTEGER))
        return null;
      s.settlementTaps = data.settlementTaps;
      for (const id of Object.keys(IMPROVEMENTS) as Improvement[]) {
        const rank = data.improvements?.[id];
        // Old saves keep their restored land and start new research at zero.
        if ((id === "earthworks" || id === "cartography") && rank === undefined)
          continue;
        if (!integer(rank, 0, IMPROVEMENTS[id].max)) return null;
        s.improvements[id] = rank;
      }
    }
    const seen = new Set<number>();
    for (const t of data.tiles as Tile[]) {
      const original = getTile(s, t.x, t.y);
      if (!original || !validTile(t, original, legacy)) return null;
      // Earlier mills occupied a forest. Keep the building and clear only its own plot.
      if (t.building === "lumber" && t.terrain === "forest")
        t.terrain = "grass";
      if (
        legacy &&
        (Math.max(Math.abs(t.x), Math.abs(t.y)) > OLD_RADIUS ||
          (distance(t) <= 3 && !t.revealed))
      )
        return null;
      const i = tileIndex(t.x, t.y);
      if (seen.has(i)) return null;
      seen.add(i);
      if (sparse && !t.revealed && !t.work) return null;
      if (t.revealed || t.work) s.tiles[i] = t;
    }
    if (!seen.has(tileIndex(0, 0))) return null;
    for (const t of s.tiles) {
      if (!t.bridgeAxis) continue;
      for (const d of [-1, 1]) {
        const n = getTile(
          s,
          t.x + (t.bridgeAxis === "x" ? d : 0),
          t.y + (t.bridgeAxis === "y" ? d : 0),
        );
        if (!n?.revealed || !carriesRoad(n) || !routeLink(t, n)) return null;
      }
    }
    if (
      s.tiles.some(
        (t) => (t.work && !canReveal(s, t)) || (t.rank ?? 1) > s.level,
      )
    )
      return null;
    s.explored = s.tiles.filter((t) => t.revealed).length;
    if (!legacy && s.explored !== data.explored) return null;
    if (legacy && s.level > 1) {
      getTile(s, 0, 0)!.taps = FIRST_TASK_TAPS;
      s.settlementTaps = FIRST_TASK_TAPS;
    }
    return s;
  } catch {
    return null;
  }
}

export function restore(raw: string | null, now = Date.now()) {
  const saved = raw ? parseSave(raw) : null;
  const state = saved ?? newGame(now);
  const seconds = saved
    ? Math.min(OFFLINE_CAP, Math.max(0, (now - state.lastSaved) / 1000))
    : 0;
  const offline = advance(state, seconds, true);
  state.lastSaved = now;
  return { state, offline, seconds, invalid: !!raw && !saved };
}
