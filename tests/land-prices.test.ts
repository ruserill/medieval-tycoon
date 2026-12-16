import { describe, expect, it } from "vitest";
import {
  buyImprovement,
  canReveal,
  distance,
  exploration,
  getTile,
  landPointPrice,
  landWork,
  classicValley,
  MAP_SIZE,
  plotWork,
  reveal,
  revealCost,
  type LandKind,
  type State,
} from "../src/game";
import { demoFor } from "../src/demo";
import { commission, runExpedition, SCOUT_SECONDS } from "../src/expedition";
import { parseSave, serialize } from "../src/save";

const at = (s: State, x: number, y: number) => getTile(s, x, y)!;

describe("land prices at the base rate", () => {
  it("uses inclusive distance bands and rounds base points before applying terrain", () => {
    const distances = [1, 2, 3, 4, 5, 14, 15, 16, 30, 31, 40, 41, 50, 51, 60];
    expect(distances.map((d) => landWork(d))).toEqual([
      1, 1, 2, 2, 3, 7, 8, 12, 23, 31, 40, 62, 75, 102, 120,
    ]);
    const terrain: LandKind[] = [
      "grass",
      "vein",
      "forest",
      "river",
      "water",
      "mountain",
      "chest",
      "sand",
    ];
    expect(terrain.map((kind) => landWork(5, kind))).toEqual([
      3, 3, 3, 5, 6, 8, 9, 2,
    ]);
    expect(terrain.map((kind) => landWork(16, kind))).toEqual([
      12, 12, 13, 18, 24, 30, 36, 7,
    ]);
    expect(landWork(31, "river")).toBe(47);
    expect(landWork(41, "hill")).toBe(62);
    expect(landWork(41, "mountain")).toBe(155);
    expect(landWork(50, "mountain")).toBe(188);
    expect([0, 1, 2, 3, 4, 5].map(landPointPrice)).toEqual([
      100, 98, 96, 94, 92, 90,
    ]);
  });

  it("matches the independent reference totals for complete grass diamonds", () => {
    let gold = 0;
    for (let d = 1; d <= 50; d++) {
      gold += 4 * d * landWork(d) * landPointPrice(0);
      if (d === 15) expect(gold).toBe(260800);
      if (d === 30) expect(gold).toBe(2746800);
      if (d === 50) expect(gold).toBe(20336800);
    }
  });

  it("counts a village once on the real board and keeps the cost independent of strength", () => {
    const s = classicValley(0);
    const plots = s.tiles.filter((t) => !t.revealed && t.partOf === undefined);
    expect(plots).toHaveLength(2346);
    expect(Math.max(...plots.map(distance))).toBe(50);
    expect(plots.reduce((n, t) => n + plotWork(t), 0)).toBe(56056);
    for (const [power, taps] of [
      [1, 50248],
      [3, 17540],
      [5, 10951],
      [9, 6585],
      [11, 5672],
    ]) {
      s.level = 9;
      s.improvements.strength = power - 1;
      const quotes = plots.map((t) => exploration(s, t));
      expect(quotes.reduce((n, c) => n + c.remaining, 0)).toBe(5605600);
      expect(quotes.reduce((n, c) => n + c.left, 0)).toBe(taps);
    }
  });

  it("charges only the work done and never overdraws or double charges an open plot", () => {
    const s = demoFor("prices")!.state;
    const plot = at(s, 7, -8);
    expect(canReveal(s, plot)).toBe(true);
    expect(exploration(s, plot)).toMatchObject({
      total: 8,
      done: 0,
      left: 2,
      step: 5,
      remaining: 800,
    });
    s.resources.gold = 499;
    const untouched = serialize(s);
    expect(reveal(s, plot)).toContain("золота");
    expect(serialize(s)).toBe(untouched);
    s.resources.gold = 800;
    expect(reveal(s, plot)).toBeNull();
    expect(s.resources.gold).toBe(300);
    expect(exploration(s, plot)).toMatchObject({
      total: 8,
      done: 5,
      left: 1,
      step: 3,
      remaining: 300,
    });
    expect(revealCost(s, plot).gold).toBe(300);
    expect(reveal(s, plot)).toBeNull();
    expect(s.resources.gold).toBe(0);
    expect(exploration(s, plot)).toMatchObject({
      done: 8,
      left: 0,
      step: 0,
      remaining: 0,
    });
    expect(reveal(s, plot)).toBeTruthy();
    expect(s.resources.gold).toBe(0);
  });

  it("applies a newly bought discount only to future work, including expeditions", () => {
    const s = demoFor("prices")!.state;
    const plot = at(s, 7, -9);
    const before = s.resources.gold;
    expect(reveal(s, plot)).toBeNull();
    expect(buyImprovement(s, "discount")).toBeNull();
    expect(exploration(s, plot)).toMatchObject({
      done: 5,
      remaining: 686,
      cost: { gold: 490 },
    });
    expect(commission(s, 489, plot)).toContain("не хватит");
    expect(commission(s, 686, plot)).toBeNull();
    expect(runExpedition(s, SCOUT_SECONDS)).toMatchObject({
      spent: 490,
      cells: 0,
      left: 196,
    });
    expect(revealCost(s, plot).gold).toBe(196);
    expect(runExpedition(s, SCOUT_SECONDS)).toMatchObject({
      spent: 196,
      cells: 1,
      left: 0,
    });
    expect(plot.revealed).toBe(true);
    expect(s.resources.gold).toBe(before - 500 - 15000 - 686);
  });
});

describe("land work in saved games", () => {
  // Before the change every terrain required max(1, distance − 2) points.
  function previousSave(x: number, y: number, done: number) {
    const s = demoFor("prices")!.state;
    at(s, x, y).work = done;
    const old = JSON.parse(serialize(s));
    // The sample route reaches the rim. Its newly charted land is still
    // empty and did not exist in the save format we are testing here.
    expect(
      old.tiles.every(
        (t: { x: number; y: number }) =>
          Math.max(Math.abs(t.x), Math.abs(t.y)) <= 25,
      ),
    ).toBe(true);
    old.mapSize = MAP_SIZE;
    delete old.chunks;
    delete old.landRules;
    return old;
  }

  it("converts old progress once, in both directions, without completing or charging a plot", () => {
    for (const [x, y, done, converted] of [
      [7, -8, 6, 4], // 6/13 becomes 4/8
      [7, -8, 12, 7], // retain one step for discovery
      [7, -24, 14, 23], // 14/29 becomes 23/47
      [18, -23, 38, 61], // 38/39 becomes 61/62
    ]) {
      const old = previousSave(x, y, done);
      const s = parseSave(JSON.stringify(old))!;
      const t = at(s, x, y);
      expect(t.work).toBe(converted);
      expect(t.revealed).toBe(false);
      expect(s.resources).toEqual(old.resources);
      expect(s.explored).toBe(old.explored);
      s.showLandTotal = true;
      expect(parseSave(serialize(s))).toEqual(s);
    }
  });

  it("checks progress against the rules of the actual save", () => {
    const old = previousSave(7, -24, 29);
    expect(parseSave(JSON.stringify(old))).toBeNull();
    old.landRules = "hp";
    expect(at(parseSave(JSON.stringify(old))!, 7, -24).work).toBe(29);
    expect(
      parseSave(JSON.stringify({ ...old, landRules: "unknown" })),
    ).toBeNull();
    expect(
      parseSave(JSON.stringify({ ...old, showLandTotal: "yes" })),
    ).toBeNull();
    expect(
      parseSave(
        JSON.stringify({ ...previousSave(7, -24, 47), landRules: "hp" }),
      ),
    ).toBeNull();
  });
});
