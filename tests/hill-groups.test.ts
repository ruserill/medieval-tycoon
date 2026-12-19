import { describe, expect, it } from "vitest";
import {
  addChunk,
  applyTownLots,
  townLots,
  chunkId,
  getTile,
  lostSite,
  newGame,
  seedValley,
  type Tile,
} from "../src/world.ts";
import { CURRENT_GEOGRAPHY, generateTile } from "../src/realms.ts";
import { parseSave, serialize } from "../src/save.ts";
import { hillGroups } from "../src/hill-groups.ts";
import { HOME_CHUNK, tileIndex } from "../src/regions.ts";
import { landmarkRoll } from "../src/frontier.ts";

const axes = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
];
function count(map: Map<string, number>, t: Tile) {
  const name = t.terrain + "-" + t.biome;
  map.set(name, (map.get(name) ?? 0) + 1);
}

describe("sites for four neighbouring stone quarries", () => {
  const seeds = [...Array.from({ length: 128 }, (_, i) => i), 0xffffffff, 0x80000000];
  it.each([0, 26, 52, 78, 104])("keeps a free centre and all four road approaches in batch %i", (start) => {
    const missing: number[] = [];
    for (const seed of seeds.slice(start, start + 26)) {
      const s = newGame(0, seed);
      const full = s.tiles.some((t) => {
        if (
          t.terrain !== "grass" ||
          t.biome !== "meadow" ||
          t.building ||
          t.partOf !== undefined
        )
          return false;
        return (
          axes.every(([dx, dy]) => {
            const rock = getTile(s, t.x + dx, t.y + dy);
            const approach = getTile(s, t.x + 2 * dx, t.y + 2 * dy);
            return (
              rock?.terrain === "hill" &&
              !rock.building &&
              rock.partOf === undefined &&
              approach &&
              (approach.terrain === "grass" || approach.terrain === "forest")
            );
          }) && !lostSite(s, t)
        );
      });
      if (!full) missing.push(seed);
    }
    expect(missing).toEqual([]);
  }, 15000);
  it("only relocates four sides in the home chart and leaves distant hills alone", () => {
    const read = (x: number, y: number): Tile => {
      const hill = x % 6 === 0 && y % 6 === 0;
      return { x, y, terrain: hill ? "hill" : "grass", biome: hill ? "downs" : "meadow", revealed: false };
    };
    const plan = (id: number) => hillGroups(6, id, read, () => false, "starter");
    const changes = plan(HOME_CHUNK);
    const added = [...changes.values()].filter((t) => t.terrain === "hill").length;
    expect(added).toBeGreaterThan(0);
    expect(added).toBeLessThanOrEqual(4);
    expect(changes.size).toBe(added * 2);
    const rock = (x: number, y: number) =>
      (changes.get(tileIndex(x, y)) ?? read(x, y)).terrain === "hill";
    const centres: number[][] = [];
    for (let x = -23; x < 23; x++) for (let y = -23; y < 23; y++) {
      if (!axes.every(([dx, dy]) => rock(x + dx, y + dy))) continue;
      centres.push([x, y]);
      for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++)
        expect(rock(x + i, y + j)).toBe(Math.abs(i) + Math.abs(j) === 1);
    }
    expect(centres).toHaveLength(1);
    expect(plan(chunkId(-44, 60)).size).toBe(0);
  });

  it("trades ordinary hills inside each chart, protecting ore, mountains, waterways, landmarks and the first 15 rings", () => {
    for (const seed of [0, 2, 7, 128, 0xffffffff]) {
      const next = seedValley(0, seed, 3);
      const old = seedValley(0, seed, 2);
      for (const [x, y] of [
        [74, 74],
        [-31, 18],
        [150, 180],
        [-41, 46],
        [228, 90],
      ]) {
        addChunk(next, chunkId(x, y));
        addChunk(old, chunkId(x, y));
      }
      const oldCounts = new Map<number, Map<string, number>>();
      const newCounts = new Map<number, Map<string, number>>();
      for (const [i, t] of next.tiles.entries()) {
        const original = old.tiles[i];
        if (t.terrain === original.terrain && t.biome === original.biome)
          continue;
        const id = chunkId(t.x, t.y);
        if (!newCounts.has(id)) {
          newCounts.set(id, new Map());
          oldCounts.set(id, new Map());
        }
        count(oldCounts.get(id)!, original);
        count(newCounts.get(id)!, t);
        expect(Math.abs(t.x) + Math.abs(t.y)).toBeGreaterThan(15);
        expect(landmarkRoll(t.x, t.y)).toBeUndefined();
        expect([t.biome, original.biome].sort().join("/")).toMatch(
          /^downs\/(grove|meadow)$/,
        );
      }
      expect(newCounts.size).toBeGreaterThan(0);
      expect(newCounts).toEqual(oldCounts);
      const sample = next.tiles.find(
        (t, i) => t.terrain === "hill" && old.tiles[i].terrain !== "hill",
      )!;
      const { x, y } = sample;
      // Neither exploration nor rolling another campaign can change this roll.
      sample.terrain = "grass";
      generateTile(seed ^ 901, x, y);
      expect(generateTile(seed, x, y, 3).terrain).toBe("hill");
    }
  });
  it("keeps sparse version 2 saves exact and round trips the new placements", () => {
    for (const version of [2, 3, 4, 5, 6] as const) {
      const s = seedValley(0, 35, version);
      expect(applyTownLots(s, townLots(newGame(0, 35)))).toBe(true);
      s.explored = 4;
      addChunk(s, chunkId(30, -29));
      const saved = serialize(s);
      const copy = parseSave(saved)!;
      expect(copy.geography).toBe(version === 4 ? 5 : version);
      expect(copy.tiles.map((t) => t.terrain)).toEqual(
        s.tiles.map((t) => t.terrain),
      );
      expect(
        parseSave(JSON.stringify({ ...JSON.parse(saved), geography: CURRENT_GEOGRAPHY + 1 })),
      ).toBeNull();
    }
  });
});
