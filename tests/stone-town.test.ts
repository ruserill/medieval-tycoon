import { describe, expect, it } from "vitest";
import { paintCourtyard } from "../src/courtyard";
import { paintIsoTown } from "../src/iso-town";
import bounds from "../src/poses/frames.json";
import { roadInk } from "../src/pixel-terrain";
import { STONE_START, STONE_END } from "../src/stone-town";
import {
  TOWN_WIDTH,
  TOWN_HEIGHT,
  TOWN_GROUND,
  townStage,
} from "../src/town-art";
import { paintTownMotion, TOWN_MOTION_FRAMES } from "../src/town-motion";
import { BANNERS } from "../src/world";

type Context = CanvasRenderingContext2D;
const amber = BANNERS.amber[1];
const offset = (x: number, y: number) =>
  (y + TOWN_GROUND) * TOWN_WIDTH + x + TOWN_WIDTH / 2;
function drawing(paint: (c: Context) => void) {
  const pixels = new Uint32Array(TOWN_WIDTH * TOWN_HEIGHT);
  const c = {
    fillStyle: "",
    fillRect(x: number, y: number, w: number, h: number) {
      if (
        ![x, y, w, h].every(Number.isInteger) ||
        x < -TOWN_WIDTH / 2 ||
        y < -TOWN_GROUND ||
        x + w > TOWN_WIDTH / 2 ||
        y + h > TOWN_HEIGHT - TOWN_GROUND
      )
        throw new Error(`Invalid pixel ${x},${y} (${w}×${h})`);
      const ink = parseInt(c.fillStyle.slice(1), 16);
      for (let j = 0; j < h; j++)
        pixels.fill(ink, offset(x, y + j), offset(x + w, y + j));
    },
  };
  paint(c as Context);
  return pixels;
}

function hash(pixels: Uint32Array) {
  let n = 0;
  for (const pixel of pixels) n = (Math.imul(n, 31) + pixel) | 0;
  return n;
}

describe("limestone gallery and game sprites", () => {
  it("preserves the reviewed sequence from wooden estate to castle, with the full courtyard", () => {
    const expected = [
      -1173582446, 1127376254, -2139846443, -996233633, -167146826, -573592911,
      658276829, 944825683, 1038837898, 1662829976, 2004349939, 1864521191,
      861571657,
    ];
    for (const [i, checksum] of expected.entries()) {
      const n = 11 + i;
      const frame = drawing((c) => {
        paintCourtyard(c, true, n, true, true, 0);
        paintTownMotion(c, true, n, amber, 0, true);
      });
      expect(hash(frame), "castle level " + n).toBe(checksum);
    }
  });

  it("preserves the full village sequence from timber farm to stone houses and a garden", () => {
    const expected = [
      -1040579174, -211267165, 1723391777, -2060989286, -1224954522, -567534706,
      741111849, 205134619, -26787635, -829405929, 883497775, -564578934,
      1288695610,
    ];
    for (const [i, checksum] of expected.entries()) {
      const n = 11 + i;
      const frame = drawing((c) => {
        paintCourtyard(c, false, n, true, true, 0);
        paintTownMotion(c, false, n, amber, 0, true);
      });
      expect(hash(frame), "village level " + n).toBe(checksum);
    }
  });

  it("uses a separate drawing for both buildings on every level, with and without their courtyard", () => {
    const foregrounds = new Set<number>(),
      pairs = new Set<number>();
    for (const capital of [false, true])
      for (let n = STONE_START - 1; n <= STONE_END; n++) {
        expect(townStage(n)).toBe(n);
        const sprite = (c: Context) => paintIsoTown(c, capital, n, amber, true);
        const art = drawing(sprite);
        foregrounds.add(hash(art));
        const complete = drawing((c) => {
          paintCourtyard(c, capital, n);
          sprite(c);
        });
        pairs.add(hash(complete));
        expect(complete[0]).toBe(0);
        expect(complete[offset(0, 0)]).not.toBe(0);
        expect(complete[offset(0, 44)]).not.toBe(0);
      }
    expect(foregrounds.size).toBe(26);
    expect(pairs.size).toBe(26);
    expect(townStage(24)).toBeGreaterThan(STONE_END);
  });

  const ranks = Array.from(
    { length: STONE_END - STONE_START + 1 },
    (_, i) => STONE_START + i,
  );
  it.each(ranks)(
    "level %i loops on the static art and keeps the selected flag",
    (n) => {
      for (const capital of [false, true]) {
        const still = hash(
          drawing((c) => paintIsoTown(c, capital, n, amber, true)),
        );
        const frame = (f: number, colour: string = amber) =>
          drawing((c) => paintTownMotion(c, capital, n, colour, f));
        expect(hash(frame(0))).toBe(still);
        expect(hash(frame(TOWN_MOTION_FRAMES))).toBe(still);
        expect(hash(frame(6))).not.toBe(still);
        if (capital)
          for (const [, colour] of Object.values(BANNERS)) {
            const image = frame(5, colour);
            // Only the flag should be able to reach so high above the walls.
            const top = n === 23 ? -112 : n >= 20 ? -98 : -85;
            expect(
              image
                .subarray(0, offset(0, top))
                .includes(parseInt(colour.slice(1), 16)),
            ).toBe(true);
          }
      }
    },
  );

  it("keeps the complete motion sheets clear of the active reserve sign", () => {
    for (const capital of [false, true])
      for (let n = STONE_START; n <= STONE_END; n++) {
        const first = drawing((c) => paintIsoTown(c, capital, n, amber, true));
        const top = Math.floor(first.findIndex((v) => v !== 0) / TOWN_WIDTH);
        // scene.protectBuilding uses six-pixel bands. A live reserve sits
        // 22 px above the first band and extends 17 px below its centre.
        const signBottom = Math.floor(top / 6) * 6 - 22 + 17;
        // The exporter trims to the union of all 24 poses with a 1px gutter.
        for (const name of capital ? Object.keys(BANNERS) : ["village"]) {
          const key = (name + "-" + n) as keyof typeof bounds;
          expect(bounds[key].y + 1 - signBottom, key).toBeGreaterThanOrEqual(3);
        }
      }
  });

  it("leaves all street openings clear through the paving and the new enclosure", () => {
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
    for (const capital of [true, false])
      for (const n of [12, 17, 21, 23])
        for (const mask of [0, 1, 2, 4, 8, 16, 32, 64, 128, 255]) {
          const image = drawing((c) =>
            paintCourtyard(c, capital, n, true, false, mask),
          );
          for (const [bit, [cx, cy]] of gates.entries()) {
            const center =
              image[offset(cx - Number(cx > 0), cy - Number(cy > 0))];
            expect(center === parseInt(roadInk(0).slice(1), 16)).toBe(
              Boolean(mask & (1 << bit)),
            );
            if (mask !== 255) continue;
            for (let x = cx - 10; x < cx + 10; x++) {
              const y =
                Math.round(Math.sign(cy) * (48 - Math.abs(x + 0.5) / 2)) -
                Number(cy > 0);
              const edge = Math.abs(
                (Math.sign(cx) * (x + 0.5 - cx)) / 2 -
                  Math.sign(cy) * (y + 0.5 - cy),
              );
              if (edge <= 9.5)
                expect(image[offset(x, y)]).toBe(
                  parseInt(roadInk(edge).slice(1), 16),
                );
            }
          }
        }
  });
});
