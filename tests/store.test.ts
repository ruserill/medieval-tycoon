import { describe, it, expect } from "vitest";

import {
  newGame,
  type State,
  roundStock,
  stats,
  getTile,
  tapSettlement,
  capacity,
} from "../src/game";
import { demoFor } from "../src/demo";
import { parseSave, serialize } from "../src/save";
import {
  newWallet,
  readWallet,
  startGemDay,
  TRADE_LOTS,
  tradeLimit,
} from "../src/gems";
import { purchase, offerFor, claimGems } from "../src/market";
import {
  PACK_IDS,
  PACKS,
  BASIC_PACKS,
  STARTER_PACKS,
  FOLLOW_UPS,
  OFFER_WINDOW,
  type PackId,
  type ShopGroup,
  HOUR,
  testSpend,
  starterLevel,
  readHistory,
} from "../src/store-catalog";
import { claimPack, shopOffers, startLevelOffer } from "../src/store";

const epoch = Date.UTC(2026, 9, 8, 12);
function player(level = 10) {
  const s = newGame(epoch, 8);
  s.level = level;
  startLevelOffer(s, epoch);
  return s;
}
const ids = (s: State, now = epoch, group: ShopGroup = "regular") =>
  shopOffers(s, now, group).map((q) => q.id);
const quote = (
  s: State,
  id: PackId,
  now = epoch,
  group: ShopGroup = "regular",
) => {
  const item = shopOffers(s, now, group).find((p) => p.id === id);
  if (!item) throw Error("Missing pack " + id);
  return item;
};
function buy(s: State, id: PackId, now = epoch, group: ShopGroup = "regular") {
  const shown = quote(s, id, now, group);
  const { balance, charges } = s.gems;
  const { gold } = s.resources;
  const result = claimPack(s, shown, now, group);
  expect(typeof result).toBe("object");
  expect(s.gems.balance).toBe(balance + shown.gems);
  expect(s.gems.charges).toBe(charges + shown.charges);
  expect(s.resources.gold).toBe(roundStock(gold + shown.gold));
  return shown;
}
describe("trial shop for the first chapter", () => {
  it("has an individual title and EUR price for each offer", () => {
    expect(PACK_IDS.length).toBe(23);
    const models = new Set<string>();
    for (const id of PACK_IDS) {
      const { title, price } = PACKS[id];
      expect(title).toBeTruthy();
      expect(price).toBeGreaterThan(0);
      models.add(title);
    }
    expect(models.size).toBe(23);
  });
  it("unlocks four basic packs at three and the first order offer at five", () => {
    const s = player(3);
    for (const level of [1, 2]) {
      const locked = player(level);
      expect(ids(locked)).toEqual([]);
      const before = serialize(locked);
      expect(claimPack(locked, quote(s, "handful"), epoch)).toMatch(/изменилось/);
      expect(serialize(locked)).toBe(before);
    }
    expect(ids(s)).toEqual(BASIC_PACKS);
    expect(ids(player(4))).toEqual(BASIC_PACKS);
    expect(ids(player(5))).toEqual([...BASIC_PACKS, "first"]);
    buy(s, "handful");
    const saved = parseSave(serialize(s))!;
    expect(saved.gems).toEqual(s.gems);
    expect(ids({ ...saved, level: 2 })).toEqual([]);
    expect(ids(saved)).toEqual([...BASIC_PACKS, "handfulPlus"]);
    expect(ids(saved, epoch + OFFER_WINDOW)).toEqual(BASIC_PACKS);
  });
  it("only doubles basics on days 0, 7, ...", () => {
    const s = player(5);
    const prices = [
      [499, 1000],
      [1499, 3000],
      [3499, 8000],
      [6999, 19500],
    ];
    for (const [age, factor] of [
      [0, 2],
      [OFFER_WINDOW - 1, 2],
      [OFFER_WINDOW, 1],
      [7 * OFFER_WINDOW - 1, 1],
      [7 * OFFER_WINDOW, 2],
      [8 * OFFER_WINDOW, 1],
    ]) {
      const now = epoch + age;
      BASIC_PACKS.forEach((id, i) =>
        expect(quote(s, id, now)).toMatchObject({
          cents: prices[i][0],
          gems: prices[i][1] * factor,
          doubled: factor === 2,
        }),
      );
      expect(quote(s, "first", now)).toMatchObject({
        cents: 299,
        gems: 1250,
        doubled: false,
      });
    }
    expect(ids(s, epoch - 1)).toEqual([]);
    expect(ids(s, NaN)).toEqual([]);
  });
  it("keeps the first tenth-level clock through reloads and rejects an expired checkout", () => {
    const s = player(9);
    expect(ids(s)).not.toContain("level10");
    s.level = 10;
    startLevelOffer(s, epoch);
    const q = quote(s, "level10");
    expect(q).toMatchObject({
      gold: roundStock(stats(s).income.gold * 20_000),
      gems: 0,
      cents: 499,
      expires: epoch + HOUR,
    });
    const saved = parseSave(serialize(s))!;
    saved.level = 11;
    startLevelOffer(saved, epoch + HOUR - 1);
    expect(quote(saved, "level10", epoch + HOUR - 1)).toEqual({
      ...q,
      gold: roundStock(stats(saved).income.gold * 20_000),
    });
    const before = serialize(saved);
    expect(claimPack(saved, q, epoch + HOUR)).toMatch(/изменилось/);
    expect(serialize(saved)).toBe(before);
    expect(ids(saved, epoch + HOUR)).not.toContain("level10");
    for (const level of [12, 13, 16, 23]) {
      saved.level = level;
      startLevelOffer(saved, epoch + HOUR);
      expect(ids(saved, epoch + HOUR)).toEqual(expect.arrayContaining([...BASIC_PACKS]));
      expect(ids(saved, epoch + HOUR)).not.toContain("level10");
      expect(saved.gems.shop.levelTenAt).toBe(epoch);
    }
  });
  it("uses the current tick income once, preserving fractions, and validates the quoted amount", () => {
    const s = demoFor("shop", 10)!.state;
    s.gems = newWallet(epoch);
    startLevelOffer(s, epoch);
    const q = quote(s, "level10");
    expect(q.gold).toBe(roundStock(stats(s).income.gold * 20_000));
    s.resources.food = 0;
    expect(quote(s, "level10")).toEqual(q);
    s.improvements.ledger++;
    expect(q.gold).not.toBe(quote(s, "level10").gold);
    expect(claimPack(s, q, epoch)).toMatch(/изменилось/);
    buy(s, "level10");
    const after = buy(s, "level10Plus", epoch + 1000);
    expect(after).toMatchObject({
      gold: roundStock(stats(s).income.gold * 45000),
      cents: 899,
      gems: 0,
    });
    expect(ids(s)).not.toContain("level10Plus");
  });
  it("allows repeated basic purchases but ignores stale and double submissions, even across a reload", () => {
    const s = player();
    const shown = buy(s, "handful");
    expect(claimPack(s, shown, epoch)).toMatch(/изменилось/);
    expect(s.gems.balance).toBe(2010);
    const saved = parseSave(serialize(s))!;
    expect(claimPack(saved, shown, epoch)).toMatch(/изменилось/);
    buy(saved, "handful", epoch + 30);
    expect(saved.gems.shop.receipts.handful).toEqual({
      count: 2,
      first: epoch,
      last: epoch + 30,
    });
    expect(testSpend(saved.gems.shop)).toBe(998);
    expect(ids(saved)).not.toContain("handfulPlus");
    const old = quote(saved, "pouch");
    expect(claimPack(saved, old, epoch + OFFER_WINDOW)).toMatch(/изменилось/);
    for (const changed of [
      { id: "__proto__" as PackId },
      { gold: 5 },
      { cents: 0 },
      { gems: 1 },
      { charges: 1 },
      { doubled: false },
      { expires: epoch },
    ]) {
      expect(typeof claimPack(saved, { ...old, ...changed }, epoch + 40)).toBe(
        "string",
      );
    }
    expect(saved.gems.balance).toBe(4010);
    saved.gems.balance = Number.MAX_SAFE_INTEGER;
    expect(claimPack(saved, old, epoch + 40)).toMatch(/места/);
    expect(testSpend(saved.gems.shop)).toBe(998);
  });
  it.each(Object.entries(FOLLOW_UPS))(
    "makes %s available only after its parent for 24 hours",
    (child, rule) => {
      const id = child as PackId;
      const s = player();
      const group = child === "founderPlus" ? "tier1" : "regular";
      s.gems.charges = 1;
      expect(ids(s, epoch, group)).not.toContain(id);
      if (child === "starter3Plus") {
        buy(s, "starter1");
        buy(s, "starter2");
      }
      buy(s, rule.requires, epoch, group);
      const shown = quote(s, id, epoch + OFFER_WINDOW - 1, group);
      expect(shown.expires).toBe(epoch + OFFER_WINDOW);
      expect(ids(s, epoch + OFFER_WINDOW, group)).not.toContain(id);
      const early = structuredClone(s);
      buy(early, "vault", epoch, group);
      expect(ids(early, epoch, group)).not.toContain(id);
      buy(s, id, epoch, group);
      expect(ids(s, epoch, group)).not.toContain(id);
      expect(readHistory(s.gems.shop, s.level)).toEqual(s.gems.shop);
    },
  );
  it("keeps regional alternatives separate and the starter chain gated by exposure and level", () => {
    const s = player();
    const late = epoch + 3 * OFFER_WINDOW;
    expect(ids(s)).not.toContain("starter1");
    for (const g of ["tier1", "us"] as const) {
      expect(ids(s, epoch, g)).toContain("founder");
      expect(ids(s, epoch, g)).not.toContain("first");
    }
    s.gems.chargesUsed = 1;
    expect(ids(s)).toContain("starter1");
    expect(ids(s, late, "us")).toContain("starter5");
    expect(ids(s, late, "tier1")).toContain("starter4");
    expect(ids(s, late, "tier1")).not.toContain("starter1");
    s.level = 11;
    const prices = [99, 199, 399, 699, 1299, 1899, 2899, 3999, 5999];
    const gems = [300, 600, 1200, 2200, 3500, 5000, 8500, 12000, 17000];
    const charges = [100, 200, 300, 400, 500, 700, 1000, 1500, 2500];
    STARTER_PACKS.forEach((id, i) => {
      expect(starterLevel(i + 1, 3 * OFFER_WINDOW - 1)).toBe(
        Math.max(10, 8 + i),
      );
      const open = starterLevel(i + 1, 3 * OFFER_WINDOW);
      expect(open).toBe(Math.max(5, 3 + i));
      expect(ids({ ...s, level: open - 1 }, late)).not.toContain(id);
      const shown = buy(s, id, late);
      expect([shown.cents, shown.gems, shown.charges]).toEqual([
        prices[i],
        gems[i],
        charges[i],
      ]);
      expect(ids(s, late)).not.toContain(id);
    });
    expect(parseSave(serialize(s))?.gems).toEqual(s.gems);
  });
  it("upgrades an old wallet and rejects invalid or orphan receipts", () => {
    const old: Partial<ReturnType<typeof newWallet>> = newWallet(epoch);
    old.balance = 2050;
    delete old.shop;
    delete old.charges;
    delete old.chargesUsed;
    delete old.reserve;
    delete old.convoy;
    const w = readWallet(old, 8, epoch + 3);
    expect(w).toEqual({ ...newWallet(epoch + 3), balance: 2050 });
    const item = { first: epoch, last: epoch, count: 1 };
    for (const receipts of [
      { pouchPlus: item },
      { first: { ...item, count: 2 } },
      { first: { ...item, last: 0 } },
      { other: item },
      { handful: { ...item, count: -2 } },
    ])
      expect(readHistory({ joined: epoch, receipts }, 10)).toBeNull();
    expect(
      readHistory({ joined: epoch, levelTenAt: epoch, receipts: {} }, 9),
    ).toBeNull();
  });
});

describe("exchanging test gems", () => {
  it("opens super taps at levels 4 and 5, saves charges and only burns charges when enabled", () => {
    const s = player(3);
    s.gems.balance = 1200;
    for (const [id, level, cost, quantity] of [
      ["energy", 4, 200, 80],
      ["stack", 5, 1000, 500],
    ] as const) {
      const shown = offerFor(s, id, epoch);
      expect(shown.error).toBeTruthy();
      s.level = level;
      const item = offerFor(s, id, epoch);
      expect(item).toMatchObject({ price: cost, quantity });
      expect(purchase(s, item, epoch)).toBeNull();
      expect(purchase(s, item, epoch)).not.toBeNull();
    }
    const copy = parseSave(serialize(s))!;
    expect(copy.gems.charges).toBe(580);
    expect(copy.gems.balance).toBe(0);
    tapSettlement(copy, getTile(copy, 0, 0)!);
    expect(copy.gems.charges).toBe(580);
    copy.chargeMode = true;
    tapSettlement(copy, getTile(copy, 0, 0)!);
    expect(copy.gems.charges).toBe(579);
  });
  it("unlocks the larger gold lots at 5 and 50 euros of simulated spending only", () => {
    const s = player();
    s.gems.balance = 100_000;
    buy(s, "handful");
    expect(offerFor(s, "convoy", epoch).error).toBeTruthy();
    buy(s, "pouch");
    expect(offerFor(s, "convoy", epoch).error).toBeFalsy();
    expect(offerFor(s, "reserve", epoch).error).toBeTruthy();
    buy(s, "chest");
    for (const id of ["gold", "chest", "convoy", "reserve"] as const) {
      const item = offerFor(s, id, epoch);
      expect(item.quantity).toBe(
        roundStock(stats(s).income.gold * TRADE_LOTS[id].multiple),
      );
      expect(item.error).toBeFalsy();
      s.gems[id] = tradeLimit(s.level, id) - 1;
      expect(purchase(s, offerFor(s, id, epoch), epoch)).toBeNull();
      expect(offerFor(s, id, epoch).error).toMatch(/Лимит/);
    }
    const spend = testSpend(s.gems.shop);
    startGemDay(s, epoch + OFFER_WINDOW);
    expect(testSpend(s.gems.shop)).toBe(spend);
    expect([s.gems.gold, s.gems.chest, s.gems.convoy, s.gems.reserve]).toEqual([75, 50, 50, 50]);
    expect(claimGems(s, "daily", epoch + OFFER_WINDOW)).toBeNull();
    expect([s.gems.gold, s.gems.chest, s.gems.convoy, s.gems.reserve]).toEqual([
      0, 0, 0, 0,
    ]);
  });
  it("only spends gems for whole lots which fit, and demo players can try both material trades", () => {
    for (const level of [10, 11]) {
      const s = demoFor("shop", level)!.state;
      const now = Date.now();
      for (const [id, price, cycles] of [
        ["food", 300, 20],
        ["wood", 150, 150],
      ] as const) {
        const item = offerFor(s, id, now);
        expect(item.quantity).toBe(roundStock(stats(s).income[id] * cycles));
        const before = s.gems.balance;
        expect(purchase(s, item, now)).toBeNull();
        expect(s.gems.balance).toBe(before - price);
      }
      s.resources.wood = capacity(s, "wood");
      const blocked = offerFor(s, "wood", now);
      expect(blocked.error).toMatch(/места/);
      expect(purchase(s, blocked, now)).toBeTruthy();
      expect(s.gems.balance).toBe(550);
    }
  });
});
