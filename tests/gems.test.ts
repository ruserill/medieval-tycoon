import { describe, expect, it } from "vitest";
import {
  advance,
  capacity,
  exploration,
  getTile,
  landStrength,
  levelGoal,
  newGame,
  reveal,
  stats,
  strength,
  tapSettlement,
  type State,
  TICK_SECONDS,
  GEM_STRENGTH_PRICES,
} from "../src/game";
import {
  ACTIVE_TAPS,
  ACTIVE_TICKS,
  DAY_MS,
  FOOD_WAIT_MS,
  rewardReady,
  startGemDay,
  tradeLimit,
} from "../src/gems";
import {
  claimGems,
  offerFor,
  purchase,
  isPurchase,
  type Offer,
  type Purchase,
} from "../src/market";
import { demoFor, demoValley, demoWorld, demoGrowth } from "../src/demo";
import { parseSave, restore, serialize } from "../src/save";

const start = Date.UTC(2026, 8, 24, 23, 50);
const order = (s: State, id: Purchase, now = start) =>
  purchase(s, offerFor(s, id, now), now);
const by = (s: State, x = 0, y = 0) => getTile(s, x, y)!;
describe("the kingdom's gem treasury", () => {
  it("uses the current stone production and capacity, with a complete delivery even above capacity", () => {
    const s = demoGrowth(13);
    const now = s.gems.day * DAY_MS + 1000;
    s.gems.balance = 440;
    s.materials.stone = 2000;
    const one = offerFor(s, "stone", now);
    expect(one).toMatchObject({ price: 220, gain: "stone", quantity: 31600 });
    s.improvements.stoneTools = 1;
    expect(purchase(s, one, now)).toMatch(/изменились/);
    expect(s.gems.balance).toBe(440);
    const changed = offerFor(s, "stone", now);
    expect(changed.quantity).toBe(31800);
    expect(purchase(s, changed, now)).toBeNull();
    expect(purchase(s, changed, now)).toBeTruthy();
    expect(s.gems.balance).toBe(220);
    expect(s.materials.stone).toBe(33800);
    const saved = parseSave(serialize(s))!;
    advance(saved, 1);
    expect(saved.materials.stone).toBe(33800);
    expect(saved.gems.stone).toBe(1);
  });

  it("honours the first level, flat amount and gift-day reset of material offers", () => {
    const s = newGame(start, 7);
    s.gems.balance = 620;
    s.level = 5;
    expect(order(s,"clay")).toMatch(/6/);
    s.level = 6;
    expect(order(s,"clay")).toBeNull();
    expect(s.clay).toBe(1000);
    s.level = 11;
    expect(order(s,"stone")).toMatch(/12/);
    s.level = 12;
    expect(order(s,"stone")).toBeNull();
    expect(s.materials.stone).toBe(30000);
    expect(s.gems.balance).toBe(0);
    startGemDay(s, start + DAY_MS);
    expect([s.gems.stone, s.gems.clay]).toEqual([1, 1]);
    expect(claimGems(s, "daily", start + DAY_MS)).toBeNull();
    expect([s.gems.stone, s.gems.clay]).toEqual([0, 0]);
  });

  it("quotes the doubled pickaxe gain and counts all ten units of a single charge", () => {
    const s = newGame(start, 7);
    s.level = 20;
    s.improvements.doubleStrength = s.improvements.ultraClicks = 1;
    s.gems.balance = 100;
    const before = strength(s);
    const quote = offerFor(s, "strength", start);
    expect(quote.quantity).toBe(10);
    expect(purchase(s, quote, start)).toBeNull();
    expect(strength(s)).toBe(before + 10);
    s.gems.charges = 1;
    s.chargeMode = true;
    const plot = { ...by(s, -1, 4), x: 150, y: 170, revealed: false };
    const power = landStrength(s, plot);
    expect(power).toBe(10 * strength(s));
    const info = exploration(s, plot);
    expect(info.left).toBeGreaterThan(1);
    expect(info.left).toBe(1 + Math.ceil((info.total - info.done - power) / (power / 10)));
  });

  it("grants one first-day gift and never duplicates gifts for a refresh, a gap or rolling the clock back", () => {
    const s = newGame(start);
    expect(s.gems.balance).toBe(10);
    expect(claimGems(s, "daily", start)).toBeTruthy();
    s.level = 3;
    expect(restore(serialize(s), start).state.gems).toEqual(s.gems);
    expect(claimGems(s, "daily", start)).toBeTruthy();
    const later = start + 4 * DAY_MS;
    const loaded = restore(serialize(s), later).state;
    expect(rewardReady(loaded, "daily")).toBe(true);
    expect(claimGems(loaded, "daily", later)).toBeNull();
    expect(loaded.gems.balance).toBe(20);
    const fresh = restore(serialize(loaded), later + 2000).state;
    expect(claimGems(fresh, "daily", later)).toBeTruthy();
    expect(claimGems(fresh, "daily", start)).toBeTruthy();
    expect(fresh.gems.balance).toBe(20);
    expect(fresh.gems.day).toBe(loaded.gems.day);
  });

  it("counts one activity tap per paid settlement click, ignoring exploration, disconnected villages and idle time", () => {
    const s = demoValley(start);
    s.improvements.strength = 10;
    const village = by(s, -3, 0);
    expect(tapSettlement(s, village)).toBeNull();
    expect(s.gems.taps).toBe(1);
    expect(village.taps).toBe(1);
    expect(tapSettlement(s, by(s, 9, -1))).toBeTruthy();
    expect(reveal(s, by(s, 9, -1))).toBeNull();
    expect(s.gems.taps).toBe(1);
    advance(s, 3600, true);
    expect(s.gems.ticks).toBe(0);
    // Spend five paid taps each tick, then wait for the time milestone.
    for(let i=1;i<ACTIVE_TAPS;i++) {
      tapSettlement(s,by(s));
      if(i%5===0)advance(s,TICK_SECONDS);
    }
    advance(s,(ACTIVE_TICKS-99)*TICK_SECONDS-0.1);
    expect(s.gems.ticks).toBe(ACTIVE_TICKS - 1);
    expect(rewardReady(s, "active")).toBe(false);
    advance(s, 0.1);
    expect(rewardReady(s, "active")).toBe(true);
    const gold = s.resources.gold,
      bonus = stats(s).income.gold * 40;
    expect(claimGems(s, "active", start)).toBeNull();
    expect(s.resources.gold).toBeCloseTo(gold + bonus);
    expect(s.gems.balance).toBe(20);
    advance(s, 18);
    tapSettlement(s, by(s));
    expect(s.gems).toMatchObject({ taps: 501, ticks: 402 });
    const loaded = parseSave(serialize(s))!;
    expect(claimGems(loaded, "active", start)).toBeTruthy();
    expect(startGemDay(loaded, start + DAY_MS)).toBe(true);
    expect(loaded.gems).toMatchObject({
      balance: 20,
      taps: 0,
      ticks: 0,
      activeTaken: false,
    });
  });

  it("rejects a retired gold-for-gems order without charging or crediting either currency", () => {
    const s = newGame(start);
    s.resources.gold = 10_000;
    const before = serialize(s);
    const stale = {
      id: "exchange",
      cost: "gold",
      price: 10_000,
      gain: "gems",
      quantity: 45,
      count: 0,
    };
    expect(isPurchase(stale.id)).toBe(false);
    expect(purchase(s, stale as unknown as Offer, start)).toMatch(/недоступен/);
    expect(serialize(s)).toBe(before);
  });

  it("keeps gems already acquired in a previous version", () => {
    const s = newGame(start);
    s.gems.exchanged = true;
    s.gems.balance = 55;
    const again = restore(serialize(s), start).state;
    expect(again.gems.balance).toBe(55);
    expect(again.resources).toEqual(s.resources);
    again.level = 4;
    expect(order(again, "strength", start + DAY_MS)).toBeTruthy();
    expect(again.gems.balance).toBe(55);
  });

  it("buys five permanent +5 ranks from level four, stacks with the guild and never changes the land bill", () => {
    const s = demoWorld();
    s.level = 3;
    s.gems.balance = 670;
    expect(order(s, "strength")).toMatch(/уровня 4/);
    s.level = 4;
    s.improvements.strength = 0;
    const t = by(s, 20, 0);
    expect(reveal(s, t)).toBeNull();
    const bill = exploration(s, t).remaining;
    const first = offerFor(s, "strength", start);
    expect(GEM_STRENGTH_PRICES).toEqual([90, 110, 130, 160, 180]);
    for (let rank = 0; rank < 5; rank++) {
      const offer = offerFor(s, "strength", start);
      expect(offer.price).toBe(GEM_STRENGTH_PRICES[rank]);
      expect(purchase(s, offer, start)).toBeNull();
      expect(strength(s)).toBe(1 + (rank + 1) * 5);
      expect(exploration(s, t).remaining).toBe(bill);
    }
    expect(s.gems.balance).toBe(0);
    expect(purchase(s, first, start)).toBeTruthy();
    expect(order(s, "strength")).toBeTruthy();
    s.level = 7;
    s.improvements.strength = 10;
    expect(strength(s)).toBe(36);
    expect(levelGoal(s)?.current).toBe(16); // Includes earthworks.
    expect(landStrength(s, by(s, 5, 0))).toBe(72);
    expect(landStrength(s, by(s, 14, 0))).toBe(144);
    expect(strength(parseSave(serialize(s))!)).toBe(36);
    const gold = s.resources.gold;
    expect(reveal(s, t)).toBeNull();
    expect(s.resources.gold).toBe(gold - bill);
  });

  it("delivers the exact last coin at the safe integer limit without charging for overflow", () => {
    const s = newGame(start, 7);
    s.level = 6;
    s.gems.balance = 300;
    const quote = offerFor(s, "gold", start);
    s.resources.gold = Number.MAX_SAFE_INTEGER - quote.quantity;
    expect(purchase(s, quote, start)).toBeNull();
    expect(s.resources.gold).toBe(Number.MAX_SAFE_INTEGER);
    expect(order(s, "gold")).toMatch(/места/);
    expect(s.gems.balance).toBe(150);
    expect(parseSave(serialize(s))?.resources.gold).toBe(
      Number.MAX_SAFE_INTEGER,
    );
  });

  it.each([
    [99, 5],
    [100, 2],
    [139, 2],
    [140, 1],
    [249, 1],
  ])("validates the trading ceiling at level %i", (level, multiplier) => {
    const s = newGame(start, 7);
    s.level = level;
    for (const [id, n] of [
      ["gold", 15],
      ["wood", 20],
      ["stone", 15],
      ["clay", 10],
      ["chest", 10],
    ] as const) {
      const ceiling = n * multiplier;
      expect(tradeLimit(level, id)).toBe(ceiling);
      s.gems[id] = ceiling;
      expect(offerFor(s, id, start).error).toMatch(/Лимит/);
      expect(parseSave(serialize(s))).not.toBeNull();
      // Earlier exchanges keep counting when the threshold falls mid-day.
      s.gems[id] = n * 5;
      const restored = parseSave(serialize(s))!;
      expect(restored.gems[id]).toBe(n * 5);
      expect(offerFor(restored, id, start).error).toMatch(/Лимит/);
      s.gems[id]++;
      expect(parseSave(serialize(s))).toBeNull();
      s.gems[id] = 0;
    }
  });

  it("quotes current production regardless of food stock and requires room for a full delivery", () => {
    const s = demoValley(start);
    s.gems.balance = 3000;
    const rates = stats(s).income;
    const gold = s.resources.gold;
    const order1 = offerFor(s, "gold", start);
    expect(order1).toMatchObject({ price: 150, quantity: rates.gold * 200 });
    expect(purchase(s, order1, start)).toBeNull();
    expect(s.resources.gold).toBe(gold + rates.gold * 200);
    expect(purchase(s, order1, start)).toBeTruthy();
    const different = offerFor(s, "chest", start);
    s.resources.food = 0;
    expect(offerFor(s, "chest", start)).toEqual(different);
    s.improvements.ledger++;
    expect(purchase(s, different, start)).toContain("изменились");
    expect(s.gems.balance).toBe(2850);
    s.resources.wood = capacity(s, "wood") - 1;
    expect(order(s, "wood")).toMatch(/места/);
    expect(s.gems.balance).toBe(2850);
    s.resources.wood = 0;
    expect(order(s, "wood")).toMatch(/места/); // The order exceeds the empty 500-place mill.
    s.improvements.racks = 1;
    expect(order(s, "wood")).toBeNull();
    expect(s.resources.wood).toBeCloseTo(stats(s).income.wood * 150);
    expect(s.gems.balance).toBe(2700);
    expect(order(s, "chest")).toBeNull();
    expect(s.gems.balance).toBe(2200);
  });

  it("keeps the three-hour food cooldown across UTC midnight and daily trade limits in saves", () => {
    const s = demoValley(start);
    s.gems.balance = 2000;
    expect([
      tradeLimit(9, "gold"),
      tradeLimit(9, "chest"),
      tradeLimit(9, "wood"),
    ]).toEqual([75, 50, 100]);
    s.gems.gold = 74;
    expect(order(s, "gold")).toBeNull();
    expect(order(s, "gold")).toMatch(/Лимит/);
    const food = s.resources.food;
    expect(order(s, "food")).toBeNull();
    expect(s.resources.food).toBe(food + 20 * stats(s).income.food);
    expect(order(s, "food")).toMatch(/180 мин/);
    const saved = parseSave(serialize(s))!;
    expect(saved.gems.gold).toBe(75);
    expect(startGemDay(saved, start + 3600_000)).toBe(true);
    expect(saved.gems.gold).toBe(75);
    expect(claimGems(saved, "daily", start + 3600_000)).toBeNull();
    expect(saved.gems.gold).toBe(0);
    expect(order(saved, "food", start + FOOD_WAIT_MS - 1)).toMatch(/1 мин/);
    expect(order(saved, "food", start + FOOD_WAIT_MS)).toBeNull();
    expect(saved.gems.balance).toBe(1260);
    const early = newGame(start);
    early.gems.balance = 1500;
    for (const id of ["gold", "food", "chest", "wood"] as const)
      expect(order(early, id)).toMatch(/уровня/);
    early.level = 6;
    expect(order(early, "food")).toMatch(/производства/);
  });

  it("keeps test controls out of the campaign, upgrades old saves once and rejects corrupted wallets", () => {
    const s = newGame(start);
    const initial = JSON.parse(serialize(s));
    delete initial.gems;
    const loaded = restore(JSON.stringify(initial), start + DAY_MS * 10);
    expect(loaded.invalid).toBe(false);
    expect(loaded.state.gems).toMatchObject({
      balance: 10,
      dailyTaken: true,
      rank: 0,
    });
    expect(
      restore(serialize(loaded.state), start + DAY_MS * 10).state.gems,
    ).toEqual(loaded.state.gems);
    for (const wrong of [
      { balance: -1 },
      { balance: 1.9 },
      { balance: 1e20 },
      { day: -1 },
      { rank: 1 },
      { rank: 6 },
      { gold: 76 },
      { chest: -1 },
      { taps: 2501 },
      { ticks: 801 },
      { activeTaken: true },
      { exchanged: "yes" },
      { foodReady: -1 },
    ]) {
      const raw = { ...initial, gems: { ...loaded.state.gems, ...wrong } };
      expect(parseSave(JSON.stringify(raw))).toBeNull();
    }
    const demo = demoFor("power")!.state;
    demo.powerTrial!.gems = 5;
    expect(strength(demo)).toBe(26);
    expect(strength(parseSave(serialize(demo))!)).toBe(1);
  });
});
