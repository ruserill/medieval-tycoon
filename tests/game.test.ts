import { describe, it, expect } from "vitest";
import {
  advance,
  activeQuest,
  build,
  capacity,
  claimQuest,
  getTile,
  isConnected,
  newGame,
  OFFLINE_CAP,
  parseSave,
  restore,
  reveal,
  stats,
  upgrade,
} from "../src/game";

describe("a new kingdom", () => {
  it("can finish the entire first chapter through normal actions and rewards", () => {
    const s = newGame(1000);
    for (const [x, y] of [
      [0, 4],
      [1, 3],
      [-1, 3],
    ])
      expect(reveal(s, getTile(s, x, y)!)).toBeNull();
    expect(claimQuest(s)).toBe(true);
    for (const x of [-1, -2])
      expect(build(s, getTile(s, x, 0)!, "road")).toBeNull();
    expect(stats(s).villages).toBe(1);
    expect(claimQuest(s)).toBe(true);
    expect(build(s, getTile(s, 1, 1)!, "farm")).toBeNull();
    expect(claimQuest(s)).toBe(true);
    expect(build(s, getTile(s, -1, 1)!, "lumber")).toBeNull();
    expect(claimQuest(s)).toBe(true);
    expect(upgrade(s)).toBeNull();
    expect(s.level).toBe(2);
    expect(claimQuest(s)).toBe(true);
    for (const [x, y] of [
      [1, 0],
      [-1, 2],
      [1, 2],
    ])
      expect(build(s, getTile(s, x, y)!, "house")).toBeNull();
    expect(stats(s).population).toBeGreaterThanOrEqual(50);
    expect(claimQuest(s)).toBe(true);
    expect(activeQuest(s)).toBeUndefined();
    const resources = { ...s.resources };
    expect(claimQuest(s)).toBe(false);
    expect(s.resources).toEqual(resources);
  });

  it("only produces from buildings connected by continuous roads", () => {
    const s = newGame();
    const t = getTile(s, 3, 0)!;
    t.terrain = "grass";
    expect(build(s, t, "farm")).toBeNull();
    expect(isConnected(s, t)).toBe(false);
    expect(stats(s).income.food).toBeCloseTo(0.15);
    expect(build(s, getTile(s, 2, 0)!, "road")).toBeNull();
    expect(isConnected(s, t)).toBe(false);
    expect(build(s, getTile(s, 1, 0)!, "road")).toBeNull();
    expect(isConnected(s, t)).toBe(true);
    expect(stats(s).income.food).toBeCloseTo(0.75);
  });

  it("does not use houses as through roads", () => {
    const s = newGame();
    expect(build(s, getTile(s, 1, 0)!, "house")).toBeNull();
    expect(build(s, getTile(s, 2, 0)!, "road")).toBeNull();
    expect(isConnected(s, getTile(s, 3, 0)!)).toBe(false);
  });

  it("rejects invalid construction, distant exploration, and overspending without mutation", () => {
    const s = newGame();
    const before = JSON.stringify(s);
    expect(build(s, getTile(s, 0, 0)!, "house")).not.toBeNull();
    expect(build(s, getTile(s, 1, 1)!, "lumber")).not.toBeNull();
    expect(reveal(s, getTile(s, -6, -6)!)).not.toBeNull();
    expect(upgrade(s)).not.toBeNull();
    expect(JSON.stringify(s)).toBe(before);
    s.resources = { gold: 0, wood: 0, food: 0 };
    expect(build(s, getTile(s, 1, 1)!, "farm")).not.toBeNull();
    expect(s.resources).toEqual({ gold: 0, wood: 0, food: 0 });
    advance(s, 600);
    expect(s.resources.gold).toBeGreaterThan(0);
  });
});

describe("time and persistence", () => {
  it("grants full offline income and does not double-claim after saving", () => {
    const s = newGame(1000);
    const first = restore(JSON.stringify(s), 61_000);
    expect(first.seconds).toBe(60);
    expect(first.offline.gold).toBeCloseTo(84);
    expect(first.offline.wood).toBeCloseTo(12);
    expect(first.offline.food).toBeCloseTo(9);
    const second = restore(JSON.stringify(first.state), 61_000);
    expect(second.offline.gold).toBe(0);
    expect(second.state.resources).toEqual(first.state.resources);
  });

  it("caps absence at eight hours and never overfills storage", () => {
    const s = newGame(1000);
    const result = restore(JSON.stringify(s), 1000 + 24 * 3600 * 1000);
    expect(result.seconds).toBe(OFFLINE_CAP);
    expect(result.state.resources.gold).toBe(capacity(s));
    expect(result.state.resources.wood).toBe(capacity(s));
    expect(result.state.resources.food).toBeCloseTo(45 + OFFLINE_CAP * 0.15);
  });

  it("handles clock rollback, invalid elapsed times, and malformed saves", () => {
    const s = newGame(10_000);
    expect(restore(JSON.stringify(s), 1000).offline.gold).toBe(0);
    const before = { ...s.resources };
    advance(s, -100);
    advance(s, NaN);
    advance(s, Infinity);
    expect(s.resources).toEqual(before);
    for (const raw of [
      "null",
      "{}",
      "bad json",
      JSON.stringify({ ...s, level: 99 }),
      JSON.stringify({ ...s, resources: { ...s.resources, wood: -2 } }),
      JSON.stringify({ ...s, tiles: [s.tiles[0]] }),
      JSON.stringify({ ...s, claimed: ["not-a-quest"] }),
    ]) {
      expect(parseSave(raw)).toBeNull();
      expect(restore(raw).invalid).toBe(true);
    }
    expect(parseSave(JSON.stringify(s))).toEqual(s);
    s.tiles[0] = { ...s.tiles[1] };
    expect(parseSave(JSON.stringify(s))).toBeNull();
  });
});
