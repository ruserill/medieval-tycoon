import { describe, expect, it } from "vitest";
import {
  type Buildable, type Tile, UNLOCK, build, buildCost, buildError, buyImprovement,
  canDemolish, canReplaceWithRoad, canReveal, clearancePlan, clearTerrain, exploration, extendWorld,
  getTile, groundPlan, growForest, improvementOffer, landStrength, newGame, pave,
  plotWork, prepareGround, productionTiles, reclaimGround, researchLock, restoreLandmark,
  restoreSoil, reveal, riftPlot, sitePlans, soilAt, studyRanks,
} from "../src/game.ts";
import { demolish, demolitionPlan, resumeFarming } from "../src/demolition.ts";
import { bridgePlans, buildRoad, repairPlan, roadChoices } from "../src/roads.ts";
import { improvementsMenu, studyConfirmation } from "../src/ui.ts";

const cases = [
  { soil: "smallRift", name: "Малый разлом", d: 46, work: 145, gold: 200000, clay: 25, x: -36, y: 12 },
  { soil: "largeRift", name: "Большой разлом", d: 66, work: 759, gold: 1200000, clay: 150, x: -65, y: 21 },
] as const;

function setup(soil: typeof cases[number]["soil"]) {
  const s = newGame(0, 0);
  s.level = 23;
  s.resources.gold = 2000000;
  s.clay = 200;
  const t = getTile(s, 2, 0)!;
  t.revealed = true;
  t.soil = soil;
  s.explored++;
  return { s, t };
}

describe("rift filling research", () => {
  it("requires level 18, 25 existing ranks and 1200 gems, then counts once", () => {
    const s = newGame(0, 0);
    s.level = 17;
    s.resources.gold = 55000000;
    s.gems.balance = 1200;
    Object.assign(s.improvements, { strength: 10, purse: 8, ledger: 6, dailySkips: 1 });
    expect(buyImprovement(s, "riftFill", "gems")).toContain("18");
    s.level = 18;
    expect(buyImprovement(s, "riftFill", "gems")).toContain("24 / 25");
    s.gems.rank = 1;
    expect(studyRanks(s)).toBe(25);
    for (const html of [improvementsMenu(s), studyConfirmation(s, "riftFill", 0, 1200)]) {
      expect(html).toMatch(/Малый разлом · 200\sтыс\. золота и 25 глины/);
      expect(html).toMatch(/Большой · 1,2\sмлн золота и 150 глины/);
      expect(html).toMatch(/150 глины[\s\S]{1,140}Гемы 1\s200/);
    }
    expect(improvementOffer(s, "riftFill")).toMatchObject({ price: 0, gemPrice: 1200 });
    expect(buyImprovement(s, "riftFill")).toMatch(/золотом/);
    expect(s.resources.gold).toBe(55000000);
    expect(s.gems.balance).toBe(1200);
    s.gems.balance--;
    expect(buyImprovement(s, "riftFill", "gems")).toBeTruthy();
    expect(s.improvements.riftFill).toBe(0);
    s.gems.balance++;
    expect(buyImprovement(s, "riftFill", "gems")).toBeNull();
    expect(s.gems.balance).toBe(0);
    expect(studyRanks(s)).toBe(26);
    expect(buyImprovement(s, "riftFill", "gems")).toBe("Изучено");
    s.level = 38;
    expect(improvementOffer(s, "riftFill").price).toBe(55000000);
  });

  it("keeps the offer and any dormant rank out of older worlds", () => {
    const s = newGame(0, 0);
    s.level = 23;
    s.geography = 3;
    expect(researchLock(s, "riftFill")).toBe("Нет в продаже");
    expect(improvementsMenu(s)).not.toContain('data-study="riftFill"');
    s.improvements.riftFill = 1;
    expect(studyRanks(s)).toBe(0);
    s.geography = 4;
    expect(studyRanks(s)).toBe(1);
  });
});

describe.each(cases)("$name", ({ soil, name, d, work, gold, clay, x, y }) => {
  it("charges only the remaining work and opens the frontier without filling the rift", () => {
    const s = newGame(0, 0);
    s.level = 10;
    s.improvements.discount = 5;
    s.improvements.strength = 10;
    const edge = getTile(s, 22, 0)!;
    edge.revealed = true;
    extendWorld(s, [edge]);
    const t = getTile(s, x, y)!;
    const beyond = getTile(s, x - 1, y)!;
    getTile(s, x + 1, y)!.revealed = true;
    s.explored += 2;
    const before = s.explored;
    expect(t.soil).toBe(soil);
    const hp = plotWork(t);
    s.resources.gold = hp * 90 - 1;
    for (let done = 0; done + 11 < hp; done += 11)
      expect(reveal(s, t)).toBeNull();
    const last = hp % 11;
    expect(exploration(s, t)).toMatchObject({ left: 1, step: last, cost: { gold: last * 90 } });
    expect(reveal(s, t)).toBeTruthy();
    expect(t.revealed).toBe(false);
    expect(canReveal(s, beyond)).toBe(false);
    s.resources.gold++;
    expect(reveal(s, t)).toBeNull();
    expect([s.resources.gold, s.explored, t.soil]).toEqual([0, before + 1, soil]);
    expect(canReveal(s, beyond)).toBe(true);
    s.resources.gold = 990;
    expect(reveal(s, beyond)).toBeNull();
    expect(reclaimGround(s, t)).toContain("Засыпка разломов");
  });

  it("blocks removal, resowing, foundation work and all construction even with a stored crane", () => {
    const { s, t } = setup(soil);
    s.improvements.riftFill = 1;
    s.storedCranes = 1;
    const before = { ...t };
    expect(clearancePlan(s, t)).toBeUndefined();
    expect(canDemolish(t)).toBe(false);
    expect(canReplaceWithRoad(t)).toBe(false);
    expect(demolitionPlan(s, t)).toBeUndefined();
    expect(demolish(s, t)).toBeTruthy();
    expect(resumeFarming(s, t)).toBeTruthy();
    expect(restoreLandmark(s, t)).toBeTruthy();
    expect(growForest(s, t)).toBeTruthy();
    expect(clearTerrain(s, t, true)).toBeTruthy();
    expect(pave(s, t)).toBeTruthy();
    for (const kind of Object.keys(UNLOCK) as Buildable[]) {
      if (s.level < UNLOCK[kind]) continue;
      expect(buildError(s, t, kind), kind).toMatch(/засыпьте/);
      expect(build(s, t, kind, true), kind).toBeTruthy();
    }
    expect(t).toEqual(before);
    expect([s.resources.gold, s.clay, s.storedCranes]).toEqual([2000000, 200, 1]);
  });

  it("rounds the work in two stages and uses ordinary tap strength", () => {
    const s = newGame(0, 0);
    const t: Tile = { x: d, y: 0, terrain: "grass", biome: "meadow", soil, revealed: false };
    expect(plotWork(t)).toBe(work);
    expect(plotWork({ ...t, find: "chest" })).toBe(work * 3);
    expect(exploration(s, t)).toMatchObject({ total: work, remaining: work * 100 });
    const ordinary = { ...t, soil: undefined };
    s.improvements.strength = 5;
    s.improvements.riftFill = 1;
    expect(landStrength(s, t)).toBe(landStrength(s, ordinary));
    expect(plotWork({ ...t, x: soil === "smallRift" ? 50 : 67 })).toBe(soil === "smallRift" ? 158 : 773);
  });

  it("prevents roads, automatic repairs and bridge approaches until the rift has been filled", () => {
    const { s, t } = setup(soil);
    s.improvements.riftFill = 1;
    s.improvements.grading = 1;
    s.materials.stone = 1000;
    const from = getTile(s, 1, 0)!;
    const to = getTile(s, 3, 0)!;
    from.revealed = to.revealed = true;
    expect(sitePlans(s, t)).toEqual([]);
    expect(build(s, t, "road", true)).toMatch(/разлом/);
    expect(buildRoad(s, t, t).error).toMatch(/разлом/);
    expect(buildRoad(s, from, to, { hire: true, paved: true })).toMatchObject({
      error: expect.stringMatching(/разлом/),
    });
    expect(prepareGround(s, [from, t, to], true, true)).toMatch(/разлом/);
    expect(roadChoices(s, from).has(to)).toBe(false);
    expect([from.building, t.building, to.building]).toEqual([undefined, undefined, undefined]);
    to.building = "house";
    expect(repairPlan(s, to)).toBeUndefined();
    delete to.building;
    to.biome = "river";
    to.terrain = "water";
    getTile(s, 4, 0)!.revealed = true;
    expect(bridgePlans(s, to)).toEqual([]);
    expect([s.resources.gold, s.materials.stone, s.clay]).toEqual([2000000, 1000, 200]);
    expect(reclaimGround(s, t)).toBeNull();
    expect(bridgePlans(s, to)).toHaveLength(1);
    expect(buildRoad(s, from, t).error).toBeNull();
    expect(t).toMatchObject({ building: "road", soil: "filledRift" });
  });

  it("requires both studies and the separate planting option, then charges both jobs atomically", () => {
    const { s, t } = setup(soil);
    s.fillRiftsOnPlanting = true;
    s.improvements.riftFill = 1;
    expect(build(s, t, "forest")).toMatch(/засыпьте/);
    s.improvements.riftFill = 0;
    s.improvements.gardening = 1;
    expect(build(s, t, "forest")).toMatch(/Засыпка разломов/);
    s.improvements.riftFill = 1;
    delete s.fillRiftsOnPlanting;
    expect(build(s, t, "forest")).toMatch(/настройках/);
    expect([s.resources.gold, s.clay, t.soil]).toEqual([2000000, 200, soil]);
    s.fillRiftsOnPlanting = true;
    expect(sitePlans(s, t)).toEqual([]);
    const total = gold + 8500;
    expect(buildCost(s, "forest", 2, t)).toMatchObject({ gold: total, clay });
    for (const [coins, stock] of [[total - 1, clay], [total, clay - 1]]) {
      s.resources.gold = coins;
      s.clay = stock;
      expect(build(s, t, "forest", false, 2)).toBeTruthy();
      expect([s.resources.gold, s.clay, t.soil, t.terrain]).toEqual([coins, stock, soil, "grass"]);
    }
    s.clay = clay;
    expect(build(s, t, "forest", false, 2)).toBeNull();
    expect([s.resources.gold, s.clay]).toEqual([0, 0]);
    expect(t).toMatchObject({ soil: "filledRift", terrain: "forest", planted: true, forestLevel: 2 });
    expect(clearTerrain(s, t)).toBeNull();
    expect(t).toMatchObject({ soil: "filledRift", terrain: "grass" });
  });

  it("quotes the full job and changes only the paid plot, once", () => {
    const { s, t } = setup(soil);
    const near = getTile(s, 1, 0)!;
    expect(riftPlot(t)).toBe(true);
    expect(groundPlan(s, t)).toMatchObject({
      name, soil, action: "Засыпать", result: "Луг", cost: { gold, clay },
    });
    expect(groundPlan(s, { ...t, revealed: false })).toBeUndefined();
    expect(groundPlan(s, { ...t, building: "house" })).toBeUndefined();
    expect(groundPlan(s, { ...t, find: "rubble" })).toBeUndefined();
    expect(groundPlan(s, { ...t, partOf: 0 })).toBeUndefined();
    expect(reclaimGround(s, t)).toContain("Засыпка разломов");
    expect(productionTiles(s, near, "farm")).not.toContain(t);
    s.improvements.riftFill = 1;
    expect(reclaimGround(s, { ...t })).toBeTruthy();
    expect(s.resources.gold).toBe(2000000);
    expect(s.clay).toBe(200);
    for (const [coins, stock] of [[gold - 1, clay], [gold, clay - 1]]) {
      s.resources.gold = coins;
      s.clay = stock;
      expect(reclaimGround(s, t)).toBeTruthy();
      expect([s.resources.gold, s.clay, soilAt(t)]).toEqual([coins, stock, soil]);
    }
    s.clay = clay;
    expect(reclaimGround(s, t)).toBeNull();
    expect([s.resources.gold, s.clay]).toEqual([0, 0]);
    expect(t).toMatchObject({ soil: "filledRift", terrain: "grass", biome: "meadow" });
    expect(riftPlot(t)).toBe(false);
    expect(soilAt(t)).toBeUndefined();
    expect(groundPlan(s, t)).toBeUndefined();
    expect(productionTiles(s, near, "farm")).toContain(t);
    expect(sitePlans(s, t)).toContain("farm");
    expect(reclaimGround(s, t)).toBeTruthy();
  });

  it("validates the original soil, occupied ground and the permanent marker on load", () => {
    const { s, t } = setup(soil);
    const filled: Tile = { ...t, soil: "filledRift" };
    expect(restoreSoil(s, { ...t }, t)).toBe(true);
    expect(restoreSoil(s, filled, t)).toBe(false);
    s.improvements.riftFill = 1;
    expect(restoreSoil(s, filled, t)).toBe(true);
    expect(restoreSoil(s, { ...filled, building: "house" }, t)).toBe(true);
    expect(restoreSoil(s, { ...filled, terrain: "forest", planted: true }, t)).toBe(true);
    expect(restoreSoil(s, { ...filled, revealed: false }, t)).toBe(false);
    expect(restoreSoil(s, { ...filled, soil: "cleared" }, t)).toBe(false);
    expect(restoreSoil(s, filled, { ...t, soil: "desert", biome: "sand" })).toBe(false);
    expect(restoreSoil(s, { ...t, soil: undefined }, t)).toBe(false);
    expect(restoreSoil(s, { ...t, soil: soil === "smallRift" ? "largeRift" : "smallRift" }, t)).toBe(false);
    expect(restoreSoil(s, { ...t, find: "rubble" }, t)).toBe(false);
    expect(restoreSoil(s, { ...t, revealed: false, find: "rubble" }, t)).toBe(false);
    expect(restoreSoil(s, { ...t, revealed: false, find: "chest" }, t)).toBe(true);
    expect(restoreSoil(s, { ...t, find: "chest" }, t)).toBe(false);
    expect(restoreSoil(s, { ...t, building: "house" }, t)).toBe(false);
    expect(restoreSoil(s, { ...t, building: "road" }, t)).toBe(false);
    expect(restoreSoil(s, { ...t, terrain: "forest" }, t)).toBe(false);
  });
});
