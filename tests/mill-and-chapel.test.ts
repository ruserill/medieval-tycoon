import { describe, expect, it } from "vitest";
import {
  classicValley,
  stats,
  area,
  getTile,
  build,
  productionPreview,
  millReport,
  isConnected,
  restoreLandmark,
  LANDMARK_SPACING,
  lostSite,
  newGame,
  distance,
  discoverSite,
} from "../src/game.ts";
import { demoFor } from "../src/demo.ts";
import { serialize, parseSave } from "../src/save.ts";
import { demolish } from "../src/demolition.ts";
import { buildRoad, repairPlan, repairRoad } from "../src/roads.ts";
import { chapelWalks, PRIEST_OUTFIT, travelAt } from "../src/traffic.ts";

function meadow() {
  const s = classicValley(0);
  const at = (x: number, y: number) => getTile(s, x, y)!;
  s.level = 9;
  s.resources.gold = 100000;
  s.resources.wood = 200;
  for (const t of area(s, at(0, 0), 12)) {
    t.revealed = true;
    t.terrain = "grass";
  }
  s.explored = s.tiles.filter((t) => t.revealed).length;
  s.improvements.homesteads = 1;
  return { s, at };
}

describe("the mill and its fields", () => {
  it("doubles plots exactly six cells away, even with the farm outside, after bonuses and only once", () => {
    const { s, at } = meadow();
    const first = at(1, 0),
      second = at(2, 1),
      farm = at(8, 6);
    first.building = second.building = "windmill";
    second.ruined = true;
    at(7, 7).terrain = "water";
    expect(build(s, farm, "farm")).toBeNull();
    farm.tier = 2;
    const corner = at(7, 6),
      outside = at(8, 5);
    let info = stats(s);
    expect(info.plots.get(corner)).toMatchObject({
      base: 1,
      rich: 1,
      tier: 1,
      milling: 3,
      total: 6,
    });
    expect(info.plots.get(outside)).toMatchObject({ milling: 0, total: 1.5 });
    const before = info.income.food;
    const projection = millReport(s, second, info);
    expect(projection.active).toBe(false);
    expect(projection.shared).toBeGreaterThan(0);
    expect(projection.bonus).toBeGreaterThan(0);
    expect(restoreLandmark(s, second)).toBeNull();
    expect(isConnected(s, second)).toBe(false);
    expect(stats(s).income.food).toBe(before);
    expect(build(s, at(1, 1), "road")).toBeNull();
    info = stats(s);
    expect(info.income.food).toBe(before + projection.bonus + 2);
    expect(millReport(s, second, info)).toMatchObject({
      active: true,
      bonus: projection.bonus,
      shared: projection.shared,
    });
    expect(info.plots.get(corner)?.total).toBe(6);
    expect(info.plots.get(outside)?.total).toBe(3);
    expect(info.sources.windmill).toMatchObject({ gold: 32, food: 4 });
    expect(demolish(s, at(1, 1))).toBeNull();
    expect(stats(s).income.food).toBe(before);
  });
  it("takes the strongest working sawmill per tree and estimates only the gain from another sawmill", () => {
    const { s, at } = meadow();
    const tree = at(6, 0),
      a = at(5, 0),
      b = at(7, 0);
    at(1, 0).building = "windmill";
    tree.terrain = "forest";
    expect(build(s, a, "lumber")).toBeNull();
    expect(stats(s).income.wood).toBe(1);
    expect(productionPreview(s, b, "lumber")).toMatchObject({
      wood: 0,
      fresh: [],
      sources: [tree],
    });
    expect(build(s, b, "lumber")).toBeNull();
    expect(stats(s).income.wood).toBe(1);
    b.tier = 2;
    expect(stats(s).income.wood).toBe(1.5);
    expect(productionPreview(s, b, "lumber").wood).toBe(0.5);
    expect(stats(s).plots.get(tree)?.producer).toBe(b);
    expect(demolish(s, b)).toBeNull();
    expect(stats(s).income.wood).toBe(1);
    expect(stats(s).timber.size).toBe(1);
  });
  it("takes an inexpensive detour to reconnect a mill without paving wheat, keeping a manual line straight", () => {
    const { s, at } = meadow();
    const mill = at(6, 0);
    mill.building = "windmill";
    at(3, 1).building = "farm";
    const fields = stats(s).fields;
    expect(fields.has(at(3, 0))).toBe(true);
    const route = repairPlan(s, mill)!;
    expect(route.sites.filter((n) => fields.has(n))).toHaveLength(0);
    expect(route.price).toBeLessThanOrEqual(11 * 8);
    expect(repairRoad(s, mill)?.error).toBeNull();
    expect(isConnected(s, mill)).toBe(true);
    expect(stats(s).fields.size).toBe(fields.size);
    expect(buildRoad(s, at(0, 0), mill).error).toBeNull();
    expect(at(3, 0).building).toBe("road");
  });
});

describe("chapels and windmills on the map", () => {
  it("the priest travels between the chapel and the nearest village over the bridge in both directions", () => {
    const { state: s } = demoFor("mill")!;
    const [walk] = chapelWalks(s);
    expect(walk.outfit).toBe(PRIEST_OUTFIT);
    expect(walk.path.map((t) => t.building)).toEqual([
      "chapel",
      "road",
      "road",
      "bridge",
      "road",
      "village",
    ]);
    const trip = { ...walk, offset: 0 };
    const span = trip.path.length - 1;
    for (const time of [3, 2 * span + 0.45 - 3]) {
      const pose = travelAt(trip, time * trip.stepMs);
      expect(pose.x).toBeCloseTo(5);
      expect(pose).toMatchObject({ y: 0, deck: 1, alpha: 1 });
    }
    expect(parseSave(serialize(s))).toEqual(s);
    const chapel = getTile(s, 7, 1)!;
    chapel.ruined = true;
    expect(chapelWalks(s)).toHaveLength(0);
    delete chapel.ruined;
    expect(demolish(s, getTile(s, 5, 0)!)).toBeNull();
    expect(chapelWalks(s)).toHaveLength(0);
  });
  it("keeps a maximum of one opening chapel, separates similar landmarks and leaves restored sites untouched", () => {
    let found = 0,
      mills = 0;
    for (let seed = 0; seed < 24; seed++) {
      const s = newGame(0, seed);
      const all = s.tiles.filter((t) => lostSite(s, t));
      const opening = all.filter(
        (t) => lostSite(s, t) === "chapel" && distance(t) <= 15,
      );
      expect(opening.length).toBeLessThanOrEqual(1);
      found += opening.length;
      for (const t of all) {
        for (const n of all)
          if (t !== n && lostSite(s, t) === lostSite(s, n))
            expect(
              Math.max(Math.abs(t.x - n.x), Math.abs(t.y - n.y)),
            ).toBeGreaterThanOrEqual(LANDMARK_SPACING);
        if (lostSite(s, t) === "windmill") {
          mills++;
          expect(area(s, t, 9).some((n) => n.terrain === "water")).toBe(false);
        }
      }
      if (opening.length) {
        const c = opening[0];
        discoverSite(s, c);
        c.revealed = true;
        s.explored++;
        if (seed % 2) delete c.ruined;
        const loaded = parseSave(serialize(s))!;
        expect(getTile(loaded, c.x, c.y)).toEqual(c);
      }
    }
    expect(found).toBeGreaterThan(15);
    expect(mills).toBeGreaterThan(0);
  }, 15_000); // 24 complete coastlines, including save round trips.
});
