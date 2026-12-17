import { describe, expect, it } from "vitest";
import {
  advance,
  build,
  capacity,
  clearancePlan,
  clearTerrain,
  foodSupply,
  foodReserve,
  harvestsToStock,
  improveWorkshop,
  upgradeError,
  getTile,
  newGame,
  productionPreview,
  stats,
  strength,
  tapGold,
  tapSettlement,
  upgrade,
  TICK_SECONDS,
  OFFLINE_CAP,
} from "../src/game.ts";
import { playChapter } from "./route";
import { demoFor } from "../src/demo.ts";
import { parseSave, serialize, restore } from "../src/save.ts";

function valley() {
  const s = demoFor("food")!.state;
  s.lastSaved = 1000;
  return s;
}

describe("food reserves and the nine-second payment", () => {
  it("reports the active harvest equilibrium separately from a storage cap or the population target", () => {
    const s = valley();
    s.resources.food = 0;
    const { income, supply } = stats(s);
    expect(supply.normal).toBe(300);
    expect(foodReserve(s, 0)).toBe(0);
    expect(foodReserve(s, 7.5)).toBe(150);
    expect(foodReserve(s, 28)).toBe(560);
    advance(s, 3600);
    expect(foodReserve(s, income.food)).toBe(140);
    expect(s.resources.food).toBe(142); // Fixed seed, random 4.5–5.5% losses.
    s.level = 11;
    s.improvements.cellar = 1;
    expect(foodReserve(s, 28)).toBe(2800);
    advance(s, 7200);
    expect(s.resources.food).toBe(650); // round(650 × 1%) = 7.
    s.resources.food = 60000;
    const copy = parseSave(serialize(s))!;
    expect(copy.resources.food).toBe(60000);
    advance(copy, 9);
    expect(copy.resources.food).toBe(59407);
  });
  it("uses the connected population, with a grace level to establish farming", () => {
    expect(foodSupply(5, 165, 150)).toMatchObject({
      normal: 83,
      abundant: 125,
      percent: 0,
    });
    expect(foodSupply(6, 165, 0).percent).toBe(0);
    expect(foodSupply(6, 165, 125).percent).toBe(10);
    expect(foodSupply(7, 165, 0).percent).toBe(-10);
    expect(foodSupply(7, 165, 82.99).percent).toBe(-1);
    expect(foodSupply(7, 165, 83).percent).toBe(0);
    expect(foodSupply(7, 165, 124).percent).toBe(9);
    expect(foodSupply(7, 165, 125).percent).toBe(10);
    const s = valley();
    expect(stats(s)).toMatchObject({
      population: 420 + 5 * 35 + 4,
      supply: { normal: 300, abundant: 450, stock: 150, percent: -5 },
    });
    delete getTile(s, 8, 0)!.building;
    expect(stats(s)).toMatchObject({
      population: 420 + 4 * 35 + 4,
      supply: { normal: 282, abundant: 423, percent: -5 },
    });
  });
  it("scales progressively without jumps at either cap, including for large kingdoms", () => {
    for (const residents of [25, 60, 165, 208, 1775, 9600]) {
      const { normal, abundant } = foodSupply(8, residents, 0);
      const curve = Array.from(
        { length: abundant + 3 },
        (_, n) => foodSupply(8, residents, n).percent,
      );
      expect(curve[0]).toBe(-10);
      expect(curve[normal]).toBe(0);
      expect(curve[abundant - 1]).toBeLessThan(10);
      expect(curve[abundant]).toBe(10);
      expect(curve.at(-1)).toBe(10);
      expect(curve.every((n, i) => i === 0 || n >= curve[i - 1])).toBe(true);
    }
  });
  it.each([
    [0, -10, 726.3, 5.4],
    [75, -8, 742.44, 5.52],
    [150, -5, 766.65, 5.7],
    [225, -3, 782.79, 5.82],
    [300, 0, 807, 6],
    [375, 5, 847.35, 6.3],
    [450, 10, 887.7, 6.6],
    [1000, 10, 887.7, 6.6],
  ])(
    "pays the displayed rates with %i food and preserves the harvest, taps and villagers",
    (food, percent, gold, wood) => {
      const s = valley();
      s.resources.food = food;
      const before = stats(s);
      expect(before.supply.percent).toBe(percent);
      expect(before.baseIncome).toEqual({
        gold: 235 + 5 * 80 + 18 + 54 + 100,
        wood: 6,
        food: 7,
      });
      expect(before.income).toEqual({ gold, wood, food: 7 });
      expect(advance(s, 9)).toEqual({
        gold,
        wood,
        food: 7 - Math.round(food * 0.052), // First draw for this valley.
      });
      expect(stats(s).population).toBe(599);
      expect(strength(s)).toBe(9);
      expect(tapGold(s)).toBe(195);
      const start = s.resources.gold;
      expect(tapSettlement(s, getTile(s, 0, 0)!)).toBeNull();
      expect(s.resources.gold - start).toBe(195);
    },
  );
  it("uses the new stock from the very next cycle and lets a depleted valley recover", () => {
    const s = valley();
    s.resources.food = 0;
    expect(advance(s, 8.999)).toEqual({ gold: 0, wood: 0, food: 0 });
    expect(advance(s, 0.001)).toEqual({ gold: 726.3, wood: 5.4, food: 7 });
    // A reserve of 30 out of 300 restores the first percentage point.
    expect(stats(s).supply.percent).toBe(-10);
    expect(advance(s, 4 * 9).gold).toBeCloseTo(4 * 726.3);
    expect(s.resources.food).toBe(35); // Spoilage below 2 is ignored.
    expect(stats(s).supply.percent).toBe(-9);
    expect(advance(s, 9).gold).toBe(734.37);
    advance(s, 3600);
    expect(s.resources.food).toBe(141);
    expect(stats(s).supply.percent).toBe(-6);
    // One farm plateaus at 140. Two tier upgrades and a second farm
    // increase the harvest to 19, above spoilage at the normal reserve.
    const first = getTile(s, 0, -4)!;
    expect(improveWorkshop(s, first)).toBeNull();
    expect(improveWorkshop(s, first)).toBeNull();
    expect(build(s, getTile(s, 7, 1)!, "farm")).toBeNull();
    expect(stats(s).income.food).toBe(19);
    advance(s, 3600);
    expect(s.resources.food).toBe(387);
    expect(stats(s).supply.percent).toBe(5);
    expect(stats(s).population).toBe(599);
    expect(parseSave(serialize(s))).toEqual(s);
  });
  it("recalculates the reserve for every online tick when catching up", () => {
    const a=valley();
    a.resources.food=0;
    const b=parseSave(serialize(a))!;
    const gained=advance(a,OFFLINE_CAP);
    for(let i=0;i<OFFLINE_CAP/TICK_SECONDS;i++) advance(b,TICK_SECONDS);
    expect(a.resources).toEqual(b.resources);
    expect(a.harvests).toEqual(b.harvests);
    expect(gained.food).toEqual(b.resources.food);
  });
  it("uses a single rate for offline gold and wood but forty full harvests",()=>{
    const a=valley();
    a.resources.food=200;
    const raw=serialize(a);
    const {income}=stats(a);
    const b=parseSave(raw)!;
    const gained=advance(a,OFFLINE_CAP,true);
    expect(gained.gold).toBe(Math.round(income.gold*40));
    expect(gained.wood).toBe(Math.round(income.wood*40));
    expect(a.harvests).toBe(40);
    for(let i=0;i<40;i++) advance(b,90,true);
    expect(b.resources.food).toBe(a.resources.food);
    const loaded=restore(raw,1000+86400*1000);
    expect(loaded.offline).toEqual(gained);
    expect(loaded.state.resources).toEqual(a.resources);
  });
  it("accumulates small fractional rewards and respects storage limits", () => {
    const start = newGame();
    start.level = 7;
    expect(advance(start, 45).wood).toBe(0);
    const s = valley();
    s.resources.food = 650; // Still above the abundant threshold after five ticks.
    expect(stats(s).income.wood).toBe(6.6);
    expect(advance(s, 45).wood).toBe(33);
    s.resources.wood = capacity(s, "wood") - 0.2;
    expect(advance(s, 9).wood).toBe(0.2);
    expect(s.resources.wood).toBe(capacity(s, "wood"));
  });
  it("makes clearance and mill previews match actual production with a deficit", () => {
    const s = valley();
    const plot = getTile(s, -2, -4)!;
    const plan = clearancePlan(s, plot)!;
    expect(plan.income).toEqual({ food: 0, wood: -0.95, gold: -0.95 });
    const old = stats(s);
    expect(clearTerrain(s, plot)).toBeNull();
    expect(stats(s).income.gold - old.income.gold).toBeCloseTo(-0.95);
    expect(stats(s).income.wood - old.income.wood).toBeCloseTo(-0.95);
    const mill = getTile(s, -3, -4)!;
    delete mill.building;
    const base = stats(s).income.wood;
    const p = productionPreview(s, mill, "lumber");
    expect(p.wood).toBe(4.75);
    s.resources.gold = 8000;
    expect(build(s, mill, "lumber")).toBeNull();
    expect(s.resources.gold).toBe(0);
    expect(stats(s).income.wood - base).toBeCloseTo(p.wood);
  });
  it("forecasts harvests including spoilage and distinguishes insufficient fields from waiting", () => {
    expect(harvestsToStock(250, 0, 250)).toBe(0);
    expect(harvestsToStock(0, 12, 250)).toBeNull();
    expect(harvestsToStock(240, 12, 250)).toBeNull();
    expect(harvestsToStock(240, 13, 250)).toBe(10);
    expect(harvestsToStock(249.8, 13, 250)).toBe(1);
    expect(harvestsToStock(120, 5, 120)).toBe(0);
    expect(harvestsToStock(119, 5, 120)).toBeNull();
    const s = valley();
    s.resources.food = 15.3;
    const harvests = harvestsToStock(
      s.resources.food,
      stats(s).fields.size,
      120, 0.05, s,
    )!;
    advance(s, (harvests - 1) * TICK_SECONDS);
    expect(s.resources.food).toBeLessThan(120);
    advance(s, TICK_SECONDS);
    expect(s.resources.food).toBeGreaterThanOrEqual(120);
  });
  it("requires seven towns at rank five and the full cost even after 300 taps", () => {
    const old = valley();
    old.level = 8;
    old.settlementTaps = 300;
    old.resources = { gold: 35000, wood: 50, food: 250 };
    expect(upgradeError(old)).toMatch(/задание/);
    const { state: s } = playChapter(4);
    s.level = 8;
    s.resources = { gold: 35000, wood: 50, food: 250 };
    for (const resource of ["gold", "wood", "food"] as const) {
      s.resources[resource] -= 0.1;
      const before = serialize(s);
      expect(upgradeError(s)).toMatch(/ресурсы/);
      expect(upgrade(s)).toBeTruthy();
      expect(serialize(s)).toBe(before);
      s.resources[resource] += 0.1;
    }
    expect(upgrade(s)).toBeNull();
    expect(s.level).toBe(9);
    expect(s.resources).toEqual({ gold: 0, wood: 0, food: 0 });
  });
  it("recalculates immediately after reaching level nine spends the reserve", () => {
    const { state: s } = playChapter(4);
    s.level = 8;
    s.resources = { gold: 35000, wood: 50, food: 250 };
    expect(stats(s).supply).toMatchObject({
      normal: 470,
      stock: 250,
      percent: -5,
    });
    expect(upgrade(s)).toBeNull();
    expect(s.resources.food).toBe(0);
    expect(stats(s).supply.percent).toBe(-10);
    expect(advance(s, 9).food).toBe(15);
  });
});
