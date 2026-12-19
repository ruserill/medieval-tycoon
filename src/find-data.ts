import { distance, isOpenWater, type State, type Tile } from "./world.ts";
import { landPointPrice, landWork, type LandKind } from "./balance.ts";
import { simplifiedNumber } from "./promotional-rounding.ts";
import { sample } from "./frontier.ts";
import { CRAFTS } from "./levels.ts";
import { richChestSite } from "./find-zones.ts";

// Special ground is separate from the terrain, workshops and the pre-existing
// chapel/mill restorations. Only chests vanish on discovery.
export const SALVAGE = {
  "ruin-small": { name: "Руины двора", level: 10, price: 175000, size: 1 },
  "ruin-medium": { name: "Руины усадьбы", level: 10, price: 175000, size: 2 },
  "ruin-large": { name: "Руины городища", level: 10, price: 175000, size: 3 },
  rubble: { name: "Завал", level: 7, price: 13000, size: 0 },
  "wreck-cart": { name: "Сломанная телега", level: 2, price: 500, size: 0 },
  "wreck-caravan": { name: "Затерянный обоз", level: 1, price: 15000, size: 0 },
  "wreck-boat": { name: "Остов барки", level: 15, price: 20000, size: 0 },
  "wreck-ship": { name: "Остов корабля", level: 15, price: 95000, size: 0 },
} as const;
export type Salvage = keyof typeof SALVAGE;
export const CHESTS = ["chest", "chest-rich", "chest-rare"] as const;
export type Chest = (typeof CHESTS)[number];
const names = {
  chest: "Сундук",
  "chest-rich": "Богатый сундук",
  "chest-rare": "Редкий сундук",
  monument: "Древний обелиск",
  abandoned: "Заброшенная шахта",
};
export type Find = Salvage | keyof typeof names;
export const isSalvage = (id?: string): id is Salvage =>
  typeof id === "string" && Object.hasOwn(SALVAGE, id);
export const isShipwreck = (id?: Find) => id === "wreck-boat" || id === "wreck-ship";
export const isChest = (id?: string): id is Chest =>
  CHESTS.some((k) => k === id);
export const findName = (id: Find) =>
  isSalvage(id) ? SALVAGE[id].name : names[id];
export const findBlock = (id: Find) =>
  id === "monument"
    ? "Древний обелиск охраняется. Обойдите его."
    : "Сначала разберите находку через её карточку.";

export type Journal = {
  progress: number;
  opened: number;
  ruins: number;
  caravans: number;
  pages: number; // Preserve the dormant counter when loading draft saves.
  fish: number;
};
export function newJournal(): Journal {
  return { progress: 0, opened: 0, ruins: 0, caravans: 0, pages: 0, fish: 0 };
}
export function readJournal(o: unknown, level: number): Journal | null {
  if (!o || Array.isArray(o) || typeof o !== "object") return null;
  const book = newJournal();
  for (const k of Object.keys(book) as (keyof Journal)[]) {
    const n = (o as Journal)[k];
    if (k === "caravans" && n === undefined) continue;
    if (
      !Number.isSafeInteger(n) ||
      n < 0 ||
      (k === "progress" && n >= chestInterval(level))
    )
      return null;
    book[k] = n;
  }
  return book;
}
export function validFind(t: Tile, retiringRiverWreck = false): boolean {
  const id = t.find;
  if (t.ruinCart !== undefined &&
      (t.ruinCart !== true || id !== "wreck-cart" || !t.revealed)) return false;
  if (t.fogChest !== undefined &&
      (t.fogChest !== true || (id !== "chest" && id !== "chest-rare"))) return false;
  if (t.coveredFind !== undefined) {
    if (
      (id !== "chest" && id !== "chest-rare") ||
      isChest(t.coveredFind) ||
      (t.coveredFind as string) === "page" ||
      !validFind({ ...t, find: t.coveredFind, coveredFind: undefined, fogChest: undefined })
    ) return false;
  }
  if (id === undefined) return true;
  if (
    typeof id !== "string" ||
    (t.building && !(t.building === "village" && (id === "chest" || id === "chest-rare"))) ||
    t.partOf !== undefined ||
    t.fallow ||
    t.planted ||
    t.forestLevel ||
    t.ruined
  )
    return false;
  // New crosses include sea and highlands. Existing rich finds on a meadow
  // or forest from older worlds remain valid at their original coordinates.
  if (id === "chest-rich" && richChestSite(t)) return !t.revealed;
  if ((id === "chest" || id === "chest-rare") && !richChestSite(t))
    return !t.revealed;
  if (isChest(id) || (id as string) === "page")
    return !t.revealed && (t.terrain === "grass" || t.terrain === "forest");
  if (id === "abandoned") return t.terrain === "vein";
  if (isShipwreck(id)) return isOpenWater(t) || (retiringRiverWreck && t.terrain === "water");
  return (isSalvage(id) || id === "monument") && t.terrain === "grass";
}

export const MONUMENT_GOLD = 75;
export const chestInterval = (level: number) => (level >= 20 ? 15 : 9);
export const CHEST_CAP = 2;
export const MAX_STOCK = Number.MAX_SAFE_INTEGER;
export type Loot = Partial<
  Record<"gold" | "gems" | "stone" | "iron" | "charges" | "fish", number>
>;

// One stable die per feature and purpose. Looking again, cancelling a
// payment or restarting the browser cannot reroll a discovered reward.
export function die(s: State, t: Tile, salt: number, lo: number, hi: number) {
  return (
    lo +
    (sample(t.x, t.y, (s.worldSeed ?? 0) ^ Math.imul(salt, 0x9e3779b9)) %
      (hi - lo + 1))
  );
}
export function findSprite(t: Tile) {
  const id = t.find;
  if (id === "rubble") return "rubble-" + (1 + (sample(t.x, t.y, 135) % 4));
  if (id === "chest-rich") return t.terrain === "water" ? "chest-raft" : "chest-rare";
  if (id === "chest-rare") return "chest-royal";
  return id;
}
export function findWork(id: Salvage, base: number) {
  const percent = id === "rubble" ? 85 : 105 + SALVAGE[id].size * 10;
  return Math.max(1, Math.round((base * percent) / 100));
}

function landKind(t: Tile): LandKind {
  if (!t.biome) return t.terrain === "water" ? "river" : t.terrain;
  if (t.soil === "rockSwamp" || t.soil === "smallRift" || t.soil === "largeRift") return t.soil;
  if (t.building === "village") return "settlement";
  if (t.terrain === "water") return t.biome === "river" ? "river" : "water";
  if (t.biome === "sand" || t.biome === "mountain" || t.biome === "marsh" || t.biome === "moor") return t.biome;
  return t.terrain;
}

// Always use the plot underneath the chest. Only a fog chest applies its
// work multiplier before rounding. Refunds use the original work instead.
export function siteWork(t: Tile, multiplier: number) {
  const site = t.coveredFind ?? t.find;
  const axis = Math.max(Math.abs(t.x), Math.abs(t.y));
  if (site === "rubble" || (isSalvage(site) && site.startsWith("ruin-")))
    return findWork(site, landWork(distance(t), "grass", axis, multiplier));
  return landWork(distance(t), isShipwreck(site) ? "water" : landKind(t), axis, multiplier);
}

export function chestLoot(s: State, t: Tile, kind: Chest, income: number) {
  const nth = (s.finds?.opened ?? 0) + 1;
  const milestone = s.level > 15 && nth % 10 === 0;
  const factor =
    kind === "chest-rare"
      ? die(s, t, 11, 70, 100)
      : kind === "chest-rich"
        ? die(s, t, 11, 7, 10)
        : milestone
          ? die(s, t, 11, 3, 5)
          : 1;
  const gold = (6000 + simplifiedNumber(income) * die(s, t, 12, 5, 10)) * factor;
  // SalvageChest clears the flag before computing 90% of a normal survey.
  // Keep our established chest types. The study boosts only the base award.
  const bonusTenths = kind === "chest-rare" ? 15 : kind === "chest-rich" ? 13 : milestone ? 12 : 10;
  const survey = landPointPrice(s.improvements.discount) * siteWork(t, 1);
  const refund = simplifiedNumber(Math.round(survey * 9 * bonusTenths / 100));
  const loot: Loot = {
    gold: Math.round(gold * (s.improvements.chestGold ? 110 : 100) / 100) + refund,
  };
  if (s.level >= 3 && nth % 100 === 26) loot.gems = 5;
  if (nth % 50 === 0) loot.charges = 5;
  return loot;
}

export function salvageRoll(s: State, t: Tile, id: Salvage, income: number) {
  const { price, level, size } = SALVAGE[id];
  const loot: Loot = {};
  let next: Salvage | undefined;
  if (size) {
    const count = Math.min(15, s.finds?.ruins ?? 0);
    const bonus = (Math.min(80000, income) * die(s, t, 21, -15, 25)) / 10;
    loot.gold = Math.round(
      size * (200000 - count * 5000 + bonus + 500 * die(s, t, 22, 0, 100)),
    );
    next = size === 3 && die(s, t, 23, 1, 5) === 1 ? "wreck-cart" : "rubble";
  } else if (id === "wreck-cart") {
    if (s.level >= CRAFTS.quarry.unlock) loot.stone = die(s, t, 24, 1000, 4000);
    if (s.level >= CRAFTS.smithy.unlock) loot.iron = die(s, t, 25, 500, 3000);
  } else if (id === "wreck-caravan") {
    loot.gold = Math.round(3000 + (income * die(s, t, 26, 1, 20)) / 10);
    loot.charges = die(s, t, 27, 2, 4);
    loot.iron = die(s, t, 28, 250, 300);
  } else if (isShipwreck(id)) {
    const big = id === "wreck-ship";
    loot.gold = Math.round(
      (big ? 15000 : 3000) +
        (Math.min(income, 200000) * die(s, t, 29, 1, big ? 100 : 20)) / 10,
    );
    loot.iron = big ? die(s, t, 30, 2000, 2300) : die(s, t, 30, 400, 450);
    if (big) loot.gems = 1;
    else {
      if (die(s, t, 31, 1, 5) === 1) loot.charges = die(s, t, 32, 1, 2);
    }
    if (isOpenWater(t) && die(s, t, 33, 1, 10) <= 3) loot.fish = 1;
  }
  return { id, level, price, loot, next, size };
}

// A quote can include a payment that will free up space before the award.
// Both the inspector and the final receipt use the same storage limits.
export function receivableLoot(s: State, loot: Loot, goldSpent = 0) {
  const actual: Loot = {};
  const fit = (k: keyof Loot, current: number) => {
    const n = Math.min(loot[k] ?? 0, Math.floor(MAX_STOCK - current));
    if (n > 0) actual[k] = n;
  };
  fit("gold", s.resources.gold - goldSpent);
  fit("stone", s.materials.stone);
  fit("iron", s.materials.iron);
  fit("gems", s.gems.balance);
  fit("charges", s.gems.charges);
  if (s.finds) fit("fish", s.finds.fish);
  return actual;
}

export function grantLoot(s: State, loot: Loot) {
  const actual = receivableLoot(s, loot);
  s.resources.gold += actual.gold ?? 0;
  s.materials.stone += actual.stone ?? 0;
  s.materials.iron += actual.iron ?? 0;
  s.gems.balance += actual.gems ?? 0;
  s.gems.charges += actual.charges ?? 0;
  if (s.finds) s.finds.fish += actual.fish ?? 0;
  return actual;
}
