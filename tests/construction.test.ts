import { describe, expect, it } from "vitest";
import {
  type Tile,
  newGame,
  getTile,
  build,
  reveal,
  buildError,
  stats,
  advance,
  isConnected,
  productionPreview,
  productionTiles,
  area,
  directions,
} from "../src/game.ts";
import { planRoad, buildRoad, roadChoices } from "../src/roads.ts";
import { parseSave, serialize } from "../src/save.ts";

// Clear an area without moving either the manor or the villages.
function fixture() {
  const s = newGame(0);
  s.level = 9;
  s.resources.gold = 30000;
  s.resources.food = 13; // Normal supply for the initial 25 residents.
  const tile = (x: number, y: number) => getTile(s, x, y)!;
  const home = tile(0, 0);
  for (const t of area(s, home, 5)) {
    t.revealed = true;
    t.terrain = "grass";
  }
  s.explored = s.tiles.filter((t) => t.revealed).length;
  return { s, tile, home };
}

describe("straight roads and bridges", () => {
  it("prices the whole road before connecting settlements, including only new plots", () => {
    const { s, tile, home } = fixture();
    const village = tile(0, 4);
    expect(build(s, tile(0, 2), "road")).toBeNull();
    const before = serialize(s);
    const plan = planRoad(s, home, village);
    expect(plan).toMatchObject({ error: null, price: 16, bridges: 0 });
    expect(plan.sites).toEqual([tile(0, 1), tile(0, 3)]);
    expect(roadChoices(s, home).get(village)).toEqual(plan);
    expect(roadChoices(s, home).get(tile(0, 5))?.price).toBe(24);
    expect(serialize(s)).toBe(before);
    const gold = s.resources.gold;
    expect(buildRoad(s, village, home).price).toBe(16);
    expect(s.resources.gold).toBe(gold - 16);
    expect(stats(s).villages).toBe(1);
    expect(buildRoad(s, home, village).error).toBeTruthy();
    expect(s.resources.gold).toBe(gold - 16);
  });

  it("supports a single tile, clears a planted plot once and connects intermediate roads", () => {
    const { s, tile, home } = fixture();
    const forest = tile(2, 0);
    expect(build(s, forest, "forest")).toBeNull();
    const gold = s.resources.gold;
    expect(buildRoad(s, forest, forest)).toMatchObject({
      price: 8,
      error: null,
    });
    expect(forest.planted).toBeUndefined();
    expect(forest.terrain).toBe("grass");
    expect(isConnected(s, forest)).toBe(false);
    expect(buildRoad(s, home, tile(3, 0)).price).toBe(16);
    expect(isConnected(s, forest)).toBe(true);
    expect(s.resources.gold).toBe(gold - 24);
  });

  it("rejects blocked, diagonal, fogged, unaffordable or locked routes without any change", () => {
    const { s, tile, home } = fixture();
    const end = tile(4, 0);
    const reject = (to: Tile = end) => {
      const before = serialize(s);
      expect(buildRoad(s, home, to).error).toBeTruthy();
      expect(roadChoices(s, home).has(to)).toBe(false);
      expect(serialize(s)).toBe(before);
    };
    reject(tile(2, 1));
    tile(0, 4).revealed = false;
    reject(tile(0, 5));
    tile(0, 4).revealed = true;
    reject(tile(6, 0));
    reject({ ...end });
    tile(2, 0).building = "house";
    reject();
    reject(tile(2, 0));
    delete tile(2, 0).building;
    tile(2, 0).revealed = false;
    reject();
    tile(2, 0).revealed = true;
    tile(2, 0).terrain = "water";
    reject(tile(2, 0));
    s.resources.gold = 31;
    reject();
    s.resources.gold = 32;
    s.level = 1;
    reject();
    s.level = 2;
    expect(buildRoad(s, home, end).error).toBeNull();
    expect(s.resources.gold).toBe(0);
  });

  it.each(["x", "y"] as const)(
    "bridges multiple water tiles on the %s axis, respects its ends and saves it",
    (axis) => {
      const { s, tile, home } = fixture();
      const at = (d: number, offset = 0) =>
        axis === "x" ? tile(d, offset) : tile(offset, d);
      for (const n of [1, 2]) at(n).terrain = "water";
      const end = at(3);
      const sideways = at(2, 1);
      expect(build(s, sideways, "road")).toBeNull();
      const choices = roadChoices(s, home);
      expect(choices.has(at(1))).toBe(false);
      expect(choices.get(end)).toMatchObject({
        bridges: 2,
        price: 24,
        axis,
        error: null,
      });
      expect(buildRoad(s, end, home)).toMatchObject({
        bridges: 2,
        price: 24,
        axis,
        error: null,
      });
      for (const n of [1, 2]) {
        expect(at(n)).toMatchObject({
          terrain: "water",
          building: "bridge",
          bridgeAxis: axis,
        });
        expect(isConnected(s, at(n))).toBe(true);
      }
      expect(isConnected(s, end)).toBe(true);
      expect(isConnected(s, sideways)).toBe(false);
      expect(buildRoad(s, sideways, at(2, -1)).error).toMatch(/поперёк/);
      expect(buildRoad(s, home, at(2)).error).toBeTruthy();
      expect(parseSave(serialize(s))).toEqual(s);
      at(1).bridgeAxis = axis === "x" ? "y" : "x";
      expect(parseSave(serialize(s))).toBeNull();
      at(1).bridgeAxis = axis;
      delete end.building;
      expect(parseSave(serialize(s))).toBeNull();
    },
  );
});

describe("village streets", () => {
  it.each([false, true])(
    "links branches through a village regardless of build order (far side first = %s)",
    (farFirst) => {
      const { s, home, tile } = fixture();
      const village = tile(0, 4),
        end = tile(3, 4),
        house = tile(3, 5);
      expect(build(s, house, "house")).toBeNull();
      const connect = () => buildRoad(s, home, village);
      const extend = () => buildRoad(s, village, end);
      expect((farFirst ? extend : connect)().error).toBeNull();
      expect(isConnected(s, end)).toBe(false);
      expect(isConnected(s, village)).toBe(!farFirst);
      expect(isConnected(s, house)).toBe(false);
      expect((farFirst ? connect : extend)().error).toBeNull();
      expect(isConnected(s, end)).toBe(true);
      expect(isConnected(s, house)).toBe(true);
      expect(stats(s)).toMatchObject({
        villages: 1,
        population: 68,
        baseIncome: { gold: 230 },
        income: { gold: 186.3 },
      });
      const saved = parseSave(serialize(s))!;
      expect(isConnected(saved, getTile(saved, 3, 5)!)).toBe(true);
      expect(stats(saved).roads).toEqual(stats(s).roads);
      delete tile(0, 2).building;
      expect(isConnected(s, end)).toBe(false);
      expect(stats(s).population).toBe(25);
    },
  );

  it("builds straight through a village and the manor, preserving ranks, taps and the price of existing streets", () => {
    const { s, tile } = fixture();
    const village = tile(0, 4);
    village.rank = 3;
    village.taps = 7;
    const a = tile(0, -1),
      b = tile(0, 5);
    const plan = roadChoices(s, a).get(b)!;
    expect(plan.sites.map((t) => t.y)).toEqual([-1, 1, 2, 3, 5]);
    const before = s.resources.gold;
    expect(buildRoad(s, a, b)).toEqual(plan);
    expect(s.resources.gold).toBe(before - 40);
    expect(village).toMatchObject({ building: "village", rank: 3, taps: 7 });
    expect(tile(0, 0).building).toBe("manor");
    expect(isConnected(s, b)).toBe(true);
    expect(buildRoad(s, b, a).error).toMatch(/соединены/);
    expect(s.resources.gold).toBe(before - 40);
  });

  it("joins two villages across a bridge and counts each settlement once even with a loop", () => {
    const { s, home, tile } = fixture();
    const first = tile(3, -1),
      last = tile(9, -1);
    for (let x = 6; x <= 9; x++) expect(reveal(s, tile(x, -1))).toBeNull();
    tile(5, -1).terrain = "water";
    expect(buildRoad(s, home, tile(0, -1)).error).toBeNull();
    expect(buildRoad(s, tile(0, -1), first).error).toBeNull();
    expect(stats(s).villages).toBe(1);
    expect(buildRoad(s, first, last)).toMatchObject({
      price: 40,
      bridges: 1,
      error: null,
    });
    expect(isConnected(s, last)).toBe(true);
    expect(buildRoad(s, home, tile(3, 0)).error).toBeNull();
    expect(stats(s)).toMatchObject({
      villages: 2,
      population: 95,
      baseIncome: { gold: 330 },
      income: { gold: 257.4 },
    });
    const persisted = parseSave(serialize(s))!;
    expect(stats(persisted).villages).toBe(2);
  });

  it("a connected village supplies a side entrance but no diagonal access to fields or timber", () => {
    const { s, home, tile } = fixture();
    const village = tile(0, 4),
      farm = tile(1, 4),
      mill = tile(-1, 4);
    tile(-2, 5).terrain = "forest";
    expect(buildError(s, farm, "farm")).toMatch(/дорога/);
    expect(buildError(s, mill, "lumber")).toMatch(/дорога/);
    expect(buildRoad(s, home, village).error).toBeNull();
    expect(buildError(s, tile(1, 5), "farm")).toMatch(/дорога/);
    expect(build(s, farm, "farm")).toBeNull();
    expect(build(s, mill, "lumber")).toBeNull();
    expect(stats(s).fields.has(village)).toBe(false);
    expect(stats(s).baseIncome).toMatchObject({ food: 6, wood: 4 });
    expect(stats(s).income).toMatchObject({ food: 6, wood: 3.32 });
  });
});

describe("the eight neighbours of a farm and a sawmill", () => {
  it.each(directions)(
    "requires a side road at offset (%i,%i) and sows all seven remaining tiles",
    (dx, dy) => {
      const { s, tile, home } = fixture();
      // Two steps from the manor, so it occupies none of the eight surrounding plots.
      const center = tile(-2 * dx, -2 * dy);
      const road = tile(-dx, -dy);
      const ring = area(s, center, 1).filter((t) => t !== center && t !== road);
      // The valley has one village on the perimeter of the western test plot.
      for (const n of ring) delete n.building;
      expect(buildError(s, center, "farm")).toMatch(/дорога/);
      expect(buildRoad(s, home, road).error).toBeNull();
      expect(productionPreview(s, center, "farm")).toMatchObject({
        connected: true,
        food: 7,
      });
      expect(build(s, center, "farm")).toBeNull();
      expect(stats(s).fields).toEqual(new Set(ring));
      expect(advance(s, 9).food).toBe(7);
      expect(road.building).toBe("road");
      expect(stats(s).fields.has(center)).toBe(false);
    },
  );

  it("does not substitute the manor, a diagonal or a disconnected road for access", () => {
    const { s, tile } = fixture();
    const center = tile(1, 1);
    expect(build(s, tile(1, 0), "farm")).toMatch(/дорога/);
    expect(build(s, tile(0, 1), "road")).toBeNull();
    expect(build(s, tile(1, 2), "road")).toBeNull();
    expect(build(s, tile(0, 2), "farm")).toBeNull();
    expect(build(s, tile(2, 1), "farm")).toMatch(/дорога/);
    expect(isConnected(s, tile(1, 2))).toBe(false);
    expect(build(s, center, "farm")).toBeNull();
    delete tile(0, 1).building;
    expect(stats(s).fields.size).toBe(0);
  });

  it("preserves occupied, wooded, water, rocky and hidden plots, and harvests newly revealed meadows", () => {
    const { s, tile } = fixture();
    const center = tile(0, 2);
    expect(build(s, tile(0, 1), "road")).toBeNull();
    tile(-1, 1).terrain = "water";
    tile(1, 1).terrain = "forest";
    tile(-1, 2).terrain = "vein";
    tile(1, 2).terrain = "hill";
    tile(-1, 3).building = "house";
    tile(1, 3).revealed = false;
    expect(build(s, center, "farm")).toBeNull();
    expect(stats(s).fields).toEqual(new Set([tile(0, 3)]));
    tile(1, 3).revealed = true;
    expect(stats(s).income.food).toBe(2);
    expect(build(s, tile(0, 3), "forest")).toBeNull();
    expect(stats(s).income.food).toBe(1);
    expect(tile(1, 1).terrain).toBe("forest");
    expect(tile(-1, 3).building).toBe("house");
  });

  it("previews the net gain of filling a field and never harvests the same plot twice", () => {
    const { s, tile, home } = fixture();
    expect(buildRoad(s, home, tile(0, 3)).error).toBeNull();
    const a = tile(1, 1),
      b = tile(1, 2);
    expect(build(s, a, "farm")).toBeNull();
    const before = stats(s);
    expect(before.fields.has(b)).toBe(true);
    const p = productionPreview(s, b, "farm", before);
    expect(p.fresh.length).toBeLessThan(p.sources.length);
    expect(p.food).toBe(p.fresh.length - 1);
    expect(build(s, b, "farm")).toBeNull();
    const after = stats(s);
    expect(after.income.food - before.income.food).toBe(p.food);
    expect(after.fields).toEqual(
      new Set([
        ...productionTiles(s, a, "farm"),
        ...productionTiles(s, b, "farm"),
      ]),
    );
    expect(after.fields.has(b)).toBe(false);
  });

  it("builds beside forest, counts even corner trees and scales up as new groves are planted", () => {
    const { s, tile } = fixture();
    const center = tile(0, 2);
    const corner = tile(1, 3);
    expect(build(s, tile(0, 1), "road")).toBeNull();
    expect(buildError(s, center, "lumber")).toMatch(/лесом/);
    corner.terrain = "forest";
    expect(buildError(s, corner, "lumber")).toMatch(/луг/);
    expect(productionPreview(s, center, "lumber").wood).toBe(2);
    expect(build(s, center, "lumber")).toBeNull();
    expect(stats(s).income.wood).toBe(4);
    for (const t of area(s, center, 1)) {
      if (t.terrain === "grass" && !t.building)
        expect(build(s, t, "forest")).toBeNull();
    }
    expect(stats(s).timber.size).toBe(7);
    expect(advance(s, 9).wood).toBe(16);
    expect(corner.terrain).toBe("forest");
    expect(center.terrain).toBe("grass");
    expect(parseSave(serialize(s))).toEqual(s);
  });

  it("shares woodland, migrates older lumber sites, and stops producing when disconnected", () => {
    const { s, tile } = fixture();
    const a = tile(0, 2),
      b = tile(1, 1);
    expect(build(s, tile(0, 1), "road")).toBeNull();
    tile(1, 2).terrain = "forest";
    tile(2, 1).terrain = "forest";
    expect(build(s, a, "lumber")).toBeNull();
    expect(productionPreview(s, b, "lumber").wood).toBe(2);
    expect(build(s, b, "lumber")).toBeNull();
    expect(stats(s).income.wood).toBe(6);
    a.terrain = "forest";
    const restored = parseSave(serialize(s))!;
    expect(getTile(restored, 0, 2)).toMatchObject({
      terrain: "grass",
      building: "lumber",
    });
    expect(stats(restored).income.wood).toBe(6);
    delete tile(0, 1).building;
    expect(stats(s).income.wood).toBe(2);
  });
});
