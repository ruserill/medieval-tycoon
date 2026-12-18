import { unzlibSync } from "fflate";
import { describe, expect, it } from "vitest";
import { bridgeTexture, roadSurface } from "../src/paving/art";
import { gateInk, pavedGates, stoneFloor } from "../src/paving/gates";
import frames from "../src/paving/atlas/KM01.json";
import spans from "../src/paving/atlas/KM01.png?inline";
import limestone from "../src/paving/atlas/limestone-01.png?inline";
import ends from "../src/paving/atlas/limestone-01-dirt.png?inline";
import { courtyardRoads, roadInk } from "../src/pixel-terrain";
import { directions, getTile, newGame, townMidpoint } from "../src/world";

// These three reviewed PNGs contain unfiltered 8-bit RGBA rows and one
// IDAT chunk. Read the actual art, including alpha, without a DOM renderer.
function atlas(url: string, width: number, height: number) {
  const bytes = Uint8Array.from(atob(url.split(",")[1]), (c) => c.charCodeAt(0));
  const png = new DataView(bytes.buffer);
  expect([png.getUint32(16), png.getUint32(20), bytes[24], bytes[25]]).toEqual([
    width,
    height,
    8,
    6,
  ]);
  let i = 8;
  while (png.getUint32(i + 4) !== 0x49444154) i += png.getUint32(i) + 12;
  const raw = unzlibSync(bytes.subarray(i + 8, i + 8 + png.getUint32(i)));
  const stride = 4 * width + 1;
  expect(raw.length).toBe(stride * height);
  expect(raw.every((v, k) => k % stride !== 0 || !v)).toBe(true);
  const rgba = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
  return (x: number, y: number) =>
    x < 0 || y < 0 || x >= width || y >= height ? 0 : rgba.getUint32(y * stride + 1 + x * 4);
}

const surface = atlas(limestone, 400, 232);
const tip = atlas(ends, 400, 58);
const span = atlas(spans, 306, 164);
const road = (mask: number, x: number, y: number) =>
  x < 0 || y < 0 || x >= 100 || y >= 58
    ? 0
    : surface((mask % 4) * 100 + x, (mask >> 2) * 58 + y);
const colour = (rgba: number) => "#" + (rgba >>> 8).toString(16).padStart(6, "0");

describe("Д01 limestone", () => {
  it("uses only the connected dirt ends, including mixed building approaches", () => {
    const s = newGame(0, 7);
    const t = getTile(s, 2, 2)!;
    Object.assign(t, { building: "road", revealed: true, paved: true });
    const adjacent = directions.map(([dx, dy]) => getTile(s, 2 + dx, 2 + dy)!);
    for (let mask = 0; mask < 16; mask++) {
      for (let dirt = 0; dirt < 16; dirt++) {
        adjacent.forEach((n, i) => {
          n.building = "road";
          n.revealed = true;
          n.paved = dirt & (1 << i) ? undefined : true;
        });
        expect(roadSurface(s, t, mask)).toEqual({ mask, dirt: dirt & mask });
      }
    }
    delete t.paved;
    adjacent[1].paved = true;
    expect(roadSurface(s, t, 3)).toBeUndefined();
    t.building = "house";
    expect(roadSurface(s, t, 3)).toEqual({ mask: 3, dirt: 1 });
    adjacent[1].revealed = false;
    expect(roadSurface(s, t, 3)).toBeUndefined();
  });

  it("joins all road masks in both directions with identical shoulders", () => {
    for (const [i, [a, b]] of directions.entries()) {
      const dx = (a - b) * 48,
        dy = (a + b) * 24;
      const front = 1 << i,
        back = 1 << (i ^ 1);
      const common = [];
      for (let y = 0; y < 58; y++)
        for (let x = 0; x < 100; x++) {
          if (!road(front, x, y) || !road(back, x - dx, y - dy)) continue;
          common.push([x, y]);
          const offset = Math.abs(y - 25.5 - ((a ? 1 : -1) * (x - 49.5)) / 2);
          expect(colour(tip(i * 100 + x, y) || road(front, x, y))).toBe(roadInk(offset));
        }
      expect(common).toHaveLength(38);
      for (let m = 0; m < 16; m++)
        for (let n = 0; n < 16; n++) {
          if (!(m & front) || !(n & back)) continue;
          expect(common.every(([x, y]) => road(m, x, y) === road(n, x - dx, y - dy))).toBe(
            true,
          );
        }
    }
  });

  it("matches all eight stone thresholds and preserves older dirt yards", () => {
    const s = newGame(0, 7);
    const mid = townMidpoint(s, getTile(s, 0, 0)!);
    for (const t of s.tiles) t.revealed = true;
    const offsets = [
      [-1, -3],
      [1, -3],
      [3, -1],
      [3, 1],
      [1, 3],
      [-1, 3],
      [-3, 1],
      [-3, -1],
    ];
    for (const [i, [a, b]] of offsets.entries()) {
      const t = getTile(s, mid.x + a / 2, mid.y + b / 2)!;
      t.building = "road";
      t.paved = true;
      const bit = 1 << i;
      expect(pavedGates(s, mid, courtyardRoads(s, mid)) & bit).toBe(bit);
      expect(pavedGates(s, mid, 255 ^ bit) & bit).toBe(0);
      delete t.paved;
      expect(pavedGates(s, mid, 255) & bit).toBe(0);
      const axis = Math.abs(a) === 3 ? 3 : 12;
      let count = 0;
      for (let y = -48; y < 48; y++)
        for (let x = -96; x < 96; x++) {
          const ax = Math.abs(x + 0.5) / 2,
            ay = Math.abs(y + 0.5);
          const inset = 48 - ax - ay;
          if (inset < 0) continue;
          const pixel = road(axis, x + 50 - (a - b) * 24, y + 26 - (a + b) * 12);
          if (!pixel) continue;
          const d = (Math.abs(Math.abs(ax - ay) - 24) - 9.5) * Math.SQRT2;
          expect(gateInk(i, x, y, inset, d)).toBe(colour(pixel));
          count++;
        }
      expect(count).toBe(19);
    }
    expect(stoneFloor(true, 16)).toBe(false);
    expect(stoneFloor(true, 17)).toBe(true);
    expect(stoneFloor(false, 23)).toBe(false);
  });
});

describe("КМ01 stone arch", () => {
  for (const axis of ["x", "y"] as const) {
    it(`keeps the approved ${axis} silhouette, walkable deck and bank supports`, () => {
      const t = { bridgeAxis: axis, paved: true };
      expect(bridgeTexture({ bridgeAxis: axis }, "rail")).toBe(`bridge-${axis}-rail`);
      expect(bridgeTexture(t)).toBe(`paved-bridge-${axis}`);
      const full = frames[`${axis}/KM01`];
      const deck = frames[`${axis}/KM01-deck`],
        rail = frames[`${axis}/KM01-rail`];
      for (const frame of [full, deck, rail]) {
        expect([frame.width, frame.height, ...frame.pivot]).toEqual([100, 80, 50, 40]);
      }
      const sign = axis === "x" ? 1 : -1;
      let lane = 0,
        shadows = 0;
      for (let y = 0; y < 80; y++)
        for (let x = 0; x < 100; x++) {
          const near = span(rail.x + x, rail.y + y),
            far = span(deck.x + x, deck.y + y);
          const alpha = far & 255;
          const dx = (x - 49.5) * sign;
          const u = y - 39.5 + dx / 2,
            v = y - 39.5 - dx / 2;
          if (span(full.x + x, full.y + y) !== (near || far))
            throw Error("Misaligned bridge layers");
          if (alpha && alpha < 255) {
            expect(Math.max(Math.abs(u), Math.abs(v))).toBeLessThanOrEqual(24);
            shadows++;
          }
          // The deck is two pixels above ground. Both edges still meet the bank.
          if (Math.abs(v + 2) <= 9.5 && Math.abs(u + 2) <= 25) {
            if (alpha !== 255) throw Error("Deck hole");
            lane++;
          }
          if (Math.abs(v) > 9.5 || Math.abs(Math.abs(u) - 24) >= 3 || alpha === 255) continue;
          const side = Math.sign(u);
          const bit = axis === "x" ? (side > 0 ? 2 : 1) : side > 0 ? 8 : 4;
          for (let m = 0; m < 16; m++)
            if (m & bit) expect(road(m, x - side * sign * 48, y - 14 - side * 24)).not.toBe(0);
        }
      expect(lane).toBe(950);
      expect(shadows).toBeGreaterThan(0);
    });
  }
});
