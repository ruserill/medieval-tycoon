import { describe, expect, it } from "vitest";
import {
  CHUNKS,
  addChunk,
  distance,
  dryMillSite,
  getTile,
  isTownCentre,
  lostSite,
  newGame,
  reveal,
  townCells,
  townMidpoint,
} from "../src/game.ts";
import { parseSave, serialize } from "../src/save.ts";

describe("placement on new campaigns", () => {
  it("uses the actual middle of a courtyard even when the footprint is flipped", () => {
    // The old layout placed two courtyards only three steps apart here.
    for (const seed of [3, 39, 42, 46, 54, 72]) {
      const s = newGame(0, seed);
      s.resources.gold = 10_000_000;
      const targets = s.tiles
        .filter((t) => distance(t) <= 10)
        .sort((a, b) => distance(a) - distance(b));
      for (const t of targets)
        while (!t.revealed) expect(reveal(s, t)).toBeNull();
      const towns = s.tiles.filter(isTownCentre);
      expect(towns.length).toBeGreaterThan(3);
      for (const [i, t] of towns.entries()) {
        const a = townMidpoint(s, t);
        expect(townCells(s, t)).toHaveLength(4);
        for (const other of towns.slice(i + 1)) {
          const b = townMidpoint(s, other);
          expect(
            Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)),
          ).toBeGreaterThanOrEqual(4);
        }
      }
      expect(serialize(parseSave(serialize(s))!)).toBe(serialize(s));
    }
  });

  it("counts diagonal water and bridges at nine, and permits ten", () => {
    const s = newGame(0, 3);
    const t = getTile(s, 2, -4)!;
    for (const n of s.tiles) n.terrain = "grass";
    t.biome = "meadow";
    const water = getTile(s, 11, 5)!;
    getTile(s, 12, 6)!.terrain = "water";
    expect(lostSite(s, t)).toBe("windmill");
    water.terrain = "water";
    expect(lostSite(s, t)).toBeUndefined();
    water.building = "bridge";
    expect(lostSite(s, t)).toBeUndefined();
  });

  it("looks beyond loaded charts without loading them or rerolling visible mills", () => {
    const s = newGame(0, 7);
    const markers = s.tiles.map((t) => lostSite(s, t));
    const edge = s.tiles.filter(
      (t) => Math.abs(t.x) > 16 || Math.abs(t.y) > 16,
    );
    const before = edge.map((t) => dryMillSite(s, t));
    expect(markers).toContain("windmill");
    expect(s.tiles).toHaveLength(2500);
    expect(lostSite(s, getTile(s, 2, -4)!)).toBeUndefined();
    const restored = parseSave(serialize(s))!;
    expect(restored.tiles.map((t) => lostSite(restored, t))).toEqual(markers);
    for (const { id } of CHUNKS) addChunk(s, id);
    expect(edge.map((t) => dryMillSite(s, t))).toEqual(before);
    const mills = s.tiles.filter((t) => lostSite(s, t) === "windmill");
    expect(mills.length).toBeGreaterThan(0);
    for (const mill of mills) {
      for (let x = mill.x - 9; x <= mill.x + 9; x++)
        for (let y = mill.y - 9; y <= mill.y + 9; y++)
          if (getTile(s, x, y)?.terrain === "water")
            throw Error(
              `Windmill at ${mill.x},${mill.y} too close to ${x},${y}`,
            );
    }
  });
});
