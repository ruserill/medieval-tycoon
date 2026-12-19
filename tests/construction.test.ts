import { describe, expect, it } from "vitest";
import {
  type Tile,
  newGame,
  seedValley,
  getTile,
  housePreview,
  buildCost,
  growForest,
  build,
  clearTerrain,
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
import {
  planRoad,
  buildRoad,
  bridgePreviews,
  plannedSpans,
  roadChoices,
  repairPlan,
  repairRoad,
} from "../src/roads.ts";
import { demolish, demolitionPlan, resumeFarming } from "../src/demolition.ts";
import { demoTowns } from "../src/demo.ts";
import { journeys } from "../src/traffic.ts";
import { decodeSave, serialize } from "../src/save.ts";

// Clear an area without moving either the manor or the villages.
function fixture() {
  // Geometry fixture for compact legacy settlements. Expanded layouts are
  // covered separately by towns.test.ts and the full campaign route.
  const s = seedValley(0);
  s.level = 9;
  s.resources.gold = 30000;
  s.resources.wood = 100;
  s.resources.food = 210;
  const tile = (x: number, y: number) => getTile(s, x, y)!;
  const home = tile(0, 0);
  for (const t of area(s, home, 5)) {
    t.revealed = true;
    t.terrain = "grass";
  }
  s.explored = s.tiles.filter((t) => t.revealed).length;
  return { s, tile, home };
}

describe("gem decorations", () => {
  it.each([
    ["lantern", 1],
    ["garden", 1],
    ["well", 2],
  ] as const)(
    "charges %s once, protects it from roads and gives no demolition refund",
    (kind, price) => {
      const { s, tile } = fixture();
      const t = tile(1, 1);
      const stock = { ...s.resources };
      s.level = 2;
      expect(build(s, t, kind)).toMatch(/уровне 3/);
      s.level = 3;
      s.gems.balance = price - 1;
      expect(build(s, t, kind)).toMatch(/гемов/);
      expect(s.gems.balance).toBe(price - 1);
      s.gems.balance = price;
      t.terrain = "forest";
      expect(build(s, t, kind)).toMatch(/луг/);
      expect(s.gems.balance).toBe(price);
      t.terrain = "grass";
      expect(build(s, t, kind)).toBeNull();
      expect(s.gems.balance).toBe(0);
      expect(build(s, t, "road", true)).toMatch(/украшение/);
      expect(
        buildRoad(s, tile(0, 1), tile(2, 1), { replace: true }).error,
      ).toMatch(/украшение/);
      expect(t.building).toBe(kind);
      expect(s.resources).toEqual(stock);
      expect(demolish(s, t)).toBeNull();
      expect(s.gems.balance).toBe(0);
    },
  );
});

describe("settler families", () => {
  it("does not block a house or reduce other income when the food stock is empty", () => {
    const s = demoTowns();
    s.improvements.ledger = 10;
    getTile(s, -2, 7)!.building = "royalMine";
    const t = getTile(s, 1, 1)!;
    for (const stock of [0, 295, 1000]) {
      s.resources.food = stock;
      const raw = serialize(s);
      expect(housePreview(s, t)).toMatchObject({
        connected: true,
        employed: false,
        gold: 18,
      });
      expect(buildError(s, t, "house")).toBeNull();
      expect(serialize(s)).toBe(raw);
    }
    const p = housePreview(s, t);
    expect(p.delta.gold).toBeGreaterThan(0);
    const before = stats(s).income.gold;
    s.resources.food = 0;
    expect(build(s, t, "house")).toBeNull();
    expect(stats(s).income.gold - before).toBeCloseTo(p.delta.gold);
  });
  it("charges only gold, reserves a place even when empty and releases it on demolition", () => {
    const { s, tile } = fixture();
    const remote = tile(-4, -2),
      home = tile(0, 1);
    s.level = 1;
    expect(buildError(s, home, "house")).toContain("2");
    for (const level of [2, 8, 11]) {
      s.level = level;
      expect(buildCost(s, "house")).toEqual({ gold: 1500, wood: 0, food: 0 });
    }
    s.resources.gold = 1499;
    expect(build(s, remote, "house")).toMatch(/Не хватает/);
    s.resources.gold = 5000;
    const original = { ...s.resources },
      before = stats(s);
    expect(build(s, remote, "house")).toBeNull();
    expect(s.resources).toEqual({ ...original, gold: 3500 });
    expect(stats(s).housing).toMatchObject({ built: 1, limit: 1, free: 0 });
    expect(stats(s).population).toBe(before.population);
    expect(stats(s).sources.houses.gold).toBe(0);
    expect(build(s, home, "house")).toMatch(/деревню/);
    expect(s.resources.gold).toBe(3500);
    expect(demolish(s, remote)).toBeNull();
    expect(build(s, home, "house")).toBeNull();
    const after = stats(s);
    expect(after.population - before.population).toBe(4);
    expect(after.sources.houses.gold).toBe(18);
  });
  it("retains homes over the limit if a village loses its road and in a reloaded save", () => {
    const { s, tile, home } = fixture();
    expect(buildRoad(s, home, tile(0, 4)).error).toBeNull();
    expect(build(s, tile(-1, 0), "house")).toBeNull();
    expect(build(s, tile(1, 0), "house")).toBeNull();
    expect(demolish(s, tile(0, 2))).toBeNull();
    const loaded = decodeSave(serialize(s))!;
    expect(stats(loaded).housing).toMatchObject({
      built: 2,
      limit: 1,
      free: 0,
    });
    expect(stats(loaded).sources.houses.gold).toBe(36);
    expect(build(loaded, getTile(loaded, 0, -1)!, "house")).toMatch(/деревню/);
    expect(build(loaded, getTile(loaded, 0, 2)!, "road")).toBeNull();
    expect(stats(loaded).housing).toMatchObject({
      built: 2,
      limit: 2,
      free: 0,
    });
  });
  it("counts a working corner mine just once and excludes idle, cut-off and distant employers", () => {
    const { s, tile, home } = fixture();
    const plot = tile(1, 0);
    const mine = tile(3, 2);
    mine.terrain = "vein";
    expect(build(s, plot, "house")).toBeNull();
    expect(build(s, mine, "mine")).toBeNull();
    const base = () => stats(s).sources.houses.gold;
    expect(base()).toBe(18);
    expect(buildRoad(s, home, tile(0, 1)).error).toBeNull();
    expect(buildRoad(s, tile(0, 1), tile(4, 1)).error).toBeNull();
    expect(base()).toBe(22);
    const mill = tile(2, 0);
    const tree = tile(2, -1);
    tree.terrain = "forest";
    expect(build(s, mill, "lumber")).toBeNull();
    expect(base()).toBe(22);
    expect(demolish(s, tile(3, 1))).toBeNull();
    expect(base()).toBe(22);
    tree.terrain = "grass";
    expect(base()).toBe(18);
    expect(build(s, tile(3, 1), "road")).toBeNull();
    delete mine.building;
    const far = tile(4, 2);
    far.terrain = "vein";
    expect(build(s, far, "mine")).toBeNull();
    expect(base()).toBe(18);
  });
  it("prices the loss of the last wheat plot, including a change to food and jobs, without touching the board", () => {
    const { s, tile } = fixture();
    const lot = tile(1, 0),
      farm = tile(2, 0);
    s.improvements.homesteads = 1;
    for (const n of area(s, farm, 1))
      if (n !== farm && n !== lot) n.fallow = true;
    expect(build(s, farm, "farm")).toBeNull();
    const before = stats(s),
      raw = serialize(s);
    expect(before.housing.workplaces.has(farm)).toBe(true);
    const preview = housePreview(s, lot, before);
    expect(preview.connected).toBe(true);
    expect(preview.employed).toBe(false);
    expect(preview.delta.food).toBe(-1);
    expect(serialize(s)).toBe(raw);
    expect(build(s, lot, "house")).toBeNull();
    const after = stats(s);
    expect(after.housing.workplaces.has(farm)).toBe(false);
    expect(after.income.gold - before.income.gold).toBeCloseTo(
      preview.delta.gold,
    );
    expect(after.income.food).toBe(preview.harvest);
    delete tile(3, 1).fallow;
    expect(stats(s).sources.houses.gold).toBe(22);
  });
});

describe("straight roads and bridges", () => {
  it("crosses twice on a straight road only if there is a bank between the spans", () => {
    const { s, tile, home } = fixture();
    const end = tile(0, 4);
    for (const y of [1, 3]) tile(0, y).terrain = "water";
    expect(buildRoad(s, home, end)).toMatchObject({
      bridges: 2,
      price: 24,
      error: null,
    });
    expect(tile(0, 2).building).toBe("road");
    expect(isConnected(s, end)).toBe(true);
    expect(decodeSave(serialize(s))).toEqual(s);
  });

  it("cannot auto-repair over a wide river, and can find a one-cell ford off the straight line", () => {
    const { s, tile } = fixture();
    const end = tile(0, 4);
    for (let x = -5; x <= 5; x++)
      for (const y of [1, 2]) tile(x, y).terrain = "water";
    const before = serialize(s);
    expect(repairPlan(s, end)).toBeUndefined();
    expect(repairRoad(s, end)).toBeUndefined();
    expect(serialize(s)).toBe(before);
    tile(1, 2).terrain = "grass";
    expect(repairRoad(s, end)).toMatchObject({ bridges: 1, error: null });
    expect(tile(1, 1).building).toBe("bridge");
    expect(isConnected(s, end)).toBe(true);
  });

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
    tile(2, 0).building = "well";
    reject();
    reject(tile(2, 0));
    delete tile(2, 0).building;
    tile(2, 0).revealed = false;
    reject();
    tile(2, 0).revealed = true;
    tile(2, 0).terrain = "water";
    tile(3, 0).revealed = false;
    reject(tile(2, 0));
    tile(3, 0).revealed = true;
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
    "rejects two water tiles on the %s axis and saves a single straight span",
    (axis) => {
      const { s, tile, home } = fixture();
      const at = (d: number, offset = 0) =>
        axis === "x" ? tile(d, offset) : tile(offset, d);
      for (const n of [1, 2]) at(n).terrain = "water";
      const end = at(3);
      const sideways = at(2, 1);
      expect(build(s, sideways, "road")).toBeNull();
      const before = serialize(s);
      expect(roadChoices(s, home).has(end)).toBe(false);
      expect(bridgePreviews(roadChoices(s, home)).size).toBe(0);
      expect(buildRoad(s, home, at(1)).error).toMatch(/одну клетку воды/);
      expect(buildRoad(s, home, at(2)).error).toMatch(/одну клетку воды/);
      for (const [a, b] of [
        [home, end],
        [end, home],
      ]) {
        expect(buildRoad(s, a, b, { hire: true, replace: true }).error).toMatch(
          /одну клетку воды/,
        );
        expect(serialize(s)).toBe(before);
      }
      at(1).terrain = "grass";
      const choices = roadChoices(s, home);
      expect(choices.get(at(2))).toMatchObject({
        bridges: 1, price: 16, axis, error: null,
      });
      expect(bridgePreviews(choices).get(at(2))).toBe(choices.get(at(2)));
      expect(plannedSpans(choices.get(at(2))!).get(at(2))).toBe(axis);
      expect(choices.get(end)).toMatchObject({
        bridges: 1,
        price: 24,
        axis,
        error: null,
      });
      expect(buildRoad(s, end, home)).toMatchObject({
        bridges: 1,
        price: 24,
        axis,
        error: null,
      });
      expect(at(1).building).toBe("road");
      expect(at(2)).toMatchObject({
        terrain: "water",
        building: "bridge",
        bridgeAxis: axis,
      });
      expect(isConnected(s, at(2))).toBe(true);
      expect(isConnected(s, end)).toBe(true);
      expect(isConnected(s, sideways)).toBe(false);
      expect(buildRoad(s, sideways, at(2, -1)).error).toMatch(/поперёк/);
      expect(buildRoad(s, home, at(2)).error).toBeTruthy();
      expect(decodeSave(serialize(s))).toEqual(s);
      at(2).bridgeAxis = axis === "x" ? "y" : "x";
      expect(decodeSave(serialize(s))).toBeNull();
      at(2).bridgeAxis = axis;
      delete end.building;
      expect(decodeSave(serialize(s))).toBeNull();
    },
  );

  it("can finish at the bridge, reload, continue later or remove the approach", () => {
    const s = newGame(0, 0);
    s.level = 2;
    const [a, shore, river, beyond] = [-2, -3, -4, -5].map(y => getTile(s, 0, y)!);
    for (const t of [a, shore, river, beyond]) {
      t.revealed = true;
      s.explored++;
    }
    const before = serialize(s);
    const choices = roadChoices(s, a);
    expect([shore, river, beyond].map(t => choices.get(t)?.price)).toEqual([16, 24, 32]);
    expect(bridgePreviews(choices).get(river)?.sites).toEqual([a, shore, river]);
    expect(serialize(s)).toBe(before);
    s.resources.gold = 24;
    expect(buildRoad(s, a, river).error).toBeNull();
    expect(s.resources.gold).toBe(0);
    expect(river).toMatchObject({ building: "bridge", bridgeAxis: "y", bridgeEnd: -1 });
    expect(beyond.building).toBeUndefined();
    const saved = serialize(s);
    const copy = decodeSave(saved)!;
    const bank = getTile(copy, 0, -5)!;
    expect(bank.building).toBeUndefined();
    copy.resources.gold = 8;
    expect(buildRoad(copy, bank, getTile(copy, 0, -4)!).error).toBeNull();
    expect(copy.resources.gold).toBe(0);
    expect(isConnected(copy, bank)).toBe(true);
    expect(decodeSave(serialize(copy))).toBeTruthy();

    river.bridgeEnd = 1;
    expect(decodeSave(serialize(s))).toBeNull();
    river.bridgeEnd = -1;
    expect(demolish(s, shore)).toBeNull();
    expect(river.building).toBeUndefined();
    expect(river.bridgeEnd).toBeUndefined();
    expect(decodeSave(serialize(s))).toBeTruthy();
  });

  it("orients the bridge by the last leg of a bent route and leaves the far bank untouched", () => {
    const { s, tile, home } = fixture();
    const water = tile(2, 2), far = tile(3, 2);
    water.terrain = "water";
    far.terrain = "hill";
    const plan = planRoad(s, home, water, { bend: "y" });
    expect(plan).toMatchObject({ error: null, price: 32, axis: "y", bridges: 1 });
    expect(plannedSpans(plan).get(water)).toBe("x");
    expect(buildRoad(s, home, water, { bend: "y" }).error).toBeNull();
    expect(water).toMatchObject({ building: "bridge", bridgeAxis: "x", bridgeEnd: 1 });
    expect(far.terrain).toBe("hill");
    expect(far.building).toBeUndefined();
    expect(decodeSave(serialize(s))).toBeTruthy();
  });

  it("charges only the purchased paving and rejects an open sea or lake as B", () => {
    const { s, tile, home } = fixture();
    s.level = 12;
    const river = tile(2, 0);
    river.terrain = "water";
    for (const biome of ["sea", "lake"] as const) {
      river.biome = biome;
      expect(buildRoad(s, home, river).error).toMatch(/только через реку/);
      expect(roadChoices(s, home).has(river)).toBe(false);
    }
    river.biome = "river";
    s.resources.gold = 8000;
    s.materials.stone = 100;
    const choice = bridgePreviews(roadChoices(s, home, true)).get(river);
    expect(choice).toMatchObject({ price: 8000, stone: 100, paved: true, bridges: 1 });
    expect(buildRoad(s, home, river, { paved: true }).error).toBeNull();
    expect(river).toMatchObject({ building: "bridge", paved: true });
    expect([s.resources.gold, s.materials.stone]).toEqual([0, 0]);
    expect(tile(3, 0).building).toBeUndefined();
  });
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
        population: 420 + 35 + 4,
        baseIncome: { gold: 235 + 80 + 18 },
        income: { gold: 333 },
      });
      const saved = decodeSave(serialize(s))!;
      expect(isConnected(saved, getTile(saved, 3, 5)!)).toBe(true);
      expect(stats(saved).roads).toEqual(stats(s).roads);
      delete tile(0, 2).building;
      expect(isConnected(s, end)).toBe(false);
      expect(stats(s).population).toBe(420);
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
    for (let x = 6; x <= 9; x++)
      while (!tile(x, -1).revealed) expect(reveal(s, tile(x, -1))).toBeNull();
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
      population: 420 + 2 * 35,
      baseIncome: { gold: 235 + 2 * 80 },
      income: { gold: 395 },
    });
    const persisted = decodeSave(serialize(s))!;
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
    expect(stats(s).baseIncome).toMatchObject({ food: 6, wood: 1 });
    expect(stats(s).income).toEqual(stats(s).baseIncome);
  });
});

describe("farm, sawmill and forest prices", () => {
  it.each([
    ["farm", 6, 3000],
    ["lumber", 8, 8000],
  ] as const)(
    "charges the exact price for %s at level %i",
    (kind, level, price) => {
      const { s, tile } = fixture();
      const plot = tile(0, 2);
      tile(1, 3).terrain = "forest";
      s.level = level - 1;
      expect(build(s, tile(0, 1), "road")).toBeNull();
      s.resources = { gold: price, wood: 0, food: 0 };
      expect(build(s, plot, kind)).toMatch(/уровне/);
      expect(s.resources.gold).toBe(price);
      s.level = level;
      s.resources.gold--;
      expect(build(s, plot, kind)).toMatch(/ресурсов/);
      expect(s.resources.gold).toBe(price - 1);
      expect(plot.building).toBeUndefined();
      s.resources.gold++;
      expect(build(s, plot, kind)).toBeNull();
      expect(s.resources.gold).toBe(0);
      expect(plot.building).toBe(kind);
    },
  );

  it("charges each forest rank once and replaces the previous gold yield", () => {
    const { s, tile } = fixture();
    const plot = tile(1, 3);
    const plant = () => build(s, plot, "forest");
    const improve = () => growForest(s, plot);
    for (const [level, price, oldYield, nextYield, action] of [
      [2, 700, 0, 1, plant],
      [11, 8500, 1, 2, improve],
      [51, 350000, 2, 4, improve],
    ] as const) {
      s.level = level - 1;
      s.resources.gold = price;
      expect(action()).toMatch(/уровне/);
      expect(s.resources.gold).toBe(price);
      s.level = level;
      s.resources.gold--;
      expect(action()).toMatch(/Не хватает/);
      expect(s.resources.gold).toBe(price - 1);
      expect(stats(s).sources.woodland.gold).toBe(oldYield);
      s.resources.gold++;
      expect(action()).toBeNull();
      expect(s.resources.gold).toBe(0);
      expect(stats(s).sources.woodland.gold).toBe(nextYield);
      expect(stats(s).forests).toBe(1);
    }
    expect(decodeSave(serialize(s))).toEqual(s);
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
      s.resources.food = 0; // Isolate the seven new units from spoilage.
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
    expect(isConnected(s, tile(1, 2))).toBe(false);
    expect(build(s, tile(0, 2), "farm")).toBeNull();
    expect(build(s, tile(2, 1), "farm")).toMatch(/дорога/);
    expect(isConnected(s, tile(1, 2))).toBe(true);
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
    expect(productionPreview(s, center, "lumber").wood).toBe(1);
    expect(build(s, center, "lumber")).toBeNull();
    expect(stats(s).income.wood).toBe(1);
    for (const t of area(s, center, 1)) {
      if (t.terrain === "grass" && !t.building)
        expect(build(s, t, "forest")).toBeNull();
    }
    expect(stats(s).timber.size).toBe(7);
    expect(advance(s, 9).wood).toBe(7);
    expect(corner.terrain).toBe("forest");
    expect(center.terrain).toBe("grass");
    expect(decodeSave(serialize(s))).toEqual(s);
  });

  it("shares woodland, migrates older lumber sites, and stops producing when disconnected", () => {
    const { s, tile } = fixture();
    const a = tile(0, 2),
      b = tile(1, 1);
    expect(build(s, tile(0, 1), "road")).toBeNull();
    tile(1, 2).terrain = "forest";
    tile(2, 1).terrain = "forest";
    expect(build(s, a, "lumber")).toBeNull();
    expect(productionPreview(s, b, "lumber").wood).toBe(1);
    expect(build(s, b, "lumber")).toBeNull();
    expect(stats(s).income.wood).toBe(2);
    a.terrain = "forest";
    const restored = decodeSave(serialize(s))!;
    expect(getTile(restored, 0, 2)).toMatchObject({
      terrain: "grass",
      building: "lumber",
    });
    expect(stats(restored).income.wood).toBe(2);
    delete tile(0, 1).building;
    expect(stats(s).income.wood).toBe(0);
  });
});

describe("earthworks for roads", () => {
  it("quotes and charges one crew for a line with hills, a forest and a bridge", () => {
    const { s, home, tile } = fixture();
    const end = tile(4, 0);
    tile(1, 0).terrain = "hill";
    tile(2, 0).terrain = "water";
    tile(3, 0).terrain = "forest";
    end.terrain = "hill";
    const wood = s.resources.wood;
    const original = serialize(s);
    const quote = planRoad(s, home, end);
    expect(quote).toMatchObject({
      price: 29032,
      bridges: 1,
      error: null,
      earthworks: {
        price: 29000,
        hire: 19000,
        fee: 10000,
        hills: 2,
        clay: 2,
        wood: 1,
      },
    });
    expect(roadChoices(s, home).get(end)).toEqual(quote);
    expect(buildRoad(s, home, end).error).toMatch(/землекопы/);
    expect(serialize(s)).toBe(original);
    s.resources.gold = 29031.99;
    const tooLittle = serialize(s);
    expect(buildRoad(s, home, end, { hire: true }).error).toMatch(
      /землекопами/,
    );
    expect(serialize(s)).toBe(tooLittle);
    s.resources.gold = 29032;
    tile(3, 0).building = "house";
    const blocked = serialize(s);
    expect(
      buildRoad(s, home, end, { replace: true, hire: true }).error,
    ).toMatch(/перекрыт/);
    expect(serialize(s)).toBe(blocked);
    delete tile(3, 0).building;
    expect(buildRoad(s, home, end, { hire: true })).toEqual(quote);
    expect(s.resources.gold).toBe(0);
    expect(s.resources.wood).toBe(wood + 1);
    expect(s.clay).toBe(2);
    expect(s.improvements.earthworks).toBe(1);
    expect(tile(2, 0)).toMatchObject({ terrain: "water", building: "bridge" });
    for (const x of [1, 3, 4])
      expect(tile(x, 0)).toMatchObject({ terrain: "grass", building: "road" });
    expect(buildRoad(s, home, end, { hire: true }).error).toBeTruthy();
    expect(s.clay).toBe(2);
    const loaded = decodeSave(serialize(s))!;
    expect(loaded).toEqual(s);
    const hill = getTile(loaded, 0, 1)!;
    hill.terrain = "hill";
    loaded.resources.gold = 5008;
    expect(buildRoad(loaded, hill, hill)).toMatchObject({
      price: 5008,
      error: null,
    });
    expect(loaded.clay).toBe(3);
    expect(loaded.resources.gold).toBe(0);
    expect(demolish(loaded, hill)).toBeNull();
    expect(hill.terrain).toBe("grass");
    expect(clearTerrain(loaded, hill, true)).toBeTruthy();
    expect(loaded.clay).toBe(3);
  });
  it("charges for a hill under a watchtower before replacing it with a road", () => {
    const { s, tile } = fixture();
    const t = tile(0, 1);
    t.terrain = "hill";
    s.resources.gold = 37000; // Tower, crew, three hill fees and two road plots.
    expect(build(s, t, "road")).toMatch(/землекопы/);
    expect(planRoad(s, t, t).price).toBe(24008);
    expect(build(s, t, "tower")).toBeNull();
    const gold = s.resources.gold;
    const before = serialize(s);
    expect(build(s, t, "road", true)).toMatch(/землекопы/);
    expect(buildRoad(s, t, t, { hire: true }).error).toBeTruthy();
    expect(buildRoad(s, t, t, { replace: true }).error).toMatch(/землекопы/);
    expect(serialize(s)).toBe(before);
    expect(buildRoad(s, t, t, { replace: true, hire: true })).toMatchObject({
      price: 24008,
      error: null,
    });
    expect(s.resources.gold).toBe(gold - 24008);
    expect(s.clay).toBe(1);
    expect(t).toMatchObject({ terrain: "grass", building: "road" });
    const other = tile(0, 2);
    other.terrain = "hill";
    expect(build(s, other, "road")).toBeNull();
    expect(s.clay).toBe(2);
    const last = tile(0, 3);
    last.terrain = "hill";
    expect(clearTerrain(s, last)).toBeNull();
    expect(s.clay).toBe(3);
    expect(s.resources.gold).toBe(gold - 34016);
  });
});

describe("free demolition with protected settlements", () => {
  it("protects the manor and villages, hidden tiles, detached copies and empty land", () => {
    const { s, home, tile } = fixture();
    const village = tile(0, 4);
    village.rank = 4;
    village.taps = 32;
    const plot = tile(1, 1);
    expect(build(s, plot, "house")).toBeNull();
    const before = serialize(s);
    for (const t of [home, village, tile(0, 2), tile(0, 7), { ...plot }]) {
      expect(demolitionPlan(s, t)).toBeUndefined();
      expect(demolish(s, t)).toBeTruthy();
      expect(resumeFarming(s, t)).toBeTruthy();
    }
    for (const t of [home, village]) {
      expect(
        buildRoad(s, t, t, { replace: true, hire: true }).error,
      ).toBeTruthy();
      expect(build(s, t, "road", true)).toBeTruthy();
    }
    expect(serialize(s)).toBe(before);
  });

  it.each(["road", "bridge"] as const)(
    "removes just the affected span from a %s and restores the saved route without resetting a village",
    (selected) => {
      const { s, home, tile } = fixture();
      const village = tile(0, 4);
      village.rank = 3;
      village.taps = 21;
      for (const x of [0, 3]) {
        tile(x, 2).terrain = "water";
        expect(buildRoad(s, tile(x, 1), tile(x, 4)).error).toBeNull();
      }
      const t = tile(0, selected === "bridge" ? 2 : 1);
      expect(journeys(s)).toHaveLength(1);
      const before = serialize(s);
      const info = stats(s);
      const plan = demolitionPlan(s, t)!;
      expect(plan).toMatchObject({
        bridges: 1,
        disconnected: 1,
        population: -55, // Rank 3 village.
      });
      expect(serialize(s)).toBe(before);
      const gold = s.resources.gold;
      expect(demolish(s, t)).toBeNull();
      expect(s.resources.gold).toBe(gold);
      expect(journeys(s)).toHaveLength(0);
      expect(village).toMatchObject({ building: "village", rank: 3, taps: 21 });
      expect(tile(0, 2)).toEqual({
        x: 0,
        y: 2,
        terrain: "water",
        revealed: true,
      });
      expect(tile(3, 2).building).toBe("bridge");
      expect(tile(0, 3).building).toBe("road");
      expect(tile(0, 1).building).toBe(
        selected === "bridge" ? "road" : undefined,
      );
      expect(stats(s).income.gold - info.income.gold).toBeCloseTo(
        plan.income.gold,
      );
      expect(demolish(s, t)).toBeTruthy();
      expect(decodeSave(serialize(s))).toEqual(s);
      expect(buildRoad(s, home, village).error).toBeNull();
      expect(journeys(s)).toHaveLength(1);
      expect(stats(s).income).toEqual(info.income);
      expect(village).toMatchObject({ rank: 3, taps: 21 });
      expect(decodeSave(serialize(s))).toEqual(s);
    },
  );

  it("keeps a village connected by a second road and leaves an adjacent parallel bridge intact", () => {
    const { s, tile } = fixture();
    for (const x of [0, 1]) {
      tile(x, 2).terrain = "water";
      expect(buildRoad(s, tile(x, 1), tile(x, 4)).error).toBeNull();
    }
    const before = stats(s);
    const t = tile(0, 2);
    expect(demolitionPlan(s, t)).toMatchObject({
      bridges: 1,
      disconnected: 0,
      population: 0,
    });
    expect(demolish(s, t)).toBeNull();
    expect(tile(1, 2).building).toBe("bridge");
    expect(tile(1, 3).building).toBe("road");
    expect(stats(s).income).toEqual(before.income);
    expect(journeys(s)[0].path).toContain(tile(1, 2));
    expect(decodeSave(serialize(s))).toEqual(s);
  });

  it("tears down a house beside a farm, accounts for its residents and the food modifier, and immediately plants wheat", () => {
    const { s, home, tile } = fixture();
    const house = tile(1, 1),
      farm = tile(0, 2);
    expect(buildRoad(s, home, tile(0, 1)).error).toBeNull();
    expect(build(s, house, "house")).toBeNull();
    expect(build(s, farm, "farm")).toBeNull();
    const before = stats(s);
    const stock = { ...s.resources };
    const plan = demolitionPlan(s, house)!;
    expect(plan).toMatchObject({
      field: true,
      population: -4,
      income: { food: 1 },
    });
    expect(demolish(s, house)).toBeNull();
    const after = stats(s);
    expect(after.population).toBe(420);
    for (const r of ["wood", "gold", "food"] as const)
      expect(after.income[r] - before.income[r]).toBeCloseTo(plan.income[r]);
    expect(after.fields.has(house)).toBe(true);
    expect(s.resources).toEqual(stock);
    expect(demolish(s, farm)).toBeNull();
    expect(stats(s).fields.size).toBe(0);
    expect(build(s, house, "house")).toBeNull();
    expect(decodeSave(serialize(s))).toEqual(s);
  });
  it("keeps a gold mine intact while retiring a tower and mill", () => {
    const { s, tile } = fixture();
    const tower = tile(-1, 1),
      mine = tile(1, 1),
      mill = tile(0, 2),
      forest = tile(-1, 3);
    tower.terrain = "hill";
    mine.terrain = "vein";
    forest.terrain = "forest";
    expect(build(s, tile(0, 1), "road")).toBeNull();
    expect(build(s, tower, "tower")).toBeNull();
    expect(build(s, mine, "mine")).toBeNull();
    expect(build(s, mill, "lumber")).toBeNull();
    const old = stats(s);
    const stock = { ...s.resources };
    for (const t of [tower, mill]) expect(demolish(s, t)).toBeNull();
    expect(demolish(s, mine)).toBeTruthy();
    expect(mine.building).toBe("mine");
    expect(s.resources).toEqual(stock);
    expect(s.clay).toBe(0);
    expect(s.improvements.earthworks).toBe(0);
    expect(tower.terrain).toBe("hill");
    expect(mine.terrain).toBe("vein");
    expect(forest.terrain).toBe("forest");
    expect(stats(s).baseIncome.gold).toBe(old.baseIncome.gold);
    expect(stats(s).baseIncome.wood).toBe(old.baseIncome.wood - 1);
    expect(buildRoad(s, tower, tower).price).toBe(24008);
    expect(build(s, tower, "tower")).toBeNull();
    expect(decodeSave(serialize(s))).toEqual(s);
  });
  it("lets a shared wheat plot lie fallow until reseeded or built on, even after reloading", () => {
    const { s, tile } = fixture();
    expect(build(s, tile(0, 1), "road")).toBeNull();
    expect(build(s, tile(0, 2), "farm")).toBeNull();
    expect(build(s, tile(1, 1), "farm")).toBeNull();
    const t = tile(1, 2);
    const before = stats(s).income.food;
    expect(demolitionPlan(s, t)?.income.food).toBe(-1);
    expect(demolish(s, t)).toBeNull();
    expect(stats(s).income.food).toBe(before - 1);
    expect(demolish(s, t)).toBeTruthy();
    const loaded = decodeSave(serialize(s))!;
    expect(loaded).toEqual(s);
    const plot = getTile(loaded, 1, 2)!;
    expect(stats(loaded).fields.has(plot)).toBe(false);
    expect(resumeFarming(loaded, plot)).toBeNull();
    expect(stats(loaded).income.food).toBe(before);
    expect(buildRoad(s, t, t).error).toBeNull();
    expect(t.fallow).toBeUndefined();
    expect(demolish(s, t)).toBeNull();
    expect(stats(s).income.food).toBe(before);
    expect(demolish(s, t)).toBeNull();
    expect(build(s, t, "house")).toBeNull();
    expect(t.fallow).toBeUndefined();
    expect(decodeSave(serialize(s))).toEqual(s);
    t.fallow = true;
    expect(decodeSave(serialize(s))).toBeNull();
  });
});
