import { describe, expect, it } from "vitest";
import { demoGrowth } from "../src/demo";
import { demolish } from "../src/demolition";
import { buildRoad } from "../src/roads";
import { DAY_MS, startGemDay } from "../src/gems";
import { serialize, parseSave } from "../src/save";
import {
  type State,
  type Material,
  CRAFT_KEYS,
  CRAFTS,
  MATERIALS,
  MAX_LEVEL,
  LEVEL_PRICES,
  capacity,
  canAfford,
  build,
  buildError,
  advance,
  collectMine,
  forestOffer,
  getTile,
  growForest,
  levelGoal,
  newGame,
  productivity,
  residents,
  reveal,
  stats,
  townCost,
  townGold,
  upgrade,
  upgradeCost,
  upgradeVillage,
  villageCost,
} from "../src/game";

const at = (s: State, x: number, y: number) => getTile(s, x, y)!;
const reload = (s: State) => parseSave(serialize(s))!;

describe("settlement growth and the royal storehouse", () => {
  it("keeps the first capital promotion free and accounts for every subsequent material", () => {
    expect(MAX_LEVEL).toBe(249);
    expect(LEVEL_PRICES).toHaveLength(248);
    expect(LEVEL_PRICES[0].gold).toBe(0);
    expect(townCost(1).gold).toBe(500);
    expect(LEVEL_PRICES[8]).toEqual({ gold: 62000, food: 480, wood: 120 });
    expect(LEVEL_PRICES[12]).toEqual({
      gold: 320000,
      food: 1700,
      wood: 1600,
      stone: 3000,
    });
    for (let i = 1; i < MAX_LEVEL; i++) {
      const level = i + 1;
      const price = LEVEL_PRICES[i - 1];
      if (i > 1) expect(price).toEqual(townCost(i));
      expect(residents(level)).toBeGreaterThanOrEqual(residents(i));
      expect(townGold(level, true)).toBe(townGold(level) + 50);
      expect(productivity(i).woodCapacity).toBeGreaterThanOrEqual(price.wood);
      expect(productivity(i).foodCapacity).toBeGreaterThanOrEqual(price.food);
      for (const b of CRAFT_KEYS) {
        const { unlock, material } = CRAFTS[b];
        if (price[material]) expect(i).toBeGreaterThanOrEqual(unlock);
        expect(productivity(level).goods[material]).toBeGreaterThanOrEqual(
          productivity(i).goods[material],
        );
      }
    }
  });

  it.each<[Material, number, number]>([
    ["stone", 12, 13],
    ["iron", 24, 24],
    ["brick", 28, 28],
    ["resin", 32, 32],
    ["copper", 75, 76],
    ["sand", 134, 175],
    ["glass", 198, 199],
  ])(
    "%s opens at %i and holds up the exact promotion from %i when one is missing",
    (material, unlock, rank) => {
      const producer = CRAFT_KEYS.find(
        (key) => CRAFTS[key].material === material,
      )!;
      expect(CRAFTS[producer].unlock).toBe(unlock);
      expect(LEVEL_PRICES.findIndex((c) => c[material]) + 1).toBe(rank);
      const s = demoGrowth(rank);
      const cost = upgradeCost(s);
      s.materials[material] = cost[material]! - 1;
      const before = serialize(s);
      expect(canAfford(s, cost)).toBe(false);
      expect(upgrade(s)).toMatch(/Накопите/);
      expect(serialize(s)).toBe(before);
      s.materials[material]++;
      expect(upgrade(s)).toBeNull();
      expect(s.materials[material]).toBe(0);
      expect(reload(s).level).toBe(rank + 1);
    },
  );

  it("charges a connected village and the capital exactly once each, including the last level", () => {
    const s = demoGrowth(248);
    const v = at(s, 3, -1);
    expect(v.rank).toBe(247);
    const balances = { ...s.materials };
    const price = villageCost(s, v);
    expect(upgradeVillage(s, v)).toBeNull();
    expect(v.rank).toBe(248);
    const final = upgradeCost(s);
    for (const id of MATERIALS)
      expect(s.materials[id]).toBe(balances[id] - (price[id] ?? 0));
    expect(upgrade(s)).toBeNull();
    for (const id of MATERIALS)
      expect(s.materials[id]).toBe(
        balances[id] - (price[id] ?? 0) - (final[id] ?? 0),
      );
    const last = reload(s),
      saved = serialize(last);
    expect(last.level).toBe(249);
    expect(at(last, 3, -1).rank).toBe(248);
    expect(levelGoal(last)).toBeUndefined();
    expect(upgrade(last)).toBeTruthy();
    expect(serialize(last)).toBe(saved);
  });

  it("ignores food stock, pays the unboosted quarry only when connected and keeps offline stock", () => {
    const s = demoGrowth(13);
    const quarry = at(s, -3, 2);
    expect(quarry.building).toBe("quarry");
    expect(stats(s).materialIncome.stone).toBe(10);
    expect(buildError(s, quarry, "road", true)).toMatch(/защищена/);
    const noGold = reload(s);
    noGold.resources.gold = 2499;
    expect(demolish(noGold, at(noGold, -3, 2))).toMatch(/золота/);
    s.materials.stone = 100;
    const stone = s.materials.stone;
    advance(s, 8.9);
    expect(s.materials.stone).toBe(stone);
    advance(s, 0.1);
    expect(s.materials.stone).toBe(stone + 10);
    advance(s, 9, true);
    expect(s.materials.stone).toBe(stone + 10);
    advance(s, 90, true);
    const active = reload(s);
    expect(active.materials.stone).toBe(stone + 20);
    active.resources.food = 0;
    expect(stats(active).materialIncome.stone).toBe(10);
    for (const t of active.tiles) if (t.building === "road") delete t.building;
    expect(stats(active).materialIncome.stone).toBe(0);
    advance(active, 9);
    expect(active.materials.stone).toBe(stone + 20);
    expect(capacity(active, "food")).toBeGreaterThan(0);
  });

  it("keeps woodland gold independent of the mill, charges each upgrade once and protects the paid stages", () => {
    const s = demoGrowth(206);
    const t = at(s, -3, -5);
    const gold = s.resources.gold,
      gems = s.gems.balance;
    const before = stats(s).sources.woodland.gold;
    const originalWood = stats(s).baseIncome.wood;
    for (const [rank, gain] of [
      [2, 1],
      [3, 3],
      [4, 5],
      [5, 6],
    ]) {
      expect(forestOffer(s, t)?.level).toBe(rank);
      expect(growForest(s, t)).toBeNull();
      expect(stats(s).sources.woodland.gold).toBe(before + gain);
      if (rank >= 4) expect(buildError(s, t, "road", true)).toMatch(/гемы/);
    }
    expect(growForest(s, t)).toBeTruthy();
    expect(s.resources.gold).toBe(gold - 8500 - 350000);
    expect(s.gems.balance).toBe(gems - 20);
    const restored = reload(s);
    expect(at(restored, -3, -5).forestLevel).toBe(5);
    expect(stats(restored).baseIncome.wood).toBe(originalWood); // Forest ranks increase gold, the sawmill counts plots.
    expect(demolish(restored, at(restored, -3, -4))).toBeNull();
    expect(stats(restored).sources.woodland.gold).toBe(before + 6);
    expect(stats(restored).baseIncome.wood).toBeLessThan(originalWood);
  });

  it("keeps a gem claim limited to one per mine per day across reloads and a disconnected bridge", () => {
    const s = newGame(0, 7);
    s.level = 30;
    s.resources.gold = 1e8;
    s.materials.brick = 40000;
    s.improvements.earthworks = 1;
    s.improvements.strength = 10;
    for (const t of [
      ...Array.from({ length: 7 }, (_, i) => at(s, -2 - i, 0)),
      ...Array.from({ length: 11 }, (_, i) => at(s, -8, i + 1)),
    ]) {
      while (!t.revealed) expect(reveal(s, t)).toBeNull();
    }
    const mine = at(s, -8, 11);
    expect(build(s, mine, "mine")).toBeTruthy();
    expect(build(s, mine, "gemMine")).toBeNull();
    expect(s.materials.brick).toBe(0);
    expect(collectMine(s, mine)).toMatch(/дорога/);
    expect(buildRoad(s, at(s, 0, 0), at(s, -8, 0)).error).toBeNull();
    expect(buildRoad(s, at(s, -8, 0), at(s, -8, 10)).error).toBeNull();
    expect(collectMine(s, mine)).toBeNull();
    expect(s.gems.balance).toBe(15);
    const r = reload(s);
    const savedMine = at(r, -8, 11);
    expect(collectMine(r, savedMine)).toMatch(/уже собраны/);
    expect(startGemDay(r, DAY_MS)).toBe(true);
    expect(collectMine(r, savedMine)).toBeNull();
    expect(r.gems.balance).toBe(20);
    expect(demolish(r, savedMine)).toBeTruthy();
    expect(demolish(r, at(r, -8, 6))).toBeNull();
    startGemDay(r, 2 * DAY_MS);
    expect(collectMine(r, savedMine)).toMatch(/дорога/);
    expect(r.gems.balance).toBe(20);
  });
});
