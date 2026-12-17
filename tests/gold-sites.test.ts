import { describe, it, expect } from "vitest";
import { demoFor } from "../src/demo.ts";
import {
  advance,
  build,
  buildCost,
  canClear,
  canDemolish,
  classicValley,
  clearTerrain,
  getTile,
  improveWorkshop,
  isConnected,
  isGemSite,
  newGame,
  sitePlans,
  stats,
  workshopOffer,
} from "../src/game.ts";
import { demolish } from "../src/demolition.ts";
import { deliveries } from "../src/delivery.ts";
import { parseSave, serialize } from "../src/save.ts";
import { buildRoad, repairPlan } from "../src/roads.ts";

function deposit() {
  const s = newGame(0, 7);
  const t = s.tiles.find(
    (t) => t.terrain === "vein" && !isGemSite(t) && !t.building,
  )!;
  t.revealed = true;
  s.explored = s.tiles.filter((t) => t.revealed).length;
  s.level = 8;
  s.resources.gold = 30000;
  s.gems.balance = 50;
  s.resources.food = stats(s).supply.normal;
  return { s, t };
}
describe("contextual site plans", () => {
  it("offers only unlocked uses of the actual tile, irrespective of the current balance", () => {
    const { s, t } = deposit();
    s.level = 4;
    expect(sitePlans(s, t)).toEqual([]);
    s.level = 5;
    expect(sitePlans(s, t)).toEqual(["mine"]);
    s.level = 8;
    s.gems.balance = 0;
    s.resources.gold = 0;
    expect(sitePlans(s, t)).toEqual(["mine", "royalMine"]);
    expect(sitePlans(s, { ...t })).toEqual([]);
    expect(sitePlans(s, getTile(s, 0, 0)!)).toEqual([]);
    t.revealed = false;
    expect(sitePlans(s, t)).toEqual([]);
    t.revealed = true;
    t.terrain = "hill";
    t.biome = undefined;
    s.level = 4;
    expect(sitePlans(s, t)).toEqual(["tower"]);
    s.level = 5;
    expect(sitePlans(s, t)).toEqual(["tower", "road"]);
    s.level = 11;
    expect(sitePlans(s, t)).toEqual(["tower", "road"]);
    t.terrain = "mountain";
    expect(sitePlans(s, t)).toEqual([]);
    s.level = 12;
    expect(sitePlans(s, t)).toEqual(["quarry"]);
    t.terrain = "hill";
    expect(sitePlans(s, t)).toContain("quarry");
    s.level = 8;
    t.terrain = "grass";
    expect(sitePlans(s, t)).toEqual(
      expect.arrayContaining(["farm", "lumber", "house", "road"]),
    );
    t.terrain = "water";
    expect(sitePlans(s, t)).toHaveLength(0);
  });
  it("charges 50 gems once, protects the seam and works off the road without a cart", () => {
    const { s, t } = deposit();
    const start = s.resources.gold;
    const before = stats(s);
    expect(buildCost(s, "royalMine")).toMatchObject({ gold: 0, gems: 50 });
    expect(build(s, t, "royalMine")).toBeNull();
    expect(s.gems.balance).toBe(0);
    expect(s.resources.gold).toBe(start);
    expect(isConnected(s, t)).toBe(true);
    expect(stats(s).income.gold).toBe(before.income.gold + 250);
    expect(stats(s).sources.royalMines.gold).toBe(250);
    expect(deliveries(s)).toHaveLength(0);
    expect(repairPlan(s, t)).toBeUndefined();
    expect(sitePlans(s, t)).toHaveLength(0);
    expect(canClear(t)).toBe(false);
    expect(canDemolish(t)).toBe(false);
    expect(workshopOffer(s, t)).toBeUndefined();
    const saved = serialize(s);
    expect(clearTerrain(s, t, true)).toBeTruthy();
    expect(demolish(s, t)).toBeTruthy();
    expect(improveWorkshop(s, t)).toBeTruthy();
    for (const b of ["royalMine", "mine", "road"] as const)
      expect(build(s, t, b, true)).toBeTruthy();
    expect(
      buildRoad(s, t, t, { replace: true, hire: true }).error,
    ).toBeTruthy();
    expect(serialize(s)).toBe(saved);
    expect(parseSave(saved)).toEqual(s);
  });
  it("declines early, forged or unaffordable purchases without spending anything", () => {
    const { s, t } = deposit();
    const check = () => {
      const before = serialize(s);
      expect(build(s, t, "royalMine")).toBeTruthy();
      expect(serialize(s)).toBe(before);
    };
    s.level = 7;
    check();
    s.level = 8;
    s.gems.balance = 49;
    check();
    s.gems.balance = 50;
    t.terrain = "grass";
    check();
    t.terrain = "vein";
    t.revealed = false;
    check();
    const classic = classicValley(0);
    classic.level = 8;
    const meadow = getTile(classic, 0, 1)!;
    Object.assign(meadow, {
      revealed: true,
      building: "royalMine",
      terrain: "vein",
    });
    classic.explored++;
    expect(parseSave(serialize(classic))).toBeNull();
  });
  it("applies mining research to both types independently of spoilage", () => {
    const { state: s } = demoFor("mines")!;
    expect(parseSave(serialize(s))).toEqual(s);
    const mine = getTile(s, 4, 4)!;
    const royal = s.tiles.find((t) => t.building === "royalMine")!;
    expect(stats(s).sources.mines.gold).toBe(100);
    expect(stats(s).sources.royalMines.gold).toBe(250);
    advance(s, 3600);
    expect(stats(s).sources.mines.gold).toBe(100);
    expect(stats(s).sources.royalMines.gold).toBe(250);
    s.improvements.mining = 1;
    expect(stats(s).sources.mines.gold).toBe(105);
    expect(stats(s).sources.royalMines.gold).toBe(262.5);
    expect(demolish(s, getTile(s, 3, 4)!)).toBeNull();
    expect(isConnected(s, mine)).toBe(false);
    expect(isConnected(s, royal)).toBe(true);
    expect(stats(s).sources.mines.gold).toBe(0);
    expect(stats(s).sources.royalMines.gold).toBe(262.5);
  });
});
