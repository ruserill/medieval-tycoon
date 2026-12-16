import { describe, it, expect } from "vitest";
import { paintIsoTown } from "../src/iso-town";
import { courtyardRoads } from "../src/pixel-terrain";
import { newGame, getTile, townMidpoint, type Tile } from "../src/world";
import { demolish } from "../src/demolition";
import { build } from "../src/game";

describe("courtyard fence openings", () => {
  it("counts exactly the eight approach edges clockwise, including on a rotated anchor", () => {
    const s = newGame(0, 7);
    const checks = [
      { town: getTile(s, 0, 0)!, base: [-1, -1] },
      { town: getTile(s, 0, 4)!, base: [0, 4] },
    ];
    for (const {
      town,
      base: [x, y],
    } of checks) {
      const midpoint = townMidpoint(s, town);
      expect(midpoint).toEqual({ x: x + 0.5, y: y + 0.5 });
      const near = (dx: number, dy: number) => getTile(s, x + dx, y + dy)!;
      for (const k of [near(0, 0), near(1, 0), near(0, 1), near(1, 1)])
        k.revealed = true;
      const sides = [
        [0, -1],
        [1, -1],
        [2, 0],
        [2, 1],
        [1, 2],
        [0, 2],
        [-1, 1],
        [-1, 0],
      ];
      const gates = () => courtyardRoads(s, midpoint);
      expect(gates()).toBe(0);
      for (const [i, [dx, dy]] of sides.entries()) {
        const n: Tile = near(dx, dy);
        n.building = "road";
        expect(gates()).toBe(0);
        n.revealed = true;
        const bit = 1 << i;
        expect(gates()).toBe(bit);
        n.building = "bridge";
        n.bridgeAxis = i % 4 < 2 ? "x" : "y";
        expect(gates()).toBe(0);
        n.bridgeAxis = n.bridgeAxis === "x" ? "y" : "x";
        expect(gates()).toBe(bit);
        delete n.bridgeAxis;
        n.building = "garden";
        expect(gates()).toBe(0);
        delete n.building;
      }
      for (const [dx, dy] of sides) near(dx, dy).building = "road";
      expect(gates()).toBe(255);
      for (const [dx, dy] of sides) delete near(dx, dy).building;
    }
  });

  it("opens and closes the same edge as a road is built and demolished", () => {
    const s = newGame(0, 7);
    s.level = 9;
    const t = getTile(s, 0, 1)!;
    t.revealed = true;
    const mid = townMidpoint(s, getTile(s, 0, 0)!);
    expect(build(s, t, "road")).toBeNull();
    expect(courtyardRoads(s, mid)).toBe(1 << 4);
    expect(demolish(s, t)).toBeNull();
    expect(courtyardRoads(s, mid)).toBe(0);
    expect(courtyardRoads(s, t)).toBe(0);
  });
});

describe("early settlement silhouettes", () => {
  // Keep the main roof and walls. Exclude the flag, bell tower, garden,
  // campfire, gate and both fences, and discard all the colours.
  function outline(capital: boolean, level: number) {
    const pixels = new Set<number>();
    const canvas = {
      fillRect(x: number, y: number, width: number, height: number) {
        for (let j = Math.max(y, -70); j < Math.min(y + height, -4); j++) {
          for (let i = Math.max(x, -59); i < Math.min(x + width, 0); i++) {
            pixels.add(j * 204 + i);
          }
        }
      },
    } as CanvasRenderingContext2D;
    paintIsoTown(canvas, capital, level, "#a03727", true);
    return pixels;
  }
  it("keeps the great hall visibly larger than the cottage at all eleven levels", () => {
    for (let level = 1; level <= 11; level++) {
      const cottage = outline(false, level);
      const hall = outline(true, level);
      expect(cottage.size, "missing cottage at level " + level).toBeGreaterThan(
        0,
      );
      expect(
        hall.size,
        "unrecognizable hall at level " + level,
      ).toBeGreaterThan(1.35 * cottage.size);
    }
  });
});
