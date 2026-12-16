import { describe, expect, it } from "vitest";
import type { Ctx } from "../src/drawing.ts";
import { outfitCount, PRIEST_OUTFIT } from "../src/traffic.ts";
import {
  PERSON_WIDTH,
  PERSON_HEIGHT,
  PERSON_GROUND,
  WALK_FRAMES,
  paintPerson,
  personFrame,
} from "../src/people-art.ts";
import {
  CART_WIDTH,
  CART_HEIGHT,
  CART_GROUND,
  paintCart,
  cartFrame,
} from "../src/cart-art.ts";
import {
  SKY_WIDTH,
  SKY_HEIGHT,
  fireworkDuration,
  paintFireworks,
} from "../src/festival.ts";

// Quantized, bounded paints catch an unknown palette swatch, an invalid
// grid or accidental drawing into another character's animation frame.
function frame(w: number, h: number, ground: number, draw: (c: Ctx) => void) {
  let x = ground ? w / 2 : 0,
    y = ground;
  const stack: number[][] = [];
  const picture = Array<string>(w * h).fill("");
  const c = {
    fillStyle: "",
    globalAlpha: 1,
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
    clearRect() {
      picture.fill("");
    },
    fillRect(u: number, v: number, width: number, height: number) {
      const l = x + u,
        t = y + v;
      if (!/^#[\da-f]{6}([\da-f]{2})?$/i.test(this.fillStyle))
        throw Error("Unknown colour " + this.fillStyle);
      if (!(this.globalAlpha > 0 && this.globalAlpha <= 1))
        throw Error("Invalid alpha");
      if (
        ![l, t, width, height].every(Number.isInteger) ||
        l < 1 ||
        t < 1 ||
        l + width >= w ||
        t + height >= h
      )
        throw Error("Clipped frame at " + [l, t, width, height].join(","));
      for (let j = t; j < t + height; j++)
        picture.fill(this.fillStyle, j * w + l, j * w + l + width);
    },
  };
  draw(c as unknown as Ctx);
  return picture;
}

describe("valley travellers", () => {
  it("keeps all costume frames distinct and one foot on the road", () => {
    const ids = new Set<string>(),
      art = new Set<string>();
    expect(PRIEST_OUTFIT).toBe(outfitCount);
    for (let outfit = 0; outfit <= PRIEST_OUTFIT; outfit++)
      for (const view of [1, 3])
        for (let f = 0; f < WALK_FRAMES; f++) {
          const pixels = frame(
            PERSON_WIDTH,
            PERSON_HEIGHT,
            PERSON_GROUND,
            (c) => paintPerson(c, outfit, view, f),
          );
          const boots = pixels.slice(
            (PERSON_GROUND - 1) * PERSON_WIDTH,
            PERSON_GROUND * PERSON_WIDTH,
          );
          expect(boots.some((t) => t.length === 7)).toBe(true);
          ids.add(personFrame(outfit, view, f));
          art.add(pixels.join("|"));
        }
    expect(ids.size).toBe(80);
    expect(art.size).toBe(ids.size);
  });
  it("fits each porter and both cargo states inside all five turn views", () => {
    const ids = new Set<string>();
    for (const cargo of ["food", "gold", "wood"] as const)
      for (let view = 0; view < 5; view++)
        for (let f = 0; f < WALK_FRAMES; f++) {
          const samples = [true, false].map((loaded) => {
            ids.add(cartFrame(cargo, loaded, view, f));
            return frame(CART_WIDTH, CART_HEIGHT, CART_GROUND, (c) =>
              paintCart(c, cargo, loaded, view, f),
            ).join("|");
          });
          expect(samples[0]).not.toBe(samples[1]);
        }
    expect(ids.size).toBe(240);
  });
});

describe("level fireworks", () => {
  it("launches, blossoms and fades entirely over both settlement sizes", () => {
    for (const capital of [false, true])
      for (const wide of [false, true]) {
        const count = (ms: number) =>
          frame(SKY_WIDTH, SKY_HEIGHT, 0, (c) =>
            paintFireworks(c, ms, capital, wide, "azure"),
          ).filter(Boolean).length;
        const duration = fireworkDuration(capital);
        expect(count(0)).toBeGreaterThan(0);
        expect(count(850)).toBeGreaterThan(count(120));
        for (let t = 0; t < duration; t += 67)
          expect(count(t)).toBeGreaterThan(0);
        expect(count(duration)).toBe(0);
      }
  });
});
