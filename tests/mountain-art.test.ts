import { describe, it, expect } from "vitest";
import {
  mountainTexture,
  mountainVariant,
  quarryTexture,
} from "../src/biome-art.ts";
import { hasRuinDetail, makeRuins, ruinTexture } from "../src/ruins.ts";
import { type Tile } from "../src/world.ts";

describe("mountain silhouettes", () => {
  it("uses the same ridge before and after opening on both terrain formats", () => {
    const keys = new Set<string>();
    makeRuins((name) => {
      keys.add(name);
    });
    for (let x = -2; x <= 2; x++) {
      const t: Tile = { x, y: -x, terrain: "mountain", revealed: false };
      const key = ruinTexture(t);
      const n = mountainVariant(t);
      expect(key).toBe("ruin-mountain-" + n);
      expect(mountainTexture(t)).toBe(n ? "mountain-" + n : "mountain");
      expect(ruinTexture({ ...t, terrain: "hill", biome: "mountain" })).toBe(
        key,
      );
      expect(hasRuinDetail(t)).toBe(true);
      for (const suffix of ["", "-base", "-detail"])
        expect(keys.has(key + suffix)).toBe(true);
    }
  });

  it("keeps all three ridges distinct in a row or column on the screen", () => {
    for (const dy of [1, -1]) {
      const keys = [0, 1, 2].map((n) =>
        mountainTexture({ x: -17 + n, y: 15 + dy * n }),
      );
      expect(new Set(keys)).toEqual(
        new Set(["mountain", "mountain-1", "mountain-2"]),
      );
    }
  });

  it("chooses a matching excavation for each ridge, including legacy mountain tiles", () => {
    const keys = new Set<string>();
    for (const x of [-1, 0, 1]) {
      const t: Tile = {
        x,
        y: -x,
        terrain: "mountain",
        revealed: true,
        building: "quarry",
      };
      const key = quarryTexture(t);
      expect(key).toBe(
        mountainTexture(t).replace("mountain", "mountain-quarry"),
      );
      expect(quarryTexture({ ...t, terrain: "hill", biome: "mountain" })).toBe(
        key,
      );
      expect(quarryTexture({ ...t, terrain: "hill" })).toBe("quarry");
      keys.add(key);
    }
    expect(keys.size).toBe(3);
  });

  it("keeps ordinary hills, cleared land and villages independent of the ridge", () => {
    const t: Tile = { x: 2, y: -1, terrain: "hill", revealed: false };
    expect(ruinTexture(t)).toMatch(/^ruin-hill-/);
    expect(ruinTexture({ ...t, terrain: "grass", biome: "mountain" })).toMatch(
      /^ruin-grass-/,
    );
    expect(ruinTexture({ ...t, building: "village", biome: "mountain" })).toBe(
      "ruin-village-0",
    );
  });
});
