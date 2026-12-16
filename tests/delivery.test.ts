import { describe, expect, it } from "vitest";
import {
  type Tile,
  build,
  getTile,
  newGame,
  productionTiles,
  routeLink,
  stats,
} from "../src/game.ts";
import { deliveries, deliveryAt, deliveryPeriod } from "../src/delivery.ts";
import { demolish } from "../src/demolition.ts";
import { demoFor } from "../src/demo.ts";
import { parseSave, serialize } from "../src/save.ts";
import { buildRoad } from "../src/roads.ts";

function valley() {
  const s = demoFor("delivery")!.state;
  const tile = (x: number, y: number) => getTile(s, x, y)!;
  const from = (site: Tile) => deliveries(s).find((d) => d.path[0] === site);
  return { s, tile, from };
}

describe("goods to the nearest connected village", () => {
  it("sends each producer's cargo along a real road without changing production or the save", () => {
    const { s } = valley();
    const before = serialize(s);
    const trips = deliveries(s);
    expect(trips).toHaveLength(4);
    expect(trips.map((t) => t.cargo).sort()).toEqual([
      "food",
      "food",
      "gold",
      "wood",
    ]);
    for (const trip of trips) {
      expect(trip.path[0].building).toBe(
        { food: "farm", wood: "lumber", gold: "mine" }[trip.cargo],
      );
      expect(trip.path.at(-1)?.building).toBe("village");
      for (let i = 1; i < trip.path.length; i++) {
        expect(routeLink(trip.path[i - 1], trip.path[i])).toBe(true);
        if (i < trip.path.length - 1)
          expect(["road", "bridge", "manor"]).toContain(trip.path[i].building);
      }
    }
    const loaded = parseSave(before)!;
    expect(deliveries(loaded)).toEqual(trips);
    expect(deliveries(loaded).map((t) => deliveryAt(t, 7654))).toEqual(
      trips.map((t) => deliveryAt(t, 7654)),
    );
    expect(serialize(s)).toBe(before);
  });

  it("chooses the shortest traversable route, re-routes around a cut and returns to a shortcut", () => {
    const { s, tile, from } = valley();
    const mine = tile(3, 1);
    Object.assign(mine, { building: "mine", terrain: "vein" });
    const near = tile(3, -1),
      far = tile(-3, 0);
    expect(from(mine)?.path).toEqual([mine, tile(3, 0), near]);
    expect(demolish(s, tile(3, 0))).toBeNull();
    expect(from(mine)).toBeUndefined();
    expect(stats(s).villages).toBe(3);
    expect(demolish(s, tile(2, -1))).toBeNull();
    expect(demolish(s, tile(2, 1))).toBeNull();
    expect(build(s, tile(2, 1), "road")).toBeNull();
    // Cutting both eastern entrances sends the cart through the manor.
    expect(from(mine)?.path.at(-1)).toBe(far);
    expect(from(mine)?.path).toHaveLength(8);
    expect(build(s, tile(3, 0), "road")).toBeNull();
    expect(from(mine)?.path.at(-1)).toBe(near);
    expect(demolish(s, mine)).toBeTruthy();
    expect(from(mine)?.path.at(-1)).toBe(near);
  });

  it("needs production, a side entrance and an actual connected village", () => {
    const { s, tile, from } = valley();
    const farm = tile(0, -4),
      mill = tile(-3, -4);
    for (const t of productionTiles(s, farm, "farm"))
      expect(demolish(s, t)).toBeNull();
    expect(from(farm)).toBeUndefined();
    for (const t of productionTiles(s, mill, "lumber")) t.terrain = "grass";
    expect(from(mill)).toBeUndefined();
    expect(demolish(s, tile(5, 0))).toBeNull();
    expect(from(tile(7, 1))).toBeUndefined();
    expect(buildRoad(s, tile(4, 0), tile(6, 0)).error).toBeNull();
    expect(from(tile(7, 1))?.path).toContain(tile(5, 0));
    const empty = newGame();
    const v = getTile(empty, -3, 0)!;
    v.revealed = true;
    const mine = getTile(empty, 1, 0)!;
    Object.assign(mine, { revealed: true, terrain: "vein", building: "mine" });
    expect(deliveries(empty)).toEqual([]);
  });

  it("does not board the side of a bridge or take a diagonal shortcut", () => {
    const { s, tile, from } = valley();
    const mine = tile(5, 1);
    Object.assign(mine, { terrain: "vein", building: "mine" });
    expect(from(mine)).toBeUndefined();
    expect(build(s, tile(4, 1), "road")).toBeNull();
    expect(from(mine)?.path[1]).toBe(tile(4, 1));
    expect(from(mine)?.path).not.toContain(tile(5, 0));
  });

  it("can deliver directly to a neighbouring village without a separate road segment", () => {
    const { s, tile, from } = valley();
    const mine = tile(4, -3);
    Object.assign(mine, { terrain: "vein", building: "mine" });
    const trip = { ...from(mine)!, offset: 0 };
    expect(trip.path).toEqual([mine, tile(4, -2)]);
    expect(deliveryAt(trip, trip.stepMs / 2)).toMatchObject({
      x: 4,
      y: -2.5,
      loaded: true,
      alpha: 1,
    });
    expect(deliveries(s)).toHaveLength(5);
  });
});

describe("handcart movement", () => {
  it("rolls over the deck both ways, pauses at doors, and comes back empty", () => {
    const { tile, from } = valley();
    const trip = { ...from(tile(7, 1))!, offset: 0 };
    const length = trip.path.length - 1;
    const step = trip.stepMs;
    const arrival = length * step;
    const period = deliveryPeriod(trip);
    expect(deliveryAt(trip, 0)).toMatchObject({ loaded: true, alpha: 0 });
    expect(deliveryAt(trip, 3 * step)).toMatchObject({
      x: 5,
      y: 0,
      deck: 1,
      loaded: true,
      alpha: 1,
    });
    expect(deliveryAt(trip, arrival + 100).alpha).toBe(0);
    const startBack = arrival + 430;
    const returning = deliveryAt(trip, startBack + ((length - 3) * step) / 1.2);
    expect(returning.loaded).toBe(false);
    expect(returning.deck).toBeCloseTo(1);
    expect(returning.x).toBeCloseTo(5);
    expect(returning.flip).not.toBe(deliveryAt(trip, 3 * step).flip);
    expect(deliveryAt(trip, period - 10)).toMatchObject({
      loaded: false,
      alpha: 0,
    });
    expect(deliveryAt(trip, period)).toEqual(deliveryAt(trip, 0));
    const frames = new Set<number>();
    const seen = new Set<Tile>();
    for (let i = 0; i < period; i += 13) {
      const p = deliveryAt(trip, i);
      expect(Number.isInteger(p.x) || Number.isInteger(p.y)).toBe(true);
      const road = tile(Math.round(p.x), Math.round(p.y));
      expect(trip.path).toContain(road);
      seen.add(road);
      expect(p.view).toBeGreaterThanOrEqual(0);
      expect(p.view).toBeLessThanOrEqual(4);
      frames.add(p.frame);
    }
    expect([...seen]).toEqual(trip.path);
    expect(frames.size).toBe(8);
  });
});
