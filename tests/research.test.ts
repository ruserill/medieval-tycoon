import { describe, expect, it } from "vitest";
import {
  advance,
  area,
  build,
  buildCost,
  buildError,
  buyImprovement,
  capacity,
  clearTerrain,
  exploration,
  foodDecay,
  getTile,
  goldMineYield,
  improvementIds,
  improvementOffer,
  IMPROVEMENTS,
  isConnected,
  landPointPrice,
  newGame,
  offlineCap,
  offlineRate,
  restoreLandmark,
  restorationCost,
  ruinRadius,
  seedValley,
  settlementTapGold,
  stats,
  strength,
  tapGold,
  tapSettlement,
  towerRadius,
  upgradeCost,
  villageCost,
  villageProgress,
  type State,
  type Improvement,
} from "../src/game.ts";
import { DAY_MS } from "../src/gems.ts";
import { claimGems, offerFor, purchase } from "../src/market.ts";
import { serialize, parseSave } from "../src/save.ts";
import { buildRoad } from "../src/roads.ts";

function treasury(level = 11) {
  const s = newGame(0, 7);
  s.level = level;
  s.resources.gold = 200_000_000;
  s.gems.balance = 20_000;
  return s;
}
function buy(s: State, id: Improvement, ranks = 1) {
  for (let i = 0; i < ranks; i++) {
    expect(
      buyImprovement(s, id, IMPROVEMENTS[id].gold.length ? "gold" : "gems"),
      id,
    ).toBeNull();
  }
}

describe("first chapter research", () => {
  it("uses the actual village level until 16, separating work, tap gold and passive taxes", () => {
    const s = treasury(10);
    const capital = getTile(s, 0, 0)!;
    const first = getTile(s, 0, 4)!;
    const second = getTile(s, 5, -2)!;
    for (const t of s.tiles)
      if (t.x >= 0 && t.x <= 6 && t.y >= -2 && t.y <= 5) t.revealed = true;
    expect(buildRoad(s, capital, first).error).toBeNull();
    expect([tapGold(s), settlementTapGold(s, first)]).toEqual([170, 75]);
    expect(buildRoad(s, capital, second, { bend: "x" }).error).toBeNull();
    expect([tapGold(s), settlementTapGold(s, first)]).toEqual([190, 90]);
    buy(s, "purse", 2);
    buy(s, "collector");
    const corner = getTile(s, 1, 5)!;
    expect([tapGold(s), settlementTapGold(s, corner)]).toEqual([420, 220]);
    buy(s, "strength", 2);
    buy(s, "training");
    buy(s, "guild");
    const before = s.resources.gold;
    expect(tapSettlement(s, corner)).toBeNull();
    expect(s.resources.gold - before).toBe(220);
    expect(first).toMatchObject({presses:1, taps:3, goldClicks:10});
    expect(villageProgress(s,first).total).toBe(0);
    expect(s.settlementTaps).toBe(1);
    s.level = 16;
    const rate = stats(s).income;
    const gems = s.gems.balance;
    buy(s, "uniformTax");
    expect(gems - s.gems.balance).toBe(4500);
    expect(tapGold(s)).toBe(540);
    expect(settlementTapGold(s, corner)).toBe(540);
    expect(stats(s).income).toEqual(rate);
  });

  it("keeps local prices and income free of hidden wood until the first sawmill", () => {
    const s = newGame(0, 7);
    expect(s.resources).toEqual({ gold: 9000, wood: 0, food: 0 });
    const t = getTile(s, 2, 7)!;
    Object.assign(t, {
      revealed: true,
      terrain: "grass",
      building: "chapel",
      ruined: true,
    });
    s.level = 3;
    expect(advance(s, 600)).toMatchObject({ wood: 0, food: 0 });
    expect(restorationCost(s, "chapel")).toEqual({
      gold: 1200,
      wood: 0,
      food: 0,
    });
    expect(buildCost(s, "house").wood).toBe(0);
    s.resources.wood = 95;
    const gold = s.resources.gold;
    expect(restoreLandmark(s, t)).toBeNull();
    expect(s.resources.gold).toBe(gold - 1200);
    expect(s.resources.wood).toBe(95);
    s.level = 7;
    advance(s, 3600, true);
    expect(s.resources.wood).toBe(95);
    expect(restorationCost(s, "windmill").wood).toBe(0);
    s.level = 8;
    expect(restorationCost(s, "chapel").wood).toBe(18);
    expect(buildCost(s, "house").wood).toBe(0);
    expect(stats(s).income.wood).toBe(0);
  });

  it("keeps the expanded wood and farm areas independent and applies the correct multipliers", () => {
    const s = seedValley(0);
    s.level = 11;
    s.resources.gold = 1e8;
    s.gems.balance = 10000;
    const mill = getTile(s, -10, -10)!,
      farm = getTile(s, 10, 10)!;
    for (const centre of [mill, farm]) {
      for (const t of area(s, centre, 2)) {
        t.revealed = true;
        delete t.building;
        t.terrain = centre === mill && t !== centre ? "forest" : "grass";
      }
    }
    expect(buildError(s, mill, "lumber")).toMatch(/дорога/);
    expect(buildError(s, farm, "farm")).toMatch(/дорога/);
    buy(s, "homesteads");
    expect(build(s, mill, "lumber")).toBeNull();
    expect(build(s, farm, "farm")).toBeNull();
    expect(isConnected(s, mill) && isConnected(s, farm)).toBe(true);
    expect(capacity(s, "wood")).toBe(500);
    buy(s, "racks", 3);
    expect(capacity(s, "wood")).toBe(11000);
    expect(stats(s).timber.size).toBe(8);
    expect(stats(s).fields.size).toBe(8);
    buy(s, "logging");
    expect(stats(s).timber.size).toBe(24);
    expect(stats(s).fields.size).toBe(8);
    buy(s, "farmRadius");
    expect(stats(s).fields.size).toBe(24);
    const old = stats(s).baseIncome;
    buy(s, "harvest");
    buy(s, "saw");
    expect(stats(s).baseIncome).toEqual({
      ...old,
      food: 2 * old.food,
      wood: 48,
    });
    buy(s, "mining", 10);
    expect(goldMineYield(s)).toBe(150);
    const taxes = stats(s).sources.manor.gold;
    buy(s, "ledger", 10);
    expect(stats(s).sources.ledger.gold).toBe(Math.round(taxes * 0.3));
    buy(s, "scouts");
    expect([towerRadius(s), ruinRadius(s)]).toEqual([5, 1]);
    buy(s, "cartography");
    expect([towerRadius(s), ruinRadius(s)]).toEqual([5, 2]);
  });

  it("waives hill levelling for roads only, including clay, regardless of earlier hiring", () => {
    for (const hired of [false, true]) {
      const s = treasury();
      if (hired) buy(s, "earthworks");
      buy(s, "grading");
      const [a, b] = [1, 2].map((x) => getTile(s, x, 0)!);
      for (const t of [a, b])
        Object.assign(t, { revealed: true, terrain: "hill" });
      const gold = s.resources.gold;
      expect(buildRoad(s, a, a)).toMatchObject({ error: null, price: 8 });
      expect(s.resources.gold).toBe(gold - 8);
      expect(s.improvements.earthworks).toBe(+hired);
      expect(s.clay).toBe(1);
      expect(clearTerrain(s, b, true)).toBeNull();
      expect(s.resources.gold).toBe(gold - 8 - 5000 - (hired ? 0 : 19000));
      expect(s.clay).toBe(2);
    }
  });

  it("sells all 112 ranks exactly once, enforces each unlock, persists and stops at maximum", () => {
    const s = treasury();
    const shop = improvementIds.filter(
      (id) => IMPROVEMENTS[id].level <= 11 && id !== "dailySkips",
    );
    const available = Array.from(
      { length: 11 },
      (_, i) =>
        shop.filter((id) => IMPROVEMENTS[id].level <= i + 1).length +
        Number(i >= 3),
    );
    expect(available).toEqual([0, 1, 2, 5, 7, 9, 10, 13, 17, 21, 25]);
    for (const id of shop) {
      const def = IMPROVEMENTS[id];
      s.level = def.level - 1;
      expect(buyImprovement(s, id)).toMatch(/уровня/);
      expect(buyImprovement(s, id, "gems")).toMatch(/уровня/);
      s.level++;
      for (let rank = 0; rank < def.max; rank++) {
        const { price, gemPrice } = improvementOffer(s, id);
        const gems = !!gemPrice && (!price || rank % 2 === 1);
        const before = [s.resources.gold, s.gems.balance];
        expect(gems ? gemPrice : price).toBeGreaterThan(0);
        expect(buyImprovement(s, id, gems ? "gems" : "gold")).toBeNull();
        expect(s.improvements[id]).toBe(rank + 1);
        expect([s.resources.gold, s.gems.balance]).toEqual([
          before[0] - (gems ? 0 : price),
          before[1] - (gems ? gemPrice : 0),
        ]);
      }
      const full = serialize(s);
      expect(buyImprovement(s, id)).toBe("Изучено");
      expect(buyImprovement(s, id, "gems")).toBe("Изучено");
      expect(serialize(s)).toBe(full);
    }
    s.level = 11;
    expect(strength(s)).toBe(31);
    for (const price of [90, 110, 130, 160, 180]) {
      const quote = offerFor(s, "strength", 0);
      expect(quote.price).toBe(price);
      expect(purchase(s, quote, 0)).toBeNull();
    }
    expect(offerFor(s, "strength", 0).error).toBe("Изучено");
    expect(strength(s)).toBe(56);
    expect(
      Object.values(s.improvements).reduce((n, r) => n + r, s.gems.rank),
    ).toBe(112);
    const saved = parseSave(serialize(s))!;
    expect(saved.improvements).toEqual(s.improvements);
    expect(saved.gems).toEqual(s.gems);
  });

  it("has no free path for an unavailable currency or a missing prerequisite", () => {
    const s = treasury();
    const before = serialize(s);
    expect(buyImprovement(s, "masterStrength", "gems")).toMatch(/артель/);
    expect(buyImprovement(s, "purse", "gems")).toMatch(/недоступна/);
    expect(buyImprovement(s, "cellar")).toMatch(/недоступна/);
    expect(buyImprovement(s, "dailySkips")).toMatch(/продаже/);
    expect(buyImprovement(s, "dailySkips", "gems")).toMatch(/продаже/);
    expect(buyImprovement(s, "uniformTax", "gems")).toMatch(/16/);
    expect(serialize(s)).toBe(before);
    buy(s, "strength");
    expect(buyImprovement(s, "masterStrength", "gems")).toBeNull();
    expect(strength(s)).toBe(4);
    expect(improvementOffer(s, "masterStrength")).toMatchObject({
      price: 750000,
      gemPrice: 120,
    });
  });

  it("discounts only the gold part of both settlement prices and the price per point", () => {
    const s = treasury(10);
    const village = getTile(s, 0, 4)!;
    village.rank = 9;
    buy(s, "townDiscount", 10);
    expect(upgradeCost(s)).toMatchObject({ gold: 85500, food: 800, wood: 250 });
    expect(villageCost(s, village)).toMatchObject({
      gold: 55800,
      food: 480,
      wood: 120,
    });
    s.level = 12;
    expect(upgradeCost(s).gold).toBe(185000);
    const t = getTile(s, 2, 2)!;
    const { total } = exploration(s, t);
    for (const price of [98, 96, 94, 92, 90]) {
      buy(s, "discount");
      expect(landPointPrice(s.improvements.discount)).toBe(price);
      expect(exploration(s, t).remaining).toBe(total * price);
    }
  });

  it("time, rate, food and gift entitlements change only the designated payout", () => {
    const s = treasury();
    const base = stats(s).income.gold;
    expect(advance(s, 7200, true).gold).toBe(base * 40);
    buy(s, "lodging", 8);
    expect(offlineCap(s)).toBe(10800);
    for (const [index, price] of [100, 120, 140, 170, 200].entries()) {
      expect(improvementOffer(s, "steward").gemPrice).toBe(price);
      buy(s, "steward");
      expect(offlineRate(s)).toBe((12 + index * 2) / 100);
    }
    expect(advance(s, 16000, true).gold).toBe(base * 240);
    s.resources.food = 1000;
    advance(s, 9);
    const preserved=s.resources.food;
    expect(preserved).toBeGreaterThanOrEqual(945);
    expect(preserved).toBeLessThanOrEqual(955);
    buy(s, "cellar");
    expect(foodDecay(s)).toBe(0.01);
    advance(s, 9);
    expect(s.resources.food).toBe(preserved-Math.round(preserved/100));
    buy(s, "gift");
    s.improvements.dailySkips = 3;
    const before = s.gems.balance;
    expect(claimGems(s, "daily", DAY_MS)).toBeNull();
    expect(claimGems(s, "daily", DAY_MS)).toBeTruthy();
    expect(s.gems).toMatchObject({ balance: before + 15, skips: 3 });
    expect(parseSave(serialize(s))!.gems).toEqual(s.gems);
  });
});
