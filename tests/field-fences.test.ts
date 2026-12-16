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

  it("leaves road, bridge and settlement approaches open without exposing hidden plots", () => {
    const { s, at } = farmyard();
    const field = at(1, 0),
      entrance = at(2, 0);
    const { fields } = stats(s);
    expect(fieldFenceMask(s, field, fields)).toBe(1);
    for (const kind of ["road", "bridge", "manor", "village"] as const) {
      entrance.building = kind;
      entrance.revealed = true;
      expect(fieldFenceMask(s, field, fields)).toBe(0);
      entrance.revealed = false;
      expect(fieldFenceMask(s, field, fields)).toBe(1);
    }
  });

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
