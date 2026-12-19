import { describe, expect, it } from "vitest";
import { addChunk, chunkId, getTile, newGame } from "../src/game.ts";
import { generateTile } from "../src/realms.ts";
import { WORLD_CELLS, WORLD_RADIUS as R, WORLD_SIZE as W } from "../src/regions.ts";
import { parseSave, serialize } from "../src/save.ts";
import { previousValley } from "./previous-valley.ts";

describe("inland lakes and open bays", () => {
  it("classifies all connected open water by its link to the world edge, even across sectors", () => {
    // Walk the final playable tiles rather than the generator's internal mask.
    // Rivers with two banks separate a lake from the ocean.
    const basins = new Map<number, string>();
    for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) {
      const { biome } = generateTile(6, x, y);
      if (biome === "sea" || biome === "lake") basins.set((y + R) * W + x + R, biome);
    }
    const counts = { sea: 0, lake: 0 };
    for (const [first, kind] of basins) {
      let edge = false;
      const queue = [first];
      basins.delete(first);
      const visit = (n: number) => {
        if (!basins.has(n)) return;
        if (basins.get(n) !== kind) throw new Error("Lake inside sea at " + [n % W - R, Math.floor(n / W) - R]);
        basins.delete(n);
        queue.push(n);
      };
      for (const n of queue) {
        const col = n % W;
        if (!col || col === W - 1 || n < W || n >= WORLD_CELLS - W) edge = true;
        if (col > 0) visit(n - 1);
        if (col < W - 1) visit(n + 1);
        visit(n - W);
        visit(n + W);
      }
      const expected = edge ? "sea" : "lake";
      expect(kind).toBe(expected);
      counts[expected] += queue.length;
    }
    expect(counts).toEqual({ sea: 71721, lake: 4638 });
  });

  it("preserves the small home pond, its river outlet, diagonal contacts and both landings", () => {
    for (let y = -9; y <= -5; y++) for (let x = 7; x <= 11; x++) {
      const inside = (x - 9) ** 2 + (y + 7) ** 2 <= 4;
      expect(generateTile(6, x, y).biome === "lake").toBe(inside);
    }
    expect(generateTile(6, 7, -6).biome).toBe("river");
    expect(generateTile(6, 49, -155).biome).toBe("lake");
    expect(generateTile(6, 50, -156).biome).toBe("sea");
    for (const [x, y] of [[-2, 20], [5, 20], [-24, 16], [-25, 41], [42, 93]]) {
      expect(generateTile(6, x, y)).toMatchObject({ terrain: "water", biome: "sea" });
    }
    expect(generateTile(6, -2, 21).biome).toBe("island");
    expect(generateTile(6, 6, 20).biome).toBe("island");
  });

  it("regenerates unopened sectors from the saved version even after another campaign", () => {
    const old = previousValley(100, 6);
    const fresh = newGame(100, 6);
    expect(getTile(old, -24, 16)?.biome).toBe("lake");
    expect(getTile(fresh, -24, 16)?.biome).toBe("sea");
    expect(generateTile(6, -28, 16, 3).biome).toBe("lake");
    newGame(100, 21);
    for (const [s, kind] of [[old, "lake"], [fresh, "meadow"], [old, "lake"]] as const) {
      const loaded = parseSave(serialize(s))!;
      expect(loaded.geography).toBe(s.geography);
      expect(getTile(loaded, -28, 16)).toBeUndefined();
      addChunk(loaded, chunkId(-28, 16));
      expect(getTile(loaded, -28, 16)?.biome).toBe(kind);
    }
  });

  it.each([
    { work: 1, find: "wreck-boat" },
    { revealed: true, fish: "medium", boat: true },
    { revealed: true, building: "shipyard" },
  ])("retains the original v5 water and its contents with %j", (values) => {
    const world = previousValley(100, 6);
    world.level = 16;
    getTile(world, -23, 16)!.revealed = true;
    world.explored++;
    const old = getTile(world, -24, 16)!;
    expect(old.biome).toBe("lake");
    if ("revealed" in values) world.explored++;
    Object.assign(old, values);
    const restored = parseSave(serialize(world))!;
    expect(restored.geography).toBe(5);
    expect(getTile(restored, -24, 16)).toEqual(old);
    const again = parseSave(serialize(restored))!;
    expect(getTile(again, -24, 16)).toEqual(old);
  });
});
