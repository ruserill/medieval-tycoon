import { describe, expect, it } from "vitest";
import { demolish, resumeFarming } from "../src/demolition";
import { area, classicValley, directions, getTile, stats } from "../src/game";
import { fieldFenceMask } from "../src/pixel-terrain";

function farmyard() {
  const s = classicValley(0);
  s.level = 9;
  s.improvements.homesteads = 1;
  const at = (dx: number, dy: number) => getTile(s, 10 + dx, 10 + dy)!;
  for (const t of area(s, at(0, 0), 4)) {
    t.revealed = true;
    t.terrain = "grass";
    delete t.building;
    delete t.partOf;
  }
  at(0, 0).building = "farm";
  return { s, at };
}

describe("field fences", () => {
  it.each([1, 2])(
    "outlines only the outer edges of a radius %i farm",
    (radius) => {
      const { s, at } = farmyard();
      s.improvements.farmRadius = radius - 1;
      const { fields } = stats(s);
      expect(fields.size).toBe((2 * radius + 1) ** 2 - 1);
      expect(fieldFenceMask(s, at(0, 0), fields)).toBe(0);
      for (const plot of fields) {
        const expected = directions.reduce((mask, [dx, dy], i) => {
          const x = plot.x + dx - 10,
            y = plot.y + dy - 10;
          return Math.max(Math.abs(x), Math.abs(y)) > radius
            ? mask | (1 << i)
            : mask;
        }, 0);
        expect(fieldFenceMask(s, plot, fields)).toBe(expected);
      }
    },
  );

  it("joins two holdings along their shared strip, then retracts after demolition", () => {
    const { s, at } = farmyard();
    at(2, 0).building = "farm";
    const shared = at(1, 1);
    const before = stats(s).fields;
    expect(before.size).toBe(13);
    expect(fieldFenceMask(s, shared, before)).toBe(4);
    expect(demolish(s, at(2, 0))).toBeNull();
    const after = stats(s).fields;
    expect(after.size).toBe(8);
    expect(fieldFenceMask(s, shared, after)).toBe(5);
    expect(fieldFenceMask(s, at(2, 1), after)).toBe(0);
  });

  it("fences both sides of a road through wheat and leaves the barn entrance clear", () => {
    const { s, at } = farmyard();
    s.improvements.farmRadius = 1;
    for (const x of [1, 2, 3]) at(x, 0).building = "road";
    const { fields } = stats(s);
    for (const x of [1, 2]) {
      expect(fieldFenceMask(s, at(x, -1), fields) & 4).toBe(4);
      expect(fieldFenceMask(s, at(x, 1), fields) & 8).toBe(8);
      expect(fieldFenceMask(s, at(x, 0), fields)).toBe(0);
    }
    expect(fieldFenceMask(s, at(0, 0), fields)).toBe(0);
  });

  it.each(["road", "bridge"] as const)(
    "keeps the entire field boundary beside a %s",
    (kind) => {
      const { s, at } = farmyard();
      for (const [bit, [dx, dy]] of directions.entries()) {
        for (const k of [-1, 0, 1]) {
          const next = at(dx * 2 + k * dy, dy * 2 + k * dx);
          next.building = kind;
          if (kind === "bridge") next.terrain = "water";
          const field = at(dx + k * dy, dy + k * dx);
          expect(fieldFenceMask(s, field, stats(s).fields) & (1 << bit)).toBe(
            1 << bit,
          );
        }
      }
    },
  );

  it.each(["village", "manor"] as const)(
    "fences all eight edges next to a 2×2 %s",
    (building) => {
      const { s, at } = farmyard();
      for (const [side, dx, dy] of [
        [1, 1, 0],
        [2, -1, 0],
        [4, 0, 1],
        [8, 0, -1],
      ]) {
        for (const k of [0, 1]) {
          const next = at(dx * 2 + k * dy, dy * 2 + k * dx);
          next.building = building;
          if (k) next.partOf = 1;
          const field = at(dx + k * dy, dy + k * dx);
          expect(fieldFenceMask(s, field, stats(s).fields) & side).toBe(side);
        }
      }
    },
  );

  it("tracks the actual harvest when a plot is left fallow, replanted or disconnected", () => {
    const { s, at } = farmyard();
    const plot = at(1, 0),
      corner = at(1, 1);
    const mask = () => fieldFenceMask(s, corner, stats(s).fields);
    expect(mask()).toBe(5);
    expect(demolish(s, plot)).toBeNull();
    expect(mask()).toBe(13);
    expect(resumeFarming(s, plot)).toBeNull();
    expect(mask()).toBe(5);
    s.improvements.homesteads = 0;
    expect(mask()).toBe(0);
  });
});
