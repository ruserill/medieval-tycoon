import { describe, expect, it } from "vitest";
import {
  area,
  build,
  buildError,
  canClear,
  canDemolish,
  canReplaceWithRoad,
  clearancePlan,
  clearTerrain,
  getTile,
  LANDMARKS,
  classicValley,
  newGame,
  reveal,
  prepareGround,
  restoreLandmark,
  stats,
} from "../src/game.ts";
import { demolish, demolitionPlan } from "../src/demolition.ts";
import {
  buildRoad,
  endpointError,
  planRoad,
  repairPlan,
  repairRoad,
  roadChoices,
  roadVariants,
} from "../src/roads.ts";
import { parseSave, serialize } from "../src/save.ts";

function valley() {
  const s = classicValley(0);
  const at = (x: number, y: number) => getTile(s, x, y)!;
  s.level = 9;
  s.resources.gold = 100000;
  s.resources.wood = 100;
  for (const t of area(s, at(0, 0), 5)) {
    t.terrain = "grass";
    t.revealed = true;
  }
  s.explored = s.tiles.filter((t) => t.revealed).length;
  return { s, at };
}

describe("permanent deposits and production sites", () => {
  it("opens the first mine at level five for 8,000 and earns 100 per cycle", () => {
    const s = newGame(0, 7);
    s.level = 4;
    s.resources.gold = 15000;
    const at = (x: number, y: number) => getTile(s, x, y)!;
    for (const [x, y] of [
      [0, 1],
      [0, 2],
      [0, 3],
      [0, 4],
      [2, 4],
      [3, 4],
      [4, 4],
    ]) {
      const t = at(x, y);
      while (!t.revealed) expect(reveal(s, t)).toBeNull();
    }
    const vein = at(4, 4);
    expect(vein.terrain).toBe("vein");
    expect(buildRoad(s, at(0, 0), at(0, 4)).error).toBeNull();
    expect(buildRoad(s, at(1, 4), at(3, 4)).error).toBeNull();
    expect(build(s, vein, "mine")).toMatch(/уровне 5/);
    s.level = 5;
    const before = s.resources.gold;
    const income = stats(s).income.gold;
    expect(build(s, vein, "mine")).toBeNull();
    expect(s.resources.gold).toBe(before - 8000);
    const loaded = parseSave(serialize(s))!;
    expect(stats(loaded).income.gold).toBe(income + 100);
    expect(stats(loaded).sources.mines.gold).toBe(100);
  });

  it.each(LANDMARKS)(
    "keeps the unique %s before and after restoration",
    (building) => {
      const { s, at } = valley();
      const site = at(2, 0);
      site.building = building;
      site.ruined = true;
      for (const ruined of [true, false]) {
        if (!ruined) expect(restoreLandmark(s, site)).toBeNull();
        const before = serialize(s);
        expect(canDemolish(site)).toBe(false);
        expect(demolish(s, site)).toBeTruthy();
        expect(demolitionPlan(s, site)).toBeUndefined();
        expect(
          buildRoad(s, at(0, 0), at(3, 0), { replace: true }).error,
        ).toBeTruthy();
        expect(build(s, site, "road", true)).toBeTruthy();
        expect(serialize(s)).toBe(before);
        expect(parseSave(before)).toEqual(s);
      }
    },
  );
  it.each([0, 1])(
    "protects the deposit before and after building and upgrading a mine, crew rank %i",
    (crew) => {
      const { s, at } = valley(),
        site = at(2, 0),
        home = at(0, 0),
        end = at(3, 0);
      s.improvements.earthworks = crew;
      site.terrain = "vein";
      at(1, 0).terrain = "hill";
      for (const mine of [false, true]) {
        if (mine) {
          expect(build(s, site, "mine")).toBeNull();
          site.tier = 3;
        }
        const before = serialize(s);
        expect(canDemolish(site)).toBe(false);
        expect(canClear(site)).toBe(false);
        expect(canReplaceWithRoad(site)).toBe(false);
        expect(clearancePlan(s, site)).toBeUndefined();
        expect(demolitionPlan(s, site)).toBeUndefined();
        expect(demolish(s, site)).toBeTruthy();
        expect(clearTerrain(s, site, true)).toBeTruthy();
        expect(prepareGround(s, [at(1, 0), site], true)).toBeTruthy();
        expect(buildError(s, site, "road", true)).toBeTruthy();
        expect(build(s, site, "road", true)).toBeTruthy();
        expect(endpointError(s, site, true)).toBeTruthy();
        expect(roadChoices(s, home).has(site)).toBe(mine);
        expect(roadChoices(s, home).has(end)).toBe(mine);
        for (const [a, b] of [
          [home, end],
          [site, site],
          [home, site],
          [site, end],
          [end, home],
        ]) {
          const blocked = buildRoad(s, a, b, { replace: true, hire: true });
          expect(blocked.error).toMatch(/защищена/);
        }
        const [x, y] = roadVariants(s, home, at(2, 2));
        if (mine) {
          expect(x.error).toBeNull();
          expect(x.sites).not.toContain(site);
          expect(x.price).toBe((crew ? 0 : 19000) + 5000 + 3 * 8);
        } else expect(x.error).toMatch(/защищена/);
        expect(y.error).toBeNull();
        expect(planRoad(s, home, at(2, 2)).axis).toBe("y");
        if (!mine)
          expect(
            buildRoad(s, home, at(2, 2), { bend: "x", hire: true }).error,
          ).toBeTruthy();
        expect(serialize(s)).toBe(before);
        expect(parseSave(before)).toEqual(s);
      }
      expect(buildRoad(s, home, at(2, 2), { bend: "y" }).error).toBeNull();
      expect(site).toMatchObject({
        terrain: "vein",
        building: "mine",
        tier: 3,
      });
    },
  );

  it.each(["farm", "lumber"] as const)(
    "allows deliberate demolition of a %s but no road replacement",
    (building) => {
      const { s, at } = valley(),
        site = at(2, 0);
      at(2, 1).terrain = "forest";
      expect(build(s, at(1, 0), "road")).toBeNull();
      expect(build(s, site, building)).toBeNull();
      site.tier = 2;
      const before = serialize(s);
      expect(canReplaceWithRoad(site)).toBe(false);
      expect(build(s, site, "road", true)).toBeTruthy();
      expect(
        buildRoad(s, site, site, { replace: true, hire: true }).error,
      ).toBeTruthy();
      expect(
        buildRoad(s, at(0, 0), at(3, 0), { replace: true, hire: true }).error,
      ).toBeTruthy();
      expect(serialize(s)).toBe(before);
      expect(demolitionPlan(s, site)).toBeDefined();
      expect(demolish(s, site)).toBeNull();
      expect(site.building).toBeUndefined();
    },
  );

  it.each([0, 1])(
    "repairs around gold and can reach a mine without paving it, crew rank %i",
    (crew) => {
      const { s, at } = valley();
      s.improvements.earthworks = crew;
      const mine = at(3, 0),
        deposit = at(1, 0);
      deposit.terrain = mine.terrain = "vein";
      expect(build(s, mine, "mine")).toBeNull();
      const plan = repairPlan(s, mine)!;
      expect(plan.sites).not.toContain(deposit);
      expect(plan.sites).not.toContain(mine);
      expect(repairRoad(s, mine)?.error).toBeNull();
      expect(deposit.terrain).toBe("vein");
      expect(mine.building).toBe("mine");
      expect(stats(s).sources.mines.gold).toBe(100);
      expect(parseSave(serialize(s))).toEqual(s);
    },
  );

  it("does not buy a crew or pave anything if a deposit is the only approach", () => {
    const s = classicValley(0);
    s.level = 9;
    s.resources.gold = 50000;
    const gold = getTile(s, 1, 0)!,
      house = getTile(s, 2, 0)!;
    Object.assign(gold, { revealed: true, terrain: "vein" });
    Object.assign(house, {
      revealed: true,
      terrain: "grass",
      building: "house",
    });
    s.explored += 2;
    const before = serialize(s);
    expect(repairRoad(s, house)).toBeUndefined();
    expect(serialize(s)).toBe(before);
  });
});
