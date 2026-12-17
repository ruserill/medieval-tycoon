import { describe, expect, it } from "vitest";
import {
  advance,
  build,
  buildCost,
  canDemolish,
  clearTerrain,
  getTile,
  goldReserve,
  isGemSite,
  newGame,
  plantableForests,
  sitePlans,
  stats,
  tapSettlement,
  type Tile,
} from "../src/game.ts";
import { demoGrowth } from "../src/demo.ts";
import {
  parseSave,
  restore,
  serialize,
  settleOffline,
  settleReturn,
} from "../src/save.ts";
import { homecoming } from "../src/homecoming.ts";
import { tilePanel } from "../src/ui.ts";

const now = Date.UTC(2026, 1, 1, 10);
describe("return receipts", () => {
  it("never reopens an already credited interval when the clock moves back", () => {
    const start = newGame(now, 17);
    const paidAt = now + 7200_000;
    const paid = restore(serialize(start), paidAt);
    const stale = restore(serialize(paid.state), now);
    expect(stale.state.lastSaved).toBe(paidAt);
    expect(stale.receipt.away).toBe(0);
    expect(settleReturn(stale.state, paidAt - 90_000).receipt.away).toBe(0);
    const again = restore(serialize(stale.state), paidAt);
    expect(again.state.resources).toEqual(paid.state.resources);
    expect(settleReturn(again.state, paidAt + 90_000).receipt.away).toBe(90);
    advance(paid.state, 90, true);
    expect(again.state.resources).toEqual(paid.state.resources);
  });

  it("keeps all credited stock and harvests after migrating an older save", () => {
    const s = demoGrowth(13);
    s.lastSaved = now;
    s.resources.food = 440;
    s.resources.wood = 0;
    s.materials.stone = 0;
    const old = JSON.parse(serialize(s));
    for (const key of ["gems", "finds", "rewards", "harvests", "materials"])
      delete old[key];
    const when = now + 3600_000;
    const first = restore(JSON.stringify(old), when, 17);
    expect(first.invalid).toBe(false);
    advance(s, 3600, true);
    expect(s.materials.stone).toBeGreaterThan(0);
    expect(s.resources.wood).toBeGreaterThan(0);
    expect(first.state.resources).toEqual(s.resources);
    expect(first.state.materials.stone).toBe(s.materials.stone);
    const again = restore(serialize(first.state), when);
    expect(again.invalid).toBe(false);
    expect(again.receipt.away).toBe(0);
    expect(again.state.resources).toEqual(s.resources);
    expect(again.state.materials.stone).toBe(s.materials.stone);
    expect(again.state.harvests).toBe(40);
  });

  it("uses the actual absence and a separate capped interval, with no second payment on reload", () => {
    const s = newGame(now, 15);
    const opening = getTile(s, 0, 0)!;
    for (let i = 0; i < 30; i++) tapSettlement(s, opening);
    const gold = s.resources.gold;
    const rate = stats(s).income.gold;
    const when = now + 8 * 3600 * 1000;
    const first = restore(serialize(s), when);
    expect(first.invalid).toBe(false);
    expect(first.receipt).toMatchObject({
      away: 28800,
      seconds: 3600,
      rate: 10,
      before: { gold },
    });
    expect(first.state.resources.gold).toBeCloseTo(gold + rate * 400 * 0.1);
    expect(first.receipt.after).toEqual(first.state.resources);
    expect(first.state.gems.ticks).toBe(s.gems.ticks);
    expect(
      goldReserve(first.state, getTile(first.state, 0, 0)!).available,
    ).toBe(46);
    const html = homecoming(first.receipt);
    expect(html).toContain("8 ч");
    expect(html).toContain("1 ч");
    expect(html).not.toContain('data-gain="food"');
    const again = restore(serialize(first.state), when);
    expect(again.state.resources).toEqual(first.state.resources);
    expect(again.receipt.away).toBe(0);
    advance(first.state, 9);
    expect(homecoming(first.receipt)).toBe(html);
  });
  it("uses the researched cap and rate and shows the actual loss of stored food", () => {
    const s = demoGrowth(11);
    s.improvements.steward = 5;
    s.improvements.lodging = 8;
    s.improvements.cellar = 1;
    s.resources.food = 5000;
    s.resources.wood = 0;
    const expected = structuredClone(s);
    advance(expected, 10800, true);
    const { receipt } = settleOffline(s, 86400);
    expect(receipt).toMatchObject({
      rate: 20,
      seconds: 10800,
      decay: 1,
      before: { food: 5000, wood: 0 },
    });
    expect(receipt.after).toEqual(expected.resources);
    expect(receipt.after.food).toBeLessThan(5000);
    expect(receipt.after.wood).toBeGreaterThan(0);
    expect(homecoming(receipt)).toContain('class="loss">0<');
    expect(homecoming(receipt)).toContain("1% запаса еды");
  });
  it("does not add short background intervals together and shows the change in spendable units", () => {
    const s = newGame(now, 53);
    const before = s.resources.gold;
    s.tickMs = 8900;
    for (const seconds of [NaN, -200, 8])
      expect(settleOffline(s, seconds).offline.gold).toBe(0);
    const { receipt } = settleOffline(s, 1);
    expect(s.resources.gold).toBe(before);
    expect(s.tickMs).toBe(8900);
    receipt.before.gold = 109.95;
    receipt.after.gold = 110.03;
    expect(homecoming(receipt)).toContain('class="gain">+1<');
  });
});

describe("building on a selected plot", () => {
  it("offers a one-way royal upgrade at level 8 with atomic payment", () => {
    const s = demoGrowth(10);
    const t = getTile(s, 2, -2)!;
    expect(t.building).toBe("mine");
    s.level = 7;
    s.gems.balance = 50;
    expect(sitePlans(s, t)).toEqual([]);
    expect(build(s, t, "royalMine")).not.toBeNull();
    s.level = 8;
    s.gems.balance = 49;
    const prior = structuredClone(t);
    const gold = s.resources.gold;
    expect(sitePlans(s, t)).toEqual(["royalMine"]);
    expect(build(s, t, "royalMine")).not.toBeNull();
    expect(t).toEqual(prior);
    expect(s.gems.balance).toBe(49);
    s.gems.balance = 50;
    t.tier = 2;
    expect(build(s, t, "royalMine")).toBeNull();
    expect(t.tier).toBeUndefined();
    expect(canDemolish(t)).toBe(false);
    expect(t.building).toBe("royalMine");
    expect(s.gems.balance).toBe(0);
    expect(s.resources.gold).toBe(gold);
    s.gems.balance = 100;
    expect(sitePlans(s, t)).toEqual([]);
    expect(build(s, t, "mine")).not.toBeNull();
    expect(build(s, t, "royalMine")).not.toBeNull();
    expect(s.gems.balance).toBe(100);
    s.level = 10;
    const copy = parseSave(serialize(s))!;
    expect(getTile(copy, t.x, t.y)?.building).toBe("royalMine");
  });
  it("never spends gems on a non-native mine that could invalidate a legacy save", () => {
    const s = demoGrowth(10);
    const t = getTile(s, -1, 2)!;
    t.terrain = "vein";
    t.building = "mine";
    s.gems.balance = 50;
    const saved = serialize(s);
    expect(parseSave(saved)).not.toBeNull();
    expect(sitePlans(s, t)).toEqual([]);
    expect(build(s, t, "royalMine")).not.toBeNull();
    expect(serialize(s)).toBe(saved);
  });
  it("enables the paid mine off-road on a real deposit and preserves the terrain", () => {
    const s = newGame(now, 12);
    s.level = 8;
    const t = s.tiles.find((t) => t.terrain === "vein" && !isGemSite(t))!;
    t.revealed = true;
    s.explored++;
    s.resources.gold = 8000;
    s.gems.balance = 50;
    expect(build(s, t, "mine")).toBeNull();
    expect(stats(s).sources.mines.gold).toBe(0);
    expect(build(s, t, "royalMine")).toBeNull();
    expect(stats(s).sources.royalMines.gold).toBe(250);
    const restored = parseSave(serialize(s))!;
    expect(getTile(restored, t.x, t.y)).toMatchObject({
      terrain: "vein",
      building: "royalMine",
    });
    expect(restored.gems.balance).toBe(0);
  });
  it("shows woods side by side from 11 and quotes, saves and harvests the chosen rank", () => {
    const s = demoGrowth(10);
    const plot = getTile(s, -1, 2)!;
    const menu = (t: Tile) => tilePanel(s, t, "inspect", stats(s)).detail;
    expect(plantableForests(s)).toEqual([1]);
    expect(menu(plot)).not.toContain('data-tree="2"');
    expect(build(s, plot, "forest", false, 2)).not.toBeNull();
    s.level = 11;
    expect(plantableForests(s)).toEqual([1, 2]);
    expect(menu(plot).match(/data-plan="forest"/g)).toHaveLength(2);
    expect(menu(plot)).toContain("Склад древесины");
    expect(menu(plot)).not.toContain('data-plan="tower"');
    expect(buildCost(s, "forest", 1).gold).toBe(700);
    expect(buildCost(s, "forest", 2).gold).toBe(8500);
    s.resources.gold = 8499;
    expect(build(s, plot, "forest", false, 2)).not.toBeNull();
    expect(plot.terrain).toBe("grass");
    s.resources.gold = 8500;
    expect(build(s, plot, "forest", false, 2)).toBeNull();
    expect(s.resources.gold).toBe(0);
    const copy = parseSave(serialize(s))!;
    const dense = getTile(copy, plot.x, plot.y)!;
    expect(dense).toMatchObject({
      terrain: "forest",
      forestLevel: 2,
      planted: true,
    });
    const wood = copy.resources.wood;
    expect(clearTerrain(copy, dense, true)).toBeNull();
    expect(copy.resources.wood).toBe(wood + 1);
    expect(dense.forestLevel).toBeUndefined();
  });
});
