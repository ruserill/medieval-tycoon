import { describe, expect, it } from "vitest";
import { classicValley, getTile, type RuinSight, type Tile } from "../src/game";
import { drawTerrainDetails, paintLandTextures } from "../src/pixel-terrain";
import type { Ctx } from "../src/drawing";

// Record the actual texture keys and world coordinates sent to Phaser.
function facesAt(
  s: ReturnType<typeof classicValley>,
  tiles: Tile[],
  ruins: ReadonlyMap<Tile, RuinSight>,
  top: Tile,
  side: number,
) {
  const keys: string[] = [];
  const image = { setOrigin: () => image, setDisplaySize: () => image };
  const scene = {
    cameras: { main: { zoom: 0.55 } },
    add: {
      image: (x: number, y: number, key: string) => {
        if (
          x === (top.x - top.y) * 48 &&
          y === (top.x + top.y) * 24 &&
          key.startsWith(key.split("-")[0] + "-" + side)
        )
          keys.push(key);
        return image;
      },
    },
  } as unknown as Parameters<typeof drawTerrainDetails>[0];
  const world = { add: () => {} } as unknown as Parameters<
    typeof drawTerrainDetails
  >[1];
  drawTerrainDetails(scene, world, s, tiles, ruins);
  return keys;
}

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
      const texture = () => facesAt(s, [top], ruins, top, side)[0];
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
      // The visible diagonal always masks the tip of a tall cut face.
      expect(texture()).toBe(`turf-${side}-trim`);
      front.terrain = "grass";
      expect(texture()).toBe(`turf-${side}-trim`);
      ruins.delete(front);
      expect(texture()).toBe(`turf-${side}`);
      front.terrain = "water";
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

  it.each([-1, 1])(
    "joins a restored river to visible previews on either end of side %i",
    (side) => {
      const s = classicValley(0);
      // Pick a site that grows reeds when both surfaces are restored.
      const top = getTile(s, 10 - side, 10)!;
      const front = getTile(s, top.x + 1, top.y + 1)!;
      const near =
        side === 1
          ? getTile(s, front.x, top.y)!
          : getTile(s, top.x, front.y)!;
      const ruins = new Map<Tile, RuinSight>();
      const faces = (tiles = [top, near]) => facesAt(s, tiles, ruins, top, side);
      delete top.building;
      delete near.building;
      top.revealed = false;
      top.terrain = "grass";
      near.revealed = front.revealed = true;
      near.terrain = "water";
      front.terrain = "grass";

      expect(faces()).toEqual([]);
      ruins.set(top, 1);
      expect(faces()).toEqual([`bank-${side}-trim`]);
      // A 2×2 preview contributes just its hub to the render list. The
      // edge of a missing quarter is still anchored to that quarter.
      top.building = "village";
      expect(faces([near])).toEqual([`bank-${side}-trim`]);
      front.revealed = false;
      expect(faces([near])).toEqual([`bank-${side}`]);
      front.terrain = "water";
      front.revealed = true;
      expect(faces([near])).toEqual([`bank-${side}`]);
      delete top.building;
      top.terrain = "water";
      expect(faces()).toEqual([]);
      near.terrain = "grass";
      expect(faces()).toEqual([`shore-${side}`]);

      top.revealed = true;
      near.revealed = false;
      near.terrain = "water";
      ruins.clear();
      // No river information crosses the fog boundary.
      expect(faces()).toEqual([`falls-${side}-trim`]);
      near.terrain = "grass";
      expect(faces()).toEqual([`falls-${side}-trim`]);
      ruins.set(near, "tower");
      expect(faces()).toEqual([`shore-${side}`]);
      near.terrain = "water";
      expect(faces()).toEqual([]);
      top.terrain = "grass";
      expect(faces()).toEqual([`bank-${side}`]);
      top.revealed = false;
      ruins.set(top, 2);
      expect(faces()).toEqual([]);
      top.revealed = near.revealed = true;
      ruins.clear();
      expect(faces()).toEqual([`bank-${side}-reeds`]);
    },
  );

  it.each([-1, 1])(
    "keeps both corners of a river between priced plots continuous (side %i)",
    (side) => {
      const s = classicValley(0);
      const at = (x: number, y: number) =>
        side === 1
          ? getTile(s, 10 + x, 10 + y)!
          : getTile(s, 10 + y, 10 + x)!;
      // The two price tags flank one open river cell. A tree stands on
      // the opposite bank. Mirror the whole junction, including its tips.
      const upper = at(-1, -1), lower = at(1, 1);
      const dry = at(-1, 0), upstream = at(0, -1);
      const river = at(0, 0), downstream = at(0, 1), tree = at(1, 0);
      const tiles = [upper, dry, upstream, river, downstream, tree, lower];
      for (const t of [...tiles, at(2, 1)]) {
        t.revealed = true;
        t.terrain = "grass";
        delete t.building;
      }
      upstream.terrain = river.terrain = downstream.terrain = "water";
      tree.terrain = "forest";
      downstream.revealed = dry.revealed = false;
      const ruins = new Map<Tile, RuinSight>([[dry, 1], [downstream, 1]]);
      const edge = (t: Tile, dir: number) => facesAt(s, tiles, ruins, t, dir);

      // Both collinear pieces meet at the upper tip. A waterfall across
      // the priced river would paint a cyan wedge along its lower edge.
      expect(edge(upper, side)).toEqual([`bank-${side}`]);
      expect(edge(dry, side)).toEqual([`bank-${side}`]);
      expect(edge(river, -side)).toEqual([]);
      expect(edge(river, side)).toEqual([`shore-${side}`]);
      expect(edge(tree, -side)).toEqual([]);

      // A visible sixth diamond can continue the tree's ground, turn
      // the river or disappear into fog. Only fog warrants a tall wall.
      lower.revealed = false;
      ruins.set(lower, 1);
      expect(edge(tree, -side)).toEqual([]);
      lower.terrain = "water";
      expect(edge(tree, -side)).toEqual([`bank-${-side}-trim`]);
      ruins.delete(lower);
      expect(edge(tree, -side)).toEqual([`turf-${-side}-trim`]);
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
      if (key.startsWith("bank-") && !isTrimmed) {
        // The soil band must reach both end columns of every segment.
        for (let x = 0; x < 48; x++) {
          const u = 50 + (side > 0 ? x : -x - 1);
          const v = 26 + 23 - Math.floor(x / 2) + 4;
          expect(pixels[v * w + u], key).toBe(1);
        }
      }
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
