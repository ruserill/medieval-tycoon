import { describe, it, expect } from "vitest";
import { countryTextures } from "../src/countryside-art.ts";
import { type Ctx } from "../src/drawing.ts";
import { MILL_AXLE, MILL_SAIL_SIZE } from "../src/windmill-art.ts";
import { makeRuins, RUIN_CENTER } from "../src/ruins.ts";
import { DECORATIONS, LANDMARKS } from "../src/world.ts";

type Painter = (c: Ctx) => void;

// Record the exact logical pixel grid without starting Phaser or depending
// on a browser canvas. A partial pixel would introduce a filtered edge.
function pixels(width: number, height: number, paint: Painter) {
  const grid = Array<string>(width * height).fill("");
  let x = 0,
    y = 0;
  const stack: number[][] = [];
  const ctx = {
    fillStyle: "",
    translate(u: number, v: number) {
      x += u;
      y += v;
    },
    save() {
      stack.push([x, y]);
    },
    restore() {
      [x, y] = stack.pop()!;
    },
    fillRect(u: number, v: number, w: number, h: number) {
      const left = x + u,
        top = y + v;
      if (![left, top, w, h].every(Number.isInteger))
        throw Error("Fractional pixel");
      if (left < 1 || top < 1 || left + w >= width || top + h >= height)
        throw Error("Clipped sprite");
      for (let row = top; row < top + h; row++)
        grid.fill(this.fillStyle, row * width + left, row * width + left + w);
    },
  };
  paint(ctx as unknown as Ctx);
  return grid;
}

const sprites = new Map<string, string[]>();
countryTextures((key, w, h, paint) => {
  if (w === 112 || key === "mill-sails") sprites.set(key, pixels(w, h, paint));
});

describe("chapter one building art", () => {
  it("uses opaque pixels and a shared single-tile footprint for the map and build menu", () => {
    for (const key of [
      "house",
      "farm",
      "lumber",
      "mine",
      "vein",
      "tower",
      "tower-scout",
      ...DECORATIONS,
      ...LANDMARKS,
      ...LANDMARKS.map((name) => "ruined-" + name),
    ]) {
      const picture = sprites.get(key)!;
      expect(picture, key).toHaveLength(112 * 119);
      const palette = new Set(picture);
      palette.delete("");
      expect(palette.size, key).toBeGreaterThan(5);
      for (const colour of palette)
        expect(colour, key).toMatch(/^#[a-f0-9]{6}$/i);
      // Pixels in front of the centre must stay inside the 96 × 48 plot.
      const overflow = picture.some(
        (tone, i) =>
          tone &&
          i >= 98 * 112 &&
          Math.abs((i % 112) + 0.5 - 56) +
            2 * (Math.floor(i / 112) + 0.5 - 98) >
            48,
      );
      expect(overflow, key).toBe(false);
    }
  });

  it("aligns the animated sails exactly with the stationary mill preview", () => {
    const full = sprites.get("mill-base")!.slice();
    const rotor = sprites.get("mill-sails")!;
    expect(rotor).toHaveLength(MILL_SAIL_SIZE ** 2);
    const x = 56 + MILL_AXLE.x - MILL_SAIL_SIZE / 2;
    const y = 98 + MILL_AXLE.y - MILL_SAIL_SIZE / 2;
    rotor.forEach((tone, i) => {
      if (tone)
        full[
          (y + Math.floor(i / MILL_SAIL_SIZE)) * 112 + x + (i % MILL_SAIL_SIZE)
        ] = tone;
    });
    expect(full).toEqual(sprites.get("windmill"));
  });

  it("retains the high ridge from the clouded gold deposit to the working mine", () => {
    let fog: string[] = [];
    makeRuins((key, w, h, paint) => {
      if (key === "ruin-vein-0-detail") fog = pixels(w, h, paint);
    });
    const ore = sprites.get("vein")!;
    const mine = sprites.get("mine")!;
    // The top 12 pixels of the seam stay above the timber lintel.
    const outline = (frame: string[], w: number, y: number) =>
      frame.slice((y - 40) * w, (y - 28) * w);
    const seam = outline(ore, 112, 98);
    expect(seam.some(Boolean)).toBe(true);
    expect(outline(mine, 112, 98)).toEqual(seam);
    const exposed = seam.filter((_, i) => i % 112 >= 6 && i % 112 < 106);
    expect(outline(fog, 100, RUIN_CENTER).map(Boolean)).toEqual(
      exposed.map(Boolean),
    );
    expect(ore).not.toEqual(mine);
  });
});
