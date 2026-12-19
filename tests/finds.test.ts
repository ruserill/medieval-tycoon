import { describe, expect, it } from "vitest";
import {
  type State,
  type Tile,
  addChunk,
  CHUNKS,
  build,
  canReveal,
  classicValley,
  distance,
  exploration,
  getTile,
  isGemSite,
  isOpenWater,
  landWork,
  lostSite,
  newGame,
  plotWork,
  reveal,
  roadSiteError,
  sitePlans,
  startingTerrain,
  stats,
  townCells,
} from "../src/game";
import { parseSave, restore, serialize } from "../src/save";
import {
  type FindReceipt,
  chestSites,
  pendingChests,
  placeChests,
  salvage,
  salvageOffer,
  startFinds,
  surveyFinds,
} from "../src/finds";
import {
  type Find,
  chestInterval,
  chestLoot,
  die,
  findSprite,
  isShipwreck,
  salvageRoll,
  validFind,
} from "../src/find-data";
import { newBook } from "../src/reward-data";
import { richChestSite, townZone } from "../src/find-zones";
import { chunkId, WORLD_RADIUS } from "../src/regions";
import { previousValley } from "./previous-valley";

function land(seed = 7) {
  const s = newGame(100, seed);
  s.resources.gold = 1000000;
  return s;
}
const fresh = (s: State) =>
  s.tiles.filter((t) => canReveal(s, t) && !t.find && !t.building);
const locate = (s: State, id: Find) => s.tiles.find((t) => t.find === id)!;
const sites = (s: State) =>
  s.tiles.filter((t) => t.find).map((t) => [t.x, t.y, t.find, t.work]);
function finish(s: State, t: Tile) {
  const receipts: (FindReceipt | { spawned: 1 })[] = [];
  const max = plotWork(t);
  for (let i = 0; i < max && !t.revealed; i++)
    expect(reveal(s, t, (r) => receipts.push(r))).toBeNull();
  expect(t.revealed).toBe(true);
  return receipts;
}
function mark(s: State, id: Find) {
  const t = chestSites(s, 1)[0];
  t.find = id;
  return t;
}

describe("ruins, wrecks and chests", () => {
  it("keeps the teaching river clear and generates wrecks only at sea and on lakes", () => {
    const s = land(7);
    const river = getTile(s, -4, -5)!;
    expect(river.biome).toBe("river");
    expect(river.find).toBeUndefined();
    expect(getTile(s, -4, -6)?.find).toBe("abandoned");
    for (const c of CHUNKS.filter((c) => c.ring === 1)) addChunk(s, c.id);
    surveyFinds(s, s.tiles.map((t) => ({ ...t, revealed: true })));
    const wrecks = s.tiles.filter((t) => isShipwreck(t.find));
    expect(new Set(wrecks.map((t) => t.find))).toEqual(new Set(["wreck-boat", "wreck-ship"]));
    expect(new Set(wrecks.map((t) => t.biome))).toEqual(new Set(["lake", "sea"]));
    expect(wrecks.every((t) => isOpenWater(t) && validFind(t))).toBe(true);
    expect(river.find).toBeUndefined();
  });

  it("retires old hidden, paid and revealed river wrecks without loot or changes to other finds", () => {
    const s = land(7);
    s.level = 15;
    const hidden = getTile(s, -5, -5)!;
    const paid = getTile(s, -4, -5)!;
    const open = getTile(s, -3, -5)!;
    hidden.find = paid.find = "wreck-boat";
    open.find = "wreck-ship";
    open.revealed = true;
    s.explored++;
    paid.work = 3;
    expect(validFind(hidden)).toBe(false);
    expect(validFind(open)).toBe(false);
    expect(salvage(s, open, "wreck-ship", 100)).toBeUndefined();
    const sea = s.tiles.find((t) => t.biome === "sea" && !t.find)!;
    const lake = s.tiles.find((t) => t.biome === "lake" && !t.find)!;
    sea.find = "wreck-ship";
    lake.find = "wreck-boat";
    const { state, invalid } = restore(serialize(s), 100);
    expect(invalid).toBe(false);
    expect(state.resources).toEqual(s.resources);
    expect(state.materials).toEqual(s.materials);
    expect(state.gems).toEqual(s.gems);
    expect(state.finds).toEqual(s.finds);
    expect(state.explored).toBe(s.explored);
    for (const t of [hidden, paid, open]) {
      const { find, ...water } = t;
      expect(getTile(state, t.x, t.y)).toEqual(water);
    }
    expect(getTile(state, sea.x, sea.y)).toEqual(sea);
    expect(getTile(state, lake.x, lake.y)).toEqual(lake);
    expect(roadSiteError(getTile(state, open.x, open.y)!)).toBeNull();
    const again = parseSave(serialize(state))!;
    expect(sites(again)).toEqual(sites(state));
    expect(getTile(again, paid.x, paid.y)?.work).toBe(3);
  });

  it("checks the old price before capping survey work at one final river point", () => {
    const s = land(7);
    const river = getTile(s, -4, -5)!;
    getTile(s, -4, -4)!.revealed = true;
    s.explored++;
    river.find = "wreck-ship";
    river.work = plotWork(river);
    expect(parseSave(serialize(s))).toBeNull();
    river.work--;
    const state = parseSave(serialize(s))!;
    const remaining = getTile(state, river.x, river.y)!;
    expect(remaining.find).toBeUndefined();
    expect(remaining.revealed).toBe(false);
    expect(exploration(state, remaining)).toMatchObject({ left: 1, step: 1, remaining: 100 });
    expect(state.resources.gold).toBe(s.resources.gold);
    expect(reveal(state, remaining)).toBeNull();
    expect(remaining.revealed).toBe(true);
    expect(state.resources.gold).toBe(s.resources.gold - 100);
    expect(state.explored).toBe(s.explored + 1);
    getTile(s, -4, -4)!.find = "wreck-boat";
    expect(parseSave(serialize(s))).toBeNull();
  });

  it("recognises rivers on classic maps without a biome", () => {
    const s = classicValley(100);
    startFinds(s);
    const river = getTile(s, 5, 0)!;
    expect(river.biome).toBeUndefined();
    expect(s.tiles.some((t) => isShipwreck(t.find))).toBe(false);
    river.find = "wreck-boat";
    const restored = parseSave(serialize(s))!;
    expect(getTile(restored, 5, 0)).toEqual({ x: 5, y: 0, terrain: "water", revealed: false });
  });

  it.each([5, 6])("applies taxicab distance floors to every ruin, including town groups on v%i", (version) => {
    const s = version === 5 ? previousValley(100, 38181) : land(38181);
    for (const c of CHUNKS.filter((c) => c.ring === 1)) addChunk(s, c.id);
    const fixed = s.tiles.filter((t) => t.find === "ruin-small");
    expect(fixed).toHaveLength(3);
    // Survey every possible frontier without consuming the neighbouring fog.
    surveyFinds(s, s.tiles.map((t) => ({ ...t, revealed: true })));
    for (const [kind, first] of [
      ["ruin-small", 35],
      ["rubble", 46],
      ["ruin-medium", 49],
      ["ruin-large", 66],
    ] as const) {
      const plots = s.tiles.filter((t) => t.find === kind && !fixed.includes(t));
      const ranges = plots.map(distance);
      expect(Math.min(...ranges)).toBe(first);
    }
    // Previously a large ruin in a near group. Another group's centre and
    // big roll remain empty until their type is allowed. No re-roll.
    expect(getTile(s, -18, 16)!.find).toBeUndefined();
    expect(getTile(s, -21, -25)!.find).toBeUndefined();
    expect(getTile(s, -22, -23)!.terrain).toBe("mountain");
    expect(getTile(s, -19, -25)!.find).toBe("ruin-small");
    expect(getTile(s, -23, -23)!.find).toBe("rubble");
    // At these two old sites, a cut tree and sand take priority over ruins.
    const stump = getTile(s, -25, -24)!;
    expect(die(s, stump, 63, 1, 100)).toBeLessThanOrEqual(30);
    expect(stump.find).toBeUndefined();
    expect(getTile(s, 18, -48)!.biome).toBe(version === 5 ? "sand" : "sea");
    expect(getTile(s, 18, -48)!.find).toBeUndefined();
    expect(getTile(s, 3, -46)!.find).toBe("ruin-medium");
    expect(getTile(s, -45, -21)!.find).toBe("ruin-large");
    expect(getTile(s, 31, 47)!.find).toBe(version === 5 ? "ruin-large" : undefined);
    expect(distance(getTile(s, -18, 16)!)).toBe(34);
    expect(fixed.every((t) => t.find === "ruin-small")).toBe(true);
  });

  it("clips the documented circles at the map edge and excludes their exact radius", () => {
    let chests = 0, ruins = 0, first = Infinity;
    for (let x = -WORLD_RADIUS; x <= WORLD_RADIUS; x++)
      for (let y = -WORLD_RADIUS; y <= WORLD_RADIUS; y++) {
        if (richChestSite({ x, y })) {
          chests++;
          first = Math.min(first, Math.abs(x) + Math.abs(y));
        }
        if (townZone({ x, y })) ruins++;
      }
    expect([chests, first, ruins]).toEqual([70, 52, 663]);
    expect(richChestSite({ x: 1, y: 52 })).toBe(false);
    expect(townZone({ x: -21, y: -24 })).toBe("ruin-small");
    expect(townZone({ x: 51, y: -55 })).toBe("core");
    expect(townZone({ x: 54, y: -56 })).toBeUndefined();
    expect(townZone({ x: 216, y: -230 })).toBe("core");
    expect(townZone({ x: 217, y: -230 })).toBe("edge");
  });

  it("keeps a deep sea chest and previously paid work locked without a port", () => {
    const s = land(38181);
    addChunk(s, chunkId(0, 53));
    placeChests(s, chestSites(s, 2));
    const edge = getTile(s, 0, 51)!;
    edge.revealed = true;
    s.explored++;
    surveyFinds(s, [edge]);
    const first = getTile(s, 0, 52)!;
    expect([first.biome, first.find, pendingChests(s).length]).toEqual(["sea", "chest-rich", 3]);
    expect(validFind({ ...first, y: 51 })).toBe(false);
    expect(validFind({ ...first, find: "chest" })).toBe(false);
    expect(findSprite(first)).toBe("chest-raft");
    expect(findSprite({ ...first, terrain: "grass" })).toBe("chest-rare");
    expect(plotWork(first)).toBe(624);
    expect(reveal(s, first)).toMatch(/порта/);
    first.work = 623; // Paid before the coastal restriction was introduced.
    const copy = parseSave(serialize(s))!;
    const restored = getTile(copy, 0, 52)!;
    expect(restored).toEqual(first);
    const before = serialize(copy);
    expect(reveal(copy, restored)).toMatch(/порта/);
    expect(serialize(copy)).toBe(before);
    expect(copy.finds!.opened).toBe(0);
  });

  it("retains a coastal five-chest group through saves and awards each chest once", () => {
    const s = previousValley(100, 12);
    s.resources.gold = 16000000;
    s.level = 14;
    s.improvements.strength = 4;
    addChunk(s, chunkId(-156, 49));
    placeChests(s, chestSites(s, 2));
    const shore = getTile(s, -155, 50)!;
    shore.revealed = true;
    s.explored++;
    surveyFinds(s, [shore]);
    const first = getTile(s, -156, 50)!;
    expect(first.biome).toBe("sea");
    expect(reveal(s, first)).toBeNull();
    const copy = parseSave(serialize(s))!;
    expect(getTile(copy, -156, 50)).toEqual(first);
    for (const [x, y] of [[-156, 50], [-156, 49], [-157, 49], [-155, 49], [-156, 48]]) {
      const t = getTile(copy, x, y)!;
      expect(t.find).toBe("chest-rich");
      const receipts = finish(copy, t);
      expect(receipts.filter((r) => "id" in r && r.id === "chest-rich")).toHaveLength(1);
      expect([t.revealed, t.find]).toEqual([true, undefined]);
    }
    surveyFinds(copy, copy.tiles);
    const next = parseSave(serialize(copy))!;
    expect(next.finds?.opened).toBe(5);
    expect(pendingChests(next)).toHaveLength(2);
  });

  it("preserves a previously marked near city on reload and on repeat visits", () => {
    const s = previousValley(100, 38181);
    const t = getTile(s, -18, 16)!;
    t.find = "ruin-large";
    const neighbour = getTile(s, -18, 15)!;
    neighbour.revealed = true;
    s.explored++;
    const reloaded = parseSave(serialize(s))!;
    surveyFinds(reloaded, [getTile(reloaded, -18, 15)!]);
    expect(getTile(reloaded, -18, 16)!.find).toBe("ruin-large");
  });

  it("uses the same discoveries for a seed without occupying a village, unfinished mill or gem vein", () => {
    for (const seed of [0, 1, 7, 12, 34, 104357, 0xffffffff]) {
      const s = land(seed);
      expect(sites(s)).toEqual(sites(land(seed)));
      expect(s.tiles.map((t) => t.find)).not.toContain("page");
      // These two broken rails were only observations in one reference save.
      expect(s.tiles.some((t) => t.find === "wreck-cart")).toBe(false);
      for (const id of [
        "ruin-small",
        "monument",
        "wreck-caravan",
      ] as const)
        expect(locate(s, id)).toBeDefined();
      for (const t of s.tiles.filter((t) => t.find)) {
        expect([
          validFind(t),
          t.revealed,
          t.building,
          t.partOf,
          lostSite(s, t),
          isGemSite(t),
        ]).toEqual([true, false, undefined, undefined, undefined, false]);
      }
      expect(sites(parseSave(serialize(s))!)).toEqual(sites(s));
    }
  });
  it("adds discoveries once under old fog without changing opened plots or paid work", () => {
    const s = startingTerrain(100, 7);
    const protectedTile = getTile(s, -5, 1)!;
    protectedTile.revealed = true;
    s.explored++;
    const t = fresh(s).find((t) => plotWork(t) > 1)!;
    expect(reveal(s, t)).toBeNull();
    const before = s.tiles.filter((t) => t.work || t.revealed);
    const next = restore(serialize(s), 100);
    expect(next.invalid).toBe(false);
    expect(next.state.tiles.filter((t) => t.work || t.revealed)).toEqual(
      before,
    );
    expect(sites(next.state).length).toBeGreaterThan(0);
    const repeated = restore(serialize(next.state), 100);
    expect(sites(repeated.state)).toEqual(sites(next.state));
    expect(repeated.state.finds?.progress).toBe(0);
  });
  it("keeps unique finds reachable when older kingdoms have already opened the starting area", () => {
    const s = startingTerrain(100, 7);
    for (const t of s.tiles) {
      if (t.building || t.partOf !== undefined || distance(t) > 12) continue;
      t.revealed = true;
    }
    s.explored = s.tiles.filter((t) => t.revealed).length;
    const before = s.tiles.filter((t) => t.revealed);
    const migrated = restore(serialize(s), 100);
    expect(migrated.invalid).toBe(false);
    expect(migrated.state.tiles.filter((t) => t.revealed)).toEqual(before);
    for (const id of ["abandoned", "monument"] as const) {
      const t = locate(migrated.state, id);
      expect(t.revealed).toBe(false);
      expect(distance(t)).toBeGreaterThan(12);
    }
    expect(parseSave(serialize(migrated.state))).toBeTruthy();
  });
  it("checks each ninth plot, counts the full village lot and consumes missed checks", () => {
    const s = land();
    const v = getTile(s, 0, 4)!;
    expect(v.building).toBe("village");
    const cells = townCells(s, v);
    expect(cells).toHaveLength(4);
    for (let i = 1; i < 4; i++) {
      const n = getTile(s, 0, i)!;
      if (n.building !== "village") finish(s, n);
    }
    const before = s.explored;
    finish(s, v);
    expect(s.explored - before).toBe(4);
    expect(s.finds!.progress).toBe(s.explored - 4);
    while (s.explored < 4 + 27) {
      const t = fresh(s).find((t) => distance(t) < 6)!;
      finish(s, t);
      expect(s.finds!.progress).toBe((s.explored - 4) % 9);
      expect(pendingChests(s).length).toBeLessThanOrEqual(2);
      if (s.explored === 13) expect(pendingChests(s)).toHaveLength(0);
    }
    expect(s.finds!.progress).toBe(0);
    placeChests(s, chestSites(s, 2 - pendingChests(s).length));
    placeChests(s, chestSites(s, 3));
    expect(pendingChests(s)).toHaveLength(5);
    expect(pendingChests(parseSave(serialize(s))!)).toHaveLength(5);
    expect([19, 20, 21].map(chestInterval)).toEqual([9, 15, 15]);
  });
  it("keeps a partially surveyed chest across reloads, and only pays on the last tap", () => {
    const s = land();
    const t = mark(s, "chest");
    const base = plotWork({ ...t, find: undefined });
    expect(plotWork(t)).toBe(3 * base);
    s.level = 3;
    s.finds!.opened = 25;
    expect(reveal(s, t)).toBeNull();
    expect(s.finds!.opened).toBe(25);
    expect(t.work).toBe(1);
    expect(chestSites(s, 3)).not.toContain(t);
    const copy = parseSave(serialize(s))!;
    const chest = getTile(copy, t.x, t.y)!;
    expect(chest).toEqual(t);
    const income = stats(copy).income.gold;
    const before = copy.resources.gold;
    const gems = copy.gems.balance;
    const cost = exploration(copy, chest).remaining;
    const expected = chestLoot(copy, chest, "chest", income);
    expect(finish(copy, chest)).toEqual([{ id: "chest", loot: expected }]);
    expect(copy.resources.gold).toBe(before - cost + expected.gold!);
    expect(copy.gems.balance).toBe(gems + 5);
    expect(copy.finds!.opened).toBe(26);
    expect(chest.find).toBeUndefined();
    const saved = serialize(copy);
    expect(reveal(copy, chest)).toBeTruthy();
    expect(serialize(copy)).toBe(saved);
    expect(parseSave(saved)!.finds).toEqual(copy.finds);
  });
  it("uses each distinct chest multiplier and collection milestones", () => {
    const s = land();
    const t = mark(s, "chest");
    s.finds!.opened = 25;
    expect(chestLoot(s, t, "chest", 100).gems).toBeUndefined();
    s.level = 3;
    for (const n of [26, 50, 100, 126]) {
      s.finds!.opened = n - 1;
      const base = chestLoot(s, t, "chest", 100);
      expect(base.gems ?? 0).toBe(n % 100 === 26 ? 5 : 0);
      expect(base.charges ?? 0).toBe(n % 50 === 0 ? 5 : 0);
      const standard = 6000 + 100 * die(s, t, 12, 5, 10);
      const ordinaryWork = plotWork({ ...t, find: undefined });
      expect(base.gold).toBe(standard + 90 * ordinaryWork);
      for (const [kind, min, max, refundPerPoint] of [
        ["chest-rare", 70, 100, 135],
        ["chest-rich", 7, 10, 117],
      ] as const) {
        expect(chestLoot(s, t, kind, 100).gold).toBe(
          standard * die(s, t, 11, min, max) + refundPerPoint * ordinaryWork,
        );
      }
    }
  });
  it("uses ruin work multipliers on land and full water work on wrecks", () => {
    const t: Tile = { x: 22, y: 18, terrain: "grass", revealed: false };
    const base = landWork(40, "grass", 22);
    for (const [find, factor] of [
      ["ruin-small", 115],
      ["ruin-medium", 125],
      ["ruin-large", 135],
      ["rubble", 85],
    ] as const) {
      expect(plotWork({ ...t, find })).toBe(Math.round((base * factor) / 100));
    }
    for (const find of ["wreck-ship", "wreck-boat"] as const)
      expect(plotWork({ ...t, terrain: "water", biome: "sea", find })).toBe(2 * base);
  });
  it("forecasts ordinary taps after finite super and merchant charges run out", () => {
    const s = land();
    const t: Tile = {
      x: 22,
      y: 18,
      terrain: "grass",
      revealed: false,
      find: "chest",
    };
    const total = plotWork(t);
    s.gems.charges = 1;
    s.chargeMode = true;
    const r = newBook(s);
    r.clicks = 2;
    r.power = 3;
    expect(exploration(s, t)).toMatchObject({
      left: 1 + 2 + total - 5 - 6,
      step: 5,
    });
    t.work = total - 6;
    expect(exploration(s, t)).toMatchObject({ left: 2, step: 5 });
    t.work = total - 2;
    expect(exploration(s, t)).toMatchObject({ left: 1, step: 2 });
  });
  it("quotes and collects once, guards prices, and separates the 13,000 rubble payment", () => {
    const s = land(),
      t = locate(s, "ruin-small");
    expect(salvageOffer(s, t, 200)).toBeUndefined();
    t.revealed = true;
    s.explored++;
    expect(roadSiteError(t)).toBeTruthy();
    expect(sitePlans(s, t)).toEqual([]);
    expect(build(s, t, "road")).toBeTruthy();
    expect(salvage(s, t, "ruin-small", 200)).toBeUndefined();
    s.level = 10;
    s.resources.gold = 174999;
    expect(salvageOffer(s, t, 200)!.missing).toBe(1);
    expect(salvage(s, t, "ruin-small", 200)).toBeUndefined();
    s.resources.gold++;
    const a = salvageOffer(s, t, 200)!;
    expect(a.error).toBeNull();
    const copy = parseSave(serialize(s))!;
    expect(salvageOffer(copy, getTile(copy, t.x, t.y)!, 200)).toEqual(a);
    expect(salvage(s, t, "ruin-small", 200)).toMatchObject({
      price: 175000,
      loot: a.loot,
      next: "rubble",
    });
    expect(s.resources.gold).toBe(a.loot.gold);
    expect(s.finds!.ruins).toBe(1);
    expect(salvage(s, t, "ruin-small", 200)).toBeUndefined();
    expect(sitePlans(s, t)).toEqual([]);
    expect(salvage(s, t, "rubble", 200)).toEqual({
      id: "rubble",
      price: 13000,
      loot: {},
      next: undefined,
    });
    expect(s.resources.gold).toBe(a.loot.gold! - 13000);
    expect(roadSiteError(t)).toBeNull();
    expect(sitePlans(s, t)).toContain("road");
    expect(parseSave(serialize(s))!.finds!.ruins).toBe(1);
  });
  it("caps income, limits the ruin penalty to 15 and covers both outcomes of large ruins", () => {
    const s = land();
    const outcomes = new Set<string>(),
      rubble = new Set<string>();
    for (const t of s.tiles.slice(0, 120)) {
      s.finds!.ruins = 0;
      const first = salvageRoll(s, t, "ruin-small", 80000);
      for (const [id, scale] of [
        ["ruin-small", 1],
        ["ruin-medium", 2],
        ["ruin-large", 3],
      ] as const) {
        s.finds!.ruins = 99;
        const result = salvageRoll(s, t, id, 120000);
        expect(result.loot.gold).toBe(scale * (first.loot.gold! - 75000));
        if (id === "ruin-large") outcomes.add(result.next!);
      }
      rubble.add(findSprite({ ...t, find: "rubble" })!);
    }
    expect(outcomes).toEqual(new Set(["rubble", "wreck-cart"]));
    expect(rubble.size).toBe(4);
  });
  it("disables page rewards and the obelisk bonus without losing old totals", () => {
    const s = land();
    const obelisk = locate(s, "monument");
    obelisk.revealed = true;
    s.explored++;
    expect(stats(s).sources.monuments.gold).toBe(75);
    s.finds!.pages = 101;
    const ruin = mark(s, "ruin-small");
    finish(s, ruin);
    s.level = 10;
    salvage(s, ruin, "ruin-small", 5000);
    expect(s.finds!.pages).toBe(101);
    expect(stats(s).sources.monuments.gold).toBe(75);
    expect(roadSiteError(obelisk)).toBeTruthy();
    const legacy = chestSites(s, 1)[0];
    Object.assign(legacy, { find: "page" });
    const loaded = parseSave(serialize(s))!;
    expect(getTile(loaded, legacy.x, legacy.y)?.find).toBeUndefined();
    expect(loaded.finds?.pages).toBe(101);
    expect(stats(loaded).sources.monuments.gold).toBe(75);
  });
  it("awards materials for a cart only after their respective levels", () => {
    const s = land();
    const t = mark(s, "wreck-cart");
    t.revealed = true;
    s.explored++;
    expect(salvage(s, t, "wreck-cart", 100)).toBeUndefined();
    for (const [level, stone, iron] of [
      [2, false, false],
      [11, false, false],
      [12, true, false],
      [23, true, false],
      [24, true, true],
    ] as const) {
      s.level = level;
      const { loot, price } = salvageOffer(s, t, 100)!;
      expect(price).toBe(500);
      expect(!!loot.stone).toBe(stone);
      expect(!!loot.iron).toBe(iron);
      if (stone) expect(loot.stone! >= 1000 && loot.stone! <= 4000).toBe(true);
      if (iron) expect(loot.iron! >= 500 && loot.iron! <= 3000).toBe(true);
    }
  });
  it("keeps ship and caravan loot, including future resources, without unlocking the tech", () => {
    const s = land();
    const initial = s.gems.balance;
    let iron = 0;
    for (const [id, price, lo, hi] of [
      ["wreck-caravan", 15000, 250, 300],
      ["wreck-boat", 20000, 400, 450],
      ["wreck-ship", 95000, 2000, 2300],
    ] as const) {
      const t =
        id === "wreck-caravan"
          ? locate(s, id)
          : s.tiles.find(
              (t) => !t.revealed && isOpenWater(t) && !t.find &&
                t.biome === (id === "wreck-boat" ? "lake" : "sea"),
            )!;
      t.find = id;
      t.revealed = true;
      s.explored++;
      expect(roadSiteError(t)).toBeTruthy();
      if (isShipwreck(id)) {
        s.level = 14;
        expect(salvage(s, t, id, 300000)).toBeUndefined();
        s.level = 15;
      }
      const quote = salvageOffer(s, t, 300000)!;
      expect(quote.price).toBe(price);
      expect(quote.loot.iron! >= lo && quote.loot.iron! <= hi).toBe(true);
      if (id === "wreck-caravan")
        expect(quote.loot.charges! >= 2 && quote.loot.charges! <= 4).toBe(true);
      else expect(quote.loot).toEqual(salvageOffer(s, t, 200000)!.loot);
      iron += quote.loot.iron!;
      expect(salvage(s, t, id, 300000)!.loot).toEqual(quote.loot);
      expect(roadSiteError(t)).toBeNull();
      expect(t.terrain).toBe(id === "wreck-caravan" ? "grass" : "water");
    }
    expect(s.level).toBe(15);
    expect(s.gems.balance).toBe(initial + 1);
    expect(parseSave(serialize(s))!.materials.iron).toBe(iron);
  });
  it("keeps dense chart records, fog, and known finds through a full round trip", () => {
    const s = land();
    getTile(s, -8, -9)!.find = "wreck-cart"; // Already generated on an older map.
    for (const c of CHUNKS.filter((c) => c.ring === 1).slice(0, 2))
      addChunk(s, c.id);
    for (const t of s.tiles) if (!t.find) t.revealed = true;
    const ruin = locate(s, "ruin-small");
    ruin.revealed = true;
    s.explored = s.tiles.filter((t) => t.revealed).length;
    expect(s.explored).toBeGreaterThan(6000);
    const raw = serialize(s);
    expect(JSON.parse(raw).grid).toHaveLength(s.tiles.length);
    const loaded = parseSave(raw)!;
    expect(sites(loaded)).toEqual(sites(s));
    expect(getTile(loaded, ruin.x, ruin.y)?.revealed).toBe(true);
    expect(locate(loaded, "wreck-cart").revealed).toBe(false);
    getTile(s, -4, -5)!.find = "wreck-ship";
    const migrated = parseSave(serialize(s))!;
    expect(getTile(migrated, -4, -5)).toEqual(getTile(loaded, -4, -5));
    expect(sites(migrated)).toEqual(sites(loaded));
  });
  it("never overwrites frontier objects or accepts a find over a landmark, a gem tile or a building", () => {
    const s = land();
    const t = locate(s, "ruin-small");
    t.revealed = true;
    s.explored++;
    surveyFinds(s, [t]);
    const book = sites(s);
    surveyFinds(s, [t]);
    expect(sites(s)).toEqual(book);
    const invalid = () => expect(parseSave(serialize(s))).toBeNull();
    t.building = "farm";
    invalid();
    delete t.building;
    t.find = "chest";
    invalid();
    t.find = "ruin-small";
    const gem = s.tiles.find(isGemSite)!;
    gem.find = "abandoned";
    invalid();
    delete gem.find;
    const mill = s.tiles.find((t) => lostSite(s, t))!;
    mill.find = "rubble";
    invalid();
    delete mill.find;
    s.finds!.opened = -1;
    invalid();
    s.finds!.opened = 0;
    s.finds!.progress = 9;
    invalid();
    s.finds!.progress = 0;
    expect(parseSave(serialize(s))).toBeTruthy();
  });
});
