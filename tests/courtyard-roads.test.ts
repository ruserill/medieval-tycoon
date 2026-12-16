import { describe, expect, it } from "vitest";
import { paintCourtyard } from "../src/courtyard";
import { roadInk } from "../src/pixel-terrain";

// Exercise the actual ground painter without Phaser's browser canvas.
function courtyard(capital: boolean, level: number, roads: number) {
  const pixels: string[] = [];
  const c = {
    fillStyle: "",
    fillRect(x: number, y: number, w: number, h: number) {
      for (let j = y; j < y + h; j++) {
        const i = (j + 60) * 204 + x + 102;
        for (let k = 0; k < w; k++) pixels[i + k] = this.fillStyle;
      }
    },
  };
  paintCourtyard(
    c as CanvasRenderingContext2D,
    capital,
    level,
    level <= 11,
    false,
    roads,
  );
  return (x: number, y: number) => pixels[(y + 60) * 204 + x + 102];
}

// Each gate meets the centreline of an outside street, in clockwise order.
const gates = [
  [24, -36],
  [72, -12],
  [72, 12],
  [24, 36],
  [-24, 36],
  [-72, 12],
  [-72, -12],
  [-24, -36],
];

describe("roads and courtyard soil", () => {
  it("uses the street surface all the way to the edge of every active entrance", () => {
    for (const capital of [true, false]) {
      for (const level of [1, 3, 6, 8, 9, 11, 12]) {
        for (const roads of [0, 1, 2, 4, 8, 16, 32, 64, 128, 255]) {
          const pixel = courtyard(capital, level, roads);
          for (const [bit, [cx, cy]] of gates.entries()) {
            const x = cx - (cx > 0 ? 1 : 0),
              y = cy - (cy > 0 ? 1 : 0);
            expect(
              pixel(x, y) === roadInk(0),
              String([capital, level, roads, bit]),
            ).toBe(Boolean(roads & (1 << bit)));
          }
        }
      }
    }
  });

  it("matches the full 19-unit road width and both shoulders without a second outline inside the courtyard", () => {
    for (const capital of [true, false]) {
      const pixel = courtyard(capital, 3, 255);
      for (const [cx, cy] of gates) {
        for (let x = cx - 10; x < cx + 10; x++) {
          const y =
            Math.round(Math.sign(cy) * (48 - Math.abs(x + 0.5) / 2)) -
            (cy > 0 ? 1 : 0);
          const offset = Math.abs(
            ((x + 0.5 - cx) / 2) * Math.sign(cx) -
              (y + 0.5 - cy) * Math.sign(cy),
          );
          if (offset <= 9.5) expect(pixel(x, y)).toBe(roadInk(offset));
        }
      }
      const centre = [];
      for (let y = -36; y < 36; y++)
        for (let x = -72; x < 72; x++) {
          if (Math.abs(x) + 2 * Math.abs(y) < 70) centre.push(pixel(x, y));
        }
      expect(centre).not.toContain(roadInk(9));
    }
  });
});
