import { describe, it, expect } from "vitest";
import {
  buyImprovement,
  exploration,
  getTile,
  improvementError,
  improvementOffer,
  landStrength,
  newGame,
  reveal,
  strength,
  tapGold,
} from "../src/game";
import { demoFor } from "../src/demo";
import { serialize, parseSave } from "../src/save";

describe("research power", () => {
  it("only unlocks the gold track at level five and charges the rounded price per rank", () => {
    const s = newGame(0);
    s.resources.gold = 1453000;
    for (let i = 1; i <= 4; i++) {
      s.level = i;
      expect(buyImprovement(s, "strength")).toBe("С уровня 5");
      expect(strength(s)).toBe(1);
    }
    expect(improvementError(s, "discount")).toBeNull();
    s.level = 5;
    const gold = tapGold(s);
    const prices = [
      8000, 13000, 20000, 33000, 52000, 84000, 134000, 215000, 344000, 550000,
    ];
    for (const [rank, price] of prices.entries()) {
      expect(improvementOffer(s, "strength").price).toBe(price);
      const before = s.resources.gold;
      s.resources.gold = price - 1;
      expect(buyImprovement(s, "strength")).toBe("Мало золота");
      expect(s.resources.gold).toBe(price - 1);
      expect(strength(s)).toBe(rank + 1);
      s.resources.gold = before;
      expect(buyImprovement(s, "strength")).toBeNull();
      expect(strength(s)).toBe(rank + 2);
      expect(tapGold(s)).toBe(gold);
      expect(s.resources.gold).toBe(before - price);
      expect(strength(parseSave(serialize(s))!)).toBe(rank + 2);
    }
    expect(s.resources.gold).toBe(0);
    expect(buyImprovement(s, "strength")).toBe("Изучено");
    s.level = 9;
    expect(strength(s)).toBe(11);
  });

  it("activates river and hill bonuses from the beginning with a capped final tap", () => {
    const s = demoFor("prices")!.state;
    s.level = 1;
    s.improvements.strength = 0;
    const river = getTile(s, 7, -24)!,
      hill = getTile(s, 18, -23)!;
    expect(landStrength(s, river)).toBe(2);
    expect(landStrength(s, hill)).toBe(4);
    s.level = 5;
    expect(buyImprovement(s, "strength")).toBeNull();
    expect(buyImprovement(s, "strength")).toBeNull();
    expect(strength(s)).toBe(3);
    const before = s.resources.gold;
    for (const [plot, step, total, taps, last] of [
      [river, 6, 47, 8, 5],
      [hill, 12, 62, 6, 2],
    ] as const) {
      expect(exploration(s, plot)).toMatchObject({
        step,
        total,
        left: taps,
        remaining: total * 100,
      });
      for (let i = 0; i < taps - 1; i++) expect(reveal(s, plot)).toBeNull();
      expect(exploration(s, plot)).toMatchObject({
        step: last,
        remaining: last * 100,
        left: 1,
      });
      expect(reveal(s, plot)).toBeNull();
      expect(plot.revealed).toBe(true);
    }
    expect(before - s.resources.gold).toBe(10900);
  });

  it("stacks trial bonuses with one global rounding and keeps them out of saved campaigns", () => {
    const s = demoFor("power")!.state;
    const trial = s.powerTrial!;
    const river = getTile(s, 7, -24)!,
      hill = getTile(s, 18, -23)!;
    s.improvements.strength = 2;
    trial.pass = true;
    expect(strength(s)).toBe(5);
    trial.double = true;
    expect(strength(s)).toBe(9);
    trial.gems = 5;
    expect(strength(s)).toBe(84);
    trial.burst = 10;
    expect(landStrength(s, river)).toBe(1680);
    expect(landStrength(s, hill)).toBe(3360);
    expect(exploration(s, hill)).toMatchObject({
      step: 62,
      cost: { gold: 6200 },
      left: 1,
    });
    trial.mountain = false;
    trial.rapid = true;
    expect(landStrength(s, hill)).toBe(840);
    const restored = parseSave(serialize(s))!;
    expect(restored.powerTrial).toBeUndefined();
    expect(strength(restored)).toBe(3);
    expect(landStrength(restored, river)).toBe(6);
  });
});
