import { describe, expect, it } from "vitest";
import { classicValley, getTile, type RuinSight, type Tile } from "../src/game";
import { drawTerrainDetails, paintLandTextures } from "../src/pixel-terrain";
import type { Ctx } from "../src/drawing";

describe("isometric terrain edges", () => {
  it.each([-1, 1])(
    "ends a cut face at the next visible diamond (side %i)",
    (side) => {
      const s = classicValley(0);
      const top = getTile(s, 10, 10)!;
      const left = getTile(s, 10, 11)!;
      const right = getTile(s, 11, 10)!;
      const front = getTile(s, 11, 11)!;
      const near = side === 1 ? right : left;
      for (const t of [top, left, right, front]) {
        t.revealed = true;
        t.terrain = "grass";
        delete t.building;
      }
      const ruins = new Map<Tile, RuinSight>();
      // Capture the same texture choices that the terrain pass sends to Phaser.
      const texture = () => {
        const keys: string[] = [];
        const image = { setOrigin: () => image, setDisplaySize: () => image };
        const scene = {
          cameras: { main: { zoom: 0.5 } },
          add: {
            image: (_x: number, _y: number, key: string) => {
              keys.push(key);
              return image;
            },
          },
        } as unknown as Parameters<typeof drawTerrainDetails>[0];
        const world = { add: () => {} } as unknown as Parameters<
          typeof drawTerrainDetails
        >[1];
        drawTerrainDetails(scene, world, s, [top], ruins);
        return keys.find((k) => k.startsWith(k.split("-")[0] + "-" + side));
      };
      near.revealed = false;
      expect(texture()).toBe(`turf-${side}-trim`);
      front.terrain = "water";
      expect(texture()).toBe(`turf-${side}-trim`);
      top.terrain = "water";
      expect(texture()).toBe(`falls-${side}-trim`);
      front.revealed = false;
      expect(texture()).toBe(`falls-${side}`);
      ruins.set(front, 1);
      expect(texture()).toBe(`falls-${side}-trim`);
      top.terrain = "grass";
      expect(texture()).toBe(`turf-${side}`);
      front.revealed = near.revealed = true;
      near.terrain = "water";
      expect(texture()).not.toContain("-trim");
      // A bend exposes the vertical bank all the way down to water.
      (side === 1 ? left : right).terrain = "water";
      expect(texture()).toMatch(/^bank-/);
      expect(texture()).not.toContain("-trim");
      // The deck masks its own entrance, leaving the rest of the bank intact.
      top.building = "road";
      near.building = "bridge";
      near.bridgeAxis = side === 1 ? "x" : "y";
      expect(texture()).toBe(`bank-${side}`);
      top.terrain = "water";
      top.building = "bridge";
      top.bridgeAxis = near.bridgeAxis;
      near.terrain = "grass";
      near.building = "road";
      delete near.bridgeAxis;
      expect(texture()).toBe(`shore-${side}`);
      top.terrain = "grass";
      near.terrain = "water";
      front.terrain = "grass";
      expect(texture()).toContain("-trim");
    },
  );

  it("crops the actual painted pixels to both projected tips, including foam and reeds", () => {
    const trimmed: string[] = [];
    paintLandTextures((key, w, h, paint) => {
      if (!/^(bank|falls|shore|turf)-/.test(key)) return;
      const pixels = new Uint8Array(w * h);
      let side = 1;
      const rect =
        (value: number) =>
        (x: number, y: number, width: number, height: number) => {
          for (let i = 0; i < width; i++)
            for (let j = 0; j < height; j++) {
              const u = side > 0 ? x + i : -(x + i) - 1;
              pixels[(26 + y + j) * w + 50 + u] = value;
            }
        };
      paint({
        translate: () => {},
        scale: (dir: number) => {
          side = dir;
        },
        fillRect: rect(1),
        clearRect: rect(0),
      } as unknown as Ctx);
      const isTrimmed = key.endsWith("-trim");
      if (isTrimmed) trimmed.push(key);
      const overlaps = (dx: number, dy: number) =>
        pixels.some(
          (v, i) =>
            v &&
            Math.abs((i % w) + 0.5 - 50 - dx) +
              2 * Math.abs(Math.floor(i / w) + 0.5 - 26 - dy) <=
              48,
        );
      expect(overlaps(side * 48, -24), key).toBe(false);
      expect(overlaps(0, 48), key).toBe(
        !isTrimmed && !key.startsWith("shore-"),
      );
      expect(pixels.some(Boolean)).toBe(true);
    });
    expect(trimmed).toHaveLength(8);
  });
});
