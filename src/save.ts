import { CURRENT_GEOGRAPHY, formerChannel, initialSeed } from "./realms.ts";
import { newWallet, readWallet, startGemDay } from "./gems.ts";
import {
  type State,
  isGemSite,
  isOpenWater,
  portBank,
  FISH,
  SHIPYARD,
  CHARCOAL,
  LILIES,
  PAVING,
  lostSite,
  isGoldMine,
  royalMineGround,
  UNLOCK,
  MOUNTAIN_LEVEL,
  chunkId,
  type Tile,
  type Improvement,
  advance,
  BUILDINGS,
  BANNERS,
  SPECIALTIES,
  isWorkshop,
  isDecoration,
  isLandmark,
  capacity,
  MILL_CAPACITY,
  WOOD_STORE,
  RACK_CAPACITY,
  productivity,
  touchesBorder,
  distance,
  FIRST_TASK_TAPS,
  goldReserve,
  getTile,
  IMPROVEMENTS,
  carriesRoad,
  routeLink,
  plotWork,
  LEVEL_NAMES,
  MATERIALS,
  CRAFTS,
  FORESTS,
  isCraft,
  MAP_SIZE,
  WORLD_SIZE,
  WORLD_CELLS,
  CHUNKS,
  HOME_CHUNK,
  tileById,
  tileSlot,
  extendWorld,
  addChunk,
  newGame,
  seedValley,
  isTownCentre,
  applyFounding,
  productionLand,
  applyTownLots,
  uncoverHiddenSites,
  expandSettlements,
  townCentre,
  townCells,
  townLots,
  absence,
  offlineRate,
  foodDecay,
  OLD_RADIUS,
  RESOURCE_KEYS,
  villageTapTarget,
  TICK_SECONDS,
  tileIndex,
} from "./game.ts";
import { restoreSoil } from "./soil.ts";
import { restorePreRiftLand, upgradeRiftLand } from "./rift-upgrade.ts";

import { saveTerrain, unpackTerrain } from "./chart-save.ts";
import { isShipwreck, readJournal, validFind } from "./find-data.ts";
import { readBook } from "./reward-data.ts";
import { alignChestProgress, startFinds } from "./finds.ts";

// The original slot stays readable until the player explicitly starts over.
export const SAVE_KEY = "quiet-valley.v1";
export const BACKUP_KEY = SAVE_KEY + ".before-towns";
export const ACTIVE_RUN = SAVE_KEY + ".active";

// Each restart gets its own slot. Even a tab running the previous release
// can only autosave to its old slot, never over the new kingdom.
export function activeSaveKey(store: Storage) {
  const run = store.getItem(ACTIVE_RUN);
  return run ? SAVE_KEY + ".run." + run : SAVE_KEY;
}

export function startOver(store: Storage) {
  const old = activeSaveKey(store);
  const run = crypto.getRandomValues(new Uint32Array(4)).join("-");
  const next = SAVE_KEY + ".run." + run;
  // Commit a valid fresh save before removing the old one. A blocked or
  // full storage area must not make us silently discard the player's game.
  store.setItem(next, serialize(newGame()));
  try {
    store.setItem(ACTIVE_RUN, run);
  } catch (error) {
    store.removeItem(next);
    throw error;
  }
  store.removeItem(old);
  if (old !== SAVE_KEY) store.removeItem(SAVE_KEY);
  store.removeItem(BACKUP_KEY);
}

const oldQuests = ["explore", "village", "farm", "lumber", "upgrade", "people"];
const integer = (n: number, min: number, max: number) =>
  Number.isSafeInteger(n) && n >= min && n <= max;

// Undiscovered tiles are deterministic. Do not write thousands of identical records on each tap.
function savedMap(s: State) {
  const { chunks } = s;
  const ids = Object.keys(chunks)
    .map(Number)
    .filter((id) => id !== HOME_CHUNK)
    .sort((a, b) => chunks[a] - chunks[b]);
  return {
    mapSize: ids.length ? WORLD_SIZE : MAP_SIZE,
    ...(ids.length ? { chunks: ids } : {}),
    landRules: "hp",
    // Outer lots regenerate exactly. The starting chart may contain
    // rotated yards migrated from an older kingdom.
    towns:
      s.worldSeed === undefined
        ? townLots(s, true)
        : townLots(s).filter(([id]) => {
            const c = tileById(s, id)!;
            return !!c.biome || chunkId(c.x, c.y) === HOME_CHUNK;
          }),
    ...saveTerrain(s),
  };
}

function encode(s: State, map: ReturnType<typeof savedMap>) {
  const {
    powerTrial: _trial,
    chargeMode: _mode,
    chunks: _chunks,
    tiles: _tiles,
    ...campaign
  } = s;
  return JSON.stringify({ ...campaign, ...map });
}

export function serialize(s: State) {
  return encode(s, savedMap(s));
}

// Map actions rebuild this index before saving. Between edits only the
// clock, balances and settlement taps change. Both map formats retain
// live settlement records, so these saves still commit every tap.
export function campaignWriter() {
  let index: ReturnType<typeof savedMap> | undefined;
  let previous: State | undefined;
  return (s: State, changes: "map" | "balances" = "map") => {
    if (!index || s !== previous || changes === "map") {
      index = savedMap(s);
      previous = s;
    }
    return encode(s, index);
  };
}

function validTile(t: Tile, original: Tile, legacy: boolean) {
  if (
    typeof t.revealed !== "boolean" ||
    !["grass", "forest", "water", "hill", "mountain", "vein"].includes(
      t.terrain,
    )
  )
    return false;
  if (original.revealed && !t.revealed) return false;
  if (
    t.terrain === "mountain" &&
    ((t.building && t.building !== "quarry" && t.building !== "quarryCrane") ||
      original.terrain !== "mountain")
  )
    return false;
  if (t.partOf !== original.partOf) return false;
  if (
    t.partOf !== undefined &&
    (t.rank !== undefined ||
      t.taps !== undefined ||
      t.presses !== undefined ||
      t.goldClicks !== undefined ||
      t.work !== undefined)
  )
    return false;
  if (
    t.street !== undefined &&
    (t.street !== true || t.building !== "manor" || t.partOf === undefined)
  )
    return false;
  if (
    (original.building || isLandmark(t) || isDecoration(t)) &&
    t.terrain !== "grass"
  )
    return false;
  // Older saves allowed occupations at rank 2. Keep the choice dormant
  // until the village reaches the first local requirement.
  if (
    t.specialty !== undefined &&
    (typeof t.specialty !== "string" ||
      !Object.hasOwn(SPECIALTIES, t.specialty) ||
      t.partOf !== undefined ||
      t.building !== "village" ||
      (t.rank ?? 1) < 2)
  )
    return false;
  if (
    t.ruined !== undefined &&
    (t.ruined !== true || !isLandmark(t) || !t.revealed)
  )
    return false;
  if (
    t.tier !== undefined &&
    (!integer(t.tier, 2, 3) || !isWorkshop(t) || !t.revealed)
  )
    return false;
  if (
    t.building !== undefined &&
    (typeof t.building !== "string" ||
      (t.building as string) === "forest" ||
      !Object.hasOwn(BUILDINGS, t.building) ||
      (t.terrain === "water" && t.building !== "bridge" && t.building !== "shipyard" && t.building !== "lilies"))
  )
    return false;
  if (
    t.bridgeEnd !== undefined &&
    (t.building !== "bridge" ||
      (t.bridgeEnd !== -1 && t.bridgeEnd !== 1) ||
      isOpenWater(t))
  ) return false;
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
  if ((t.building === "woodStore" || t.building === "charcoalYard") && t.terrain !== "grass") return false;
  if (t.building === "lilies" && (t.terrain !== "water" || isOpenWater(original))) return false;
  if (t.paved !== undefined && (t.paved !== true ||
      (t.building !== "road" && t.building !== "bridge"))) return false;
  if (t.building === "quarryCrane" && !["grass", "hill", "mountain"].includes(t.terrain))
    return false;
  if (t.building === "royalMine" && !royalMineGround(original)) return false;
  if (isGoldMine(t.building) && (t.terrain !== "vein" || isGemSite(original)))
    return false;
  if (
    t.building === "gemMine" &&
    (!isGemSite(original) || t.terrain !== "vein")
  )
    return false;
  if (
    t.gemDay !== undefined &&
    (!integer(t.gemDay, 0, 100000000) || t.building !== "gemMine")
  )
    return false;
  if (original.biome && original.terrain === "vein" && t.terrain !== "vein")
    return false;
  if (
    isCraft(t.building) &&
    (t.building === "quarry"
      ? t.terrain !== "hill" && t.terrain !== "mountain"
      : t.terrain !== "grass")
  )
    return false;
  if (
    t.forestLevel !== undefined &&
    (!integer(t.forestLevel, 1, 5) ||
      t.terrain !== "forest" ||
      !t.revealed ||
      !!t.building)
  )
    return false;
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
  if (t.presses !== undefined) {
    if (
      !t.revealed ||
      !isTownCentre(t) ||
      t.taps === undefined ||
      !integer(t.presses, 0, Number.MAX_SAFE_INTEGER) ||
      !integer(t.taps, t.presses, Number.MAX_SAFE_INTEGER)
    )
      return false;
  } else if (t.taps !== undefined) {
    if (!t.revealed || (t.building !== "manor" && t.building !== "village"))
      return false;
    const max =
      t.building === "manor"
        ? FIRST_TASK_TAPS
        : // Preserve unfinished meters written before objective-based villages.
          Math.max(
            40 + ((t.rank ?? 1) - 1) * 10,
            villageTapTarget(t.rank ?? 1, t.x),
          );
    if (!integer(t.taps, 0, max)) return false;
  }
  return true;
}

// Decode and validate the original footprint before touching any plot.
export function decodeSave(raw: string, upgradeTime?: number): State | null {
  try {
    const data = JSON.parse(raw);
    if (!data || ![1, 2].includes(data.version) || !Array.isArray(data.tiles))
      return null;
    const legacy = data.version === 1;
    if (data.landRules !== undefined && data.landRules !== "hp") return null;
    const world = !legacy && data.mapSize === WORLD_SIZE;
    const sparse = world || (!legacy && data.mapSize === MAP_SIZE);
    if (!world && data.chunks !== undefined && sparse) return null;
    if (data.mapSize !== undefined && !sparse && !legacy) return null;
    const oldSize = 2 * OLD_RADIUS + 1;
    const limit = legacy ? oldSize ** 2 : world ? WORLD_CELLS : MAP_SIZE ** 2;
    if (sparse ? data.tiles.length > limit : data.tiles.length !== limit)
      return null;
    if (
      !integer(data.level, 1, legacy ? 4 : LEVEL_NAMES.length) ||
      !Number.isFinite(data.lastSaved) ||
      data.lastSaved < 0 ||
      !integer(data.explored, 0, limit)
    )
      return null;

    const seeded = data.worldSeed !== undefined;
    if (
      data.geography !== undefined &&
      (!seeded || !integer(data.geography, 1, CURRENT_GEOGRAPHY))
    )
      return null;
    if (
      seeded &&
      (!sparse ||
        !integer(data.worldSeed, 0, 0xffffffff) ||
        !Array.isArray(data.towns))
    )
      return null;
    const classic = data.classicCharts;
    if (
      classic !== undefined &&
      (!seeded ||
        !Array.isArray(classic) ||
        !classic.includes(HOME_CHUNK) ||
        classic.length > CHUNKS.length ||
        new Set(classic).size !== classic.length ||
        !classic.every(
          (id: number) =>
            id === HOME_CHUNK ||
            (integer(id, 0, CHUNKS.length - 1) && data.chunks?.includes(id)),
        ))
    )
      return null;
    const geography = data.geography ?? 1;
    const s = seedValley(
      data.lastSaved,
      classic ? undefined : data.worldSeed,
      geography,
    );
    if (classic) {
      s.worldSeed = data.worldSeed;
      s.geography = geography;
      s.classicCharts = classic;
    }
    if (world) {
      if (
        data.landRules !== "hp" ||
        !Array.isArray(data.chunks) ||
        data.chunks.length < 1 ||
        data.chunks.length >= CHUNKS.length ||
        new Set(data.chunks).size !== data.chunks.length ||
        data.chunks.some(
          (id: number) =>
            !integer(id, 0, CHUNKS.length - 1) || id === HOME_CHUNK,
        )
      )
        return null;
      for (const id of data.chunks) if (!addChunk(s, id, true)) return null;
    }
    if (!restorePreRiftLand(s, data.preRiftLand)) return null;
    if (data.towns !== undefined && (!sparse || !applyTownLots(s, data.towns)))
      return null;
    if (
      seeded &&
      s.tiles.some(
        (t) => t.biome && isTownCentre(t) && townCells(s, t).length !== 4,
      )
    )
      return null;
    if (!world && (data.grid !== undefined || data.palette !== undefined))
      return null;
    if (!unpackTerrain(s, data)) return null;
    if (data.finds !== undefined) {
      const journal = readJournal(data.finds, data.level);
      if (!journal) return null;
      s.finds = journal;
    }
    s.level = data.level;
    if (data.materials !== undefined) {
      for (const m of MATERIALS) {
        const n = data.materials?.[m];
        if (!Number.isFinite(n) || n < 0 || n > Number.MAX_SAFE_INTEGER)
          return null;
        s.materials[m] = n;
      }
    }
    if (data.gems !== undefined) {
      const gems = readWallet(
        data.gems,
        s.level,
        upgradeTime ?? data.lastSaved,
      );
      if (!gems) return null;
      s.gems = gems;
    } else if (upgradeTime !== undefined) s.gems = newWallet(upgradeTime);
    if (data.rewards !== undefined) {
      const book = readBook(data.rewards);
      if (!book) return null;
      s.rewards = book;
    }
    if (data.banner !== undefined) {
      if (
        typeof data.banner !== "string" ||
        !Object.hasOwn(BANNERS, data.banner)
      )
        return null;
      s.banner = data.banner;
    }
    for (const key of ["bellsMuted", "animationsOff", "savePower", "fillRiftsOnPlanting"] as const) {
      if (data[key] === undefined) continue;
      if (data[key] !== true) return null;
      s[key] = true;
    }
    if (data.showLandTotal !== undefined) {
      if (data.showLandTotal !== true) return null;
      s.showLandTotal = true;
    }
    if (data.hideCompletedStudies !== undefined) {
      if (data.hideCompletedStudies !== true) return null;
      s.hideCompletedStudies = true;
    }
    if (data.hideLandPrices !== undefined) {
      if (data.hideLandPrices !== true) return null;
      s.hideLandPrices = true;
    }
    // Retired expedition orders were spending limits, never prepaid deposits.
    // Ignore them on load so an old save cannot spend or mint any gold.
    for (const r of RESOURCE_KEYS) {
      const n = data.resources?.[r];
      // Timber survives losing a mill, a store or the road to it. Bound the
      // save by possible past storage, not by today's connected buildings.
      const limit =
        r === "wood"
          ? Math.max(
              productivity(s.level).woodCapacity +
                (s.level >= WOOD_STORE.level ? s.tiles.length * (WOOD_STORE.capacity + 250 * IMPROVEMENTS.timberStorage.max) : 0),
              s.tiles.length * MILL_CAPACITY,
            ) +
            IMPROVEMENTS.racks.max * RACK_CAPACITY
          : capacity(s, r);
      if (!Number.isFinite(n) || n < 0 || n > limit) return null;
      s.resources[r] = n;
    }
    if (data.harvests !== undefined) {
      if (!integer(data.harvests, 0, 0xffffffff)) return null;
      s.harvests = data.harvests;
    }
    if (data.premiumFood !== undefined) {
      if (
        !Number.isFinite(data.premiumFood) ||
        data.premiumFood < 0 ||
        data.premiumFood > s.resources.food
      )
        return null;
      s.premiumFood = data.premiumFood;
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
      if (data.storedCranes !== undefined) {
        if (s.level < UNLOCK.quarryCrane || !integer(data.storedCranes, 0, Number.MAX_SAFE_INTEGER)) return null;
        s.storedCranes = data.storedCranes;
      }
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
        if (
          rank === undefined &&
          ![
            "purse",
            "ledger",
            "discount",
            "guild",
            "strength",
            "scouts",
          ].includes(id)
        )
          continue;
        // The prototype sold two preview rings before the new research list.
        if (!integer(rank, 0, id === "cartography" ? 2 : IMPROVEMENTS[id].max))
          return null;
        s.improvements[id] = rank;
      }
    }
    const seen = new Set<number>();
    for (const t of data.tiles as Tile[]) {
      // Old orchards, restored or ruined, only occupied revealed grass.
      // Migrate the building in place before checking today's building list.
      if ((t.building as string) === "orchard") {
        if (
          !t.revealed ||
          t.terrain !== "grass" ||
          (t.ruined !== undefined && t.ruined !== true)
        )
          return null;
        delete t.building;
        delete t.ruined;
      }
      const original = getTile(s, t.x, t.y);
      if (!original || !validTile(t, original, legacy)) return null;
      // Mouths stay water. Keep discoveries, crossings and exactly the
      // remaining paid survey work, even though open sea normally costs more.
      if (
        geography >= 2 && geography < 6 &&
        t.biome === "river" && original.biome === "sea" &&
        t.terrain === "water" && formerChannel(s.worldSeed!, t)
      ) {
        const previous = plotWork(t);
        t.biome = "sea";
        if (t.work !== undefined && data.landRules === "hp") {
          if (!integer(t.work, 1, previous - 1)) return null;
          t.work += plotWork(t) - previous;
        }
      }
      const riverWreck = isShipwreck(t.find) && original.terrain === "water" && !isOpenWater(original);
      if (
        (t.find !== undefined || t.coveredFind !== undefined || t.fogChest !== undefined || t.ruinCart !== undefined) &&
        (!s.finds ||
          !validFind(t, riverWreck) ||
          isGemSite(original) ||
          lostSite(s, original) ||
          t.terrain !== original.terrain ||
          (!t.revealed && t.biome !== original.biome))
      )
        return null;
      if (
        t.goldClicks !== undefined &&
        (!t.revealed ||
          !isTownCentre(t) ||
          !integer(t.goldClicks, 0, goldReserve(s, t).max))
      )
        return null;
      if (
        original.terrain === "mountain" &&
        t.terrain !== "mountain" &&
        (s.level < MOUNTAIN_LEVEL || !t.revealed)
      )
        return null;
      if (!restoreSoil(s, t, original)) return null;
      if (t.building === "royalMine" && s.level < UNLOCK.royalMine) return null;
      if (t.building === "gemMine" && s.level < UNLOCK.gemMine) return null;
      if (t.fish !== undefined || t.boat !== undefined || t.building === "shipyard") {
        if (!t.revealed || !isOpenWater(original) || !isOpenWater(t) || t.find) return null;
        if (t.fish !== undefined && !FISH.includes(t.fish)) return null;
        if (t.boat !== undefined &&
            (t.boat !== true || t.building || t.fish === "huge" || s.level < SHIPYARD.boatLevel))
          return null;
        if (t.building === "shipyard" &&
            (s.level < SHIPYARD.level || t.fish === "big" || t.fish === "huge"))
          return null;
      }
      if (t.paved && s.level < PAVING.level) return null;
      if (t.building === "lilies" && s.level < LILIES.level) return null;
      if (t.building === "charcoalYard" && s.level < CHARCOAL.level) return null;
      if (t.skippedAt !== undefined && (!t.revealed || t.partOf !== undefined ||
          !(t.building === "manor" || t.building === "village") ||
          t.skippedAt !== (t.building === "manor" ? s.level : t.rank) ||
          !integer(t.skippedAt, 11, 22) || t.skippedAt === 13)) return null;
      if (t.building === "woodStore" && s.level < UNLOCK.woodStore) return null;
      if (t.building === "quarryCrane" && s.level < UNLOCK.quarryCrane) return null;
      if (isCraft(t.building) && s.level < CRAFTS[t.building].unlock)
        return null;
      if (
        t.forestLevel &&
        t.forestLevel > 1 &&
        s.level < FORESTS[t.forestLevel].unlock
      )
        return null;
      if (t.work !== undefined) {
        const total = plotWork(t);
        const oldTotal =
          data.landRules === "hp" ? total : Math.max(1, distance(t) - 2);
        if (legacy || t.revealed || !integer(t.work, 1, oldTotal - 1))
          return null;
        // Carry over the paid fraction, rounding in the player's favour.
        // Leave the last step (and any discovery reward) to normal gameplay.
        if (oldTotal !== total)
          t.work = Math.min(total - 1, Math.ceil((t.work * total) / oldTotal));
      }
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
      if (sparse && !t.revealed && !t.work && !t.find) return null;
      // Validate the sparse record and its original survey cost first.
      if ((t.find as string) === "page") delete t.find;
      if (riverWreck) {
        delete t.find;
        // A river costs less work than the old wreck. Keep every paid point
        // up to the last tap, without opening a plot or granting loot on load.
        if (t.work !== undefined) t.work = Math.min(t.work, plotWork(t) - 1);
      }
      if (t.revealed || t.work || t.find) s.tiles[tileSlot(s, t.x, t.y)] = t;
    }
    if (!seen.has(tileIndex(0, 0))) return null;
    for (const t of s.tiles) {
      applyFounding(s, t);
      if (t.building === "shipyard" && !portBank(s, t)) return null;
      if (
        t.partOf !== undefined &&
        (t.revealed !== townCentre(s, t).revealed ||
          (t.revealed && !seen.has(tileIndex(t.x, t.y))))
      )
        return null;
      if (!t.bridgeAxis) continue;
      for (const d of [-1, 1]) {
        const n = getTile(
          s,
          t.x + (t.bridgeAxis === "x" ? d : 0),
          t.y + (t.bridgeAxis === "y" ? d : 0),
        );
        if (
          !n?.revealed ||
          (d !== t.bridgeEnd && !carriesRoad(n)) ||
          !routeLink(t, n) ||
          (n.terrain === "water" &&
            (t.bridgeEnd !== undefined || ((s.geography ?? 1) >= 2 && t.biome)))
        )
          return null;
      }
    }
    if (
      s.tiles.some(
        (t) =>
          // Paid work can predate the coastal limit or a demolished port.
          (t.work && !townCells(s, t).some((n) => touchesBorder(s, n))) ||
          (t.rank ?? 1) > Math.max(3, s.level),
      )
    )
      return null;
    s.explored = s.tiles.filter((t) => t.revealed).length;
    if (!legacy && s.explored !== data.explored) return null;
    if (s.level >= 20) alignChestProgress(s);
    if (legacy && s.level > 1) {
      getTile(s, 0, 0)!.taps = FIRST_TASK_TAPS;
      s.settlementTaps = FIRST_TASK_TAPS;
    }
    const home = getTile(s, 0, 0)!;
    // Before the first village every recorded collection was necessarily
    // at home. Once there are several towns never assign the global total
    // to any one of them.
    if (
      home.presses === undefined &&
      s.settlementTaps > (home.taps ?? 0) &&
      !s.tiles.some((t) => t.revealed && t.building === "village")
    ) {
      home.presses = home.taps = s.settlementTaps;
    }
    return s;
  } catch {
    return null;
  }
}

function loadKingdom(raw: string, upgradeTime?: number) {
  const state = decodeSave(raw, upgradeTime);
  if (!state) return null;
  const uncovered = uncoverHiddenSites(state);
  // The first release of 2×2 towns saved partially migrated maps. Never
  // infer that the work is finished just because the lot array exists.
  const needsUpgrade = state.tiles.some(
    (t) => isTownCentre(t) && townCells(state, t).length === 1,
  );
  const blocked = needsUpgrade
    ? expandSettlements(state, productionLand(state)).filter((t) => t.revealed)
    : [];
  const addedRifts = upgradeRiftLand(state);
  return { state, needsBackup: needsUpgrade || uncovered || addedRifts, blocked };
}

export function parseSave(raw: string) {
  return loadKingdom(raw)?.state ?? null;
}

// Both a cold launch and a resumed tab credit the same interval once.
// Keep a snapshot for the receipt: a live tick can roll in before the
// player closes another panel or reads the summary.
export function settleOffline(state: State, elapsed: number) {
  const { away, seconds, cycles, harvests } = absence(state, elapsed);
  const before = { ...state.resources };
  const first = state.harvests;
  const stone = state.materials.stone;
  const offline = advance(state, seconds, true);
  const receipt = {
    away,
    seconds,
    before,
    after: { ...state.resources },
    ...(state.level >= UNLOCK.quarry ? { stone: { before: stone, after: state.materials.stone } } : {}),
    rate: Math.round(offlineRate(state) * 100),
    cycles,
    harvests: first === state.harvests ? 0 : harvests,
    decay: Math.round(foodDecay(state) * 100),
    level: state.level,
  };
  return { seconds, offline, receipt };
}

// Record the end of the entire absence, even when only part was payable.
// A stale clock must never reopen an interval that has already been paid.
export function settleReturn(state: State, now: number) {
  const end = Math.max(state.lastSaved, now);
  const income = settleOffline(state, (end - state.lastSaved) / 1000);
  state.lastSaved = end;
  return income;
}

export function restore(raw: string | null, now = Date.now(), seed?: number) {
  const saved = raw ? loadKingdom(raw, now) : null;
  const state = saved?.state ?? newGame(now, seed);
  // A kingdom can already have reached the rim before charts existed.
  if (saved) {
    // Use the new survey rules on every future chart of an existing save.
    // Previously charted land, including old scout observations, stays put.
    if (state.worldSeed === undefined) {
      state.worldSeed = seed ?? initialSeed();
      state.geography = 2;
      state.classicCharts = Object.keys(state.chunks).map(Number);
    }
    extendWorld(state, state.tiles);
    startFinds(state);
  }
  startGemDay(state, now);
  const income = settleReturn(state, now);
  return {
    state,
    ...income,
    invalid: !!raw && !saved,
    needsBackup: saved?.needsBackup ?? false,
    blocked: saved?.blocked ?? [],
  };
}
