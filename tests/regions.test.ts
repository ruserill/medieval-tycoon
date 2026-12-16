import { describe, it, expect } from "vitest";
import {
  addChunk,
  chartBounds,
  charted,
  chunkId,
  CHUNKS,
  CHART_MARGIN,
  discoverSite,
  extendWorld,
  exploration,
  getTile,
  HOME_CHUNK,
  isTownCentre,
  landWork,
  MAP_SIZE,
  classicValley,
  newGame,
  plotWork,
  reveal,
  stats,
  tileById,
  tileIndex,
  townCells,
  townCentre,
  townLots,
  visibleRuins,
  WORLD_CELLS,
  WORLD_RADIUS,
  WORLD_SIZE,
  type State,
  type Tile,
} from "../src/game";
import { demoWorld } from "../src/demo";
import { buildRoad, planRoad } from "../src/roads";
import { parseSave, restore, serialize } from "../src/save";
import { atlasFrame } from "../src/atlas";

const tile = (s: State, x: number, y: number) => getTile(s, x, y)!;
function surveyed(s: State, t: Tile) {
  discoverSite(s, t);
  for (const cell of townCells(s, t)) {
    if (!cell.revealed) s.explored++;
    cell.revealed = true;
  }
}
function fullWorld() {
  const s = classicValley(0);
  for (const { id } of CHUNKS) addChunk(s, id);
  return s;
}

describe("world charts", () => {
  it("only charts new land on completing the last paid step at the margin", () => {
    const s = demoWorld();
    expect(s.tiles.length).toBe(2500);
    expect(CHART_MARGIN).toBe(5);
    expect(charted(s).map((c) => c.id)).toEqual([HOME_CHUNK]);
    const initial = s.tiles.slice();
    const before = s.explored;
    const gold = s.resources.gold;
    const next = tile(s, 20, 0);
    const income = stats(s).income;
    expect(visibleRuins(s).has(next)).toBe(true);
    expect(exploration(s, next)).toMatchObject({
      total: 15,
      left: 2,
      step: 11,
    });
    expect(reveal(s, next)).toBeNull();
    expect(getTile(s, 25, 0)).toBeUndefined();
    expect(s.resources.gold).toBe(gold - 1100);
    expect(s.explored).toBe(before);
    expect(reveal(s, next)).toBeNull();
    expect(s.explored).toBe(before + 1);
    expect(s.resources.gold).toBe(gold - 1500);
    expect(initial.every((t, i) => s.tiles[i] === t)).toBe(true);
    expect(s.tiles.length).toBe(22500);
    expect(stats(s).income).toEqual(income);
    expect(extendWorld(s, s.tiles)).toBe(0);
    expect(s.tiles.slice(2500).every((t) => !t.revealed)).toBe(true);
    expect(visibleRuins(s).has(tile(s, 25, 0))).toBe(false);
    expect(chartBounds(s)).toEqual({
      left: -75,
      right: 74,
      top: -75,
      bottom: 74,
    });
    expect(atlasFrame(s, false)).toMatchObject({ width: 150, height: 150 });
    expect(atlasFrame(s, true)).toMatchObject({ width: 461, height: 461 });
    expect(serialize(parseSave(serialize(s))!)).toEqual(serialize(s));
  });

  it("migrates a valley at the old rim without charging, re-exploring or losing a road", () => {
    const s = classicValley(0);
    const edge = tile(s, 24, -3);
    surveyed(s, edge);
    Object.assign(edge, { terrain: "grass", building: "road" });
    const old = JSON.parse(serialize(s));
    expect(old.mapSize).toBe(MAP_SIZE);
    delete old.gems;
    // Pin the uncharted land to a meadow so the new road has a legal endpoint.
    const loaded = restore(JSON.stringify(old), 0, 0);
    expect(loaded.invalid).toBe(false);
    const n = loaded.state;
    expect(n.explored).toBe(s.explored);
    expect(n.resources).toEqual(s.resources);
    expect(tile(n, 24, -3)).toEqual(edge);
    const newPlot = tile(n, 25, -3);
    expect(visibleRuins(n).get(newPlot)).toBe(1);
    expect(reveal(n, newPlot)).toBeNull();
    expect(newPlot.work).toBe(1);
    const saved = parseSave(serialize(n))!;
    expect(tile(saved, 25, -3).work).toBe(1);
    saved.resources.gold = 10_000;
    saved.level = 3;
    const again = parseSave(serialize(saved))!;
    const dest = tile(again, 25, -3);
    expect(tileById(again, tileIndex(25, -3))).toBe(dest);
    const steps = exploration(again, dest).left;
    for (let i = 0; i < steps; i++) expect(reveal(again, dest)).toBeNull();
    expect(dest.revealed).toBe(true);
    expect(again.resources.gold).toBe(8000);
    expect(
      buildRoad(again, tile(again, 24, -3), tile(again, 25, -3)).error,
    ).toBeNull();
    expect(tile(again, 25, -3).building).toBe("road");
    expect(parseSave(serialize(again))).not.toBeNull();
  });

  it("handles opposite corners, all four seam directions and missing diagonal charts", () => {
    for (const [x, y] of [
      [-21, -21],
      [20, -21],
      [20, 20],
      [-21, 20],
    ]) {
      const s = classicValley(0);
      const t = tile(s, x, y);
      const x2 = x + Math.sign(x) * 5,
        y2 = y + Math.sign(y) * 5;
      expect(extendWorld(s, [t])).toBe(0);
      surveyed(s, t);
      expect(extendWorld(s, [t])).toBe(8);
      expect(charted(s)).toHaveLength(9);
      expect(getTile(s, x2, y2)).toMatchObject({
        x: x2,
        y: y2,
        revealed: false,
      });
      expect(extendWorld(s, [t])).toBe(0);
    }
    const s = classicValley(0);
    s.level = 2;
    addChunk(s, chunkId(25, 0));
    addChunk(s, chunkId(0, 25));
    const a = tile(s, 25, 24),
      b = tile(s, 24, 25);
    for (const c of [a, b])
      Object.assign(c, { revealed: true, terrain: "grass" });
    expect(planRoad(s, a, b, { bend: "y" }).error).toMatch(/туман/i);
    expect(getTile(s, 25, 25)).toBeUndefined();
  });

  it("opens one complete ring per outer edge, even if exploration only goes east", () => {
    const s = newGame(0, 7);
    for (const size of [150, 250, 350, 450, 461]) {
      const x = chartBounds(s).right - CHART_MARGIN;
      const near = tile(s, x, 0);
      near.revealed = true;
      expect(extendWorld(s, [near])).toBe(0);
      const edge = tile(s, x + 1, 0);
      edge.revealed = true;
      const before = s.tiles.length;
      expect(extendWorld(s, [edge, edge])).toBeGreaterThan(0);
      expect(s.tiles.length).toBe(size * size);
      const lo = -Math.floor(size / 2);
      const hi = lo + size - 1;
      expect(chartBounds(s)).toEqual({
        left: lo,
        top: lo,
        right: hi,
        bottom: hi,
      });
      for (const x of [lo, 0, hi])
        for (const y of [lo, 0, hi]) {
          if (x || y) expect(tile(s, x, y).revealed).toBe(false);
        }
      expect(s.tiles.slice(before).every((t) => !t.revealed)).toBe(true);
      expect(extendWorld(s, [edge])).toBe(0);
    }
    const last = tile(s, WORLD_RADIUS, 0);
    last.revealed = true;
    expect(extendWorld(s, [last])).toBe(0);
    expect(s.tiles.length).toBe(WORLD_CELLS);
  }, 20_000);

  it("completes one-sided saves under fog and keeps previously paid work on the old frontier", () => {
    const s = newGame(0, 7);
    addChunk(s, chunkId(25, 0));
    const road = tile(s, 25, 0);
    Object.assign(road, { terrain: "grass", building: "road", revealed: true });
    s.explored++;
    const partial = tile(s, 26, 0);
    partial.work = 1;
    const loaded = restore(serialize(s), 0);
    expect(loaded.invalid).toBe(false);
    const n = loaded.state;
    expect(charted(n)).toHaveLength(9);
    expect(n.explored).toEqual(s.explored);
    expect(n.resources).toEqual(s.resources);
    expect(tile(n, 25, 0)).toEqual(road);
    expect(tile(n, 26, 0)).toEqual(partial);
    expect(n.tiles.slice(s.tiles.length).every((t) => !t.revealed)).toBe(true);
    const save = serialize(n);
    expect(serialize(restore(save, 0).state)).toBe(save);
  });

  it("keeps every quarter and stable ID independent of chart order", () => {
    const a = classicValley(0),
      b = classicValley(0);
    const ids = [
      [25, 0],
      [0, -26],
      [25, -26],
      [-26, 0],
    ].map(([x, y]) => chunkId(x, y));
    for (const id of ids) addChunk(a, id);
    for (const id of ids.reverse()) addChunk(b, id);
    const other = a.tiles.slice(2500);
    expect(
      other.every(
        (t) => JSON.stringify(tile(b, t.x, t.y)) === JSON.stringify(t),
      ),
    ).toBe(true);
    expect(
      other.every(
        (t) => tileById(b, tileIndex(t.x, t.y)) === tile(b, t.x, t.y),
      ),
    ).toBe(true);
    const town = other.find(isTownCentre)!;
    const yard = townCells(a, town);
    expect(yard).toHaveLength(4);
    expect(yard.every((t) => townCentre(a, t) === town)).toBe(true);
    const entry = tile(a, town.x + 2, town.y + 1);
    surveyed(a, entry);
    a.level = 9;
    a.improvements.strength = 10;
    a.resources.gold = 100_000;
    const budget = a.resources.gold,
      before = a.explored;
    const { remaining, left } = exploration(a, town);
    for (let i = 0; i < left; i++) expect(reveal(a, yard[3])).toBeNull();
    expect(a.explored).toBe(before + 4);
    expect(a.resources.gold).toBe(budget - remaining + 3000);
    expect(yard.every((c) => c.revealed)).toBe(true);
    const again = parseSave(serialize(a))!;
    expect(townCells(again, tile(again, town.x, town.y))).toEqual(yard);
  });

  it("rejects duplicated, uncharted, nonintegral and out-of-world references", () => {
    const s = demoWorld();
    addChunk(s, chunkId(25, 0));
    const saved = JSON.parse(serialize(s));
    const id = saved.chunks[0];
    for (const chunks of [
      [],
      [HOME_CHUNK],
      [id, id],
      [id + 0.5],
      [-1],
      [CHUNKS.length],
      [String(id)],
    ]) {
      expect(parseSave(JSON.stringify({ ...saved, chunks }))).toBeNull();
    }
    expect(parseSave(JSON.stringify({ ...saved, mapSize: 50 }))).toBeNull();
    expect(parseSave(JSON.stringify({ ...saved, mapSize: 459 }))).toBeNull();
    for (const bad of [
      -1,
      2500 + 230 * WORLD_SIZE + 230,
      tileIndex(75, 0),
      0.5,
      NaN,
    ]) {
      expect(tileById(s, bad)).toBeUndefined();
    }
    expect(getTile(s, 24.5, 0)).toBeUndefined();
    expect(addChunk(s, -1)).toBe(false);
    expect(addChunk(s, 1.5)).toBe(false);
    expect(addChunk(s, id)).toBe(false);
  });

  it("covers every coordinate −230…230 exactly once and persists a fully explored world", () => {
    const s = fullWorld();
    expect(s.tiles).toHaveLength(WORLD_CELLS);
    expect(WORLD_CELLS).toBe(212521);
    expect(charted(s)).toHaveLength(121);
    expect(CHUNKS[0].width).toBe(5);
    expect(CHUNKS.at(-1)!.width).toBe(6);
    expect(townLots(s)).toHaveLength(411);
    expect(
      s.tiles.every(
        (t) =>
          t === tile(s, t.x, t.y) && t === tileById(s, tileIndex(t.x, t.y)),
      ),
    ).toBe(true);
    expect(
      s.tiles.every((t) => !isTownCentre(t) || townCells(s, t).length === 4),
    ).toBe(true);
    for (const x of [-WORLD_RADIUS, WORLD_RADIUS])
      for (const y of [-WORLD_RADIUS, WORLD_RADIUS]) {
        expect(getTile(s, x, y)).toBeDefined();
        expect(getTile(s, x + Math.sign(x), y)).toBeUndefined();
        expect(getTile(s, x, y + Math.sign(y))).toBeUndefined();
      }
    for (const t of s.tiles) {
      t.revealed = true;
      discoverSite(s, t);
    }
    s.explored = s.tiles.length;
    expect(extendWorld(s, s.tiles)).toBe(0);
    const save = serialize(s);
    expect(save.length).toBeLessThan(1_000_000);
    const loaded = parseSave(save)!;
    expect(loaded.explored).toBe(WORLD_CELLS);
    expect(serialize(loaded)).toEqual(save);
    const bad = JSON.parse(save);
    bad.grid[3000] = bad.palette.length + 1;
    expect(parseSave(JSON.stringify(bad))).toBeNull();
  }, 20_000);
});

describe("coordinate-aware cost bands", () => {
  it("uses the furthest axis for zone bonuses, including the corners", () => {
    const grass = (x: number, y: number) =>
      plotWork({ x, y, revealed: false, terrain: "grass" });
    expect(grass(50, -50)).toBe(600);
    expect(grass(-100, 0)).toBe(660);
    expect(grass(149, 1)).toBe(2063);
    expect(grass(0, -150)).toBe(2250);
    expect(grass(199, -1)).toBe(4800);
    expect(grass(-200, 0)).toBe(5200);
    expect(grass(230, 0)).toBe(10465);
    expect(grass(225, -225)).toBe(175500);
    expect(grass(230, 230)).toBe(179400);
    expect(() => landWork(461)).toThrow(RangeError);
  });
});
