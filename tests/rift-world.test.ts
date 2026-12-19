import { describe, expect, it } from "vitest";
import {
  addChunk, applyTownLots, chunkId, getTile, newGame, plotWork, reclaimGround,
  riftPlot, seedValley, townLots,
} from "../src/game.ts";
import { biomeTexture } from "../src/biome-art.ts";
import { demoFor } from "../src/demo.ts";
import { newJournal } from "../src/find-data.ts";
import { generateTile, riftRoll } from "../src/realms.ts";
import { tileIndex } from "../src/regions.ts";
import { parseSave, restore, serialize } from "../src/save.ts";
import { realmStats } from "../src/ui.ts";

describe("natural rifts", () => {
  it("uses the sum of distances, restricts large rifts and preserves reserved ground", () => {
    const bad: number[][] = [];
    for (let x = -65; x <= 65; ++x) {
      for (let y = -65 + Math.abs(x); y <= 65 - Math.abs(x); ++y) {
        const d = Math.abs(x) + Math.abs(y);
        const kind = riftRoll(0, x, y);
        if (kind && (d < 46 || kind === "largeRift")) bad.push([x, y]);
      }
    }
    expect(bad).toEqual([]);
    const first = generateTile(2, 0, -46);
    expect(first.soil).toBe("smallRift");
    expect(plotWork(first)).toBe(145);
    expect(generateTile(0, -65, 21).soil).toBe("largeRift");
    // All these rolls succeed. Hills, mountains, sea, lake, river, woodland,
    // a reserved zone, swamp, shoreline and gold still keep their own tile.
    for (const [x, y] of [[-80, 69], [-76, -6], [-76, -35], [-65, 19], [-36, -18],
                          [-76, 4], [-44, -48], [-32, -58], [-31, 22], [14, -54]]) {
      expect(riftRoll(0, x, y)).toBeDefined();
      expect(generateTile(0, x, y, 5)).toEqual(generateTile(0, x, y, 4));
    }
    // The new shoreline moves some protected sites and opens former water.
    for (const [x, y] of [[-80, 69], [-76, -6], [-31, 22], [-44, -91], [-36, -18],
                          [-76, 4], [-44, -48], [-32, -58], [85, -83], [14, -54]]) {
      expect(riftRoll(0, x, y)).toBeDefined();
      expect(riftPlot(generateTile(0, x, y))).toBe(false);
    }
  });

  it("hides both sizes under fog and selects each approved variant by coordinate", () => {
    for (const [kind, coords] of [
      ["smallRift", [[-36, 12], [-32, -19], [-31, 19]]],
      ["largeRift", [[-40, -27], [-52, -25], [-5, -73]]],
    ] as const) {
      for (const [variant, [x, y]] of coords.entries()) {
        const t = generateTile(0, x, y);
        expect(t.soil).toBe(kind);
        expect(biomeTexture(t)).toBeUndefined();
        expect(biomeTexture({ ...t, revealed: true })).toBe("land-" + kind + "-" + variant);
        expect(riftPlot(generateTile(0, x, y, 4))).toBe(false);
      }
    }
  });
});

describe("rift save upgrades", () => {
  it("keeps a road, paid survey work, find, improved land and a hidden village on v4 terrain", () => {
    const s = seedValley(0, 0, 4);
    expect(applyTownLots(s, townLots(newGame(0, 0)))).toBe(true);
    s.finds = newJournal();
    s.level = 9;
    addChunk(s, chunkId(-38, 32));
    expect(applyTownLots(s, [[tileIndex(-65, 25), 1, 1]])).toBe(true);
    Object.assign(getTile(s, -60, 29)!, { revealed: true, building: "road" });
    getTile(s, -60, 32)!.work = 3;
    getTile(s, -59, 32)!.revealed = true;
    getTile(s, -57, 29)!.find = "chest";
    Object.assign(getTile(s, -72, 27)!, { revealed: true, soil: "cleared", biome: "meadow" });
    s.explored = s.tiles.filter((t) => t.revealed).length;

    const old = serialize(s);
    const migrated = parseSave(old)!;
    expect(migrated.geography).toBe(5);
    expect(restore(old, 0).needsBackup).toBe(true);
    const updated = serialize(migrated);
    const copy = parseSave(updated)!;
    expect(restore(updated, 0).needsBackup).toBe(false);
    for (const state of [migrated, copy]) {
      expect(state.explored).toBe(s.explored);
      for (const [x, y] of [[-60, 29], [-60, 32], [-57, 29], [-72, 27],
                            [-65, 25], [-64, 25], [-65, 26], [-64, 26]]) {
        expect(getTile(state, x, y)).toEqual(getTile(s, x, y));
      }
      expect(getTile(state, -54, 32)?.soil).toBe("largeRift");
    }
    const raw = JSON.parse(updated);
    const first = raw.preRiftLand[0];
    for (const preRiftLand of [[first, first], [tileIndex(0, 0)], [-1], "invalid"]) {
      expect(parseSave(JSON.stringify({ ...raw, preRiftLand }))).toBeNull();
    }
  });

  it("round-trips both paid fills through sparse and dense saves", () => {
    const { state: s, sites } = demoFor("rifts")!;
    expect(realmStats(s)).not.toContain("Засыпано разломов");
    for (const site of sites) {
      const t = getTile(s, site.x, site.y)!;
      expect(riftPlot(t)).toBe(true);
      expect(reclaimGround(s, t)).toBeNull();
    }
    expect(s.resources.gold).toBe(100000);
    expect(s.clay).toBe(0);
    const sparse = serialize(s);
    expect(parseSave(sparse.replace("filledRift", "cleared"))).toBeNull();
    for (const t of s.tiles) t.revealed = true;
    s.explored = s.tiles.length;
    const dense = serialize(s);
    expect(JSON.parse(dense).palette).toBeDefined();
    for (const raw of [sparse, dense]) {
      const copy = parseSave(raw)!;
      expect(realmStats(copy)).toMatch(/Засыпано разломов[^\d]{1,60}2/);
      for (const site of sites) {
        const t = getTile(copy, site.x, site.y)!;
        expect(t).toMatchObject({ soil: "filledRift", biome: "meadow", revealed: true });
        expect(reclaimGround(copy, t)).toBeTruthy();
      }
      expect(copy.resources.gold).toBe(100000);
      expect(copy.clay).toBe(0);
    }
  });
});
