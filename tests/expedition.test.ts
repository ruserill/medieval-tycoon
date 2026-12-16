import { describe, expect, it } from "vitest";
import {
  getTile,
  classicValley,
  canReveal,
  reveal,
  exploration,
  OFFLINE_CAP,
  DISCOVERY_GOLD,
  tileIndex,
  type State,
} from "../src/game.ts";
import {
  commission,
  runExpedition,
  nextPlot,
  SCOUT_SECONDS,
} from "../src/expedition.ts";
import { parseSave, restore, serialize } from "../src/save.ts";

function ready() {
  const s = classicValley(0);
  s.level = 3;
  return s;
}
const tile = (s: State, x: number, y: number) => getTile(s, x, y)!;
describe("player-funded exploration during absence", () => {
  it("starts disabled, requires the right level, a real target and a whole affordable limit", () => {
    const s = classicValley(0);
    expect(commission(s, 500)).toBeTruthy();
    s.level = 3;
    const before = serialize(s);
    for (const n of [0, -5, 1.9, NaN, Infinity, 99, 5001])
      expect(commission(s, n)).toBeTruthy();
    expect(commission(s, 500, tile(s, 0, 0))).toBeTruthy();
    expect(commission(s, 500, { ...tile(s, 0, 1) })).toBeTruthy();
    expect(runExpedition(s, OFFLINE_CAP)).toMatchObject({
      steps: 0,
      cells: 0,
      spent: 0,
      reward: 0,
    });
    expect(serialize(s)).toBe(before);
    expect(restore(before, 3600000).state.explored).toBe(4);
  });
  it("orders cost nothing up front and reach the far corner of an entire village exactly once", () => {
    const s = ready(),
      v = tile(s, 1, 5);
    const gold = s.resources.gold;
    expect(commission(s, 1000, v)).toBeNull();
    expect(s.expedition).toEqual({ budget: 1000, target: tileIndex(1, 5) });
    expect(runExpedition(s, SCOUT_SECONDS - 1).steps).toBe(0);
    expect(s.resources.gold).toBe(gold);
    const report = runExpedition(s, 900);
    expect(report.status).toContain("Цель достигнута");
    expect(report.reward).toBe(DISCOVERY_GOLD);
    expect(v.revealed).toBe(true);
    expect(s.resources.gold).toBe(gold - report.spent + DISCOVERY_GOLD);
    expect(s.expedition).toBeUndefined();
    expect(runExpedition(s, 120).spent).toBe(0);
    expect(parseSave(serialize(s))).toEqual(s);
  });
  it("obeys both an ongoing budget and available cash, even after other spending", () => {
    const s = ready();
    expect(commission(s, 250)).toBeNull();
    expect(runExpedition(s, 30)).toMatchObject({
      steps: 1,
      cells: 1,
      spent: 100,
      left: 150,
    });
    const resumed = parseSave(serialize(s))!;
    expect(runExpedition(resumed, 300)).toMatchObject({
      steps: 1,
      spent: 100,
      left: 50,
    });
    expect(resumed.expedition).toBeUndefined();
    expect(commission(s, 900)).toBeNull();
    s.resources.gold = 55;
    expect(runExpedition(s, 300)).toMatchObject({ steps: 0, spent: 0 });
    expect(s.expedition).toBeUndefined();
    expect(s.resources.gold).toBe(55);
  });
  it("uses the same frontier, discounts, click power and work as a manual click", () => {
    const s = ready();
    s.level = 5;
    s.improvements.discount = 3;
    s.improvements.strength = 2;
    for (let y = 1; y <= 8; y++) {
      const n = tile(s, 0, y);
      while (!n.revealed) expect(reveal(s, n)).toBeNull();
    }
    const dest = tile(s, 0, 9),
      cost = exploration(s, dest).cost.gold;
    expect(canReveal(s, dest)).toBe(true);
    expect(nextPlot(s, dest)).toBe(dest);
    expect(commission(s, cost, dest)).toBeNull();
    const manual = parseSave(serialize(s))!;
    delete manual.expedition;
    expect(reveal(manual, tile(manual, 0, 9))).toBeNull();
    expect(runExpedition(s, 300)).toMatchObject({
      steps: 1,
      cells: 0,
      spent: cost,
      left: 0,
    });
    expect(dest.work).toBe(3);
    expect(s).toEqual(manual);
    const resumed = parseSave(serialize(s))!;
    expect(commission(resumed, cost, tile(resumed, 0, 9))).toBeNull();
    expect(runExpedition(resumed, 30).cells).toBe(1);
  });
  it("stops without spending if the player reaches the target first", () => {
    const s = ready(),
      t = tile(s, 1, 0);
    expect(commission(s, 500, t)).toBeNull();
    expect(reveal(s, t)).toBeNull();
    expect(s.expedition).toBeUndefined();
    expect(runExpedition(s, 300).spent).toBe(0);
    expect(s.expedition).toBeUndefined();
  });
  it("limits work to one hour, counts idle earnings first, and never replays the same time", () => {
    const s = ready();
    s.resources.gold = 100000;
    expect(commission(s, 90000)).toBeNull();
    const now = 1000 * OFFLINE_CAP * 10;
    const result = restore(serialize(s), now);
    expect(result.survey.steps).toBe(OFFLINE_CAP / SCOUT_SECONDS);
    expect(result.state.resources.gold).toBe(
      s.resources.gold +
        result.offline.gold -
        result.survey.spent +
        result.survey.reward,
    );
    const again = restore(serialize(result.state), now);
    expect(again.survey.steps).toBe(0);
    expect(again.state).toEqual(result.state);
  });
  it("rejects malformed or locked orders in saves", () => {
    const data = JSON.parse(serialize(ready()));
    for (const expedition of [
      {},
      { budget: -1 },
      { budget: 1.9 },
      { budget: 1, target: 2500 },
      { budget: 1, target: null },
      null,
    ])
      expect(parseSave(JSON.stringify({ ...data, expedition }))).toBeNull();
    expect(
      parseSave(
        JSON.stringify({ ...data, level: 2, expedition: { budget: 100 } }),
      ),
    ).toBeNull();
  });
});
