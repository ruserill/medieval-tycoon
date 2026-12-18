import { describe, it, expect } from "vitest";
import {
  advance,
  build,
  buildError,
  canDemolish,
  clearTerrain,
  clearancePlan,
  distance,
  getTile,
  isMountain,
  landStrength,
  newGame,
  startingTerrain,
  plotWork,
  prepareGround,
  stats,
  type Tile,
  type State,
  UNLOCK,
  exploration,
} from "../src/game.ts";
import { buildRoad, planRoad, repairRoad } from "../src/roads.ts";
import { parseSave, serialize } from "../src/save.ts";
import { demolish } from "../src/demolition.ts";

// Keep the generator and four-cell sites intact. A chain of roads on a
// prepared site lets the construction and save logic run on an actual peak.
function hillside() {
  const s = startingTerrain(0, 7);
  const mountain = s.tiles.find(
    (t) =>
      isMountain(t) &&
      t.x < 0 &&
      t.y < 0 &&
      getTile(s, t.x + 1, t.y)?.terrain === "grass",
  )!;
  const hill = s.tiles.find((t) => t.terrain === "hill" && t.x < 0 && t.y < 0)!;
  for (const t of [mountain, hill]) t.revealed = true;
  s.resources = { gold: 400000, wood: 300, food: 0 };
  s.materials.resin = 30000;
  s.level = 11;
  s.explored += 2;
  return { s, hill, mountain };
}

function roadTo(s: State, t: Tile) {
  // Expose one chart without changing its geography, and let the normal
  // road planner find a crossing to the selected mountain.
  for (const n of s.tiles) n.revealed = true;
  s.explored = s.tiles.length;
  const entrance = getTile(s, t.x + 1, t.y)!;
  expect(build(s, entrance, "road")).toBeNull();
  const stock = s.resources.wood;
  const repair = repairRoad(s, entrance)!;
  expect(repair.error).toBeNull();
  expect(repair.earthworks.wood).toBe(4);
  expect(s.resources.wood).toBe(stock + repair.earthworks.wood);
}

describe("mountains and hills", () => {
  it("uses separate terrain rolls and gives the early ×4 only on a hill", () => {
    for (const seed of [0, 7, 17, 992, 0xffffffff]) {
      const s = newGame(0, seed);
      const hills = s.tiles.filter((t) => t.terrain === "hill");
      const peaks = s.tiles.filter(isMountain);
      expect(hills.length).toBeGreaterThan(0);
      expect(peaks.length).toBeGreaterThan(0);
      expect(hills.every((t) => distance(t) >= 5 && !isMountain(t))).toBe(true);
      expect(
        peaks.every((t) => distance(t) >= 31 && t.terrain === "mountain"),
      ).toBe(true);
      const peak = { ...peaks[0], x: -16, y: -15 };
      const hill = { ...hills[0], x: -16, y: -15 };
      expect([
        plotWork(hill),
        landStrength(s, hill),
        exploration(s, hill).left,
      ]).toEqual([31, 4, 8]);
      expect([
        plotWork(peak),
        landStrength(s, peak),
        exploration(s, peak).remaining,
      ]).toEqual([78, 1, 7800]);
      expect(landStrength(s, { ...peak, terrain: "hill" })).toBe(1);
    }
  });

  it("keeps the mountain and all resources safe through every pre-unlock clearance path", () => {
    const { s, mountain } = hillside();
    s.improvements.earthworks = 1;
    s.improvements.grading = 1;
    for (const level of [11, 12, 34]) {
      s.level = level;
      const before = serialize(s);
      expect(clearancePlan(s, mountain)).toMatchObject({
        locked: true,
        mountains: 1,
        hills: 0,
      });
      expect(clearTerrain(s, mountain, true)).toMatch(/35/);
      expect(prepareGround(s, [mountain], true)).toBeTruthy();
      expect(build(s, mountain, "tower")).toMatch(/Гора/);
      expect(build(s, mountain, "road", true)).toMatch(/Гора/);
      expect(
        buildRoad(s, mountain, mountain, { replace: true, hire: true }).error,
      ).toMatch(/Гора/);
      expect(serialize(s)).toBe(before);
    }
    const bad = JSON.parse(serialize(s));
    bad.tiles.find((t: Tile) => t.terrain === "mountain").terrain = "grass";
    expect(parseSave(JSON.stringify(bad))).toBeNull();
  });

  it("allows paid manual mountain removal from 35, with resin checked before any charge", () => {
    const { s, mountain } = hillside();
    s.level = 35;
    expect(planRoad(s, mountain, mountain).error).toBeTruthy();
    s.materials.resin--;
    expect(clearTerrain(s, mountain)).toMatch(/смолы/);
    expect(s.resources.gold).toBe(400000);
    s.materials.resin++;
    expect(clearTerrain(s, mountain)).toBeNull();
    expect(s.resources.gold).toBe(0);
    expect(s.materials.resin).toBe(0);
    expect(s.clay).toBe(0);
    expect(isMountain(mountain)).toBe(false);
    const restored = parseSave(serialize(s))!;
    expect(getTile(restored, mountain.x, mountain.y)?.terrain).toBe("grass");
  });

  it("opens a working quarry on a mountain from 12 without flattening, double payment or road replacement", () => {
    const { s, mountain } = hillside();
    expect(UNLOCK.quarry).toBe(12);
    expect(buildError(s, mountain, "quarry")).toMatch(/12/);
    s.level = 12;
    expect(buildError(s, mountain, "quarry")).toMatch(/дорога/);
    roadTo(s, mountain);
    const before = { ...s.resources };
    expect(build(s, mountain, "quarry")).toBeNull();
    expect(s.resources).toMatchObject({
      gold: before.gold - 35000,
      wood: before.wood - 300,
    });
    expect(s.materials.resin).toBe(30000);
    expect(s.clay).toBe(0);
    expect(s.improvements.earthworks).toBe(0);
    expect(stats(s).materialBase.stone).toBe(10);
    advance(s, 9);
    expect(s.materials.stone).toBe(10);
    expect(canDemolish(mountain)).toBe(true);
    expect(build(s, mountain, "road", true)).toMatch(/Каменоломня/);
    expect(clearTerrain(s, mountain, true)).toBeTruthy();
    const restored = parseSave(serialize(s))!;
    expect(getTile(restored, mountain.x, mountain.y)).toMatchObject({
      building: "quarry",
      terrain: "mountain",
    });
    expect(stats(restored).materialBase.stone).toBe(10);
    const gold = s.resources.gold;
    expect(demolish(s, mountain)).toBeNull();
    expect(s.resources.gold).toBe(gold - 2500);
    expect(mountain.terrain).toBe("mountain");
    expect(mountain.building).toBeUndefined();
    expect(s.materials.stone).toBe(10);
  });
});
