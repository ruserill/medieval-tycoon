import { describe, expect, it } from "vitest";
import { getTile, newGame, type Tile } from "../src/game";
import { parseSave, serialize } from "../src/save";
import { bankShape, heatFrame, lilyPlacement } from "../src/heat/placement";

describe("riverbank artwork", () => {
  function bank(mask: number, flooded = false) {
    return (x: number, y: number): Tile => {
      const bit = x < 0 ? 4 : x > 0 ? 1 : y > 0 ? 2 : 8;
      const water = x && y ? flooded : (!x && !y) || !!(mask & bit);
      return {
        x, y, revealed: !x && !y,
        terrain: water ? "water" : "grass",
        biome: water ? "river" : "coast",
      };
    };
  }
  it("uses the two banks of straight reaches, the cape of each bend and a single shore at forks", () => {
    const expected = [
      "sprites/5", "sprites/5", "sprites/10", "sprites/3",
      "sprites/5", "sprites/5", "sprites/6", "banks/7",
      "sprites/10", "sprites/9", "sprites/10", "banks/11",
      "sprites/12", "banks/13", "banks/14", "banks/3",
    ];
    expected.forEach((shape, mask) => expect(bankShape(bank(mask), 0, 0)).toBe(shape));
    for (const mask of [3, 6, 9, 12])
      expect(bankShape(bank(mask, true), 0, 0)).toBe("banks/" + mask);
  });
  it("uses the nearest dry corner or a compact cluster at a river mouth", () => {
    const mouth = bank(15, true);
    for (const [x, y, shape] of [
      [-1, -1, "banks/3"], [1, -1, "banks/6"], [-1, 1, "banks/9"], [1, 1, "banks/12"],
    ] as const) {
      const cape = (u: number, v: number): Tile =>
        u === x && v === y ? { ...mouth(u, v), terrain: "grass" } : mouth(u, v);
      expect(bankShape(cape, 0, 0)).toBe(shape);
    }
    expect(bankShape(mouth, 0, 0)).toBe("banks/3");
    const legacy = (u: number, v: number) => ({ ...mouth(u, v), biome: undefined });
    expect(bankShape(legacy, 0, 0)).toBe("banks/3");
    const isolated = bank(0);
    const bridge = (u: number, v: number): Tile => u === 1 && v === 1
      ? { ...isolated(u, v), terrain: "water", building: "bridge", bridgeAxis: "x" }
      : isolated(u, v);
    expect(bankShape(bridge, 0, 0)).toBe("sprites/10");
  });
  it("never plants in fog, on open sea, on a bridge or on a find", () => {
    const s = newGame(0, 7);
    const t = getTile(s, 0, 14)!;
    expect(lilyPlacement(s, t)).toBeUndefined();
    t.revealed = true;
    const original = lilyPlacement(s, t);
    expect(original?.shape).toBe("sprites/6");
    const upstream = getTile(s, 0, 15)!;
    upstream.building = "bridge";
    upstream.bridgeAxis = "x";
    expect(lilyPlacement(s, t)).toEqual(original);
    upstream.revealed = true;
    expect(lilyPlacement(s, upstream)).toBeUndefined();
    t.find = "wreck-boat";
    expect(lilyPlacement(s, t)).toBeUndefined();
    const sea = getTile(s, 0, 17)!;
    sea.revealed = true;
    expect(lilyPlacement(s, sea)).toBeUndefined();
  });
  it("selects K01–K03 from world coordinates and preserves the exact sequence across reloads", () => {
    const s = newGame(0, 38181);
    const cells = s.tiles.filter((t) => t.biome === "river" && !t.find);
    for (const t of cells) t.revealed = true;
    s.explored = s.tiles.filter((t) => t.revealed).length;
    const saved = serialize(s);
    const placements = cells.map((t) => lilyPlacement(s, t)).filter((p) => !!p);
    expect(new Set(placements.map((p) => p.variant))).toEqual(new Set(["K01", "K02", "K03"]));
    for (const p of placements) {
      expect(p.firstFrame % 40).toBe(0);
      expect(p.firstFrame).toBeLessThan(1680);
      expect(heatFrame(4000, p.firstFrame, p.phase)).toBe(p.firstFrame + p.phase);
      expect(heatFrame(3999, p.firstFrame, p.phase)).toBeLessThan(p.firstFrame + 40);
    }
    expect(serialize(s)).toBe(saved);
    const next = parseSave(saved)!;
    expect(cells.map((t) => lilyPlacement(next, t)).filter(Boolean)).toEqual(placements);
    expect([heatFrame(0), heatFrame(3999), heatFrame(4000)]).toEqual([0, 39, 0]);
  });
});
