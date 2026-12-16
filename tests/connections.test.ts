import { describe, it, expect } from "vitest";
import {
  getTile,
  classicValley,
  stats,
  area,
  routeLink,
  isConnected,
  restoreLandmark,
  network,
  type Tile,
} from "../src/game.ts";
import {
  planRoad,
  roadVariants,
  buildRoad,
  repairPlan,
  repairRoad,
} from "../src/roads.ts";
import { parseSave, serialize } from "../src/save.ts";
import { demoFor } from "../src/demo.ts";
import { demolish } from "../src/demolition.ts";
import { travelAt, villagePaths, chapelWalks } from "../src/traffic.ts";
import { deliveryAt } from "../src/delivery.ts";

function clearing() {
  const s = classicValley(0),
    tile = (x: number, y: number) => getTile(s, x, y)!;
  s.level = 9;
  s.resources.gold = 30000;
  for (const t of area(s, tile(0, 0), 6)) {
    t.revealed = true;
    t.terrain = "grass";
  }
  s.explored = s.tiles.filter((t) => t.revealed).length;
  return { s, tile };
}
describe("two approaches and road repair", () => {
  it("prefers an empty gap to felling a forest at the same price", () => {
    const s = demoFor("roads")!.state;
    expect(demolish(s, getTile(s, 1, 0)!)).toBeNull();
    const town = getTile(s, 3, -1)!;
    expect(repairPlan(s, town)!.sites).toEqual([getTile(s, 1, 0)]);
    expect(repairRoad(s, town)?.error).toBeNull();
    expect(getTile(s, 1, -1)!.terrain).toBe("forest");
  });
  it("routes an isolated house to a real bank instead of ending the bridge at its doorstep", () => {
    const { s, tile } = clearing();
    const house = tile(2, 0);
    house.building = "house";
    tile(1, 0).terrain = "water";
    const p = repairPlan(s, house)!;
    expect(p.error).toBeNull();
    expect(p.path.at(-1)?.terrain).toBe("grass");
    expect(p.sites).not.toContain(house);
    expect(repairRoad(s, house)?.error).toBeNull();
    expect(stats(s).sources.houses.gold).toBe(18);
    expect(parseSave(serialize(s))).toEqual(s);
  });
  it("quotes both bends without spending, charges the corner once, and orients each bridge on its own segment", () => {
    const { s, tile } = clearing(),
      a = tile(0, 0),
      b = tile(3, 3);
    tile(0, 2).terrain = "hill";
    for (const t of [tile(1, 0), tile(3, 1)]) t.terrain = "water";
    const before = serialize(s);
    const [x, y] = roadVariants(s, a, b);
    expect(x).toMatchObject({
      bridges: 2,
      price: 48,
      turn: tile(3, 0),
      error: null,
    });
    expect(y.price).toBe(24048);
    expect(serialize(s)).toBe(before);
    expect(buildRoad(s, a, b, { bend: "x" }).error).toBeNull();
    expect(s.resources.gold).toBe(29952);
    expect(tile(1, 0).bridgeAxis).toBe("x");
    expect(tile(3, 1).bridgeAxis).toBe("y");
    expect(tile(3, 2).building).toBe("road");
    expect(tile(0, 2).terrain).toBe("hill");
    expect(parseSave(serialize(s))).toEqual(s);
  });
  it("keeps a blocked turn, a water corner, hidden land or an unpaid crew from changing either segment", () => {
    const { s, tile } = clearing(),
      a = tile(0, 0),
      b = tile(3, 3);
    tile(3, 0).terrain = "water";
    tile(0, 2).building = "well";
    const before = serialize(s);
    for (const bend of ["x", "y"] as const)
      expect(buildRoad(s, a, b, { bend }).error).toBeTruthy();
    expect(serialize(s)).toBe(before);
    delete tile(0, 2).building;
    expect(planRoad(s, a, b)).toMatchObject({ axis: "y", error: null });
    tile(0, 2).terrain = "hill";
    const another = serialize(s);
    expect(buildRoad(s, a, b, { bend: "y" }).error).toBeTruthy();
    expect(serialize(s)).toBe(another);
    expect(buildRoad(s, a, b, { bend: "y", hire: true }).error).toBeNull();
    expect(s.resources.gold).toBe(5952);
    expect(s.clay).toBe(1);
  });
  it("repairs only the missing approach and span, with no free or duplicate repairs", () => {
    const s = demoFor("roads")!.state,
      far = getTile(s, 9, -1)!;
    expect(stats(s).villages).toBe(5);
    expect(demolish(s, getTile(s, 6, 0)!)).toBeNull();
    const before = serialize(s);
    const p = repairPlan(s, far)!;
    expect(p.sites.map((t) => [t.x, t.y])).toEqual([
      [5, 0],
      [6, 0],
    ]);
    expect(p.price).toBe(16);
    expect(serialize(s)).toBe(before);
    s.resources.gold = 15;
    expect(repairRoad(s, far)?.error).toBeTruthy();
    expect(stats(s).villages).toBe(4);
    s.resources.gold = 16;
    expect(repairRoad(s, far)?.error).toBeNull();
    expect(s.resources.gold).toBe(0);
    expect(stats(s).villages).toBe(5);
    expect(repairRoad(s, far)).toBeUndefined();
    expect(parseSave(serialize(s))).toEqual(s);
  });
  it("works around structures and never builds on hidden or protected land", () => {
    const { s, tile } = clearing();
    tile(2, 0).building = "house";
    tile(2, 1).revealed = false;
    tile(1, 0).terrain = "hill";
    const p = repairPlan(s, tile(3, -1))!;
    expect(p.price).toBe(16);
    expect(p.sites).toEqual([tile(1, -1), tile(2, -1)]);
    expect(repairRoad(s, tile(3, -1))?.error).toBeNull();
    expect(tile(2, 0).building).toBe("house");
    expect(tile(2, 1).revealed).toBe(false);
  });
});
describe("travellers stay on the deck", () => {
  it.each(["x", "y"] as const)(
    "keeps full elevation on every plank along %s",
    (axis) => {
      const span: Tile[] = [0, 1, 2, 3].map((i) => ({
        x: axis === "x" ? i : 0,
        y: axis === "y" ? i : 0,
        terrain: i === 1 || i === 2 ? "water" : "grass",
        building: i === 1 || i === 2 ? "bridge" : "road",
        bridgeAxis: i === 1 || i === 2 ? axis : undefined,
        revealed: true,
      }));
      for (const path of [span, [...span].reverse()]) {
        for (let i = 1; i < path.length; i++)
          expect(routeLink(path[i - 1], path[i])).toBe(true);
        const trip = {
          path,
          offset: 0,
          stepMs: 1000,
          outfit: 1,
          cargo: "food" as const,
        };
        for (let ms = 500; ms <= 2500; ms += 25) {
          expect(travelAt(trip, ms)).toMatchObject({ alpha: 1, deck: 1 });
          expect(deliveryAt(trip, ms)).toMatchObject({ alpha: 1, deck: 1 });
        }
        expect(travelAt(trip, 250).deck).toBe(0.5);
        expect(travelAt(trip, 2750).deck).toBe(0.5);
      }
    },
  );
});

describe("one free passage between streets", () => {
  it.each([
    "chapel",
    "windmill",
    "farm",
    "lumber",
    "mine",
    "house",
    "tower",
  ] as const)(
    "links roads through a %s without changing its tile or charging twice",
    (building) => {
      const { s, tile } = clearing();
      const yard = tile(0, 2);
      if (building === "tower") yard.terrain = "hill";
      if (building === "mine") yard.terrain = "vein";
      yard.building = building;
      const original = structuredClone(yard),
        before = s.resources.gold;
      const far = tile(0, 4);
      const plan = buildRoad(s, tile(0, 0), far);
      expect(plan.error).toBeNull();
      expect(plan.sites).toEqual([tile(0, 1), tile(0, 3)]);
      expect(s.resources.gold).toBe(before - 16);
      expect(yard).toEqual(original);
      expect(isConnected(s, far)).toBe(true);
      expect(isConnected(s, yard)).toBe(true);
      const route = villagePaths(s).find((path) => path.at(-1) === far)!;
      expect(route).toContain(yard);
      expect(
        travelAt({ path: route, offset: 0, stepMs: 1000, outfit: 0 }, 2000)
          .alpha,
      ).toBe(0);
      const copy = parseSave(serialize(s))!;
      expect(isConnected(copy, getTile(copy, 0, 4)!)).toBe(true);
      expect(demolish(s, tile(0, 1))).toBeNull();
      expect(isConnected(s, far)).toBe(false);
      expect(repairRoad(s, far)?.error).toBeNull();
      expect(isConnected(s, far)).toBe(true);
      expect(yard).toEqual(original);
    },
  );
  it("connects both sides on restoration, including a turn to the chapel, with no road through ruins", () => {
    const { s, tile } = clearing(),
      church = tile(2, 0);
    church.building = "chapel";
    church.ruined = true;
    s.resources.wood = 90;
    tile(1, 0).building = tile(2, 1).building = "road";
    expect(isConnected(s, tile(2, 1))).toBe(false);
    expect(restoreLandmark(s, church)).toBeNull();
    expect(isConnected(s, tile(2, 1))).toBe(true);
    expect(chapelWalks(s)[0].path).toEqual([church, tile(1, 0), tile(0, 0)]);
    expect(buildRoad(s, church, tile(2, 2))).toMatchObject({
      price: 8,
      error: null,
    });
    expect(isConnected(s, tile(2, 2))).toBe(true);
  });
  it("never uses a row of touching buildings as a street, even in reverse or for automatic repair", () => {
    const { s, tile } = clearing();
    tile(0, 1).building = "house";
    tile(0, 2).building = "chapel";
    tile(0, 3).building = "road";
    const a = tile(0, 0),
      b = tile(0, 4);
    const original = serialize(s);
    for (const [start, end] of [
      [a, b],
      [b, a],
    ]) {
      expect(buildRoad(s, start, end).error).toContain("Между зданиями");
    }
    expect(isConnected(s, tile(0, 1))).toBe(true);
    expect(isConnected(s, tile(0, 2))).toBe(false);
    expect(isConnected(s, b)).toBe(false);
    expect(network(s).has("0,3")).toBe(false);
    expect(chapelWalks(s)).toHaveLength(0);
    expect(serialize(s)).toBe(original);
    const repair = repairPlan(s, b)!;
    expect(repair.sites.length).toBeGreaterThan(0);
    expect(repair.sites.every((n) => !n.building)).toBe(true);
    expect(repairRoad(s, b)?.error).toBeNull();
    expect(isConnected(s, b)).toBe(true);
  });
});
