import { describe, expect, it } from "vitest";
import {
  type State,
  advance,
  getTile,
  classicValley,
  area,
  stats,
  build,
  COSTS,
  RESTORATION,
  improveWorkshop,
  workshopOffer,
  productionPreview,
  specialtyOffer,
  specialize,
  restoreLandmark,
  isConnected,
  regionAt,
  fertile,
  lostSite,
  towerDiscovery,
  reveal,
  DECORATIONS,
  RESOURCE_KEYS,
} from "../src/game.ts";
import { resourcePanel } from "../src/ui.ts";
import { demoTowns, demoFor } from "../src/demo.ts";
import { parseSave, serialize } from "../src/save.ts";
import { demolish } from "../src/demolition.ts";
import { buildRoad } from "../src/roads.ts";

const at = (s: State, x: number, y: number) => getTile(s, x, y)!;
describe("production and village occupations", () => {
  it("allows a fractional harvest to reach the abundance threshold", () => {
    // Two upgraded farms have eleven fields. With farmers, 19.25 food
    // per cycle is enough to get past the 19-unit spoilage threshold.
    const s = classicValley(0);
    s.level = 7;
    s.resources.gold = 13000;
    s.resources.food = 260;
    for (const t of area(s, at(s, 0, 0), 5)) {
      t.revealed = true;
      t.terrain = "grass";
    }
    s.explored = s.tiles.filter((t) => t.revealed).length;
    const village = at(s, 0, 4);
    village.rank = 7;
    expect(buildRoad(s, at(s, 0, 0), village).error).toBeNull();
    for (const x of [-2, 2]) {
      expect(buildRoad(s, at(s, 0, 2), at(s, x, 2)).error).toBeNull();
      expect(build(s, at(s, x, 3), "road")).toBeNull();
      expect(build(s, at(s, x, 4), "farm")).toBeNull();
      expect(improveWorkshop(s, at(s, x, 4))).toBeNull();
    }
    at(s, -3, 4).fallow = true;
    expect(stats(s)).toMatchObject({
      income: { food: 16.5 },
      supply: { normal: 260, abundant: 390 },
    });
    expect(resourcePanel(s, "food")).toContain("не хватает 4 еды за цикл");
    expect(specialize(s, village, "food")).toBeNull();
    expect(stats(s).income.food).toBe(19.25);
    expect(resourcePanel(s, "food")).toContain("Урожая хватает.");
    // A borderline harvest can cross the target for a few cycles.
    let max = 0;
    for(let i=0;i<400 && max<10;i++) {
      advance(s,9);
      max=Math.max(max,stats(s).supply.percent);
    }
    expect(max).toBe(10);
  });
  it("a free first choice from any quarter, one paid change and an exact forecast", () => {
    const s = demoTowns(),
      edge = at(s, 4, -2),
      hub = at(s, 3, -1);
    hub.rank = 7;
    s.resources.food = stats(s).supply.normal;
    const gold = s.resources.gold;
    const before = serialize(s);
    const offer = specialtyOffer(s, edge, "food")!;
    expect(offer.cost.gold).toBe(0);
    // Both local farms are inside the working mill radius.
    expect(offer.change.food).toBe(5);
    expect(serialize(s)).toBe(before);
    const start = stats(s).income;
    expect(specialize(s, edge, "food")).toBeNull();
    expect(hub.specialty).toBe("food");
    expect(edge.specialty).toBeUndefined();
    expect(stats(s).income.food).toBe(start.food + 5);
    expect(specialize(s, edge, "food")).toBeTruthy();
    expect(s.resources.gold).toBe(gold);
    const change = specialtyOffer(s, hub, "gold")!;
    expect(change).toMatchObject({
      cost: { gold: 500 },
      change: { food: -5, gold: 38.75 },
    });
    expect(specialize(s, edge, "gold")).toBeNull();
    expect(stats(s).income.gold).toBe(start.gold + 38.75);
    expect(s.resources.gold).toBe(gold - 500);
    expect(parseSave(serialize(s))).toEqual(s);
    s.resources.gold = 499;
    expect(specialize(s, edge, "food")).toBeTruthy();
    expect(hub.specialty).toBe("gold");
  });
  it("blocks locked or disconnected villages and never stacks two nearby specialists", () => {
    const s = demoTowns(),
      near = at(s, -4, 3),
      far = at(s, 9, -1);
    const left = at(s, -3, 0);
    left.rank = 1;
    expect(specialize(s, left, "wood")).toBeTruthy();
    left.rank = 7;
    const shared = at(s, -5, 1);
    shared.terrain = "grass";
    const farm = at(s, -5, 2);
    farm.terrain = "grass";
    expect(build(s, farm, "farm")).toBeNull();
    expect(specialize(s, left, "food")).toBeNull();
    expect(stats(s).plots.get(shared)!.bonus).toBe(0.25);
    const before = stats(s).income.food;
    expect(specialize(s, near, "food")).toBeNull();
    expect(stats(s).plots.get(shared)!.bonus).toBe(0.25);
    expect(stats(s).income.food).toBe(before);
    expect(demolish(s, at(s, 8, 0))).toBeNull();
    expect(isConnected(s, far)).toBe(false);
    expect(specialize(s, far, "gold")).toBeTruthy();
    expect(stats(s).income.food).toBe(before);
  });
  it("counts the best farm once per field, including improved yields and fallback if it closes", () => {
    const s = classicValley(0),
      tile = (x: number, y: number) => at(s, x, y);
    s.level = 9;
    s.resources.gold = 30000;
    s.resources.wood = 200;
    for (const t of area(s, tile(0, 0), 5)) {
      t.revealed = true;
      t.terrain = "grass";
    }
    s.explored = s.tiles.filter((t) => t.revealed).length;
    expect(buildRoad(s, tile(1, 0), tile(1, 3)).error).toBeNull();
    const a = tile(2, 0),
      b = tile(2, 2),
      shared = tile(2, 1);
    expect(build(s, a, "farm")).toBeNull();
    expect(improveWorkshop(s, a)).toBeNull();
    const prior = stats(s).income.food;
    const expected = productionPreview(s, b, "farm").food;
    expect(build(s, b, "farm")).toBeNull();
    expect(stats(s).income.food).toBe(prior + expected);
    expect(stats(s).plots.get(shared)).toMatchObject({
      producer: a,
      total: 1.5,
    });
    for (let i = 0; i < 2; i++) expect(improveWorkshop(s, b)).toBeNull();
    expect(stats(s).plots.get(shared)).toMatchObject({ producer: b, total: 2 });
    expect(stats(s).sources.fields.food).toBe(stats(s).fields.size);
    expect(demolish(s, b)).toBeNull();
    expect(stats(s).plots.get(shared)).toMatchObject({
      producer: a,
      total: 1.5,
    });
    expect(b.tier).toBeUndefined();
    expect(parseSave(serialize(s))).toEqual(s);
  });
  it.each([
    [2, -2, "gold", 11000],
    [2, -3, "food", 2400],
    [-3, -4, "wood", 1500],
  ] as const)(
    "forecasts both upgrades at %i,%i for %s and enforces the cap",
    (x, y, resource, gold) => {
      const s = demoTowns(),
        t = at(s, x, y);
      s.resources.food = 0;
      s.resources.wood = 19;
      expect(improveWorkshop(s, t)).toBeTruthy();
      expect(t.tier).toBeUndefined();
      s.resources.wood = 60;
      const starting = s.resources.gold;
      for (let tier = 1; tier < 3; tier++) {
        const before = stats(s).income[resource],
          offer = workshopOffer(s, t)!;
        expect(offer).toMatchObject({
          cost: { gold: gold * tier, wood: 20 * tier },
          next: tier + 1,
          resource,
          error: null,
        });
        expect(offer.gain).toBeGreaterThan(0);
        expect(improveWorkshop(s, t)).toBeNull();
        expect(stats(s).income[resource]).toBeCloseTo(before + offer.gain);
      }
      expect(s.resources.wood).toBe(0);
      expect(s.resources.gold).toBe(starting - 3 * gold);
      expect(workshopOffer(s, t)).toBeUndefined();
      expect(improveWorkshop(s, t)).toBeTruthy();
      expect(parseSave(serialize(s))).toEqual(s);
    },
  );
  it("itemizes every source once before the food modifier and prices the riverbank separately", () => {
    const s = demoTowns();
    at(s, 3, -1).rank = 7;
    s.improvements.ledger = 2;
    expect(improveWorkshop(s, at(s, 2, -2))).toBeNull();
    expect(specialize(s, at(s, 3, -1), "gold")).toBeNull();
    const info = stats(s);
    expect(info.sources).toMatchObject({
      windmill: { food: 2, gold: 16 },
      chapel: { gold: 24 },
      mines: { gold: 100 },
      upgrades: { gold: 50 },
      specialties: { gold: 155 * 0.25 },
      ledger: { gold: 60 },
    });
    const banks = [...info.fields].filter((t) => fertile(s, t));
    expect(banks).toHaveLength(2);
    expect(info.sources.fertile.food).toBe(2);
    for (const r of RESOURCE_KEYS)
      expect(
        Object.values(info.sources).reduce(
          (total, source) => total + source[r],
          0,
        ),
      ).toBe(info.baseIncome[r]);
    s.resources.food = 0;
    expect(stats(s).income.gold).toBeCloseTo(info.baseIncome.gold * 0.9);
    expect(stats(s).income.food).toBe(info.baseIncome.food);
  });
});

describe("landmarks, exploration and decoration", () => {
  it("distinguishes regions, and the watchtower points at a real, hidden, restorable site", () => {
    expect(regionAt({ x: -14, y: 1 })).toBe("pines");
    expect(regionAt({ x: 20, y: 10 })).toBe("highlands");
    expect(regionAt({ x: 0, y: 0 })).toBe("valley");
    const s = demoFor("fog")!.state,
      tower = at(s, -2, 2);
    const target = towerDiscovery(s, tower)!;
    expect(target).toBe(at(s, -4, -2));
    expect(lostSite(s, target)).toBe("chapel");
    expect(target.revealed).toBe(false);
    expect(demolish(s, at(s, -2, 1))).toBeNull();
    expect(towerDiscovery(s, tower)).toBeUndefined();
    s.improvements.scouts = 1;
    expect(towerDiscovery(s, tower)).toBe(target);
    expect(lostSite(s, at(s, 3, 2))).toBeUndefined();
    s.improvements.scouts = 0;
    expect(build(s, at(s, -2, 1), "road")).toBeNull();
    expect(towerDiscovery(s, tower)).toBe(target);
    for (const [x, y] of [
      [-2, -1],
      [-2, -2],
      [-3, -2],
      [-4, -2],
    ])
      expect(reveal(s, at(s, x, y))).toBeNull();
    expect(target).toMatchObject({ building: "chapel", ruined: true });
    expect(towerDiscovery(s, tower)).not.toBe(target);
    expect(stats(s).sources.chapel.gold).toBe(0);
    s.resources.wood = 18;
    expect(restoreLandmark(s, target)).toBeNull();
    expect(stats(s).sources.chapel.gold).toBe(0);
    expect(buildRoad(s, at(s, -2, 0), at(s, -2, -2)).error).toBeNull();
    expect(build(s, at(s, -3, -2), "road")).toBeNull();
    expect(stats(s).sources.chapel.gold).toBe(24);
    expect(parseSave(serialize(s))).toEqual(s);
  });
  it("charges for restoration only once and keeps the chapel intact", () => {
    const s = demoTowns(true),
      site = at(s, -4, -2);
    const cost = RESTORATION.chapel;
    s.resources.wood = cost.wood - 1;
    const before = serialize(s);
    expect(restoreLandmark(s, site)).toBeTruthy();
    expect(serialize(s)).toBe(before);
    s.resources.wood = cost.wood;
    const gold = s.resources.gold;
    expect(restoreLandmark(s, site)).toBeNull();
    expect(restoreLandmark(s, site)).toBeTruthy();
    expect(s.resources.gold).toBe(gold - cost.gold);
    expect(s.resources.wood).toBe(0);
    expect(stats(s).sources.chapel.gold).toBe(24);
    expect(demolish(s, site)).toBeTruthy();
    const saved = parseSave(serialize(s))!;
    expect(at(saved, -4, -2).building).toBe("chapel");
    expect(lostSite(saved, at(saved, -4, -2))).toBeUndefined();
    expect(stats(saved).sources.chapel.gold).toBe(24);
  });
  it.each([true, undefined])(
    "retires an old orchard (ruined=%s) without resetting the town or its roads",
    (ruined) => {
      const s = demoTowns();
      const plot = at(s, 3, 2);
      expect(plot).toMatchObject({ terrain: "grass", revealed: true });
      expect(plot.building).toBeUndefined();
      const expected = serialize(s);
      Object.assign(plot, { building: "orchard", ruined });
      const recovered = parseSave(serialize(s))!;
      expect(serialize(recovered)).toBe(expected);
      expect(at(recovered, 3, 2).ruined).toBeUndefined();
      expect(at(recovered, 3, 1).building).toBe("road");
      expect(stats(recovered).sources).not.toHaveProperty("orchard");
      expect(parseSave(serialize(recovered))).toEqual(recovered);
    },
  );
  it.each(DECORATIONS)(
    "allows %s away from roads, charges once and permits removal",
    (kind) => {
      const s = classicValley(0);
      s.level = 9;
      s.banner = "berry";
      s.bellsMuted = true;
      const n = at(s, 3, 4);
      n.revealed = true;
      n.terrain = "grass";
      s.explored++;
      const gold = s.resources.gold;
      expect(build(s, n, kind)).toBeNull();
      expect(build(s, n, kind)).toBeTruthy();
      expect(s.resources.gold).toBe(gold - COSTS[kind].gold);
      expect(isConnected(s, n)).toBe(true);
      expect(parseSave(serialize(s))).toEqual(s);
      expect(demolish(s, n)).toBeNull();
      expect(n.building).toBeUndefined();
    },
  );
  it("rejects foreign styles, assignments to satellites, illegal tiers and fake ruins", () => {
    for (const wrong of [{ banner: "cherry" }, { bellsMuted: "yes" }]) {
      expect(
        parseSave(
          JSON.stringify({ ...JSON.parse(serialize(demoTowns())), ...wrong }),
        ),
      ).toBeNull();
    }
    for (const fields of [
      { specialty: "food" },
      { tier: 2 },
      { ruined: true },
    ]) {
      const s = demoTowns();
      Object.assign(at(s, 4, -2), fields);
      expect(parseSave(serialize(s))).toBeNull();
    }
  });
});
