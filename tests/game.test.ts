import { describe, it, expect } from "vitest";
import {
  type State,
  advance,
  build,
  buyImprovement,
  canReveal,
  capacity,
  exploration,
  fieldsForStock,
  getTile,
  goalMet,
  isConnected,
  LEVEL_PRICES,
  levelGoal,
  MAP_MIN,
  MAP_MAX,
  newGame,
  classicValley,
  seedValley,
  OFFLINE_CAP,
  reveal,
  revealCost,
  scoutedTiles,
  stats,
  strength,
  tapSettlement,
  upgrade,
  upgradeVillage,
  villageProgress,
} from "../src/game";
import { parseSave, restore, serialize } from "../src/save";
import { playChapter } from "./route";

function tapHome(s: State, count: number) {
  for (let i = 0; i < count; i++)
    expect(tapSettlement(s, getTile(s, 0, 0)!)).toBeNull();
}
function levelTwo(s = newGame(0)) {
  tapHome(s, 40);
  expect(upgrade(s)).toBeNull();
  return s;
}
function explore(s: State, x: number, y: number) {
  const t = getTile(s, x, y)!;
  const clicks = exploration(s, t).left;
  for (let i = 0; i < clicks; i++) expect(reveal(s, t)).toBeNull();
  expect(t.revealed).toBe(true);
  return t;
}

describe("50 × 50 valley", () => {
  it("reaches all 2500 plots exactly once, with no row wrapping", () => {
    const s = newGame(0);
    expect([MAP_MIN, MAP_MAX, s.tiles.length]).toEqual([-25, 24, 2500]);
    expect(s.tiles.filter((t) => t.revealed)).toEqual([
      getTile(s, -1, -1),
      getTile(s, 0, -1),
      getTile(s, -1, 0),
      getTile(s, 0, 0),
    ]);
    for (let i = -25; i <= 24; i++) {
      for (let j = -25; j <= 24; j++) {
        const t = getTile(s, i, j)!;
        if (t.x !== i || t.y !== j) throw Error("Shifted grid");
      }
      for (const edge of [-26, 25]) {
        expect(getTile(s, i, edge)).toBeUndefined();
        expect(getTile(s, edge, i)).toBeUndefined();
      }
    }
    expect(getTile(s, 0.5, 0)).toBeUndefined();
    expect(
      s.tiles.filter((t) => t.building === "village").length,
    ).toBeGreaterThan(7);
  });
  it("exposes all four corners by normal frontier moves, including across water", () => {
    const s = newGame(0);
    s.resources.gold = 1e9;
    s.level = 9;
    for (const x of [MAP_MIN, MAP_MAX])
      for (const y of [MAP_MIN, MAP_MAX]) {
        for (let i = 1; i <= Math.abs(x); i++) explore(s, Math.sign(x) * i, 0);
        for (let j = 1; j <= Math.abs(y); j++) explore(s, x, Math.sign(y) * j);
      }
    expect(parseSave(serialize(s))).toEqual(s);
  });
  it("migrates a previous 13×13 kingdom in arbitrary row order without losing buildings or funds", () => {
    const base = seedValley(0);
    const tiles = base.tiles
      .filter((t) => Math.max(Math.abs(t.x), Math.abs(t.y)) <= 6)
      .reverse();
    for (const t of tiles) t.revealed = Math.abs(t.x) + Math.abs(t.y) <= 3;
    const farm = getTile(base, 1, 1)!;
    farm.building = "farm";
    getTile(base, 0, 1)!.building = "road";
    getTile(base, 0, 4)!.revealed = true;
    const old = {
      version: 1,
      tiles,
      resources: { gold: 364, wood: 98, food: 53 },
      level: 2,
      claimed: ["explore"],
      explored: 1,
      lastSaved: 42,
    };
    const s = parseSave(JSON.stringify(old))!;
    expect(s.version).toBe(2);
    expect(s.tiles).toHaveLength(2500);
    expect(s.explored).toBe(32);
    expect(getTile(s, 1, 1)).toEqual(farm);
    expect(s.resources).toEqual(old.resources);
    expect(getTile(s, 0, 4)!.revealed).toBe(true);
    expect(getTile(s, 0, 1)!.building).toBe("road");
    expect(parseSave(serialize(s))).toEqual(s);
    expect(parseSave(JSON.stringify({ ...old, claimed: ["fake"] }))).toBeNull();
    expect(
      parseSave(JSON.stringify({ ...old, tiles: tiles.slice(1) })),
    ).toBeNull();
  });
});

describe("restoration", () => {
  it("charges per tap, saves work, keeps neighbours closed and gives discovery gold only once", () => {
    let s = classicValley(0);
    for (let i = 1; i <= 3; i++) explore(s, 0, i);
    let village = getTile(s, 0, 4)!;
    const before = s.resources.gold;
    expect(reveal(s, village)).toBeNull();
    expect(s.resources.gold).toBe(before - 100);
    expect(village.revealed).toBe(false);
    expect(village.work).toBe(1);
    expect(s.explored).toBe(7);
    expect(canReveal(s, getTile(s, 0, 5)!)).toBe(true);
    expect(canReveal(s, getTile(s, 0, 6)!)).toBe(false);
    expect(tapSettlement(s, village)).toBeTruthy();
    s = parseSave(serialize(s))!;
    village = getTile(s, 0, 4)!;
    expect(exploration(s, village)).toMatchObject({
      done: 1,
      left: 1,
      remaining: 100,
    });
    s.resources.gold = 99;
    const frozen = serialize(s);
    expect(reveal(s, village)).toBeTruthy();
    expect(serialize(s)).toBe(frozen);
    s.resources.gold = 100;
    expect(reveal(s, village)).toBeNull();
    expect(village.work).toBeUndefined();
    expect(reveal(s, village)).toBeTruthy();
    expect(s.resources.gold).toBe(3000);
    expect(s.explored).toBe(11);
    expect(canReveal(s, getTile(s, 0, 6)!)).toBe(true);
  });
  it("charges for terrain and distance, with separate strength and discount upgrades", () => {
    const s = levelTwo(classicValley(0));
    const river = getTile(s, 5, 0)!;
    expect(river.terrain).toBe("water");
    const land = getTile(s, -1, 4)!;
    expect(exploration(s, river).remaining).toBe(500);
    expect(exploration(s, land).remaining).toBe(300);
    expect(exploration(s, getTile(s, 0, 4)!).remaining).toBe(200);
    expect(exploration(s, getTile(s, -3, -2)!)).toEqual(exploration(s, land));
    expect(revealCost(s, land).gold).toBe(100);
    expect(revealCost(s, river).gold).toBe(200);
    expect(buyImprovement(s, "strength")).toBeTruthy();
    for (let i = 1; i <= 4; i++) explore(s, 0, i);
    expect(reveal(s, land)).toBeNull();
    expect(reveal(s, land)).toBeNull();
    expect(exploration(s, land)).toMatchObject({ done: 2, total: 3, left: 1 });
    s.level = 5;
    s.improvements.strength = 4;
    s.resources.gold = 52000 + 15000;
    const far = getTile(s, 0, 9)!;
    expect(exploration(s, far)).toMatchObject({
      left: 2,
      remaining: 600,
      cost: { gold: 500 },
    });
    expect(buyImprovement(s, "strength")).toBeNull();
    expect(strength(s)).toBe(6);
    expect(exploration(s, far)).toMatchObject({
      left: 1,
      remaining: 600,
      cost: { gold: 600 },
    });
    expect(buyImprovement(s, "discount")).toBeNull();
    expect(s.resources.gold).toBe(0);
    expect(revealCost(s, far).gold).toBe(588);
    expect(exploration(s, land)).toMatchObject({
      done: 2,
      remaining: 98,
      step: 1,
    });
    expect(buyImprovement(s, "purse")).toBeTruthy();
  });
  it("keeps power independent of manor upgrades and caps a river tap at the remainder", () => {
    const s = classicValley();
    for (let x = 1; x <= 4; x++) explore(s, x, 0);
    const river = getTile(s, 5, 0)!;
    expect(reveal(s, river)).toBeNull();
    expect(exploration(s, river)).toMatchObject({
      done: 2,
      left: 2,
      remaining: 300,
    });
    tapHome(s, 40);
    expect(upgrade(s)).toBeNull();
    const before = s.resources.gold;
    expect(strength(s)).toBe(1);
    expect(exploration(s, river)).toMatchObject({
      done: 2,
      left: 2,
      remaining: 300,
    });
    expect(reveal(s, river)).toBeNull();
    expect(s.resources.gold).toBe(before - 200);
    expect(exploration(s, river)).toMatchObject({
      done: 4,
      left: 1,
      remaining: 100,
      step: 1,
    });
    expect(reveal(s, river)).toBeNull();
    expect(s.resources.gold).toBe(before - 300);
    expect(river.revealed).toBe(true);
    expect(build(s, river, "road")).toBeTruthy();
  });
});

describe("GDD milestones and roads", () => {
  it("requires exactly 40 manor taps and makes the first increase free", () => {
    const s = newGame(0);
    expect(build(s, getTile(s, 0, 1)!, "road")).toBeTruthy();
    tapHome(s, 39);
    expect(upgrade(s)).toBeTruthy();
    explore(s, 0, 1);
    expect(upgrade(s)).toBeTruthy();
    tapHome(s, 1);
    const before = { ...s.resources };
    expect(upgrade(s)).toBeNull();
    expect(s.resources).toEqual(before);
    expect(s.level).toBe(2);
    expect(levelGoal(s)!.current).toBe(5);
    expect(LEVEL_PRICES).toHaveLength(248);
    expect(LEVEL_PRICES[247].gold).toBe(80430000000000);
    expect(LEVEL_PRICES.slice(0, 8).map((p) => p.gold)).toEqual([
      0, 900, 1500, 2500, 4000, 9000, 20000, 35000,
    ]);
  });
  it("accepts six improvements instead of 16 plots and still charges 900", () => {
    const s = levelTwo();
    for (let i = 0; i < 6; i++) expect(buyImprovement(s, "purse")).toBeNull();
    expect(s.resources.gold).toBe(4610);
    expect(goalMet(levelGoal(s)!)).toBe(true);
    expect(upgrade(s)).toBeNull();
    expect(s.resources.gold).toBe(3710);
    expect(s.level).toBe(3);
  });
  it("connects the first settlement via three roads and counts its own taps separately", () => {
    const s = levelTwo(classicValley(0));
    for (let y = 1; y <= 4; y++) explore(s, 0, y);
    const v = getTile(s, 0, 4)!;
    expect(tapSettlement(s, v)).toBeTruthy();
    for (const y of [1, 3])
      expect(build(s, getTile(s, 0, y)!, "road")).toBeNull();
    expect(stats(s)).toMatchObject({ income: { gold: 140 }, villages: 0 });
    const old = stats(s).population;
    expect(build(s, getTile(s, 0, 2)!, "road")).toBeNull();
    expect(stats(s)).toMatchObject({
      income: { gold: 140 + 80 },
      population: old + 35,
      villages: 1,
    });
    for (let i = 0; i < 39; i++) expect(tapSettlement(s, v)).toBeNull();
    expect(v.taps).toBe(39);
    expect(s.settlementTaps).toBe(79);
    expect(upgradeVillage(s, v)).toBeTruthy();
    tapSettlement(s, v);
    expect(v.taps).toBe(40);
    expect(s.settlementTaps).toBe(80);
    expect(upgradeVillage(s, v)).toBeNull();
    expect(v.rank).toBe(2);
    expect(v.taps).toBe(0);
    expect(upgradeVillage(s, v)).toBeTruthy();
  });
  it("uses the current strength for each village press, with one gold reward per press and no overflow", () => {
    const { state: s } = playChapter(4, 6);
    const v = getTile(s, 0, 4)!;
    const other = getTile(s, -3, 0)!;
    s.improvements.purse = 0;
    s.improvements.strength = 5;
    s.resources.gold = 500 + 900 + 1500; // Isolate the three rank fees from campaign timing.
    const before = s.resources.gold;
    const taps = s.settlementTaps;
    for (const [rank, total, presses] of [
      [1, 40, 7],
      [2, 50, 9],
      [3, 60, 10],
    ]) {
      expect(villageProgress(s, v)).toEqual({ done: 0, total, left: presses });
      for (let i = 1; i < presses; i++) expect(tapSettlement(s, v)).toBeNull();
      expect(v.taps).toBe(6 * (presses - 1));
      expect(upgradeVillage(s, v)).toBeTruthy();
      expect(tapSettlement(s, v)).toBeNull();
      expect(villageProgress(s, v)).toEqual({ done: total, total, left: 0 });
      expect(upgradeVillage(s, v)).toBeNull();
      expect(v.rank).toBe(rank + 1);
      expect(v.taps).toBe(0);
    }
    expect(s.settlementTaps - taps).toBe(26);
    expect(s.resources.gold - before).toBe(
      7 * 90 + 9 * 100 + 10 * 110 - (500 + 900 + 1500),
    );
    expect(villageProgress(s, other).done).toBe(0);
  });
  it("preserves partial development and applies new strength and guild ranks only to remaining work", () => {
    const { state: original } = playChapter(4, 6);
    original.improvements.strength = 5;
    getTile(original, 0, 4)!.taps = 17;
    const s = parseSave(serialize(original))!;
    const t = getTile(s, 0, 4)!;
    s.resources.gold = 84000 + 3000;
    expect(buyImprovement(s, "guild")).toBe("С уровня 10");
    s.level = 10;
    expect(villageProgress(s, t)).toEqual({ total: 40, done: 17, left: 4 });
    expect(buyImprovement(s, "strength")).toBeNull();
    expect(buyImprovement(s, "guild")).toBeNull();
    expect(villageProgress(s, t)).toEqual({ total: 35, done: 17, left: 3 });
    const start = s.resources.gold;
    expect(tapSettlement(s, t)).toBeNull();
    expect(villageProgress(s, t)).toEqual({ total: 35, done: 24, left: 2 });
    expect(s.resources.gold - start).toBe(120);
    expect(parseSave(serialize(s))).toEqual(s);
    for (let i = 0; i < 3; i++) expect(tapSettlement(s, t)).toBeNull();
    expect(t.taps).toBe(35);
    expect(s.resources.gold - start).toBe(4 * 120);
    expect(s.settlementTaps - original.settlementTaps).toBe(4);
  });
  it("links a road through one house and enforces terrain and research gates", () => {
    const s = levelTwo(classicValley(0));
    for (let y = 1; y <= 3; y++) explore(s, 0, y);
    expect(build(s, getTile(s, 0, 1)!, "house")).toBeNull();
    expect(build(s, getTile(s, 0, 2)!, "road")).toBeNull();
    expect(isConnected(s, getTile(s, 0, 3)!)).toBe(true);
    expect(getTile(s, 0, 1)!.building).toBe("house");
    expect(build(s, getTile(s, 0, 1)!, "road")).toBeTruthy();
    expect(build(s, getTile(s, 0, 1)!, "road", true)).toBeNull();
    expect(isConnected(s, getTile(s, 0, 3)!)).toBe(true);
    expect(build(s, getTile(s, 0, 0)!, "road", true)).toBeTruthy();
    expect(build(s, getTile(s, 0, 3)!, "farm")).toBeTruthy();
    expect(build(s, getTile(s, 0, 3)!, "lumber")).toBeTruthy();
    const before = serialize(s);
    expect(build(s, getTile(s, 0, 0)!, "house")).toBeTruthy();
    expect(reveal(s, getTile(s, 24, 24)!)).toBeTruthy();
    expect(serialize(s)).toBe(before);
  });
  it("surveys terrain from a connected hill without buying the revealed area", () => {
    const s = levelTwo(classicValley(0));
    s.level = 3;
    for (const [x, y] of [
      [-1, 0],
      [-2, 0],
      [-2, 1],
      [-2, 2],
    ])
      explore(s, x, y);
    expect(build(s, getTile(s, -1, 0)!, "tower")).toBeTruthy();
    expect(build(s, getTile(s, -2, 2)!, "tower")).toBeNull();
    expect(scoutedTiles(s).size).toBe(0);
    for (const [x, y] of [
      [-2, 0],
      [-2, 1],
    ])
      expect(build(s, getTile(s, x, y)!, "road")).toBeNull();
    const far = getTile(s, -6, 2)!;
    expect(scoutedTiles(s).has(far)).toBe(true);
    expect(scoutedTiles(s).has(getTile(s, -7, 2)!)).toBe(false);
    expect(far.revealed).toBe(false);
    expect(s.explored).toBe(7);
  });
  it("finishes all eight transitions with ordinary actions, resource ticks and no grants", () => {
    const { state, report } = playChapter(4);
    expect(report.map((x) => x.level)).toEqual([2, 3, 4, 5, 6, 7, 8, 9]);
    expect(report[1].cells).toBe(16);
    expect(report[2].settlements).toBe(4);
    expect(report[3].forests).toBe(25);
    expect(report[4].cells).toBe(80);
    expect(report[4].seconds).toBeLessThan(600);
    expect(report[4].income).toBe(195 + 4 * 80 + 25 + 100);
    expect(report[5].fields).toBe(7);
    expect(stats(state).fields.size).toBe(13);
    expect(report[7].fields).toBe(13);
    expect(report[7].harvest).toBe(15);
    expect(getTile(state, 5, 0)?.building).toBe("bridge");
    expect(levelGoal(state)).toMatchObject({ label: "Поселения", target: 10 });
    expect(LEVEL_PRICES[8]).toEqual({ gold: 62000, food: 480, wood: 120 });
    expect(upgrade(state)).toBeTruthy();
    expect(parseSave(serialize(state))).toEqual(state);
  });
});

describe("income and saving", () => {
  it("only credits completed nine-second ticks and preserves partial cycles across saves", () => {
    const s = newGame(1000);
    expect(advance(s, 8.999).gold).toBe(0);
    const copy = parseSave(serialize(s))!;
    expect(advance(copy, 0.001).gold).toBe(130);
    expect(advance(copy, 18.5).gold).toBe(260);
    expect(copy.tickMs).toBe(500);
    expect(advance(copy, 8.5).gold).toBe(130);
    expect(copy.tickMs).toBe(0);
  });
  it("limits offline income to one hour at one tenth and pays for each period once", () => {
    const s = newGame(1000);
    const result = restore(serialize(s), 1000 + 86400000);
    expect(result.seconds).toBe(OFFLINE_CAP);
    expect(OFFLINE_CAP).toBe(3600);
    expect(result.offline.gold).toBe(5200);
    expect(result.offline.wood).toBe(0);
    expect(result.state.resources.gold).toBe(14200);
    const again = restore(serialize(result.state), 1000 + 86400000);
    expect(again.offline.gold).toBe(0);
    expect(again.state).toEqual(result.state);
    expect(restore(serialize(s), 500).offline.gold).toBe(0);
  });
  it("preserves separate clocks for active and idle time", () => {
    const s = newGame(0);
    advance(s, 8);
    advance(s, 8, true);
    expect(advance(s, 1, true).gold).toBe(13);
    expect(advance(s, 1).gold).toBe(130);
    expect(advance(s, 8, true).gold).toBe(0);
  });
  it("shares fields between nearby farms and applies spoilage before harvest", () => {
    const s = levelTwo(classicValley(0));
    s.level = 6;
    for (const [x, y] of [
      [1, 0],
      [1, 1],
      [0, 1],
      [0, 2],
      [0, 3],
      [1, 2],
    ])
      explore(s, x, y);
    s.resources.gold = 8000;
    expect(build(s, getTile(s, 0, 1)!, "road")).toBeNull();
    expect(build(s, getTile(s, 1, 1)!, "farm")).toBeNull();
    expect(build(s, getTile(s, 0, 2)!, "farm")).toBeNull();
    expect(stats(s).income.food).toBe(3);
    expect([50, 120, 250].map((n) => fieldsForStock(n))).toEqual([3, 6, 13]);
    s.resources.food = 100;
    expect(capacity(s, "wood")).toBe(0);
    advance(s, 9);
    expect(s.resources.food).toBe(98);
    expect(s.resources.wood).toBe(capacity(s, "wood"));
  });
  it("rejects malformed or contradictory saves and tolerates invalid elapsed time", () => {
    const s = classicValley(0);
    const before = serialize(s);
    for (const delay of [-1, NaN, Infinity]) advance(s, delay);
    expect(serialize(s)).toEqual(before);
    for (const raw of [
      "null",
      "{}",
      "bad json",
      JSON.stringify({ ...s, level: 250 }),
      JSON.stringify({ ...s, tiles: [s.tiles[0]] }),
      JSON.stringify({ ...s, resources: { ...s.resources, wood: -1 } }),
      JSON.stringify({
        ...s,
        improvements: { ...s.improvements, strength: 11 },
      }),
      JSON.stringify({ ...s, tickMs: 9000 }),
      JSON.stringify({ ...s, explored: 2 }),
    ]) {
      expect(parseSave(raw)).toBeNull();
      expect(restore(raw).invalid).toBe(true);
    }
    const dup = structuredClone(s);
    dup.tiles[0] = { ...dup.tiles[1] };
    expect(parseSave(JSON.stringify(dup))).toBeNull();
    for (const [x, y, work] of [
      [0, 0, 1],
      [0, 1, 2],
      [-25, 3, 1],
      [0, 4, 0.5],
      [1, 0, -1],
    ]) {
      const bad = structuredClone(s);
      getTile(bad, x, y)!.work = work;
      expect(parseSave(JSON.stringify(bad))).toBeNull();
    }
    expect(parseSave(before)).toEqual(s);
  });
});
