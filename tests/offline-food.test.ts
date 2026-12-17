import { describe, expect, it } from "vitest";
import { demoTowns } from "../src/demo";
import { absence, advance, classicValley, stats } from "../src/game";
import {
  minimumFood,
  offlineCycles,
  spoilRate,
  spoilUnits,
} from "../src/food-cycles";
import { parseSave, restore, serialize, settleOffline } from "../src/save";
import { rewardQuote, finishReward } from "../src/rewards";
import { homecoming } from "../src/homecoming";
import { offerFor, purchase } from "../src/market";

function granary(cellar = 0) {
  const s = demoTowns();
  s.level = 11;
  s.improvements.cellar = cellar;
  s.resources.food = 440;
  expect(stats(s).income.food).toBe(22);
  return s;
}
describe("OFFLINE_FOOD · 0e0b958", () => {
  it("rounds time, limits it, excludes short returns and applies the boost to cycle count", () => {
    const s = granary();
    for (const [seconds, cycles, harvests] of [
      [9, 0, 0],
      [31.499, 0, 0],
      [31.5, 4, 0],
      [40.5, 5, 1],
      [90, 10, 1],
      [3600, 400, 40],
      [86400, 400, 40],
    ]) {
      expect(absence(s, seconds)).toMatchObject({ cycles, harvests });
    }
    s.improvements.steward = 5;
    expect(absence(s, 3600).harvests).toBe(80);
    expect(offlineCycles(3600, 3600, 0.1, 9, 10).harvests).toBe(100);
    expect(offlineCycles(60, 3600, 0.1, 9, 10).harvests).toBe(7);
  });
  it("gives full harvests and recalculates random spoilage for every simulated cycle", () => {
    const s = granary();
    const rates = new Set<number>();
    let expected = 440;
    for (let i = 0; i < 40; i++) {
      const p = spoilRate(s, i);
      rates.add(p);
      expected = expected - Math.round((expected * p) / 1000) + 22;
    }
    expect(Math.min(...rates)).toBe(45);
    expect(Math.max(...rates)).toBe(55);
    expect(rates.size).toBeGreaterThan(7);
    expect(settleOffline(s, 9).receipt.after.food).toBe(440);
    const first = structuredClone(s);
    expect(settleOffline(first, 90).receipt.after.food).toBe(439);
    const { receipt: r } = settleOffline(s, 3600);
    expect(r.harvests).toBe(40);
    expect(r.after.food).toBe(expected);
    expect(expected).toBeGreaterThanOrEqual(422);
    expect(expected).toBeLessThanOrEqual(458);
  });
  it("matches the guaranteed icehouse balances of 458, 1022, 1313", () => {
    const s = granary(1);
    expect(settleOffline(structuredClone(s), 90).receipt.after.food).toBe(458);
    const { receipt } = settleOffline(s, 3600);
    expect(s.resources.food).toBe(1022);
    const q = rewardQuote(s, 16, s.lastSaved, { receipt });
    expect(q.bonus?.food).toBe(291);
    finishReward(s, q, s.lastSaved);
    expect(s.resources.food).toBe(1313);
    expect(finishReward(s, q, s.lastSaved)).toBeUndefined();
    expect(s.resources.food).toBe(1313);
  });
  it("uses the pre-round threshold offline and the post-round threshold online", () => {
    expect(spoilUnits(39, 50, true)).toBe(0);
    expect(spoilUnits(39, 50, false)).toBe(2);
    expect(spoilUnits(29, 50, false)).toBe(0);
    expect(spoilUnits(40, 50, true)).toBe(2);
    expect(spoilUnits(50, 50, true)).toBe(3);
    expect(spoilUnits(440, 50, true, 440)).toBe(0);
    expect(spoilUnits(440, 50, true, 439)).toBe(22);
    expect(spoilUnits(6940, 50, true, 0, minimumFood(6, 1))).toBe(22);
  });
  it("does not simulate food at a zero harvest, and does not change idle tap counters", () => {
    const s = classicValley(1000);
    s.resources.food = 800;
    s.gems.taps = 120;
    s.tickMs = 5300;
    const r = settleOffline(s, 36000).receipt;
    expect(r.harvests).toBe(0);
    expect(s.resources.food).toBe(800);
    expect(s.gems.taps).toBe(120);
    expect(s.tickMs).toBe(5300);
  });
  it("shows zero reward for losses, displays the true ending balance and does not amplify losses", () => {
    const s = granary();
    s.resources.food = 4000;
    const { receipt } = settleOffline(s, 3600);
    expect(homecoming(receipt)).toContain('class="loss">0</strong>');
    const last = s.resources.food;
    expect(last).toBeLessThan(4000);
    const q = rewardQuote(s, 16, s.lastSaved, { receipt });
    expect(q.bonus?.food).toBeUndefined();
    finishReward(s, q, s.lastSaved);
    expect(s.resources.food).toBe(last);
  });
  it("rounds an odd positive reward and ignores the depleted part of the stock", () => {
    const s = granary();
    const r = settleOffline(s, 1200).receipt;
    r.before.food = 100;
    r.after.food = 103;
    expect(rewardQuote(s, 16, s.lastSaved, { receipt: r }).bonus?.food).toBe(2);
  });
  it("protects new food purchases, persists draws and never replays the offline payout", () => {
    const s = granary();
    s.resources.food = 0;
    s.gems.balance = 500;
    const bought = offerFor(s, "food", s.lastSaved);
    expect(purchase(s, bought, s.lastSaved)).toBeNull();
    expect(s.premiumFood).toBe(440);
    expect(s.resources.food).toBe(440);
    const when = s.lastSaved + 90000;
    const first = restore(serialize(s), when);
    expect(first.invalid).toBe(false);
    expect(first.state.resources.food).toBe(462);
    expect(first.state.premiumFood).toBe(440);
    const again = restore(serialize(first.state), when);
    expect(again.state.resources).toEqual(first.state.resources);
    expect(again.state.harvests).toBe(first.state.harvests);
    const check = parseSave(serialize(again.state))!;
    advance(check, 90);
    advance(first.state, 90);
    expect(check.resources).toEqual(first.state.resources);
    const bad = JSON.parse(serialize(check));
    bad.premiumFood = bad.resources.food + 1;
    expect(parseSave(JSON.stringify(bad))).toBeNull();
  });
});
