import { describe, expect, it } from "vitest";
import type { Ctx } from "../src/drawing";
import { paintIsoTown } from "../src/iso-town";
import { TOWN_GROUND, TOWN_HEIGHT, TOWN_WIDTH } from "../src/town-art";
import {
  paintTownMotion,
  TOWN_MOTION_FRAMES,
  TOWN_MOTION_MS,
} from "../src/town-motion";
import { BANNERS } from "../src/world";

const centre = TOWN_WIDTH / 2;
const amber = BANNERS.amber[1];

// The settlement brush uses only integer opaque fills. A small offscreen
// raster lets these tests check the art without launching Phaser or a DOM.
function image(draw: (c: Ctx) => void) {
  const pixels = new Uint32Array(TOWN_WIDTH * TOWN_HEIGHT);
  const c = {
    fillStyle: "",
    fillRect(u: number, v: number, w: number, h: number) {
      const x = u + centre,
        y = v + TOWN_GROUND;
      if (
        x <= 0 ||
        y <= 0 ||
        x + w >= TOWN_WIDTH ||
        y + h >= TOWN_HEIGHT ||
        !Number.isInteger(x) ||
        !Number.isInteger(y)
      )
        throw Error(`Invalid town pixel at ${x}, ${y}`);
      const ink = parseInt(c.fillStyle.slice(1), 16) + 1;
      for (let j = 0; j < h; j++) {
        const start = (y + j) * TOWN_WIDTH + x;
        pixels.fill(ink, start, start + w);
      }
    },
  };
  draw(c as Ctx);
  return pixels;
}

function frame(
  capital: boolean,
  level: number,
  f: number,
  colour: string = amber,
) {
  return image((c) => paintTownMotion(c, capital, level, colour, f));
}

function patch(
  pixels: Uint32Array,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  const rows = [];
  for (let j = 0; j < h; j++) {
    const start = (TOWN_GROUND + y + j) * TOWN_WIDTH + centre + x;
    rows.push(pixels.subarray(start, start + w).join(","));
  }
  return rows.join("/");
}

describe("settlement motion", () => {
  it("preserves the approved pose and loops every 3 s at every playable rank", () => {
    expect(TOWN_MOTION_FRAMES * TOWN_MOTION_MS).toBe(3000);
    for (const capital of [true, false])
      for (let n = 1; n <= 11; n++) {
        const expected = image((c) => paintIsoTown(c, capital, n, amber, true));
        const first = frame(capital, n, 0);
        expect(first.every((v, i) => v === expected[i])).toBe(true);
        const last = frame(capital, n, TOWN_MOTION_FRAMES);
        expect(last.every((v, i) => v === first[i])).toBe(true);
        const seen = new Set<number>();
        const count = n === 1 || n === 11 ? TOWN_MOTION_FRAMES : 3;
        for (let i = 0; i < count; i++) {
          const raster = frame(capital, n, i);
          let id = 0;
          for (const v of raster) id = (Math.imul(id, 31) + v) | 0;
          seen.add(id);
        }
        expect(seen.size).toBe(count);
      }
  });

  it("does not grow extra flags or move the hearth's base with the fire", () => {
    const first = frame(true, 11, 0);
    const rests = patch(first, -40, -101, 32, 28);
    let folds = false;
    for (const [, colour] of Object.values(BANNERS)) {
      const sample = frame(true, 11, 4, colour);
      const cloth = patch(sample, -40, -101, 32, 28);
      expect(cloth.split(/[,/]/)).toContain(
        String(parseInt(colour.slice(1), 16) + 1),
      );
      if (colour === amber) folds = cloth !== rests;
      expect(patch(sample, 0, 0, 24, 5)).toBe(patch(first, 0, 0, 24, 5));
      expect(patch(sample, -20, -16, 10, 7)).toBe(
        patch(first, -20, -16, 10, 7),
      );
    }
    expect(folds).toBe(true);
  });

  it("only rings a built belfry and keeps the pig's hooves in its own yard", () => {
    const early = frame(true, 6, 0),
      later = frame(true, 7, 0);
    expect(patch(frame(true, 6, 8), 29, -79, 22, 34)).toBe(
      patch(early, 29, -79, 22, 34),
    );
    expect(patch(frame(true, 7, 8), 29, -79, 22, 34)).not.toBe(
      patch(later, 29, -79, 22, 34),
    );
    const empty = frame(false, 4, 0),
      pig = frame(false, 5, 0);
    expect(patch(frame(false, 4, 4), -50, 0, 30, 22)).toBe(
      patch(empty, -50, 0, 30, 22),
    );
    expect(patch(frame(false, 5, 4), -50, 0, 30, 16)).not.toBe(
      patch(pig, -50, 0, 30, 16),
    );
    expect(patch(frame(false, 5, 4), -32, 14, 9, 7)).toBe(
      patch(pig, -32, 14, 9, 7),
    );
  });
});
