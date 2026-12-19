import {
  type State,
  type Tile,
  getTile,
  distance,
  directions,
  lostSite,
  isGemSite,
  isOpenWater,
  touchesBorder,
  townCells,
  visibleRuins,
} from "./world.ts";
import { tileIndex, WORLD_RADIUS } from "./regions.ts";
import {
  type Find,
  type Loot,
  type Salvage,
  chestInterval,
  CHEST_CAP,
  die,
  grantLoot,
  isChest,
  isSalvage,
  isShipwreck,
  newJournal,
  salvageRoll,
} from "./find-data.ts";
import { sample } from "./frontier.ts";
import { richChestSite, townZone } from "./find-zones.ts";
import { terrainBand } from "./biome-zones.ts";
import { riftPlot } from "./soil.ts";

export type FindReceipt = {
  id: Find;
  loot: Loot;
  villageGold?: number;
  price?: number;
  next?: Salvage;
  spawned?: number;
  inFog?: boolean;
};
export type DiscoveryReceipt = FindReceipt | { spawned: 1; inFog: boolean };

function free(s: State, t: Tile) {
  return (
    !t.revealed &&
    !t.building &&
    !t.find &&
    t.partOf === undefined &&
    !t.work &&
    !t.fallow &&
    !t.planted &&
    !t.forestLevel &&
    !lostSite(s, t)
  );
}

// The teaching roads from the gate to the first two courtyards stay open.
// Nearby fixed points may be displaced by a different river or a town lot.
const onApproach = (t: Tile) =>
  (t.x === 0 && t.y >= 0 && t.y <= 5) ||
  (t.x >= 0 && t.x <= 6 && t.y >= -2 && t.y <= 0);
function near(s: State, kind: Find, x: number, y: number) {
  const d = Math.abs(x) + Math.abs(y);
  const water = isShipwreck(kind);
  let best: Tile | undefined,
    bestScore = Infinity;
  for (let i = x - 9; i <= x + 9; i++)
    for (let j = y - 9; j <= y + 9; j++) {
      const t = getTile(s, i, j);
      if (
        !t ||
        !free(s, t) ||
        onApproach(t) ||
        distance(t) < 6 ||
        Math.abs(distance(t) - d) > 3
      )
        continue;
      if (riftPlot(t) || (water ? !isOpenWater(t) : t.terrain !== "grass")) continue;
      const score =
        50 * Math.abs(distance(t) - d) +
        10 * (Math.abs(t.x - x) + Math.abs(t.y - y)) +
        die(s, t, 41, 0, 9);
      if (score < bestScore) {
        best = t;
        bestScore = score;
      }
    }
  // An old valley can have the entire first ring already in use. The
  // unique obelisk then belongs on the nearest untouched plain, never on
  // wheat or on a plot where a player has started paying for exploration.
  if (!best && kind === "monument") {
    for (const t of s.tiles) {
      if (t.terrain !== "grass" || riftPlot(t) || distance(t) < 6 || onApproach(t)) continue;
      const score = Math.abs(t.x - x) + Math.abs(t.y - y);
      if (score < bestScore && free(s, t)) {
        best = t;
        bestScore = score;
      }
    }
  }
  if (best) best.find = kind;
}

export function startFinds(s: State) {
  if (s.finds) return;
  s.finds = newJournal();
  near(s, "monument", -3, 3);
  near(s, "wreck-caravan", -5, 1);
  near(s, "wreck-caravan", 7, 0);
  near(s, "ruin-small", -1, 6);
  near(s, "ruin-small", -6, -3);
  near(s, "wreck-boat", -5, -4);
  near(s, "ruin-small", 13, 4);
  let minePlaced = false;
  for (const [x, y] of [
    [-4, -6],
    [-2, 9],
  ]) {
    const t = getTile(s, x, y);
    if (t && free(s, t) && t.terrain === "vein" && !isGemSite(t)) {
      t.find = "abandoned";
      minePlaced = true;
    }
  }
  if (!minePlaced && s.explored > 4) {
    // Older kingdoms may already operate both of the early mines. Keep
    // them intact and offer the free repair on the next eligible deposit.
    let nearest: Tile | undefined;
    for (const t of s.tiles) {
      if (t.terrain !== "vein" || !free(s, t) || isGemSite(t)) continue;
      if (!nearest || distance(t) < distance(nearest)) nearest = t;
    }
    if (nearest) nearest.find = "abandoned";
  }
  // Old saves only gain objects under untouched fog. No back pay for
  // earlier land, nor changes to partially surveyed cells.
  if (s.explored > 4) surveyFinds(s, s.tiles);
}

// Shipwrecks still use a seeded grid independent of the order of exploration.
function wreckDistance(s: State, t: Tile) {
  const width = 83, salt = 151;
  const x = t.x + WORLD_RADIUS,
    y = t.y + WORLD_RADIUS;
  const u = Math.floor(x / width),
    v = Math.floor(y / width);
  const a = sample(u, v, (s.worldSeed ?? 0) ^ salt);
  const b = sample(v, u, (s.worldSeed ?? 0) ^ (salt + 17));
  return Math.max(
    Math.abs((x % width) - (3 + (a % (width - 6)))),
    Math.abs((y % width) - (3 + (b % (width - 6)))),
  );
}
function randomSite(s: State, t: Tile, scarceCaravans: () => boolean): Find | undefined {
  const d = distance(t);
  if (d <= 15 || !free(s, t)) return;
  if (richChestSite(t) && !isGemSite(t)) return "chest-rich";
  // A chest can sit over an unrevealed rift. Wreckage and ruins cannot.
  if (riftPlot(t)) return;
  if (isOpenWater(t)) {
    const wrecks = wreckDistance(s, t);
    if (wrecks <= 1 && die(s, t, 50, 1, 100) <= 95) return "wreck-ship";
    if (wrecks <= 3 && die(s, t, 51, 1, 100) <= 65) return "wreck-boat";
    if (d > 25 && die(s, t, 52, 1, 100) === 1) return "wreck-boat";
    return;
  }
  if (t.terrain !== "grass") return;
  if (t.biome === "sand" || t.biome === "moor" || t.biome === "marsh") return;
  const city = townZone(t);
  if (city === "ruin-small" || city === "wreck-caravan") return city;
  // Apply the same distance floors to individual plots and groups. Leave a
  // locked roll empty instead of filling the group with smaller ruins.
  if (city) {
    if (d < 35) return;
    if (city === "core" || die(s, t, 56, 1, 100) <= 30)
      return d >= 66 ? "ruin-large" : undefined;
    if (die(s, t, 57, 1, 100) <= 40)
      return d >= 49 ? "ruin-medium" : undefined;
    if (die(s, t, 58, 1, 100) <= 60) return "ruin-small";
    return d >= 46 ? "rubble" : undefined;
  }
  // BIOMES_GENERATION §9. These are conditional rolls on the remaining
  // plain. In particular 2.5% is not a blanket chance per generated tile.
  if ((s.geography ?? 1) >= 4) {
    const band = terrainBand(tileIndex(t.x, t.y));
    if (band === "dry" || band === "arid" || band === "range") return;
  }
  if (d >= 46 && die(s, t, 62, 1, 100) <= 35) return "rubble";
  if (die(s, t, 63, 1, 100) <= 30) return; // cut tree
  if (d > 25) {
    const roll = die(s, t, 54, 1, 100);
    if (roll === 1 || (roll <= 8 && scarceCaravans())) return "wreck-caravan";
  }
  if (d >= 66 && die(s, t, 59, 1, 100) <= 5) return "ruin-large";
  if (d >= 49 && die(s, t, 60, 1, 100) <= 10) return "ruin-medium";
  if (d >= 35 && die(s, t, 61, 1, 100) <= 15) return "ruin-small";
  if (die(s, t, 55, 1, 1000) <= 25) return "wreck-cart";
}

// A reservation on an uncharted plot is not yet a generated wreck. Count
// scouted ones before restoration, including any underneath chests.
function caravanShortfall(s: State, clears: number, wasScouted: (t: Tile) => boolean) {
  let count = s.finds!.caravans;
  if (count * 350 >= clears) return false;
  for (const t of s.tiles) {
    if ((t.coveredFind ?? t.find) !== "wreck-caravan") continue;
    if ((t.revealed || wasScouted(t)) && ++count * 350 >= clears) return false;
  }
  return true;
}

// Always survey the connected 2×2 lots first, then assign discoveries in
// their remaining frontier. Panning, looking and reloading do not roll loot.
export function surveyFinds(s: State, opened: readonly Tile[], clears = s.explored) {
  if (!s.finds) return;
  const batch = new Set(opened);
  const wasScouted = (t: Tile) => directions.some(([dx, dy]) => {
    const neighbour = getTile(s, t.x + dx, t.y + dy);
    return !!neighbour?.revealed && !batch.has(neighbour);
  });
  // All neighbours use one snapshot. Do not scan the map unless a roll
  // landed inside the additional seven percent.
  let scarce: boolean | undefined;
  const scarceCaravans = () => scarce ??= caravanShortfall(s, clears, wasScouted);
  for (const a of opened) {
    if (!a.revealed) continue;
    for (const [dx, dy] of directions) {
      const t = getTile(s, a.x + dx, a.y + dy);
      if (!t || t.revealed || t.building || t.work || t.coveredFind) continue;
      if (wasScouted(t)) continue;
      // A marker in the fog doesn't replace what the survey would find.
      if (isChest(t.find)) {
        if (t.find === "chest-rich") continue;
        const site = randomSite(s, { ...t, find: undefined }, scarceCaravans);
        if (site && !isChest(site)) t.coveredFind = site;
      } else if (!t.find) {
        const kind = randomSite(s, t, scarceCaravans);
        if (kind) t.find = kind;
      }
    }
  }
}

function canHoldChest(s: State, t: Tile) {
  // A four-cell yard owns one reward at its centre, never one per corner.
  return !t.revealed && !t.work && !isChest(t.find) &&
    (!t.building || t.building === "village") && t.partOf === undefined &&
    !isGemSite(t) && !richChestSite(t) && !lostSite(s, t);
}

export const chestLimit = (s: State) => CHEST_CAP + s.improvements.chestLimit;
export const pendingChests = (s: State) =>
  s.tiles.filter((t) => isChest(t.find));

// The merchant's offer is separate from the periodic discovery roll. The
// quote and the payout must agree, even when the ordinary limit is full.
export function chestSites(s: State, count: number) {
  const choices: Tile[] = [];
  if (!s.finds || count < 1) return choices;
  const salt = 70 + s.finds.opened + s.explored;
  const compare = (a: Tile, b: Tile) =>
    die(s, a, salt, 0, 999999) - die(s, b, salt, 0, 999999) ||
    tileIndex(a.x, a.y) - tileIndex(b.x, b.y);
  for (const t of visibleRuins(s).keys()) {
    if (touchesBorder(s, t) && !t.find && !t.building && canHoldChest(s, t)) choices.push(t);
  }
  choices.sort(compare);
  return choices.slice(0, count);
}
export function placeChests(s: State, sites: readonly Tile[], inFog = false) {
  for (const t of sites) {
    if (!canHoldChest(s, t)) continue;
    if (t.find && !isChest(t.find)) t.coveredFind = t.find;
    t.find = die(s, t, 71, 1, 90) === 1 ? "chest-rare" : "chest";
    if (inFog) t.fogChest = true;
  }
}

// CHEST_ZONES §§6–7. The cursor belongs to the running survey, not
// the save. Inspecting the map or quoting the merchant never advances it.
type BorderScan = { column: number; offset: number };
const scans = new WeakMap<State, BorderScan>();
const columnStep = 3 + Math.round(WORLD_RADIUS / 20);
function nextScan(s: State, random: () => number) {
  const scan = scans.get(s) ?? { column: 0, offset: 0 };
  scan.column = (scan.column + 1) % columnStep;
  if (random() <= 0.5) scan.offset = 1 - scan.offset;
  scans.set(s, scan);
  return scan;
}

function scanChestBorder(s: State, random: () => number) {
  const { column, offset: yOffset } = nextScan(s, random);
  const firstY = column - WORLD_RADIUS - yOffset;
  const sight = visibleRuins(s);
  const border: Tile[] = [];
  for (const t of sight.keys()) {
    if ((t.x + WORLD_RADIUS) % columnStep !== column ||
        t.y < firstY || (t.y - firstY) % 2 !== 0)
      continue;
    if (touchesBorder(s, t) && canHoldChest(s, t)) border.push(t);
  }
  // Keep the draw independent of map chunk and visibility iteration order.
  border.sort((a, b) => a.x - b.x || a.y - b.y);
  return { border, sight };
}

// CHEST_ZONES §8. The first call to AddRandomChest captures the frontier
// for the session, even when it is empty. Later surveys do not expand it.
const extraSurveys = new WeakMap<State, Tile[]>();
function extraSurvey(s: State, random: () => number) {
  let border = extraSurveys.get(s);
  if (!border) {
    border = scanChestBorder(s, random).border;
    extraSurveys.set(s, border);
  }
  return border;
}

export function onCastleUpgrade(s: State) {
  if (!s.finds || pendingChests(s).length >= chestLimit(s) + 5) return;
  let draw = 0;
  const random = () => sample(s.level, ++draw, (s.worldSeed ?? 0) ^ 0x19aef73b) / 0x100000000;
  const options = extraSurvey(s, random).filter((t) => !t.revealed && !t.work);
  if (!options.length) return;
  for (let i = 0; i < (s.level >= 30 ? 2 : 1); i++) {
    // Choosing an existing chest spends the attempt. Do not retry.
    placeChests(s, [options[Math.floor(random() * options.length)]]);
  }
}

export function placeMerchantChests(s: State, sites: readonly Tile[]) {
  // The purchased offer guarantees the quoted sites, but its first use
  // advances the same survey cursor as a castle promotion.
  extraSurvey(s, () => sample(s.explored, 7, s.worldSeed ?? 0) / 0x100000000);
  placeChests(s, sites);
}

export function restorationChestSite(
  s: State,
  lastSlot: boolean,
  random: () => number,
) {
  const { border, sight } = scanChestBorder(s, random);
  if (!border.length) return;
  const pick = () => border[Math.floor(random() * border.length)];
  if (random() * 100 <= Math.min(90, 10 + s.level) || lastSlot) {
    return random() <= 0.5 ? pick() : undefined;
  }
  const anchor = pick();
  const offset = () => (2 + Math.round(random() * 3)) * (random() < 0.5 ? -1 : 1);
  for (let attempt = 0; attempt < 15; attempt++) {
    const t = getTile(s, anchor.x + offset(), anchor.y + offset());
    if (t && !sight.has(t) && canHoldChest(s, t)) return t;
  }
}

function tryRestorationChest(s: State, threshold: number) {
  const slots = chestLimit(s) - pendingChests(s).length;
  if (slots <= 0) return;
  let draw = 0;
  const random = () => sample(threshold, ++draw, (s.worldSeed ?? 0) ^ 0x7d31fc9b) / 0x100000000;
  const site = restorationChestSite(s, slots === 1, random);
  if (site) placeChests(s, [site], !touchesBorder(s, site));
  return site;
}

// The interval changes at level 20, but the original total is not reset.
export function alignChestProgress(s: State) {
  if (!s.finds) return;
  const start = townCells(s, getTile(s, 0, 0)!).length;
  s.finds.progress = Math.max(0, s.explored - start) % chestInterval(s.level);
}

export function onDiscovery(s: State, t: Tile, count: number, chest?: Loot): DiscoveryReceipt | undefined {
  if (!s.finds) return;
  const journal = s.finds;
  const id = t.find;
  // A 2×2 courtyard may cross one threshold. Check while a chest on the
  // finishing tile still occupies its slot, even if this roll misses.
  const interval = chestInterval(s.level);
  journal.progress += count;
  let spawned: Tile | undefined;
  if (journal.progress >= interval) {
    journal.progress %= interval;
    spawned = tryRestorationChest(s, s.explored - journal.progress);
  }
  let receipt: FindReceipt | undefined;
  if (id) {
    const loot = chest ?? {};
    receipt = { id, loot: grantLoot(s, loot) };
    if (isChest(id)) {
      journal.opened++;
      if (t.coveredFind) t.find = t.coveredFind;
      else delete t.find;
      delete t.coveredFind;
      delete t.fogChest;
    }
  }
  if (!spawned) return receipt;
  return { ...receipt, spawned: 1, inFog: !!spawned.fogChest };
}

export function salvageOffer(s: State, t: Tile, income: number) {
  if (
    !s.finds ||
    !t.revealed ||
    t.building ||
    !isSalvage(t.find) ||
    (isShipwreck(t.find) && !isOpenWater(t)) ||
    getTile(s, t.x, t.y) !== t
  )
    return;
  const roll = salvageRoll(s, t, t.find, income);
  const missing = Math.max(0, Math.ceil(roll.price - s.resources.gold));
  const error =
    s.level < roll.level
      ? "Откроется на уровне " + roll.level + "."
      : missing > 0
        ? "Не хватает золота."
        : null;
  return { ...roll, missing, error };
}

export function salvage(
  s: State,
  t: Tile,
  id: Salvage,
  income: number,
): FindReceipt | undefined {
  const offer = salvageOffer(s, t, income);
  if (!s.finds || !offer || offer.id !== id || offer.error) return;
  s.resources.gold -= offer.price;
  const loot = grantLoot(s, offer.loot);
  if (loot.fish && isOpenWater(t)) t.fish = "small";
  if (offer.size) s.finds.ruins++;
  if (id === "wreck-caravan" || t.ruinCart) s.finds.caravans++;
  if (offer.next === "wreck-cart") t.ruinCart = true;
  else delete t.ruinCart;
  if (offer.next) t.find = offer.next;
  else delete t.find;
  return { id, price: offer.price, loot, next: offer.next };
}
