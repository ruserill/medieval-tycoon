import { describe, expect, it } from "vitest";
import { newGame, PAYMENT_ERROR, type Price } from "../src/game";
import { missingResources, paymentAttrs, rateNumber } from "../src/goods-ui";

describe("payment feedback", () => {
  it("uses whole shortages for the current holdings including gems and materials", () => {
    const s = newGame(0, 7);
    s.resources = { gold: 2499.99, wood: 12.5, food: 150 };
    s.materials.stone = 31.7;
    s.gems.balance = 12;
    const price: Price = {
      gold: 2500,
      wood: 15,
      food: 150,
      stone: 60,
      gems: 90,
    };
    expect(missingResources(s, price).map((row) => row.text)).toEqual([
      "1 золота",
      "3 древесины",
      "29 камня",
      "78 гемов",
    ]);
    s.resources.gold += 10;
    s.resources.wood += 3;
    s.materials.stone += 29;
    s.gems.balance += 78;
    expect(missingResources(s, price)).toEqual([]);
  });
  it("keeps locked actions disabled without suggesting more funds would unlock them", () => {
    expect(paymentAttrs("Нужна дорога.", { gold: 300 })).toBe("disabled");
    expect(paymentAttrs("С уровня 8", { gems: 90 })).toBe("disabled");
    for (const error of [PAYMENT_ERROR.gems, PAYMENT_ERROR.forestGems, PAYMENT_ERROR.decoration, true]) {
      const attrs = paymentAttrs(error, { gems: 90 });
      expect(attrs).toContain("data-shortfall");
      expect(attrs).toContain('aria-haspopup="dialog"');
      expect(attrs).not.toContain("disabled");
    }
    expect(paymentAttrs(PAYMENT_ERROR.gold, { gold: 70 })).toContain("disabled");
    expect(paymentAttrs(null, { gems: 90 })).toBe("");
  });
  it("rounds income but distinguishes small real losses and gains from zero", () => {
    expect([0, 0.12, -0.21, 2.5, 3.98].map(rateNumber)).toEqual([
      "0",
      "<1",
      "−<1",
      "3",
      "4",
    ]);
  });
});
