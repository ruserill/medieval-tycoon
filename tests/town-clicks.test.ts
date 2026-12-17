import { describe, it, expect } from "vitest";
import {
  type State,
  type Tile,
  newGame,
  getTile,
  townCells,
  advance,
  tapSettlement,
  stats,
  goldReserve,
  isConnected,
  villageProgress,
  villageGoal,
  upgradeVillage,
  villageCost,
  levelGoal,
  upgrade,
  goalMet,
  upgradeCost,
  settlementTapGold,
  emptyResearch,
} from "../src/game.ts";
import { villageScope, heart, heartSize, grove } from "../src/town-scope.ts";
import { demoGrowth, demoTowns } from "../src/demo.ts";
import { parseSave, serialize, campaignWriter } from "../src/save.ts";
import { repairRoad } from "../src/roads.ts";
import { startGemDay, DAY_MS } from "../src/gems.ts";

const at = (s: State, x = 0, y = 0) => getTile(s, x, y)!;
function capitalAndVillages() {
  const s = demoGrowth(10);
  s.improvements = emptyResearch();
  s.tickMs = 0;
  s.gems.taps = 0;
  for (const town of stats(s).towns)
    if (!isConnected(s, town)) expect(repairRoad(s, town)?.error).toBeNull();
  expect(stats(s).villages).toBe(9);
  return { s, home: at(s), a: at(s, -4, 3), b: at(s, -3, 0) };
}
function presses(s: State, t: Tile, count: number) {
  const tiles = townCells(s, t);
  const gold = s.resources.gold;
  const report = stats(s);
  for (let n = 0; n < count; n++) {
    const error = tapSettlement(s, tiles[n % tiles.length], report);
    if (error) throw new Error(error);
  }
  return Math.round(s.resources.gold - gold);
}
describe("independent settlement reserves and cumulative town objectives", () => {
  it.each([
    { purse: 0, training: 0, charge: false, first: 15385, second: 5395 },
    { purse: 8, training: 0, charge: false, first: 21305, second: 7555 },
    { purse: 0, training: 1, charge: false, first: 15385, second: 5395 },
    { purse: 0, training: 0, charge: true, first: 16225, second: 6750 },
    { purse: 0, training: 1, charge: true, first: 16225, second: 6750 },
  ])(
    "pays only the eligible presses in two series of 501 ($purse, $training, $charge)",
    ({ purse, training, charge, first, second }) => {
      const { s, home, a, b } = capitalAndVillages();
      Object.assign(s.improvements, { purse, training, strength: 7 });
      s.gems.charges = 50;
      if (charge) s.chargeMode = true;
      const multi = training ? 3 : 1;
      const pool = () => [home, a, b].map((t) => goldReserve(s, t).available);
      const series = () =>
        presses(s, home, 250) + presses(s, a, 250) + presses(s, b, 1);
      expect(pool()).toEqual([55, 18, 15]);
      expect([home, a, b].map((t) => settlementTapGold(s, t))).toEqual(
        [225, 160, 130].map((n) => (n + purse * 10) * (charge ? 5 : 1)),
      );
      const previous = s.settlementTaps;
      expect(series()).toBe(first);
      expect(pool()).toEqual([0, 0, charge ? 10 : 14]);
      expect(s.gems.taps).toBe((charge ? 80 : 74) * multi);
      expect(s.gems.charges).toBe(charge ? 34 : 50);
      expect([home, a, b].map((t) => t.presses)).toEqual(
        charge ? [11, 4, 1] : [55, 18, 1],
      );
      expect([home, a, b].map((t) => t.taps)).toEqual(
        (charge ? [55, 20, 5] : [55, 18, 1]).map((n) => n * multi),
      );
      expect(s.settlementTaps - previous).toBe(charge ? 16 : 74);
      expect(villageProgress(s, a).left).toBeGreaterThan(0);
      advance(s, 8.999);
      expect(pool()[0]).toBe(0);
      advance(s, 0.001);
      expect(pool()).toEqual([17, 9, 15]);
      expect(series()).toBe(second);
      expect(s.gems.taps).toBe((charge ? 115 : 101) * multi);
      expect(s.gems.charges).toBe(charge ? 27 : 50);
      expect(s.settlementTaps - previous).toBe(charge ? 23 : 101);
      expect(pool()).toEqual([0, 0, charge ? 10 : 14]);
      const loaded = parseSave(serialize(s))!;
      expect(loaded).toBeTruthy();
      expect(loaded.chargeMode).toBeUndefined();
      expect(at(loaded, -4, 3)).toMatchObject({
        presses: charge ? 6 : 27,
        taps: (charge ? 30 : 27) * multi,
        goldClicks: 0,
      });
      expect(at(loaded)).toMatchObject({
        presses: charge ? 15 : 72,
        taps: (charge ? 75 : 72) * multi,
        goldClicks: 0,
      });
    },
  );

  it("counts pre-task presses at the original rate, even after promotions, midnight and reload", () => {
    const { s, a, b, home } = capitalAndVillages();
    a.rank = 1;
    Object.assign(s.improvements, { strength: 8, purse: 1, training: 1 });
    s.gems.charges = 2;
    s.chargeMode = true;
    expect(presses(s, a, 2)).toBe(1000);
    expect(a.taps).toBe(30);
    expect(presses(s, a, 56)).toBe(100);
    expect(a).toMatchObject({ presses: 3, taps: 33, goldClicks: 0 });
    for (let i = 0; i < 5; i++) {
      advance(s, 18);
      expect(presses(s, a, 11)).toBe(1100);
    }
    expect(a).toMatchObject({ presses: 58, taps: 198, goldClicks: 0 });
    expect(home.presses).toBeUndefined();
    expect(b.presses).toBeUndefined();
    expect(startGemDay(s, (s.gems.day + 1) * DAY_MS)).toBe(true);
    expect(s.gems.taps).toBe(0);
    expect(a.taps).toBe(198);
    for (const plot of heart(s, a))
      for (const part of townCells(s, plot)) part.revealed = true;
    s.explored = s.tiles.filter((t) => t.revealed).length;
    expect(stats(s).forests).toBeGreaterThanOrEqual(25);
    for (let i = 1; i < 8; i++) {
      expect(upgradeVillage(s, townCells(s, a)[3])).toBeNull();
      expect(goldReserve(s, a).available).toBe(11 + i);
      expect(a.taps).toBe(198);
    }
    const saved = parseSave(serialize(s))!;
    expect(saved).toBeTruthy();
    const town = at(saved, -4, 3);
    expect(villageProgress(saved, town)).toEqual({
      done: 198,
      left: 1,
      total: 200,
    });
    expect(upgradeVillage(saved, town)).toBeTruthy();
    presses(saved, town, 1);
    expect(town.taps).toBe(201);
    expect(upgradeVillage(saved, town)).toBeNull();
    expect(town).toMatchObject({ rank: 9, taps: 201, presses: 59 });
  });
  it("never spends a super tap without gold and calculates the last partial burst", () => {
    const { s, a } = capitalAndVillages();
    s.improvements.training = 1;
    s.gems.charges = 100;
    s.chargeMode = true;
    expect(villageProgress(s, a)).toEqual({ total: 200, done: 0, left: 14 });
    expect(presses(s, a, 4)).toBe(3200);
    expect(a.taps).toBe(60);
    expect(goldReserve(s, a).available).toBe(0);
    const exhausted = serialize(s);
    expect(presses(s, a, 46)).toBe(0);
    expect(serialize(s)).toEqual(exhausted);
    expect(villageProgress(s, a).left).toBe(10);
    expect(goalMet(villageGoal(s, a)!)).toBe(false);
    expect(s.gems.charges).toBe(96);
    expect(s.gems.taps).toBe(60);
    advance(s, 9);
    expect(presses(s, a, 1)).toBe(800);
    expect(s.gems.charges).toBe(95);
    expect(a.taps).toBe(75);
  });
  it("restores 30% of the castle and 50% of each village capacity every 9 seconds", () => {
    const { s, home, a, b } = capitalAndVillages();
    const castle = [14, 14, 14, 15, 15, 15, 16, 16, 16, 17, 17];
    const village = [6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11];
    for (let i = 0; i < 11; i++) {
      s.level = a.rank = i + 1;
      home.goldClicks = a.goldClicks = 0;
      b.goldClicks = 14;
      s.tickMs = 0;
      advance(s, 8.999);
      expect([home.goldClicks, a.goldClicks, b.goldClicks]).toEqual([0, 0, 14]);
      advance(s, 0.001);
      expect([home.goldClicks, a.goldClicks, b.goldClicks]).toEqual([
        castle[i],
        village[i],
        undefined,
      ]);
      advance(s, 9);
      expect(a.goldClicks).toBeUndefined();
      advance(s, 18);
      expect(home.goldClicks).toBeUndefined();
    }
  });
  it("uses rounded offline cycles above three and never discounts the refill", () => {
    const { s, a, b, home } = capitalAndVillages();
    const isolated = demoGrowth(10);
    const v = at(isolated, -1, -9);
    expect(isConnected(isolated, v)).toBe(false);
    v.goldClicks = 0;
    advance(isolated, 36);
    expect(goldReserve(isolated, v).available).toBe(
      goldReserve(isolated, v).max,
    );
    for (const [seconds, n] of [
      [4, 0],
      [27, 0],
      [31.499, 0],
      [31.5, 4],
      [36, 4],
      [40.5, 5],
      [3600, 400],
      [86400, 400],
    ]) {
      a.goldClicks = b.goldClicks = home.goldClicks = 0;
      s.idleMs = 8900;
      const before = s.gems.ticks;
      advance(s, seconds, true);
      expect([home, a, b].map((t) => goldReserve(s, t).available)).toEqual([
        Math.min(55, 17 * n),
        Math.min(18, 9 * n),
        Math.min(15, 8 * n),
      ]);
      expect(s.gems.ticks).toBe(before);
    }
  });
  it("refills just the upgraded settlement and never applies research to the introductory 40 physical presses", () => {
    const s = newGame(0, 7);
    const home = at(s);
    s.improvements.training = 1;
    presses(s, home, 39);
    expect(home.taps).toBe(117);
    expect(upgrade(s)).toBeTruthy();
    presses(s, home, 1);
    expect(upgradeCost(s).gold).toBe(0);
    expect(upgrade(s)).toBeNull();
    expect(goldReserve(s, home)).toEqual({
      max: 47,
      available: 47,
      refill: 14,
    });
    const group = capitalAndVillages();
    presses(group.s, group.a, 3);
    presses(group.s, group.home, 7);
    expect(upgrade(group.s)).toBeNull();
    expect(goldReserve(group.s, group.home).available).toBe(56);
    expect(goldReserve(group.s, group.a).available).toBe(15);
  });
  it("uses role-specific goals, the actual hub column and square areas", () => {
    const { s, a, b } = capitalAndVillages();
    for (const [rank, capital, village] of [
      [1, 40, 1],
      [2, 16, 6],
      [3, 3, 3],
      [4, 25, 25],
      [5, 60, 80],
      [6, 5, 5],
      [7, 10, 81],
      [8, 7, 200],
      [9, 10, 10],
      [10, 20, 20],
    ]) {
      s.level = a.rank = b.rank = rank;
      const info = stats(s);
      expect(levelGoal(s, info)?.target).toBe(capital);
      expect(levelGoal(s, info)?.alternate).toBeUndefined();
      for (const cell of townCells(s, a))
        expect(villageGoal(s, cell, info)?.target).toBe(village);
      for (const cell of townCells(s, b))
        expect(villageGoal(s, cell, info)?.target).toBe(
          rank === 8 ? 7 : village,
        );
    }
    a.rank = 7;
    const scope = villageScope(s, a, stats(s), true);
    expect(scope.zone).toHaveLength(81);
    expect(scope.zone).toContain(at(s, a.x + 4, a.y - 4));
    expect(heartSize({ ...a, x: -230, y: 230 })).toBe(25);
    a.rank = 10;
    for (const tile of grove(s, a)) tile.revealed = false;
    for (const tile of [
      a,
      at(s, a.x - 5, a.y - 5),
      at(s, a.x + 5, a.y),
      at(s, a.x - 6, a.y),
    ])
      tile.revealed = true;
    Object.assign(at(s, a.x - 5, a.y - 5), {
      terrain: "forest",
      building: undefined,
      partOf: undefined,
    });
    at(s, a.x + 5, a.y).terrain = "water";
    at(s, a.x - 6, a.y).terrain = "water";
    expect(villageGoal(s, a)?.current).toBe(2);
    expect(villageScope(s, a, stats(s), true).marked.length).toBe(2);
  });
  it("keeps whole gold through 95,000, including fractional hundreds", () => {
    const { s, a } = capitalAndVillages();
    s.improvements.townDiscount = 1;
    for (const [rank, price] of [
      [8, 34650],
      [9, 61380],
      [10, 94050],
    ]) {
      s.level = a.rank = rank;
      expect(villageCost(s, a).gold).toBe(price);
      expect(upgradeCost(s).gold).toBe(price);
    }
  });
  it("validates the reserve for the correct rank and keeps cached saves in sync", () => {
    const s = demoTowns();
    const v = at(s, -4, 3);
    const writer = campaignWriter();
    expect(writer(s)).toBe(serialize(s));
    for (let i = 0; i < 30; i++) {
      presses(s, v, 1);
      expect(writer(s, "balances")).toBe(serialize(s));
    }
    const saved = parseSave(writer(s, "balances"))!;
    expect(goldReserve(saved, at(saved, -4, 3)).available).toBe(0);
    advance(s, 180);
    expect(writer(s, "balances")).toBe(serialize(s));
    expect(v.goldClicks).toBeUndefined();
    for (const wrong of [-1, 0.5, 19, Number.NaN]) {
      v.goldClicks = wrong;
      expect(parseSave(serialize(s)) === null).toBe(true);
    }
    delete v.goldClicks;
    townCells(s, v).find((t) => t !== v)!.goldClicks = 1;
    expect(parseSave(serialize(s)) === null).toBe(true);
  });
});
