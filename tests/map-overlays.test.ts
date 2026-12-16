import { describe, expect, it } from "vitest";
import type { Ctx } from "../src/drawing";
import { landLabels, type LandLabel } from "../src/land-labels";
import { mistFrame, paintMist } from "../src/mist";
import { getTile, newGame, COSTS, townCells } from "../src/game";
import { buildRoad, roadChoices } from "../src/roads";

function render(x: number, y: number, cols: number, rows: number) {
  const frame = mistFrame(x, y, cols, rows);
  const data = new Uint32Array(frame.width * frame.height);
  paintMist(
    {
      createImageData: () => ({ data: new Uint8ClampedArray(data.buffer) }),
      putImageData() {},
    } as unknown as Ctx,
    frame,
  );
  return { ...frame, data };
}

describe("mist projection", () => {
  it.each([
    [-25, -25, 10, 10],
    [-230, -230, 5, 5],
    [215, 215, 10, 10],
  ])(
    "agrees across all four blocks at %i,%i including narrow outer strips",
    (x, y, cols, rows) => {
      const next = x === 215 ? 6 : 10;
      const full = render(x, y, cols + next, rows + next);
      const union = new Uint32Array(full.data.length);
      let overlaps = 0,
        conflicts = 0;
      for (const [u, v] of [
        [x, cols],
        [x + cols, next],
      ]) {
        for (const [a, b] of [
          [y, rows],
          [y + rows, next],
        ]) {
          const tile = render(u, a, v, b);
          const sx = (tile.left - full.left) / 2,
            sy = (tile.top - full.top) / 2;
          for (let j = 0; j < tile.height; j++)
            for (let i = 0; i < tile.width; i++) {
              const colour = tile.data[j * tile.width + i];
              if (!colour) continue;
              const dst = (sy + j) * full.width + sx + i;
              if (union[dst]) {
                overlaps++;
                if (union[dst] !== colour) conflicts++;
              }
              union[dst] = colour;
            }
        }
      }
      expect(overlaps).toBeGreaterThan(0);
      expect(conflicts).toBe(0);
      expect(union.every((v, i) => v === full.data[i])).toBe(true);
      expect(new Set(union).size).toBeGreaterThan(4);
      expect(union[0]).toBe(0);
    },
  );
  it("gives equal pixels to repeated cached frames on both isometric axes", () => {
    const first = render(-25, -15, 10, 10);
    for (const block of [render(-5, -15, 10, 10), render(-25, 5, 10, 10)]) {
      expect(block.key).toBe(first.key);
      expect(block.data.every((v, i) => v === first.data[i])).toBe(true);
    }
  });
});

describe("frontier labels", () => {
  const plot = (x: number, y: number): LandLabel => ({
    x,
    y,
    width: 61,
    meter: true,
    nearRoof: false,
    courtyard: false,
  });
  it("keeps a northern price and progress bar clear of the next quote", () => {
    for (const sign of [-1, 1]) {
      const a = { ...plot(sign * 48, -72), nearRoof: true };
      const b = plot(sign * 96, -96);
      expect(landLabels([a])[0].y).toBe(-99);
      expect(landLabels([a, b])[0].y).toBe(-72);
      expect(landLabels([b, a])[1].y).toBe(-72);
    }
  });
  it("moves prices and progress off tower roofs without covering a neighbour", () => {
    const tower = { x: 0, top: -81, bottom: 12, half: 22 };
    const items = [plot(0, -48), plot(-48, -72), plot(48, -24)];
    for (const style of [
      {},
      { meter: false },
      { meterOnly: true, width: 40 },
    ]) {
      const slots = landLabels(
        items.map((i) => ({ ...i, ...style })),
        [tower],
      );
      expect(slots[0].bottom).toBeLessThan(tower.top);
      for (const [i, a] of slots.entries()) {
        expect(a.hidden).toBe(false);
        for (const b of [tower, ...slots.slice(i + 1)]) {
          expect(
            Math.abs(a.x - b.x) >= a.half + b.half ||
              a.top >= b.bottom ||
              a.bottom <= b.top,
          ).toBe(true);
        }
      }
    }
  });
  it("omits a badge only when all nearby positions are blocked", () => {
    const art = [{ x: 0, top: -180, bottom: 20, half: 90 }];
    const slots = landLabels([plot(0, -48), plot(180, -48)], art);
    expect(slots.map((s) => s.hidden)).toEqual([true, false]);
  });
  it("leaves room for five-digit prices on adjacent rows even when all meters show", () => {
    const items: LandLabel[] = [];
    for (let x = -3; x <= 3; x++)
      for (let y = -3; y <= 3; y++) {
        items.push(plot((x - y) * 48, (x + y) * 24));
      }
    const slots = landLabels(items);
    const collision = slots.some((a, i) =>
      slots
        .slice(i + 1)
        .some(
          (b) =>
            Math.abs(a.x - b.x) < a.half + b.half &&
            a.bottom > b.top &&
            b.bottom > a.top,
        ),
    );
    expect(collision).toBe(false);
  });
});

it("quotes and charges only the new land on a straight road through both 2×2 courtyards", () => {
  const s = newGame(0, 7);
  s.level = 5;
  const tile = (y: number) => getTile(s, 0, y)!;
  const town = townCells(s, tile(4));
  for (const t of [
    ...town,
    ...Array.from({ length: 9 }, (_, i) => tile(i - 2)),
  ]) {
    t.revealed = true;
    t.terrain = "grass";
  }
  tile(2).building = "road";
  const a = tile(-2),
    b = tile(6);
  const sites = [a, tile(1), tile(3), b];
  const start = s.resources.gold;
  const preview = roadChoices(s, a).get(b)!;
  expect(preview.sites).toEqual(sites);
  expect(preview.price).toBe(COSTS.road.gold * sites.length);
  expect(s.resources.gold).toBe(start);
  expect(buildRoad(s, a, b).error).toBeNull();
  expect(start - s.resources.gold).toBe(preview.price);
  expect(town.every((t) => t.building === "village")).toBe(true);
  expect(townCells(s, tile(0)).every((t) => t.building === "manor")).toBe(true);
});
