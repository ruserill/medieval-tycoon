import {
  type Biome,
  type Geography,
  CURRENT_GEOGRAPHY,
  acceptsTown,
  townRadius,
  TOWN_SEARCH_RADIUS,
  fixedIn,
  isFixedTown,
  generateTile,
  gemYield,
  initialSeed,
  retiredGoldVein,
} from "./realms.ts";
import { nearRange } from "./biome-zones.ts";
import { riftPlot } from "./soil.ts";
import type { Improvement } from "./balance.ts";
import type { RewardBook } from "./reward-data.ts";
import { isChest, type Chest, type Find, type Journal } from "./find-data.ts";
import { startFinds } from "./finds.ts";
import { newWallet, type Wallet } from "./gems.ts";
import {
  TEST_BALANCE,
  SHIPYARD,
  emptyResearch,
  IMPROVEMENTS,
  SCOUT_RADIUS,
  RUIN_RADIUS,
} from "./balance.ts";
import {
  type Chart,
  chartRing,
  charted,
  CHUNKS,
  chunkId,
  HOME_CHUNK,
  inValley,
  MAP_SIZE,
  MAP_MIN,
  MAP_MAX,
  slotForIndex,
  tileIndex,
  tileSlot,
  WORLD_RADIUS,
} from "./regions.ts";
import {
  country,
  outerTerrain,
  landmarkRoll,
  sample,
  planVillages,
} from "./frontier.ts";
export * from "./regions.ts";

import {
  emptyStock,
  isCraft,
  type ForestLevel,
  type Craft,
  type Stock,
} from "./levels.ts";
export type Resource = "gold" | "wood" | "food";
export type Resources = Record<Resource, number>;
export type Terrain =
  | "grass"
  | "forest"
  | "water"
  | "hill"
  | "mountain"
  | "vein";
export const LANDMARKS = ["chapel", "windmill"] as const;
export type Landmark = (typeof LANDMARKS)[number];
export const DECORATIONS = ["well", "garden", "lantern"] as const;
export type Decoration = (typeof DECORATIONS)[number];
export type GoldMine = "mine" | "royalMine";
export type Building =
  | Craft
  | Landmark
  | Decoration
  | "manor"
  | "village"
  | "road"
  | "bridge"
  | "farm"
  | "lumber"
  | "shipyard"
  | "charcoalYard"
  | "lilies"
  | "woodStore"
  | "quarryCrane"
  | "house"
  | "tower"
  | GoldMine
  | "gemMine";
export type Buildable =
  | Exclude<Building, "manor" | "village" | "bridge" | Landmark>
  | "forest";
export const BANNERS = {
  amber: ["Золотой", "#f2ac33"],
  azure: ["Лазурный", "#368dba"],
  berry: ["Вишнёвый", "#b33950"],
  fern: ["Папоротник", "#33865f"],
} as const;
export type Banner = keyof typeof BANNERS;
export type Specialty = "food" | "wood" | "gold";

export const FISH = ["small", "medium", "big", "huge"] as const;
export type Fish = (typeof FISH)[number];

export interface Tile {
  paved?: true;
  // A quest skip belongs to a single settlement at its current rank.
  skippedAt?: number;
  fish?: Fish;
  boat?: true;
  find?: Find;
  // A chest is collected on the last survey tap. The underlying site stays.
  coveredFind?: Exclude<Find, Chest>;
  // The cart left by a large ruined town counts as a caravan on salvage.
  ruinCart?: true;
  // Fog rolls apply the multiplier before terrain rounding.
  fogChest?: true;
  x: number;
  y: number;
  terrain: Terrain;
  biome?: Biome;
  soil?: "rockSwamp" | "desert" | "cleared" | "smallRift" | "largeRift" | "filledRift";
  gemDay?: number;
  revealed: boolean;
  building?: Building;
  bridgeAxis?: "x" | "y";
  // Direction along the bridge axis where the road was ended on the
  // river itself. The far bank may be dry land without a street.
  bridgeEnd?: -1 | 1;
  // A 2×2 settlement has one historic centre with the rank and progress.
  // Its three other cells store the tile index of that centre.
  partOf?: number;
  // A pre-existing road absorbed by the manor remains a farm entrance.
  street?: true;
  work?: number;
  planted?: boolean;
  forestLevel?: ForestLevel;
  // Only an explicit choice to leave an otherwise farmable plot empty.
  fallow?: true;
  rank?: number;
  specialty?: Specialty;
  ruined?: true;
  tier?: number;
  // Lifetime records belong only to the historic centre of a 2×2 yard.
  // taps retains the original point balance from legacy task meters.
  taps?: number;
  presses?: number;
  // Omitted for new, fully recharged and pre-reserve settlements.
  goldClicks?: number;
}
// Extra upgrades can be previewed in the disposable power demo. No trial
// setting is imported into a campaign, even from a manually edited save.
export interface PowerTrial {
  gems: number;
  rapid: boolean;
  river: boolean;
  mountain: boolean;
  pass: boolean;
  double: boolean;
  burst: 1 | 5 | 10;
}

export interface State extends Chart {
  finds?: Journal;
  rewards?: RewardBook;
  gems: Wallet;
  version: 2;
  worldSeed?: number;
  geography?: Geography;
  // Only sites already occupied or paid for when a geography 4 map gained rifts.
  preRiftLand?: number[];
  classicCharts?: number[];
  resources: Resources;
  materials: Stock;
  storedCranes?: number;
  // Collected once per hill. Unlike basic resources, clay has no periodic rate.
  clay: number;
  level: number;
  tiles: Tile[];
  explored: number;
  settlementTaps: number;
  banner: Banner;
  bellsMuted?: true;
  animationsOff?: true;
  savePower?: true;
  showLandTotal?: true;
  hideCompletedStudies?: true;
  hideLandPrices?: true;
  fillRiftsOnPlanting?: true;
  powerTrial?: PowerTrial;
  chargeMode?: true;
  improvements: Record<Improvement, number>;
  tickMs: number;
  idleMs: number; // Legacy save field. Each absence is now rounded independently.
  harvests?: number;
  premiumFood?: number;
  lastSaved: number;
}

export const OLD_RADIUS = 6;
export const key = (x: number, y: number) => `${x},${y}`;
export const getTile = (s: State, x: number, y: number): Tile | undefined =>
  s.tiles[tileSlot(s, x, y)];
export const tileById = (s: State, id: number): Tile | undefined =>
  s.tiles[slotForIndex(s, id)];
export const directions = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;
export const distance = (t: Tile) => Math.abs(t.x) + Math.abs(t.y);
export const touchesBorder = (s: State, t: Tile) =>
  !t.revealed &&
  directions.some(([dx, dy]) => getTile(s, t.x + dx, t.y + dy)?.revealed);

// Seas and oceans share one biome. A legacy river has no biome at all.
export const isOpenWater = (t: Tile) =>
  t.terrain === "water" && (t.biome === "sea" || t.biome === "lake");

export function touchesShore(s: State, t: Tile) {
  return directions.some(([dx, dy]) => {
    const bank = getTile(s, t.x + dx, t.y + dy);
    return bank?.revealed && bank.terrain !== "water";
  });
}

// Any quarter may be pressed once a single side of the lot touches open land.
// Only actual open cells propagate visibility to the next ring.
export const canReveal = (s: State, t: Tile, reach?: ReadonlySet<Tile>) =>
  !t.revealed &&
  (isOpenWater(t)
    ? touchesShore(s, t) ||
      (s.level >= SHIPYARD.level && touchesBorder(s, t) &&
        (reach ?? discoveryWaters(s)).has(t))
    : t.building === "village"
    ? townCells(s, t).some((cell) => touchesBorder(s, cell))
    : touchesBorder(s, t));

export type Region = "valley" | "pines" | "highlands";
export const REGIONS = {
  valley: {
    name: "Тихая долина",
    hint: "У реки встречаются плодородные пойменные луга.",
  },
  pines: {
    name: "Сосновый бор",
    hint: "На северо-западе больше лесов. Ищите место под лесопилку.",
  },
  highlands: {
    name: "Нагорье",
    hint: "На востоке больше холмов и золотых жил.",
  },
} as const;
export function regionAt({
  x,
  y,
  biome,
}: Pick<Tile, "x" | "y" | "biome">): Region {
  if (biome === "grove") return "pines";
  if (biome === "mountain" || biome === "downs") return "highlands";
  if (biome) return "valley";
  if (!inValley(x, y)) return country(x, y);
  if (x >= 10 + Math.round(1.7 * Math.sin(y / 3)) || (y > 12 && x > 0))
    return "highlands";
  if (
    x <= -6 + Math.round(1.6 * Math.sin(y / 4)) ||
    y <= -7 + Math.round(1.3 * Math.sin(x / 4))
  )
    return "pines";
  return "valley";
}
function nearWater(x: number, y: number) {
  const bank = 5 + Math.round(2 * Math.sin(y / 4));
  return Math.abs(y) <= OLD_RADIUS
    ? x === 5 || (x === 4 && y <= -3) || (x === 6 && y >= 3)
    : (x === bank || x === bank + 1) && Math.abs(y) % 12 !== 8;
}
export function fertile(s: State, t: Tile) {
  return (
    t.terrain === "grass" &&
    !riftPlot(t) &&
    t.biome !== "sand" &&
    t.biome !== "marsh" &&
    directions.some(
      ([dx, dy]) => getTile(s, t.x + dx, t.y + dy)?.terrain === "water",
    )
  );
}
export function isDecoration(t: Tile): t is Tile & { building: Decoration } {
  return DECORATIONS.some((k) => k === t.building);
}
export function isLandmark(t: Tile): t is Tile & { building: Landmark } {
  return LANDMARKS.some((k) => k === t.building);
}

// Discoveries are attached only on restoration of previously hidden land.
// Player-built plots on old maps stay untouched, even at landmark coordinates.
function landmarkAt(t: Tile): Landmark | undefined {
  if (t.ruined && isLandmark(t)) return t.building;
  if (t.revealed || t.terrain !== "grass" || t.building || riftPlot(t)) return;
  const { x, y } = t;
  if (
    t.biome &&
    (t.biome === "marsh" ||
      t.biome === "sand" ||
      t.biome === "moor" ||
      t.biome === "coast")
  )
    return;
  return landmarkRoll(x, y);
}
// Water under a bridge and water outside a loaded chart both count. Inspecting
// a neighbouring chart must not explore it or roll any new villages.
export const MILL_WATER_DISTANCE = 10;
export function dryMillSite(s: State, t: Pick<Tile, "x" | "y">) {
  const r = MILL_WATER_DISTANCE - 1;
  for (
    let y = Math.max(-WORLD_RADIUS, t.y - r);
    y <= Math.min(WORLD_RADIUS, t.y + r);
    y++
  )
    for (
      let x = Math.max(-WORLD_RADIUS, t.x - r);
      x <= Math.min(WORLD_RADIUS, t.x + r);
      x++
    ) {
      const terrain = (getTile(s, x, y) ?? naturalGround(s, x, y)).terrain;
      if (terrain === "water") return false;
    }
  return true;
}

// Return the ground as it was before any player action or town placement.
// Landmarks must not move when the player clears a forest or loads a sector.
function naturalGround(s: State, x: number, y: number): Tile {
  if (isModernChart(s, chunkId(x, y)))
    return generateTile(s.worldSeed!, x, y, s.geography);
  return {
    x,
    y,
    terrain: inValley(x, y) ? terrainAt(x, y) : outerTerrain(x, y),
    revealed: false,
  };
}

export const LANDMARK_SPACING = 10;
const firstChapels = [
  [-4, -2],
  [-3, 6],
  [2, 7],
  [11, 1],
] as const;
function chapelCandidate(s: State, x: number, y: number) {
  if (Math.abs(x) + Math.abs(y) > 15)
    return !inValley(x, y) || sample(x, y, s.worldSeed! ^ 811) % 3 === 0;
  // These are the four possible chapel rolls in the first 15 rings.
  // Only the first one on suitable terrain can be discovered in this area.
  for (const [a, b] of firstChapels) {
    if (x === a && y === b) return true;
    if (landmarkAt(naturalGround(s, a, b)) === "chapel") return false;
  }
  return false;
}

function spacedLandmark(s: State, t: Tile, kind: Landmark) {
  if (kind === "chapel" && !chapelCandidate(s, t.x, t.y)) return false;
  const d = distance(t),
    r = LANDMARK_SPACING - 1;
  for (
    let y = Math.max(-WORLD_RADIUS, t.y - r);
    y <= Math.min(WORLD_RADIUS, t.y + r);
    y++
  )
    for (
      let x = Math.max(-WORLD_RADIUS, t.x - r);
      x <= Math.min(WORLD_RADIUS, t.x + r);
      x++
    ) {
      // A fixed order (ring, y, x) makes ties independent of exploration order.
      const other = Math.abs(x) + Math.abs(y);
      if (other > d || (other === d && (y > t.y || (y === t.y && x >= t.x))))
        continue;
      // Check the inexpensive coordinate roll before looking beyond the chart.
      if (landmarkAt({ x, y, terrain: "grass", revealed: false }) !== kind)
        continue;
      if (kind === "chapel" && !chapelCandidate(s, x, y)) continue;
      const origin = naturalGround(s, x, y);
      if (
        landmarkAt(origin) === kind &&
        (kind !== "windmill" || dryMillSite(s, origin))
      )
        return false;
    }
  return true;
}

export function lostSite(s: State, t: Tile): Landmark | undefined {
  const kind = landmarkAt(t);
  // Keep discovered ruins and the hand-placed examples on the tutorial map.
  if (!kind || t.building) return kind;
  if (
    kind === "windmill" &&
    (t.biome || s.worldSeed !== undefined) &&
    !dryMillSite(s, t)
  )
    return;
  return s.worldSeed === undefined || spacedLandmark(s, t, kind)
    ? kind
    : undefined;
}
export function discoverSite(s: State, t: Tile) {
  if (t.find) return;
  const site = lostSite(s, t);
  if (site) {
    t.building = site;
    t.ruined = true;
  }
}

function terrainAt(x: number, y: number): Terrain {
  if (nearWater(x, y)) return "water";
  if (x === 0 && Math.abs(y) <= 4) return "grass";
  if (x === 1 && y === 1) return "grass";
  if (x === -1 && y === 1) return "forest";
  if (x === -2 && y === 2) return "hill";
  if (x === 2 && y === -2) return "vein";
  const n = Math.abs((x * 73 + y * 137 + x * y * 31 + 401) % 17);
  if (Math.abs(x) + Math.abs(y) > 4) {
    const stone = Math.abs((x * 337 + y * 43 + x * y * 13 + 19) % 89);
    const region = regionAt({ x, y });
    if (stone < (region === "highlands" ? 7 : 3)) return "vein";
    if (stone < (region === "highlands" ? 24 : 11)) return "hill";
    if (region === "pines" && n < 10) return "forest";
  }
  return n < 6 ? "forest" : "grass";
}
// The original one-cell layout is also the starting point for reading old maps.
export function seedValley(
  now = Date.now(),
  worldSeed?: number,
  geography: Geography = CURRENT_GEOGRAPHY,
): State {
  const tiles: Tile[] = [];
  for (let y = MAP_MIN; y <= MAP_MAX; y++) {
    for (let x = MAP_MIN; x <= MAP_MAX; x++) {
      if (worldSeed !== undefined) {
        tiles.push(generateTile(worldSeed, x, y, geography));
        continue;
      }
      tiles.push({
        x,
        y,
        terrain: terrainAt(x, y),
        revealed: x === 0 && y === 0,
      });
    }
  }
  const s: State = {
    version: 2,
    gems: newWallet(now),
    resources: { ...TEST_BALANCE.start },
    materials: emptyStock(),
    clay: 0,
    level: 1,
    tiles,
    chunks: { [HOME_CHUNK]: 0 },
    explored: 1,
    settlementTaps: 0,
    banner: "amber",
    improvements: emptyResearch(),
    tickMs: 0,
    idleMs: 0,
    lastSaved: now,
  };
  if (worldSeed !== undefined) {
    s.worldSeed = worldSeed;
    s.geography = geography;
    const c = getTile(s, 0, 0)!;
    c.building = "manor";
    c.revealed = true;
    installSettlements(s, HOME_CHUNK);
    return s;
  }
  const place = (x: number, y: number, building: "manor" | "village") =>
    Object.assign(getTile(s, x, y)!, { terrain: "grass", building });
  // Keep the four villages of the old map and distribute others across the new land.
  for (let row = -3; row <= 3; row++) {
    for (let col = -3; col <= 3; col++) {
      const x = col * 7 + ((row * 13 + col * 17) % 3);
      const y = row * 7 + ((row * 17 - col * 13) % 3);
      if (Math.max(Math.abs(x), Math.abs(y)) <= OLD_RADIUS) continue;
      if (getTile(s, x, y)?.terrain !== "water") place(x, y, "village");
    }
  }
  place(0, 0, "manor");
  place(-3, 0, "village");
  place(3, -1, "village");
  place(0, 4, "village");
  place(-4, 3, "village");
  return s;
}

export const isRoute = (t: Tile) =>
  t.building === "road" || t.building === "bridge";
export const isSettlement = (t: Tile) =>
  t.building === "manor" || t.building === "village";
export const isTownCentre = (t: Tile) =>
  isSettlement(t) && t.partOf === undefined;
export const townCentre = (s: State, t: Tile) =>
  t.partOf === undefined ? t : tileById(s, t.partOf)!;

export function townCells(s: State, t: Tile) {
  const centre = townCentre(s, t);
  if (!isSettlement(centre)) return [t];
  const index = tileIndex(centre.x, centre.y);
  return [centre, ...area(s, centre, 1).filter((n) => n.partOf === index)];
}

export function townMidpoint(s: State, t: Tile) {
  if (!isSettlement(t)) return t;
  const cells = townCells(s, t);
  return {
    x: cells.reduce((sum, n) => sum + n.x, 0) / cells.length,
    y: cells.reduce((sum, n) => sum + n.y, 0) / cells.length,
  };
}

// A footprint is recorded by the centre index and the opposite corner.
// Keep this independent of map order and future terrain generator changes.
export type TownLot = [number, number, number];
export function townLots(s: State, homeOnly = false): TownLot[] {
  const lots: TownLot[] = [];
  const count = homeOnly ? MAP_SIZE ** 2 : s.tiles.length;
  for (let i = 0; i < count; i++) {
    const n = s.tiles[i];
    if (n.partOf === undefined) continue;
    const c = townCentre(s, n);
    if (c.x !== n.x && c.y !== n.y) lots.push([n.partOf, n.x - c.x, n.y - c.y]);
  }
  return lots;
}

function wing(s: State, c: Tile, dx: number, dy: number) {
  const a = getTile(s, c.x + dx, c.y),
    b = getTile(s, c.x, c.y + dy),
    d = getTile(s, c.x + dx, c.y + dy);
  return a && b && d ? [a, b, d] : [];
}

function occupy(c: Tile, others: Tile[]) {
  const partOf = tileIndex(c.x, c.y);
  for (const n of others) {
    if (n.building === "road" && c.building === "manor") n.street = true;
    delete n.paved;
    n.partOf = partOf;
    n.terrain = "grass";
    n.building = c.building;
    n.revealed = c.revealed;
  }
}

// Recreate the saved geometry first, then validate each restored cell against it.
export function applyTownLots(s: State, lots: unknown) {
  if (!Array.isArray(lots) || lots.length > s.tiles.length / 4) return false;
  const seen = new Set<number>();
  for (const lot of lots) {
    if (!Array.isArray(lot) || lot.length !== 3) return false;
    const [index, dx, dy] = lot;
    if (
      !Number.isInteger(index) ||
      seen.has(index) ||
      ![1, -1].includes(dx) ||
      ![1, -1].includes(dy)
    )
      return false;
    const c = tileById(s, index);
    if (!c) return false;
    const others = wing(s, c, dx, dy);
    if (c.biome && !c.building) {
      if (
        !settleable(s, c) ||
        others.length !== 3 ||
        others.some((t) => !freeCorner(s, t))
      )
        return false;
      c.building = "village";
    }
    if (!isTownCentre(c)) return false;
    if (
      !others.length ||
      others.some(
        (t) => t.building || !townLand(t) || (t.biome && isGoldSite(t)),
      )
    )
      return false;
    seen.add(index);
    occupy(c, others);
  }
  return true;
}

// The original map has one village on the one-cell ford at (7,8).
// Extend the bank over untouched water here, leaving the other channel intact.
function townLand(t: Tile) {
  if (riftPlot(t)) return false;
  return (
    !isMountain(t) &&
    (t.terrain !== "water" ||
      (!t.biome && t.x === 7 && t.y === 7 && !t.revealed))
  );
}

export function availableLot(
  s: State,
  centre: Tile,
  protectedTiles: ReadonlySet<Tile> = new Set(),
) {
  if (!isTownCentre(centre) || townCells(s, centre).length > 1) return;
  const x = centre.x < 0 || centre.building === "manor" ? -1 : 1;
  const y = centre.y > 0 ? 1 : -1;
  // Grow away from the original approach first. A deposit is protected
  // even when it is still under the fog and has no building on it yet.
  const choices = [
    [x, y],
    [-x, y],
    [x, -y],
    [-x, -y],
  ];
  let best: Tile[] | undefined;
  let score = Infinity;
  for (const [dx, dy] of choices) {
    const sites = wing(s, centre, dx, dy);
    if (
      !sites.length ||
      sites.some(
        (n) =>
          !townLand(n) ||
          n.find ||
          isGoldSite(n) ||
          lostSite(s, n) ||
          protectedTiles.has(n) ||
          n.planted ||
          n.forestLevel ||
          n.fallow ||
          n.work ||
          (n.building && n.building !== "road") ||
          (n.revealed && !centre.revealed),
      )
    )
      continue;
    const weight = sites.reduce((sum, n) => {
      if (!n.revealed) return sum;
      if (n.terrain === "hill") return sum + 160;
      if (n.terrain === "forest") return sum + 40;
      return sum + (n.building === "road" ? 10 : 1);
    }, 0);
    if (weight < score) {
      score = weight;
      best = sites;
    }
  }
  return best;
}

export function expandTown(
  s: State,
  centre: Tile,
  protectedTiles?: ReadonlySet<Tile>,
) {
  const sites = availableLot(s, centre, protectedTiles);
  if (!sites) return false;
  // A road ring with woods in the corners used to pin even the castle to
  // one cell. Preserve the number of open forests and hills on legacy maps.
  // Plan every move before touching anything, including the first road.
  const moves = new Map<Tile, Tile>();
  for (const n of sites) {
    if (!n.revealed || (n.terrain !== "hill" && n.terrain !== "forest"))
      continue;
    let dest: Tile | undefined;
    let closest = Infinity;
    for (const t of s.tiles) {
      if (
        !t.revealed ||
        t.terrain !== "grass" ||
        t.building ||
        t.fallow ||
        sites.includes(t) ||
        moves.has(t) ||
        protectedTiles?.has(t)
      )
        continue;
      const d = Math.abs(t.x - n.x) + Math.abs(t.y - n.y);
      if (
        d >= closest ||
        area(s, t, 1).some(
          (other) =>
            isTownCentre(other) ||
            other.building === "farm" ||
            other.building === "lumber",
        )
      )
        continue;
      closest = d;
      dest = t;
    }
    if (!dest) return false;
    moves.set(dest, n);
  }
  for (const [dest, source] of moves) dest.terrain = source.terrain;
  s.explored += centre.revealed ? sites.filter((t) => !t.revealed).length : 0;
  occupy(centre, sites);
  return true;
}

export function expandSettlements(
  s: State,
  protectedTiles?: ReadonlySet<Tile>,
) {
  const blocked: Tile[] = [];
  for (const t of s.tiles) {
    if (!isTownCentre(t) || townCells(s, t).length === 4) continue;
    if (!expandTown(s, t, protectedTiles)) blocked.push(t);
  }
  return blocked;
}

// Earlier layouts could hide a vein or landmark underneath an unexplored
// quarter. Rotate only untouched villages.
// If no other square fits, restore the original lot exactly as it was.
export function uncoverHiddenSites(s: State) {
  let changed = false;
  for (const centre of s.tiles) {
    if (
      centre.biome ||
      !inValley(centre.x, centre.y) ||
      !isTownCentre(centre) ||
      centre.revealed ||
      centre.work
    )
      continue;
    const cells = townCells(s, centre);
    if (cells.length !== 4) continue;
    const corners = cells.slice(1);
    const land = corners.map(({ x, y }) => ({
      x,
      y,
      terrain: terrainAt(x, y),
      revealed: false,
    }));
    if (!land.some((t) => isGoldSite(t) || lostSite(s, t))) continue;
    for (const t of land) s.tiles[tileSlot(s, t.x, t.y)] = t;
    if (expandTown(s, centre)) changed = true;
    else {
      for (const t of corners) s.tiles[tileSlot(s, t.x, t.y)] = t;
    }
  }
  return changed;
}

// Hand-placed centres are always established before the first survey.
// This reserves both starter towns and every distant market's courtyard.
function installSettlements(s: State, id: number) {
  for (const [x, y] of fixedIn(id)) {
    const c = getTile(s, x, y)!;
    c.building = "village";
  }
}
function freeCorner(s: State, t: Tile, centre = false) {
  if ((s.geography ?? 1) >= 4 && (riftPlot(t) || t.biome === "sand" || (s.level < 35 && nearRange(t.x, t.y)))) return false;
  return (
    !!t.biome &&
    !t.building &&
    (!t.find || (centre && isChest(t.find) && !t.coveredFind)) &&
    !t.revealed &&
    !t.work &&
    !t.fallow &&
    !t.planted &&
    !t.forestLevel &&
    (t.terrain === "grass" || t.terrain === "forest") &&
    t.biome !== "marsh" &&
    t.biome !== "moor" &&
    !lostSite(s, t)
  );
}
function settleable(s: State, t: Tile) {
  return (
    t.terrain === "grass" &&
    t.biome !== "coast" &&
    t.biome !== "sand" &&
    freeCorner(s, t, (s.geography ?? 1) >= 6)
  );
}

// Random towns fit around the ore already in the ground. Test all twelve
// neighbours of a 2×2 lot even when the next chart has not been loaded yet.
function besideGold(s: State, corner: Tile, dx: number, dy: number) {
  const left = corner.x + Math.min(0, dx),
    top = corner.y + Math.min(0, dy);
  for (let x = left - 1; x <= left + 2; x++)
    for (let y = top - 1; y <= top + 2; y++) {
      if (
        (x >= left && x <= left + 1 && y >= top && y <= top + 1) ||
        Math.abs(x) > WORLD_RADIUS ||
        Math.abs(y) > WORLD_RADIUS
      )
        continue;
      const t = getTile(s, x, y) ?? naturalGround(s, x, y);
      if (isGoldSite(t) && !isGemSite(t)) return true;
    }
  return false;
}

function nearbyTownCentres(s: State, origin: Tile, candidates: Set<Tile>) {
  let span = 0;
  for (const c of candidates)
    span = Math.max(span, Math.abs(origin.x - c.x), Math.abs(origin.y - c.y));
  return area(s, origin, TOWN_SEARCH_RADIUS + span).filter(isTownCentre);
}

// Fixed lots exist before the first survey. Check their sight locally using
// the same rings and tower coverage as visibleRuins, without walking the
// entire explored map. Any visible corner exposes the whole courtyard.
function surveyedCentres(s: State, centres: Tile[]) {
  const radius = ruinRadius(s),
    reach = towerRadius(s);
  let roads: Set<string> | undefined;
  function inSight(cell: Tile) {
    for (const n of area(s, cell, reach)) {
      if (!n.revealed) continue;
      if (Math.abs(cell.x - n.x) + Math.abs(cell.y - n.y) <= radius)
        return true;
      if (n.building !== "tower") continue;
      if (s.improvements.scouts || isConnected(s, n, (roads ??= network(s))))
        return true;
    }
    return false;
  }
  return centres.filter(
    (t) =>
      t.revealed ||
      t.work ||
      !t.biome ||
      !isFixedTown(t) ||
      townCells(s, t).some(inSight),
  );
}

// Check each newly scouted neighbour once it reaches the frontier. This
// makes its ruined silhouette, price and 2×2 outline stable before spending
// on it. A failed roll is stable across saves and across other approaches.
export function surveySettlements(s: State, opened: readonly Tile[]) {
  if (s.worldSeed === undefined) return;
  const geography = s.geography ?? 1;
  const candidates = new Set<Tile>();
  for (const t of opened) {
    for (const [dx, dy] of directions) {
      const n = getTile(s, t.x + dx, t.y + dy);
      if (!n || !settleable(s, n)) continue;
      // Another approach must not reroll a previously visible meadow if
      // the first town in scan order has changed since its original survey.
      if (
        geography >= 6 && directions.some(([i, j]) => {
          const old = getTile(s, n.x + i, n.y + j);
          return old?.revealed && !opened.includes(old);
        })
      )
        continue;
      candidates.add(n);
    }
  }
  if (!candidates.size) return;
  // Loading a chart reserves its fixed courtyards, but their anchors only
  // enter the roll once scouted. Random villages already passed a survey.
  const centres = geography >= 6
    ? nearbyTownCentres(s, opened[0], candidates)
    : s.tiles.filter(isTownCentre);
  const generated = geography >= 6 ? surveyedCentres(s, centres) : centres;
  for (const c of candidates) {
    if (c.building || !acceptsTown(s.worldSeed, c, generated, geography)) continue;
    // Keep the documented exclusion square around the anchor AND around
    // the actual centre of a 2×2 courtyard. A flipped wing can otherwise
    // bring two visible centres a full tile nearer than their anchors.
    const radius = townRadius(distance(c));
    const nearby = centres
      .filter(
        (other) =>
          Math.max(Math.abs(other.x - c.x), Math.abs(other.y - c.y)) <=
          radius + 1,
      )
      .map((other) => townMidpoint(s, other));
    const options: Tile[][] = [];
    for (const dx of [c.x < 0 ? -1 : 1, c.x < 0 ? 1 : -1])
      for (const dy of [c.y < 0 ? -1 : 1, c.y < 0 ? 1 : -1]) {
        const midX = c.x + dx / 2,
          midY = c.y + dy / 2;
        if (
          nearby.some(
            ({ x, y }) =>
              Math.max(Math.abs(x - midX), Math.abs(y - midY)) <= radius,
          )
        )
          continue;
        const sites = wing(s, c, dx, dy);
        if (
          sites.length !== 3 ||
          sites.some((n) => !freeCorner(s, n)) ||
          besideGold(s, c, dx, dy)
        )
          continue;
        if (
          ![c, ...sites].some((a) =>
            directions.some(([i, j]) => {
              const b = getTile(s, a.x + i, a.y + j);
              return (
                b &&
                b !== c &&
                !b.find &&
                !sites.includes(b) &&
                !isGoldSite(b) &&
                !isMountain(b) &&
                !riftPlot(b) &&
                !lostSite(s, b) &&
                b.terrain !== "water" &&
                (!b.building || carriesRoad(b))
              );
            }),
          )
        )
          continue;
        options.push(sites);
      }
    const count = (arr: Tile[]) =>
      arr.filter((n) => n.terrain === "forest").length;
    const best = options.sort((a, b) => count(a) - count(b))[0];
    if (!best) continue;
    c.building = "village";
    occupy(c, best);
    centres.push(c);
    if (generated !== centres) generated.push(c);
  }
}

export function isModernChart(s: State, id: number) {
  return s.worldSeed !== undefined && !s.classicCharts?.includes(id);
}
let villagePlan: ReturnType<typeof planVillages> | undefined;

// Materialise a chart once, without changing exploration, income or visibility.
// Existing tile objects remain valid for the inspector and a road in progress.
export function addChunk(s: State, id: number, restoring = false) {
  const c = CHUNKS[id];
  if (!Number.isInteger(id) || !c || s.chunks[id] !== undefined) return false;
  s.chunks[id] = s.tiles.length;
  if (isModernChart(s, id)) {
    for (let y = c.top; y <= c.bottom; y++)
      for (let x = c.left; x <= c.right; x++)
        s.tiles.push(generateTile(s.worldSeed!, x, y, s.geography));
    installSettlements(s, id);
    if (!restoring)
      for (const [x, y] of fixedIn(id))
        occupy(getTile(s, x, y)!, wing(s, getTile(s, x, y)!, 1, 1));
    return true;
  }
  villagePlan ??= planVillages(seedValley(0).tiles.filter(isTownCentre));
  for (let y = c.top; y <= c.bottom; y++) {
    for (let x = c.left; x <= c.right; x++) {
      s.tiles.push({ x, y, terrain: outerTerrain(x, y), revealed: false });
    }
  }
  for (const { x, y } of villagePlan.get(id) ?? []) {
    const centre = getTile(s, x, y)!;
    centre.building = "village";
    occupy(centre, wing(s, centre, 1, 1));
  }
  return true;
}

// Keep one maximum tower radius in reserve, even before its research is
// purchased. Never generate land from hovering, dragging or looking at ruins.
export const CHART_MARGIN = SCOUT_RADIUS + IMPROVEMENTS.scouts.max;
export function extendWorld(s: State, restored: Iterable<Tile>) {
  // Include all existing charts so a save from the previous, directional
  // expansion keeps its frontier and fills in the missing sides on load.
  const current = charted(s);
  let ring = 0;
  for (const c of current) ring = Math.max(ring, c.ring);
  for (const t of restored) {
    if (t.revealed) ring = Math.max(ring, chartRing(t.x, t.y, CHART_MARGIN));
  }
  if (current.length === (2 * ring + 1) ** 2) return 0;
  let added = 0;
  for (const c of CHUNKS) {
    if (c.ring <= ring && s.chunks[c.id] === undefined && addChunk(s, c.id))
      added++;
  }
  return added;
}

// Shared by the game and fixed illustrations that lay out their own objects.
export function startingTerrain(
  now = Date.now(),
  seed = initialSeed(),
  geography: Geography = CURRENT_GEOGRAPHY,
) {
  const s = seedValley(now, seed, geography);
  const c = getTile(s, 0, 0)!;
  occupy(c, wing(s, c, -1, -1));
  s.explored = 4;
  for (const [x, y] of fixedIn(HOME_CHUNK)) {
    const v = getTile(s, x, y)!;
    occupy(v, wing(s, v, 1, 1));
  }
  surveySettlements(s, townCells(s, c));
  return s;
}

export function newGame(now = Date.now(), seed = initialSeed()) {
  const s = startingTerrain(now,seed);
  startFinds(s);
  return s;
}

// Stable fixture for the original teaching scenarios and save migrations.
export function classicValley(now = Date.now()) {
  const s = seedValley(now);
  if (expandSettlements(s).length)
    throw new Error(
      "Every settlement on the starting map must fit a 2×2 square.",
    );
  return s;
}

// A gold deposit is a permanent map feature, including after a mine is built.
// Old maps encoded the entire relief as "hill" and only distinguished the biome.
export const isMountain = (t: Tile) =>
  t.terrain === "mountain" || (t.terrain === "hill" && t.biome === "mountain");
export const isGemSite = (t: Tile) =>
  t.building === "gemMine" ||
  (!!t.biome && t.terrain === "vein" && gemYield(t) > 0);
// Only charge gems for a site the save reader will accept. A historical
// vein may still be in use despite the newer buffer around settlements.
export const royalMineGround = (original: Tile) =>
  (original.terrain === "vein" && !isGemSite(original)) || retiredGoldVein(original);
export const isRoyalMinePlot = (s: State, t: Tile) =>
  t.terrain === "vein" && !isGemSite(t) && royalMineGround(naturalGround(s,t.x,t.y));
export const isGoldMine = (b: Tile["building"] | Buildable): b is GoldMine =>
  b === "mine" || b === "royalMine";
export const isGoldSite = (t: Tile) =>
  t.terrain === "vein" || isGoldMine(t.building) || t.building === "gemMine";
export const canDemolish = (t: Tile) =>
  t.revealed &&
  !!t.building &&
  !isSettlement(t) &&
  !isGoldSite(t) &&
  !isLandmark(t);
// The street through a settlement can join several roads at no extra cost.
export const carriesRoad = (t: Tile) =>
  isRoute(t) || isSettlement(t) || t.building === "shipyard";
export const usesHomesteads = (b: Tile["building"] | Buildable) =>
  b === "farm" || b === "lumber" || b === "woodStore";
// Occupied yards connect streets for free. They cannot serve as the
// street of a second building, even if that first yard is connected.
export const isPassage = (t: Tile) =>
  !!t.building && t.building !== "quarryCrane" && t.building !== "lilies" && !t.ruined &&
  !carriesRoad(t) && !isDecoration(t);
export const roadNode = (t: Tile) => carriesRoad(t) || isPassage(t);

// Bridges have two ends. A road on the bank beside the deck cannot enter sideways.
export function routeLink(a: Tile, b: Tile) {
  const axis = a.x === b.x ? "y" : "x";
  return (
    Math.abs(a.x - b.x) + Math.abs(a.y - b.y) === 1 &&
    (!a.bridgeAxis || a.bridgeAxis === axis) &&
    (!b.bridgeAxis || b.bridgeAxis === axis)
  );
}

// Use the same physical connection for road planning, the visible paths
// and routing. Here an empty dry plot in a plan stands for a future road.
export function passageError(a: Tile, b: Tile): string | null {
  if (!isPassage(a) && !isPassage(b)) return null;
  if (isPassage(a) && isPassage(b))
    return "Между зданиями нужна хотя бы одна клетка дороги.";
  const [yard, street] = isPassage(a) ? [a, b] : [b, a];
  if (street.terrain === "water")
    return "Между мостом и зданием нужна клетка дороги на берегу.";
  if (
    street.building === "manor" &&
    !street.street &&
    (usesHomesteads(yard.building) || isCraft(yard.building))
  )
    return "Между мастерской и поместьем нужна клетка дороги.";
  return null;
}

export function streetLink(a: Tile, b: Tile) {
  return (
    a.revealed &&
    b.revealed &&
    roadNode(a) &&
    roadNode(b) &&
    !(a.building === "shipyard" && b.building === "shipyard") &&
    routeLink(a, b) &&
    !passageError(a, b)
  );
}

// Only a shipyard transfers the castle's connection from land to water
// and back. Keep navigable water separate from roads so houses never use
// it as an entrance and pedestrians can request the walking graph alone.
export function network(s: State, previous?: Map<Tile, Tile>, water: Set<Tile> | null = new Set()): Set<string> {
  const connected = new Set<string>(["0,0"]);
  const queue = [getTile(s, 0, 0)!];
  for (let i = 0; i < queue.length; i++) {
    const t = queue[i];
    for (const [dx, dy] of directions) {
      const next = getTile(s, t.x + dx, t.y + dy);
      if (!next?.revealed) continue;
      if (water && water.has(t) && isOpenWater(next)) {
        if (water.has(next)) continue;
        water.add(next);
        if (next.building === "shipyard") connected.add(key(next.x, next.y));
      } else {
        if (!streetLink(t, next)) continue;
        const k = key(next.x, next.y);
        if (connected.has(k)) continue;
        connected.add(k);
        if (next.building === "shipyard") water?.add(next);
      }
      previous?.set(next, t);
      queue.push(next);
    }
  }
  return connected;
}

// Exploration uses a *different* search. Each standing port is an origin,
// but only connected ones increase the shared radius. A fog tile can be the
// last step, never a shortcut or a starting point for the next search.
export function discoveryWaters(s: State, roads?: ReadonlySet<string>) {
  const reach = new Set<Tile>();
  if (s.level < SHIPYARD.level) return reach;
  let front = s.tiles.filter((t) => t.revealed && t.building === "shipyard");
  if (!front.length) return reach;
  roads ??= network(s);
  let radius: number = SHIPYARD.reach;
  for (const t of front) {
    reach.add(t);
    if (roads.has(key(t.x, t.y))) radius++;
  }
  for (let step = 0; step < radius && front.length; step++) {
    const next: Tile[] = [];
    for (const from of front) {
      for (const [dx, dy] of directions) {
        const to = getTile(s, from.x + dx, from.y + dy);
        if (!to || reach.has(to) || !isOpenWater(to)) continue;
        reach.add(to);
        if (to.revealed) next.push(to);
      }
    }
    front = next;
  }
  return reach;
}

export function portBank(s: State, t: Tile) {
  return isOpenWater(t) && directions.some(([dx, dy]) => {
    const n = getTile(s, t.x + dx, t.y + dy);
    return n && !isOpenWater(n);
  });
}

export function portEntry(s: State, t: Tile, roads: ReadonlySet<string>) {
  return directions.some(([dx, dy]) => {
    const n = getTile(s, t.x + dx, t.y + dy);
    return n?.revealed && carriesRoad(n) && roads.has(key(n.x, n.y)) && routeLink(t, n);
  });
}

// A village street can serve an adjacent farm or mill. The manor still needs
// an approach road, and a bridge is not a building site entrance.
export function roadAccess(t: Tile, n: Tile, roads: ReadonlySet<string>) {
  return (
    n.revealed &&
    (n.building === "road" || n.building === "village" || n.street === true) &&
    routeLink(t, n) &&
    roads.has(key(n.x, n.y))
  );
}
export function hasRoad(s: State, t: Tile, roads = network(s)) {
  return directions.some(([dx, dy]) => {
    const n = getTile(s, t.x + dx, t.y + dy);
    return n && roadAccess(t, n, roads);
  });
}

// Sharing an entrance does not turn a row of buildings into a public road.
export function workGroup(s: State, t: Tile, kind = t.building): Set<Tile> {
  const members = new Set([t]);
  if (kind !== "quarry" && kind !== "woodStore") return members;
  for (const cell of members) {
    for (const [dx, dy] of directions) {
      const n = getTile(s, cell.x + dx, cell.y + dy);
      if (n?.revealed && !n.ruined && n.building === kind) members.add(n);
    }
  }
  return members;
}

export function hasCrane(s: State, t: Tile) {
  return directions.some(([dx, dy]) => {
    const n = getTile(s, t.x + dx, t.y + dy);
    return n?.revealed && !n.ruined && n.building === "quarryCrane";
  });
}

export function hasSiteAccess(
  s: State,
  t: Tile,
  kind: Building | Buildable,
  roads = network(s),
  groups?: Map<Tile, boolean>,
) {
  if (usesHomesteads(kind) && s.improvements.homesteads) return true;
  if (kind !== "quarry" && kind !== "woodStore") return hasRoad(s, t, roads);
  // A candidate may join two existing components. Only memoize real
  // buildings, and only for the duration of a single economy calculation.
  const cache = t.building === kind ? groups : undefined;
  const known = cache?.get(t);
  if (known !== undefined) return known;
  const members = workGroup(s, t, kind);
  let connected = false;
  for (const member of members) {
    if (hasRoad(s, member, roads) || (kind === "quarry" && hasCrane(s, member))) {
      connected = true;
      break;
    }
  }
  if (cache) for (const member of members) cache.set(member, connected);
  return connected;
}

export function isConnected(
  s: State,
  t: Tile,
  roads = network(s),
  groups?: Map<Tile, boolean>,
): boolean {
  if (!t.revealed || t.ruined) return false;
  if (isDecoration(t) || t.building === "lilies" || t.building === "royalMine" || t.building === "quarryCrane")
    return true;
  if (t.building === "charcoalYard") return hasRoad(s, t, roads);
  if (t.building && (usesHomesteads(t.building) || isCraft(t.building)))
    return hasSiteAccess(s, t, t.building, roads, groups);
  if (carriesRoad(t)) return roads.has(key(t.x, t.y));
  return besideNetwork(s, t, roads);
}
export function besideNetwork(s: State, t: Tile, roads: ReadonlySet<string>) {
  return directions.some(([dx, dy]) => {
    const n = getTile(s, t.x + dx, t.y + dy);
    return !!n && carriesRoad(n) && roads.has(key(n.x, n.y)) && routeLink(t, n);
  });
}

export function area(s: State, center: Tile, radius: number) {
  const tiles: Tile[] = [];
  for (let x = center.x - radius; x <= center.x + radius; x++) {
    for (let y = center.y - radius; y <= center.y + radius; y++) {
      const tile = getTile(s, x, y);
      if (tile) tiles.push(tile);
    }
  }
  return tiles;
}

export const ruinRadius = (s: State) =>
  RUIN_RADIUS + s.improvements.cartography;
export const towerRadius = (s: State) => SCOUT_RADIUS + s.improvements.scouts;

export function scoutedTiles(s: State, roads = network(s), except?: Tile) {
  const visible = new Set<Tile>();
  for (const t of s.tiles) {
    if (
      t === except ||
      t.building !== "tower" ||
      (!s.improvements.scouts && !isConnected(s, t, roads))
    )
      continue;
    for (const n of area(s, t, towerRadius(s))) {
      if (!n.revealed) visible.add(n);
    }
  }
  return visible;
}

export type RuinKind = Exclude<Terrain, "mountain"> | "village";
export const ruinKind = (tile: Tile): RuinKind =>
  tile.building === "village"
    ? "village"
    : tile.terrain === "mountain"
      ? "hill"
      : tile.terrain;

// Each ring starts at the last one. Only restored tiles seed the first ring.
// Tower vision is added last so cartography never spreads from a tower's edge.
export type RuinSight = number | "tower";
export function visibleRuins(s: State, roads = network(s), except?: Tile) {
  const ruins = new Map<Tile, RuinSight>();
  // Iterate whichever side of the border is smaller. On a completed
  // world there is no need to test four neighbours of 212,521 plots.
  const dense = s.explored > s.tiles.length / 2;
  let front = dense
    ? s.tiles.filter((t) => touchesBorder(s, t))
    : s.tiles.filter((t) => t.revealed);
  if (dense) for (const tile of front) ruins.set(tile, 1);
  const radius = ruinRadius(s);
  for (let step = dense ? 2 : 1; step <= radius && front.length; step++) {
    const next: Tile[] = [];
    for (const t of front) {
      for (const [dx, dy] of directions) {
        const n = getTile(s, t.x + dx, t.y + dy);
        if (!n || n.revealed || ruins.has(n)) continue;
        ruins.set(n, step);
        next.push(n);
      }
    }
    front = next;
  }
  for (const t of scoutedTiles(s, roads, except)) ruins.set(t, "tower");
  // Complete a discovered silhouette after the last ring has grown, never
  // before. Otherwise the three extra quarters would scout land for free.
  const lots = new Set<Tile>();
  for (const t of ruins.keys())
    if (t.building === "village") lots.add(townCentre(s, t));
  for (const centre of lots) {
    const cells = townCells(s, centre);
    let best: RuinSight = "tower";
    for (const t of cells) {
      const sight = ruins.get(t);
      if (typeof sight === "number" && (best === "tower" || sight < best))
        best = sight;
    }
    for (const t of cells) ruins.set(t, best);
  }
  return ruins;
}

// Only the selected hill's contribution. The comparison is the same before
// construction and before demolition. No visibility changes are committed.
export function towerPreview(s: State, t: Tile, roads = network(s)) {
  const otherSight = visibleRuins(s, roads, t);
  const extra = [
    ...new Set(
      area(s, t, towerRadius(s))
        .filter((n) => !n.revealed && !otherSight.has(n))
        .flatMap((n) => (n.building === "village" ? townCells(s, n) : [n])),
    ),
  ];
  return {
    active: Boolean(s.improvements.scouts) || isConnected(s, t, roads),
    extra,
  };
}

// Pick exactly one point within the tower's own survey. Once it is restored
// the next candidate takes its place. A disconnected tower makes no claims.
export function towerDiscovery(s: State, t: Tile, roads = network(s)) {
  if (
    t.building !== "tower" ||
    !t.revealed ||
    (!s.improvements.scouts && !isConnected(s, t, roads))
  )
    return;
  const category = (n: Tile) =>
    lostSite(s, n) ? 0 : n.building === "village" ? 1 : 2;
  const steps = (n: Tile) => Math.abs(n.x - t.x) + Math.abs(n.y - t.y);
  return area(s, t, towerRadius(s))
    .filter(
      (n) =>
        !n.revealed &&
        (lostSite(s, n) || n.building === "village" || n.terrain === "vein"),
    )
    .sort((a, b) => category(a) - category(b) || steps(a) - steps(b))[0] as
    | Tile
    | undefined;
}
