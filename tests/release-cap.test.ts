import { afterAll, describe, expect, it, vi } from "vitest";

vi.stubEnv("PROD", true);
const g = await import("../src/game");
const { demoFor, demoGrowth } = await import("../src/demo");
const { serialize, parseSave } = await import("../src/save");
afterAll(() => vi.unstubAllEnvs());

describe("production settlement limit", () => {
  it("charges once at the chapter boundary and never promotes beyond 23", () => {
    expect(g.LEVEL_CAP).toBe(23);
    const s = demoGrowth(10);
    const before = { ...s.resources };
    expect(g.upgrade(s)).toBeNull();
    expect(s.level).toBe(11);
    expect(s.resources).toEqual({
      gold: before.gold - 95000,
      food: before.food - 800,
      wood: before.wood - 250,
    });
    expect(g.levelGoal(s)?.target).toBe(130);
    Object.assign(s.resources, g.LEVEL_PRICES[10]);
    expect(g.upgrade(s)).toBeNull();
    expect(s.level).toBe(12);
    s.level = 23;
    s.resources = { gold: 10000000, food: 90000, wood: 200000 };
    s.materials.stone = 100000;
    const saved = serialize(s);
    expect(g.levelGoal(s)).toBeUndefined();
    expect(g.upgradeCost(s)).toEqual(g.coins(0));
    expect(g.upgrade(s)).toMatch(/высшего уровня/);
    expect(serialize(s)).toBe(saved);
    expect(parseSave(saved)?.level).toBe(23);
  });

  it("enforces the cap across all four village cells and keeps paying for taps", () => {
    const s = demoGrowth(23);
    const centre = g.getTile(s, 3, -1)!;
    const cells = g.townCells(s, centre);
    expect(cells).toHaveLength(4);
    centre.rank = 23;
    expect(g.upgradeVillage(s, cells[3])).toMatch(/предела/);
    expect(centre.rank).toBe(23);
    const before = s.resources.gold;
    for (const cell of cells) {
      expect(g.villageProgress(s, cell)).toEqual({
        total: 0,
        done: 0,
        left: 0,
      });
      expect(g.upgradeVillage(s, cell)).toMatch(/предела/);
      expect(g.tapSettlement(s, cell)).toBeNull();
    }
    expect(s.resources.gold).toBe(before + 4 * g.settlementTapGold(s, centre));
    expect(centre.presses).toBe(4);
    expect(centre.taps).toBe(4*g.villageStep(s));
    expect(centre.rank).toBe(23);
    expect(g.villageCost(s, centre)).toEqual(g.coins(0));
    const restored = parseSave(serialize(s))!;
    expect(g.getTile(restored, 3, -1)?.rank).toBe(23);
  });

  it("preserves previous experimental saves above the new limit, including income, supplies and unfinished village work", () => {
    const s = demoGrowth(11);
    s.level = 34;
    s.materials.stone = 1234;
    Object.assign(g.getTile(s, 3, -1)!, { rank: 30, taps: 45 });
    const restored = parseSave(serialize(s))!;
    const village = g.getTile(restored, 3, -1)!;
    expect(restored.level).toBe(34);
    expect(restored.materials.stone).toBe(1234);
    expect(restored.resources).toEqual(s.resources);
    expect(g.stats(restored).income).toEqual(g.stats(s).income);
    const saved = serialize(restored);
    expect(g.upgrade(restored)).toBeTruthy();
    expect(g.upgradeVillage(restored, village)).toMatch(/предела/);
    expect(serialize(restored)).toBe(saved);
    expect(g.tapSettlement(restored, village)).toBeNull();
    expect(village).toMatchObject({ rank: 30, presses:1, taps: 45+g.villageStep(restored) });
  });

  it("also limits public trial maps and keeps the level-11 forest improvement", () => {
    expect(demoFor("levels", 249)?.state.level).toBe(23);
    const s = demoFor("forests", 11)!.state;
    expect(s.level).toBe(11);
    const forest = g.getTile(s, -3, -5)!;
    expect(g.growForest(s, forest)).toBeNull();
    expect(forest.forestLevel).toBe(2);
    expect(g.forestOffer(s, forest)).toBeUndefined();
  });
});
