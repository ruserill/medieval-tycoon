import {
  type State,
  type Tile,
  getTile,
  distance,
  canReveal,
  directions,
  lostSite,
  isGemSite,
  isOpenWater,
  tileIndex,
  visibleRuins,
  WORLD_RADIUS,
} from "./world.ts";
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
  newJournal,
  salvageRoll,
} from "./find-data.ts";
import { sample } from "./frontier.ts";
import { richChestSite, townZone } from "./find-zones.ts";
import { riftPlot } from "./soil.ts";

export type FindReceipt = {
  id: Find;
  loot: Loot;
  price?: number;
  next?: Salvage;
  spawned?: number;
};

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
  const water = kind === "wreck-boat";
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
      if (riftPlot(t) || t.terrain !== (water ? "water" : "grass")) continue;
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
  near(s, "wreck-cart", -8, -9);
  near(s, "wreck-cart", -7, -13);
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
function randomSite(s: State, t: Tile): Find | undefined {
  const d = distance(t);
  if (d <= 15 || !free(s, t)) return;
  if (richChestSite(t) && !isGemSite(t)) return "chest-rich";
  // A chest can sit over an unrevealed rift. Wreckage and ruins cannot.
  if (riftPlot(t)) return;
  if (t.terrain === "water") {
    const wrecks = wreckDistance(s, t);
    if (wrecks <= 1 && die(s, t, 50, 1, 100) <= 95) return "wreck-ship";
    if (wrecks <= 3 && die(s, t, 51, 1, 100) <= 65) return "wreck-boat";
    if (d > 25 && die(s, t, 52, 1, 100) === 1) return "wreck-boat";
    return;
  }
  if (t.terrain !== "grass") return;
  const city = t.biome === "sand" || t.biome === "moor" ? undefined : townZone(t);
  if (city === "ruin-small" || city === "wreck-caravan") return city;
  if (d > 25 && die(s, t, 54, 1, 100) === 1) return "wreck-caravan";
  if (die(s, t, 55, 1, 1000) <= 25) return "wreck-cart";
  if (d < 35) return;
  // Apply the same distance floors to individual plots and groups. Leave a
  // locked roll empty instead of filling the group with smaller ruins.
  if (city) {
    if (city === "core" || die(s, t, 56, 1, 100) <= 30)
      return d >= 66 ? "ruin-large" : undefined;
    if (die(s, t, 57, 1, 100) <= 40)
      return d >= 49 ? "ruin-medium" : undefined;
    if (die(s, t, 58, 1, 100) <= 60) return "ruin-small";
    return d >= 46 ? "rubble" : undefined;
  }
  if (d >= 66 && die(s, t, 59, 1, 100) <= 5) return "ruin-large";
  if (d >= 49 && die(s, t, 60, 1, 100) <= 10) return "ruin-medium";
  if (die(s, t, 61, 1, 100) <= 15) return "ruin-small";
  if (d >= 46 && die(s, t, 62, 1, 100) <= 35) return "rubble";
}

// Always survey the connected 2×2 lots first, then assign discoveries in
// their remaining frontier. Panning, looking and reloading do not roll loot.
export function surveyFinds(s: State, opened: readonly Tile[]) {
  if (!s.finds) return;
  for (const a of opened) {
    if (!a.revealed) continue;
    for (const [dx, dy] of directions) {
      const t = getTile(s, a.x + dx, a.y + dy);
      if (!t || t.revealed || t.find || t.building || t.work) continue;
      const kind = randomSite(s, t);
      if (kind) t.find = kind;
    }
  }
}

function canHoldChest(s: State, t: Tile) {
  return (t.terrain === "grass" || t.terrain === "forest") &&
    !richChestSite(t) && free(s, t);
}

export const chestLimit = (s: State) => CHEST_CAP + s.improvements.chestLimit;
export const pendingChests = (s: State) =>
  s.tiles.filter((t) => isChest(t.find));

// Start with the visible edge. Only spill into deeper fog when necessary
// (e.g. the three extra chests from a single reward). Never touch paid work.
export function chestSites(s: State, count: number) {
  const choices: Tile[] = [];
  if (!s.finds || count < 1) return choices;
  const salt = 70 + s.finds.opened + s.explored;
  const compare = (a: Tile, b: Tile) =>
    die(s, a, salt, 0, 999999) - die(s, b, salt, 0, 999999) ||
    tileIndex(a.x, a.y) - tileIndex(b.x, b.y);
  const others: Tile[] = [];
  for (const t of visibleRuins(s).keys()) {
    if (!canHoldChest(s, t)) continue;
    (canReveal(s, t) ? choices : others).push(t);
  }
  choices.sort(compare);
  if (choices.length < count)
    choices.push(...others.sort(compare).slice(0, count - choices.length));
  if (choices.length < count) {
    const fog = s.tiles.filter(
      (t) => canHoldChest(s, t) && !choices.includes(t),
    );
    fog.sort((a, b) => distance(a) - distance(b) || compare(a, b));
    choices.push(...fog.slice(0, count - choices.length));
  }
  return choices.slice(0, count);
}
export function placeChests(s: State, sites: readonly Tile[]) {
  for (const t of sites)
    t.find = die(s, t, 71, 1, 90) === 1 ? "chest-rare" : "chest";
}
export function onDiscovery(s: State, t: Tile, count: number, chest?: Loot) {
  if (!s.finds) return;
  const journal = s.finds;
  const id = t.find;
  let receipt: FindReceipt | undefined;
  if (id) {
    const loot = chest ?? {};
    if (isChest(id)) journal.opened++;
    receipt = { id, loot: grantLoot(s, loot) };
    if (isChest(id)) delete t.find;
  }
  journal.progress += count;
  if (journal.progress >= chestInterval(s.level)) {
    journal.progress %= chestInterval(s.level);
    if (pendingChests(s).length < chestLimit(s)) {
      const sites = chestSites(s, 1);
      placeChests(s, sites);
      if (sites.length) {
        if (receipt) receipt.spawned = 1;
        else return { spawned: 1 } as const;
      }
    }
  }
  return receipt;
}

export function salvageOffer(s: State, t: Tile, income: number) {
  if (
    !s.finds ||
    !t.revealed ||
    t.building ||
    !isSalvage(t.find) ||
    getTile(s, t.x, t.y) !== t
  )
    return;
  const roll = salvageRoll(s, t, t.find, income);
  const level = isOpenWater(t) && (t.find === "wreck-ship" || t.find === "wreck-boat")
    ? 15 : roll.level;
  const missing = Math.max(0, Math.ceil(roll.price - s.resources.gold));
  const error =
    s.level < level
      ? "Откроется на уровне " + level + "."
      : missing > 0
        ? "Не хватает золота."
        : null;
  return { ...roll, level, missing, error };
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
  if (offer.next) t.find = offer.next;
  else delete t.find;
  return { id, price: offer.price, loot, next: offer.next };
}
