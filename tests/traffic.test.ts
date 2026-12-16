import { describe, it, expect } from "vitest";
import {
  getTile,
  classicValley,
  reveal,
  routeLink,
  stats,
} from "../src/game.ts";
import { buildRoad } from "../src/roads.ts";
import { demoFor } from "../src/demo.ts";
import { journeys, travelAt, villagePaths } from "../src/traffic.ts";
import { parseSave, serialize } from "../src/save.ts";

function crossing() {
  const s = demoFor("ruins")!.state;
  const first = getTile(s, 3, -1)!,
    last = getTile(s, 9, -1)!;
  return { s, first, last };
}

describe("traffic between settlements", () => {
  it("shows all five routes in the road demo, including through streets and a bridge", () => {
    const s = demoFor("roads")!.state;
    expect(stats(s).population).toBe(420 + 5 * 35 + 4);
    const paths = villagePaths(s);
    expect(paths).toHaveLength(5);
    expect(journeys(s)).toHaveLength(7);
    expect(
      paths.some((path) =>
        path.slice(1, -1).some((t) => t.building === "village"),
      ),
    ).toBe(true);
    expect(
      paths.some((path) => path.some((t) => t.building === "bridge")),
    ).toBe(true);
  });
  it("finds the whole journey across a turn, an intermediate settlement and the bridge", () => {
    const { s, first, last } = crossing();
    expect(journeys(s)).toHaveLength(0);
    for (let i = 0; i < 2; i++) expect(reveal(s, first)).toBeNull();
    expect(villagePaths(s).map((path) => path.at(-1))).toEqual([first]);
    expect(buildRoad(s, first, last).error).toBeNull();
    const paths = villagePaths(s);
    expect(paths.map((path) => path.at(-1))).toEqual([first, last]);
    expect(paths[1].map((t) => [t.x, t.y])).toEqual([
      [0, 0],
      ...Array.from({ length: 10 }, (_, i) => [i, -1]),
    ]);
    expect(paths[1][6].building).toBe("bridge");
    expect(paths[1][4]).toBe(first);
    for (const path of paths) {
      for (let i = 1; i < path.length; i++)
        expect(routeLink(path[i - 1], path[i])).toBe(true);
    }
    const before = journeys(s).map((t) => travelAt(t, 6745));
    const after = journeys(parseSave(serialize(s))!).map((t) =>
      travelAt(t, 6745),
    );
    expect(after).toEqual(before);
    delete getTile(s, 7, -1)!.building;
    expect(villagePaths(s).map((path) => path.at(-1))).toEqual([first]);
    delete getTile(s, 2, -1)!.building;
    expect(journeys(s)).toHaveLength(0);
  });

  it("visits each tile in order in both directions and steps on the bridge deck", () => {
    const { s, first, last } = crossing();
    for (let i = 0; i < 2; i++) expect(reveal(s, first)).toBeNull();
    expect(buildRoad(s, first, last).error).toBeNull();
    const trip = {
      ...journeys(s).find((t) => t.path.at(-1) === last)!,
      offset: 0,
    };
    const outbound = trip.path.map((_, i) => travelAt(trip, i * trip.stepMs));
    expect(outbound.map((t) => [t.x, t.y])).toEqual(
      trip.path.map((t) => [t.x, t.y]),
    );
    expect(outbound[6].deck).toBe(1);
    expect(outbound.at(-1)?.alpha).toBe(0);
    expect(travelAt(trip, 5.5 * trip.stepMs)).toMatchObject({
      x: 4.5,
      y: -1,
      alpha: 1,
      towardRight: true,
    });
    const seen = new Set<string>();
    for (let i = trip.path.length - 1; i < 2 * trip.path.length - 1; i += 0.1) {
      const step = travelAt(trip, i * trip.stepMs);
      expect(Number.isInteger(step.x) || Number.isInteger(step.y)).toBe(true);
      seen.add([Math.round(step.x), Math.round(step.y)].join(","));
    }
    expect([...seen]).toEqual(
      [...trip.path].reverse().map((t) => [t.x, t.y].join(",")),
    );
  });

  it("turns the walker on both axes and animates every phase of its stride", () => {
    const s = classicValley();
    for (const [x, y, right, view] of [
      [1, 0, true, 3],
      [0, 1, false, 3],
      [-1, 0, false, 1],
      [0, -1, true, 1],
    ] as const) {
      const trip = {
        path: [getTile(s, 0, 0)!, getTile(s, x, y)!],
        stepMs: 1200,
        outfit: 0,
        offset: 0,
      };
      expect(travelAt(trip, 600)).toMatchObject({ towardRight: right, view });
      expect(travelAt(trip, 2400)).toMatchObject({
        towardRight: !right,
        view: 4 - view,
      });
      expect(
        Array.from({ length: 9 }, (_, i) => travelAt(trip, i * 75).frame),
      ).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 0]);
    }
  });

  it("serves all 50 villages, including those outside the camera, with no eight-road limit", () => {
    const s = classicValley();
    for (const t of s.tiles) {
      t.revealed = true;
      t.terrain = "grass";
      t.building ??= "road";
    }
    const routes = villagePaths(s);
    const served = new Set(journeys(s).map((t) => t.path.at(-1)));
    expect(stats(s).villages).toBe(50);
    expect(served.size).toBe(50);
    expect(routes).toHaveLength(50);
    for (const path of routes) {
      expect(path[0].building).toBe("manor");
      const end = path.at(-1)!;
      expect(served.has(end)).toBe(true);
      expect(path.length - 1).toBe(Math.abs(end.x) + Math.abs(end.y));
    }
  });
});
