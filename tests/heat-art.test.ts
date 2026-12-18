import { describe, expect, it, vi } from "vitest";
import { build, getTile, newGame, type Tile } from "../src/game";
import { LILIES } from "../src/balance";
import { parseSave, serialize } from "../src/save";
import { classicValley, expandSettlements, seedValley } from "../src/world";
import { HEAT_FRAMES, lilyPlacement } from "../src/heat/placement";
import { bridgeOverLilies, HeatPlayer, heatRect, lilyArt } from "../src/heat/player";
import { IndustryPlayer, industryArt, industryPreview } from "../src/industry/player";

function rendering() {
  const image = {
    setFrame: vi.fn(), setOrigin: vi.fn().mockReturnThis(), setDepth: vi.fn().mockReturnThis(),
    setData: vi.fn().mockReturnThis(), setInteractive: vi.fn().mockReturnThis(),
  };
  const scene = {
    textures: { exists: () => true },
    add: { image: () => image },
  } as unknown as ConstructorParameters<typeof HeatPlayer>[0];
  const layer = { add: vi.fn() } as unknown as Parameters<HeatPlayer["draw"]>[2];
  return { image, scene, layer };
}

function river(mask: number, flooded = false) {
  const s = newGame(0, 7);
  const at = (u: number, v: number) => getTile(s, 4 + u, 2 + v)!;
  for (const u of [-1, 0, 1]) for (const v of [-1, 0, 1]) {
    const cell = at(u, v);
    const bit = u > 0 ? 1 : v > 0 ? 2 : u < 0 ? 4 : 8;
    const wet = u && v ? flooded : (!u && !v) || !!(mask & bit);
    cell.revealed = true;
    cell.terrain = wet ? "water" : "grass";
    cell.biome = wet ? "river" : "coast";
    delete cell.building;
    delete cell.bridgeAxis;
    delete cell.find;
    delete cell.ruined;
  }
  const t = at(0, 0);
  t.building = "lilies";
  return { s, at, t };
}

describe("approved heat sprites", () => {
  it.each([
    ["an isolated river tile", 1, -5, 0],
    ["a four-way confluence", 1, 10, -9],
    ["a river mouth surrounded by water", 4, -5, 18],
    ["a legacy river without a biome", undefined, 5, -2],
  ] as const)("keeps %s visible after payment and reload", (_, seed, x, y) => {
    const s = seed === undefined ? classicValley(0) : seedValley(0, seed, 1);
    if (seed !== undefined) expandSettlements(s);
    s.level = LILIES.level;
    s.resources.gold = LILIES.gold;
    const cell = getTile(s, x, y)!;
    cell.revealed = true;
    s.explored = s.tiles.filter((t) => t.revealed).length;
    const view = lilyPlacement(s, cell);
    expect(view).toBeDefined();
    expect(build(s, cell, "lilies")).toBeNull();
    expect(s.resources.gold).toBe(0);
    expect(lilyPlacement(s, cell)).toBeUndefined();
    expect(lilyPlacement(s, cell, true)).toEqual(view);
    const next = parseSave(serialize(s))!;
    const planted = getTile(next, x, y)!;
    expect(planted.building).toBe("lilies");
    expect(lilyPlacement(next, planted, true)).toEqual(view);
    const { image, scene, layer } = rendering();
    const player = new HeatPlayer(scene, vi.fn());
    player.draw(next, planted, layer, true);
    expect(layer.add).toHaveBeenCalledWith(image);
  });

  it("supports all river neighbourhoods in modern and legacy terrain", () => {
    for (let mask = 0; mask < 16; mask++) for (const flooded of [false, true]) {
      const { s, t } = river(mask, flooded);
      const art = lilyArt(s, t);
      expect(art).toBeDefined();
      delete t.biome;
      expect(lilyArt(s, t)).toEqual(art);
    }
  });

  it("draws planted cells without making them available for a second planting", () => {
    const rows = new Set<number>();
    for (const mask of [5, 10, 3, 6, 9, 12, 7, 11, 13, 14]) {
      for (const flooded of [true, false]) {
        const { s, t } = river(mask, flooded);
        const snapshot = { ...t };
        expect(lilyPlacement(s, t)).toBeUndefined();
        for (let seed = 0; seed < 30; seed++) {
          s.worldSeed = seed;
          const view = lilyPlacement(s, t, true)!;
          rows.add(view.firstFrame / HEAT_FRAMES);
          expect(lilyArt(s, t)).toBe("lilies-" + view.firstFrame);
        }
        expect(t).toEqual(snapshot);
      }
    }
    expect([...rows].sort((a, b) => a - b)).toEqual(Array.from({ length: 42 }, (_, i) => i));
  });

  it("keeps all other occupancy and visibility rules in display mode", () => {
    const blocked: Partial<Tile>[] = [
      { revealed: false }, { biome: "sea" }, { biome: "lake" }, { bridgeAxis: "x" },
      { building: "bridge" }, { building: "house" }, { find: "wreck-boat" },
    ];
    for (const changes of blocked) {
      const { s, t } = river(5);
      Object.assign(t, changes);
      expect(lilyArt(s, t)).toBeUndefined();
    }
  });

  it.each([[3, 1, 0], [3, 0, 1], [6, 0, 1], [9, 1, 0]])(
    "clears the inside of bend %i by a bridge at %i,%i without changing variety or phase",
    (mask, x, y) => {
      const { s, t, at } = river(mask);
      const initial = lilyPlacement(s, t, true)!;
      const span = at(x, y);
      span.building = "bridge";
      span.bridgeAxis = x ? "y" : "x";
      expect(lilyPlacement(s, t, true)).toEqual({
        ...initial, shape: "banks/" + mask, firstFrame: initial.firstFrame + 4 * 3 * HEAT_FRAMES,
      });
      delete t.building;
      const preview = lilyPlacement(s, t);
      t.building = "lilies";
      expect(lilyPlacement(s, t, true)).toEqual(preview);
      delete span.building;
      delete span.bridgeAxis;
      expect(lilyPlacement(s, t, true)).toEqual(initial);
    },
  );

  it("reserves the layer in front of the lily tips for a diagonal bridge", () => {
    const { s, at, t } = river(5, true);
    const near = at(1, 1), far = at(-1, -1);
    near.building = far.building = "bridge";
    expect(bridgeOverLilies(s, near)).toBe(true);
    expect(bridgeOverLilies(s, far)).toBeFalsy();
    delete t.building;
    expect(bridgeOverLilies(s, near)).toBe(false);
  });

  it("reads consecutive frames across the packed rows, including the final frame", () => {
    expect(heatRect("yard", 39)).toEqual({ x: 784, y: 476, width: 112, height: 119 });
    expect(heatRect("lilies", 28)).toEqual({ x: 0, y: 34, width: 72, height: 34 });
    expect(heatRect("lilies", 1679)).toEqual({ x: 1944, y: 2006, width: 72, height: 34 });
  });

  it("advances once per 100 ms, leaves still images alone and discards old sprites on redraw", () => {
    const { s, t, at } = river(5);
    const yard = at(0, 1);
    yard.building = "charcoalYard";
    const { image, scene, layer } = rendering();
    const player = new HeatPlayer(scene, vi.fn());
    player.draw(s, yard, layer, false);
    expect(image.setOrigin).toHaveBeenLastCalledWith(0.5, 98 / 119);
    player.update(400);
    expect(image.setFrame).not.toHaveBeenCalled();
    player.clear();
    player.draw(s, t, layer, true);
    expect(image.setOrigin).toHaveBeenLastCalledWith(37 / 72, 15 / 34);
    const { firstFrame, phase } = lilyPlacement(s, t, true)!;
    player.update(0);
    player.update(99);
    expect(image.setFrame).toHaveBeenCalledExactlyOnceWith(firstFrame + phase, false, false);
    player.update(100);
    expect(image.setFrame).toHaveBeenLastCalledWith(firstFrame + (phase + 1) % 40, false, false);
    player.update(4000);
    expect(image.setFrame).toHaveBeenLastCalledWith(firstFrame + phase, false, false);
    player.clear();
    player.update(4300);
    expect(image.setFrame).toHaveBeenCalledTimes(3);
  });
});

describe("approved level II workshops", () => {
  it.each(["farm", "lumber"] as const)("uses the %s art only for visible, upgraded workshops", (building) => {
    const t: Tile = { building, x: 0, y: 1, terrain: "grass", revealed: true, tier: 2 };
    const name = building + "-II";
    expect(industryArt({ level: 11 }, t)).toBeUndefined();
    expect(industryArt({ level: 12 }, t)).toBe(name);
    expect(industryArt({ level: 23 }, t)).toBe(name);
    expect(industryPreview(name)).toContain(building === "farm" ? "F04.png" : "C01-B.png");
    expect(industryPreview(building)).toBeUndefined();
    expect(industryArt({ level: 23 }, { ...t, revealed: false })).toBeUndefined();
    expect(industryArt({ level: 23 }, { ...t, ruined: true })).toBeUndefined();
    expect(industryArt({ level: 23 }, { ...t, tier: undefined })).toBeUndefined();
    expect(industryArt({ level: 23 }, { ...t, building: "mine" })).toBeUndefined();
  });

  it("uses the native pivots and 3-second loop, preserving frame zero when inactive", () => {
    const { image, scene, layer } = rendering();
    const player = new IndustryPlayer(scene, vi.fn());
    const t: Tile = { building: "farm", x: 3, y: 1, terrain: "grass", revealed: true, tier: 2 };
    player.draw(t, "farm-II", layer, false);
    expect(image.setOrigin).toHaveBeenLastCalledWith(0.5, 98 / 119);
    expect(image.setData).toHaveBeenCalledWith("tile", t);
    player.update(250);
    expect(image.setFrame).not.toHaveBeenCalled();
    player.clear();
    player.draw({ ...t, building: "lumber" }, "lumber-II", layer, true);
    expect(image.setOrigin).toHaveBeenLastCalledWith(0.5, 98 / 119);
    for (let i = 0; i <= 24; i++) {
      player.update(i * 125);
      player.update(i * 125 + 124);
      expect(image.setFrame).toHaveBeenLastCalledWith(i % 24, false, false);
    }
    player.clear();
    player.update(3250);
    expect(image.setFrame).toHaveBeenCalledTimes(25);
  });
});
