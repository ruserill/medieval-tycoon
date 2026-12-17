import { describe, it, expect } from "vitest";
import {
  advance,
  area,
  capacity,
  build,
  buyImprovement,
  clearTerrain,
  clearancePlan,
  canClear,
  getTile,
  seedValley,
  stats,
  tapSettlement,
  tapGold,
  strength,
  LEVEL_NAMES,
} from "../src/game.ts";
import { decodeSave, serialize } from "../src/save.ts";
import { buildRoad } from "../src/roads.ts";

function fixture() {
  // Geometry fixture for compact legacy settlements. Expanded layouts are
  // covered separately by towns.test.ts and the full campaign route.
  const s = seedValley(0);
  s.level = 9;
  s.resources.food = 210;
  const tile = (x: number, y: number) => getTile(s, x, y)!;
  const home = tile(0, 0);
  for (const t of area(s, home, 4)) t.revealed = true;
  s.explored = s.tiles.filter((t) => t.revealed).length;
  return { s, tile, home };
}

describe("clearing open terrain", () => {
  it("clears wild and planted forests for free and recalculates both neighbouring industries", () => {
    const { s, tile, home } = fixture();
    s.resources.gold = 2 * 8 + 2 * 700 + 3000 + 8000;
    expect(buildRoad(s, home, tile(0, 2)).error).toBeNull();
    const plot = tile(0, 3);
    const farm = tile(1, 2),
      mill = tile(-1, 2);
    expect(build(s, plot, "forest")).toBeNull();
    expect(build(s, farm, "farm")).toBeNull();
    expect(build(s, mill, "lumber")).toBeNull();
    const before = stats(s);
    expect(before.timber.has(plot)).toBe(true);
    expect(before.fields.has(plot)).toBe(false);
    const old = serialize(s);
    const plan = clearancePlan(s, plot)!;
    expect(plan).toMatchObject({
      price: 0,
      clay: 0,
      wood: 1,
      income: { food: 1, wood: -1, gold: -1 },
    });
    expect(serialize(s)).toBe(old);
    const stock = { ...s.resources };
    expect(clearTerrain(s, plot)).toBeNull();
    const after = stats(s);
    expect(after.forests).toBe(before.forests - 1);
    expect(after.timber.has(plot)).toBe(false);
    expect(after.fields.has(plot)).toBe(true);
    for (const r of ["food", "gold", "wood"] as const) {
      expect(after.income[r] - before.income[r]).toBe(plan.income[r]);
    }
    expect(plot.terrain).toBe("grass");
    expect(plot.planted).toBeUndefined();
    const wild = tile(-1, 1);
    expect(wild.terrain).toBe("forest");
    expect(clearancePlan(s, wild)?.income.gold).toBe(-1);
    expect(clearTerrain(s, wild)).toBeNull();
    expect(s.resources).toEqual({ ...stock, wood: stock.wood + 2 });
    expect(decodeSave(serialize(s))).toEqual(s);
    expect(build(s, plot, "forest")).toBeNull();
  });
  it("keeps a single reward through a reload and the first harvest without a mill", () => {
    const { s, tile } = fixture();
    s.level = 1;
    s.resources.food = 0;
    const plot = tile(-1, 1);
    expect(capacity(s, "wood")).toBe(0);
    expect(clearTerrain(s, plot)).toBeNull();
    expect(clearTerrain(s, plot)).toBeTruthy();
    expect(s.resources.wood).toBe(1);
    const copy = decodeSave(serialize(s))!;
    advance(copy, 90, true);
    copy.level = 8;
    advance(copy, 9);
    expect(copy.resources.wood).toBe(1);
    expect(copy.clay).toBe(0);
  });
  it("retains a one-off reward at a full mill without boosting automatic production", () => {
    const { s, tile } = fixture();
    const plot = tile(-1, 1);
    plot.forestLevel = 2;
    expect(build(s, tile(0, 1), "road")).toBeNull();
    expect(build(s, tile(1, 1), "lumber")).toBeNull();
    const full = capacity(s, "wood");
    expect(full).toBeGreaterThan(0);
    s.resources.wood = full;
    expect(clearTerrain(s, plot)).toBeNull();
    advance(s, 90);
    expect(s.resources.wood).toBe(full + 1);
    expect(capacity(s, "wood")).toBe(full);
  });
  it("awards wood and clay for each unique cleared plot even when grading is free", () => {
    const { s, tile, home } = fixture();
    s.level = 11;
    s.improvements.grading = 1;
    s.resources.gold = 24;
    tile(0, 1).terrain = "forest";
    tile(0, 2).terrain = "hill";
    const end = tile(0, 3);
    end.terrain = "forest";
    const road = buildRoad(s, home, end);
    expect(road).toMatchObject({
      error: null,
      price: 24,
      earthworks: { wood: 2, clay: 1, hire: 0, fee: 0 },
    });
    expect(s.resources.wood).toBe(2);
    expect(s.clay).toBe(1);
    expect(buildRoad(s, home, end).error).toBeTruthy();
    expect(s.resources.wood).toBe(2);
    expect(s.clay).toBe(1);
  });
  it("requires a single crew purchase for rocks, pays clay only on hills and preserves the new ground", () => {
    const { s, tile } = fixture();
    const hill = tile(-2, 2),
      vein = tile(2, -2);
    expect(clearancePlan(s, hill)).toMatchObject({
      price: 24000,
      hire: 19000,
      fee: 5000,
      clay: 1,
    });
    const old = serialize(s);
    expect(clearTerrain(s, hill, true)).toBeTruthy();
    expect(serialize(s)).toBe(old);
    s.resources.gold = 19000;
    expect(clearTerrain(s, hill, true)).toMatch(/золота/);
    expect(s.improvements.earthworks).toBe(0);
    expect(s.resources.gold).toBe(19000);
    s.resources.gold = 24000;
    expect(clearTerrain(s, hill)).toBeTruthy();
    expect(s.resources.gold).toBe(24000);
    expect(clearTerrain(s, hill, true)).toBeNull();
    expect(s.improvements.earthworks).toBe(1);
    expect(s.resources.gold).toBe(0);
    expect(s.clay).toBe(1);
    expect(clearTerrain(s, hill, true)).toBeTruthy();
    expect(clearancePlan(s, vein)).toBeUndefined();
    expect(clearTerrain(s, vein, true)).toBeTruthy();
    expect(hill.terrain).toBe("grass");
    expect(vein.terrain).toBe("vein");
    expect(s.clay).toBe(1);
    const copy = decodeSave(serialize(s))!;
    expect(copy).toEqual(s);
    expect(clearTerrain(copy, getTile(copy, -2, 2)!)).toBeTruthy();
  });
  it("protects the fog, roads, settlements, buildings, water and detached coordinates from clearing", () => {
    const { s, tile, home } = fixture();
    s.resources.gold = 30000;
    expect(build(s, tile(-2, 2), "tower")).toBeNull();
    expect(build(s, tile(2, -2), "mine")).toBeNull();
    expect(build(s, tile(1, 0), "road")).toBeNull();
    const river = tile(5, 0);
    river.revealed = true;
    const before = serialize(s);
    for (const t of [
      home,
      tile(0, 4),
      tile(0, 1),
      tile(1, 0),
      tile(-2, 2),
      tile(2, -2),
      river,
      s.tiles.find((t) => !t.revealed && t.terrain === "forest")!,
    ]) {
      expect(canClear(t)).toBe(false);
      expect(clearTerrain(s, t, true)).toBeTruthy();
    }
    expect(clearTerrain(s, { ...tile(-1, 1) }, true)).toBeTruthy();
    expect(serialize(s)).toBe(before);
  });
  it("upgrades previous saves without clearing land or inventing clay, and rejects invalid quantities", () => {
    const { s } = fixture();
    const old = JSON.parse(serialize(s));
    delete old.clay;
    delete old.improvements.earthworks;
    expect(decodeSave(JSON.stringify(old))).toEqual(s);
    for (const clay of [-1, 0.5, null, "4"])
      expect(decodeSave(JSON.stringify({ ...old, clay }))).toBeNull();
    old.improvements.earthworks = 2;
    expect(decodeSave(JSON.stringify(old))).toBeNull();
  });
});

describe("settlement taps", () => {
  it("uses the clicked settlement level and reserves the road bonus for the manor", () => {
    const { s, tile, home } = fixture();
    expect(buildRoad(s, home, tile(0, 4)).error).toBeNull();
    const village = tile(0, 4);
    expect(LEVEL_NAMES).toHaveLength(249);
    for (let level = 1; level <= LEVEL_NAMES.length; level++) {
      s.level = level;
      // A separate full-reserve sample at each level.
      delete home.goldClicks;
      delete village.goldClicks;
      const income = stats(s).income;
      const expected = 50 + 10 * (level - 1) + 25 + 5;
      expect(tapGold(s)).toBe(expected);
      const gold = s.resources.gold;
      expect(tapSettlement(s, home)).toBeNull();
      expect(tapSettlement(s, village)).toBeNull();
      expect(s.resources.gold).toBe(gold + expected + 75);
      expect(stats(s).income).toEqual(income);
    }
    expect(buyImprovement(s, "purse")).toBeNull();
    expect(tapGold(s)).toBe(50 + 248 * 10 + 25 + 5 + 10);
    expect(strength(s)).toBe(1);
    s.resources.gold = 30000;
    expect(buyImprovement(s, "strength")).toBeNull();
    expect(strength(s)).toBe(2);
    expect(tapGold(s)).toBe(50 + 248 * 10 + 25 + 5 + 10);
  });
});
