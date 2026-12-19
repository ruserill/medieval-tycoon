import { describe, expect, it } from "vitest";
import {
  area,
  build,
  capacity,
  classicValley,
  getTile,
  housePreview,
  lumberPlan,
  stats,
  upgradeVillage,
  villageCastleLock,
  villageError,
  type State,
  type Tile,
} from "../src/game.ts";
import { bridgePlans, buildRoad, planRoad, repairRoad } from "../src/roads.ts";
import { demoGrowth } from "../src/demo.ts";
import { demolish } from "../src/demolition.ts";
import { serialize, parseSave } from "../src/save.ts";
import { siteMenu, tilePanel } from "../src/ui.ts";
import { rateNumber } from "../src/goods-ui.ts";

function plots() {
  const s = classicValley(1000);
  s.level = 9;
  s.resources = { food: 210, wood: 0, gold: 50000 };
  const tile = (x: number, y: number) => getTile(s, x, y)!;
  for (const t of area(s, tile(0, 0), 5)) {
    t.revealed = true;
    t.terrain = "grass";
  }
  s.explored = s.tiles.filter((t) => t.revealed).length;
  tile(0, 1).building = "road";
  return { s, tile };
}
const card = (s: State, t: Tile) => tilePanel(s, t, "inspect", stats(s));
describe("quotes on the selected plot", () => {
  it("explains the required castle level inside the locked village action even after the land goal is met", () => {
    const s = demoGrowth(6);
    const v = getTile(s, 3, -1)!;
    s.level = 5;
    s.explored = 80;
    s.resources.gold = 12400;
    const message = "Нужен замок ур. 6 (сейчас 5)";
    const detail = card(s, v).detail;
    expect(v.rank).toBe(5);
    expect(detail).toContain("Земли · 80 / 80");
    expect(detail.match(/<button id="village-upgrade"[^>]+disabled[^>]*>[^]*?<\/button>/)?.[0]).toContain(message);
    expect(villageError(s, v)).toBe(message);
    expect(upgradeVillage(s, v)).toBe(message);
    expect(s.resources.gold).toBe(12400);
    s.level = 6;
    expect(card(s, v).detail).not.toContain("village-lock");
    expect(upgradeVillage(s, v)).toBeNull();
    expect([v.rank, s.resources.gold]).toEqual([6, 8400]);
  });

  it("allows levels 2 and 3 early and states the actual target when the castle is two levels behind", () => {
    const s = classicValley(100);
    s.level = 1;
    expect([1, 2, 3].map((r) => villageCastleLock(s, r))).toEqual([
      null, null, "Нужен замок ур. 4 (сейчас 1)",
    ]);
  });

  it("uses the same price on water as for the whole crossing, including missing approaches", () => {
    const { s, tile } = plots(),
      water = tile(0, 2);
    water.terrain = "water";
    const original = serialize(s);
    expect(bridgePlans(s, water).map((p) => [p.axis, p.price])).toEqual([
      ["y", 16],
      ["x", 24],
    ]);
    expect(card(s, water).detail).toContain('data-bridge="y"');
    expect(card(s, water).detail).toContain('data-bridge="x"');
    expect(serialize(s)).toEqual(original);
    tile(0, 3).building = "road";
    const [plan] = bridgePlans(s, water);
    expect(plan.price).toBe(8);
    expect(plan.path).toEqual([tile(0, 1), water, tile(0, 3)]);
    const before = s.resources.gold;
    expect(buildRoad(s, plan.path[0], plan.path.at(-1)!).error).toBeNull();
    expect(s.resources.gold).toBe(before - 8);
    expect(water).toMatchObject({ building: "bridge", bridgeAxis: "y" });
    expect(bridgePlans(s, water)).toEqual([]);
    const again = parseSave(serialize(s))!;
    expect(getTile(again, 0, 2)).toMatchObject({
      building: "bridge",
      bridgeAxis: "y",
    });
  });
  it("does not bypass locked roads, protected banks or wide water, and shows a disabled price when poor", () => {
    const { s, tile } = plots(),
      water = tile(0, 2);
    water.terrain = "water";
    s.level = 1;
    expect(bridgePlans(s, water)).toEqual([]);
    s.level = 4;
    tile(0, 3).terrain = "hill";
    tile(1, 2).revealed = false;
    expect(bridgePlans(s, water)).toEqual([]);
    tile(0, 3).terrain = "water";
    tile(1, 2).revealed = true;
    tile(1, 2).terrain = "vein";
    expect(bridgePlans(s, water)).toEqual([]);
    tile(1, 2).terrain = "grass";
    s.resources.gold = 0;
    expect(bridgePlans(s, water)).toHaveLength(1);
    expect(card(s, water).detail).toContain(
      'data-bridge="x" disabled data-shortfall=',
    );
    expect(planRoad(s, tile(0, 1), water).error).toMatch(/одну клетку воды/);
    expect(planRoad(s, tile(-1, 1), water).error).toBeTruthy();
    expect(bridgePlans(s, { ...water })).toEqual([]);
    water.revealed = false;
    expect(bridgePlans(s, water)).toEqual([]);
  });
  it("only charges for the opposite bank when the player chooses it as the endpoint", () => {
    const { s, tile } = plots(),
      water = tile(0, 2);
    water.terrain = "water";
    tile(0, 3).terrain = "forest";
    const end = planRoad(s, tile(0, 0), water);
    expect(end.error).toBeNull();
    expect(end.earthworks.forests).toBe(0);
    expect(end.sites).toEqual([water]);
    expect(end.price).toBe(8);
    const quote = planRoad(s, tile(0, 0), tile(0, 3));
    expect(quote.path[0]).toBe(tile(0, 0));
    expect(quote.earthworks.forests).toBe(1);
    expect(quote.sites).toEqual([water, tile(0, 3)]);
    expect(quote.price).toBe(16);
    expect(buildRoad(s, tile(0, 0), water).error).toBeNull();
    expect(tile(0, 3).terrain).toBe("forest");
    const built = tilePanel(s, water, "road", stats(s));
    expect(built.title).toBe("Деревянный мост");
    expect(built.actions).not.toContain("Выбрать начало");
    expect(built.actions).not.toContain("Начните дорогу на суше");
  });
  it("shows residents, house income and the net change after food before either menu commits", () => {
    const { s, tile } = plots(),
      plot = tile(1, 1);
    const info = stats(s),
      forecast = housePreview(s, plot, info);
    const save = serialize(s);
    for (const markup of [card(s, plot).detail, siteMenu(s, plot, false)]) {
      const offer = markup.split('data-plan="house"')[1].split("</button>")[0];
      expect(offer).toContain("+4 жителя");
      expect(offer).toContain(`+${rateNumber(forecast.gold)} золота / 9 сек`);
      if (rateNumber(forecast.delta.gold) !== rateNumber(forecast.gold))
        expect(offer).toContain("В долине");
    }
    expect(serialize(s)).toBe(save);
    expect(build(s, plot, "house")).toBeNull();
    expect(stats(s).income.gold - info.income.gold).toBeCloseTo(
      forecast.delta.gold,
    );
  });
  it("quotes the sawmill's additional output, shared trees, research and warehouse", () => {
    const { s, tile } = plots(),
      plot = tile(1, 1);
    s.improvements.saw = 1;
    tile(2, 2).terrain = "forest";
    tile(0, 2).terrain = "forest";
    tile(-1, 1).building = "lumber";
    const info = stats(s),
      forecast = lumberPlan(s, plot, info);
    const cap = capacity(s, "wood");
    expect(forecast.fresh).toEqual([tile(2, 2)]);
    expect(forecast.storage).toBe(500);
    for (const markup of [card(s, plot).detail, siteMenu(s, plot, false)]) {
      const offer = markup.split('data-plan="lumber"')[1].split("</button>")[0];
      expect(offer).toContain("+2 древесины / 9 сек");
      expect(offer).toContain("Склад древесины +500");
    }
    expect(build(s, plot, "lumber")).toBeNull();
    expect(stats(s).income.wood - info.income.wood).toBeCloseTo(
      forecast.delta!.wood,
    );
    expect(capacity(s, "wood") - cap).toEqual(forecast.storage);
  });
});
describe("a severed road", () => {
  it("leaves houses, villages and fields in place on reload and restores production on repair", () => {
    let s = demoGrowth(9);
    const tile = (x: number, y: number) => getTile(s, x, y)!;
    const before = stats(s);
    const town = tile(3, -1);
    town.specialty = "wood";
    const rank = town.rank;
    expect(demolish(s, tile(1, 0))).toBeNull();
    s = parseSave(serialize(s))!;
    const after = stats(s);
    expect(tile(3, -1)).toMatchObject({
      building: "village",
      specialty: "wood",
      rank,
    });
    for (const t of [tile(3, -1), tile(6, -1), tile(2, 1), tile(2, -2)])
      expect(after.isolated.has(t)).toBe(true);
    expect(after.dormantFields.size).toBeGreaterThan(0);
    expect(after.plantedFields.size).toBe(before.fields.size);
    expect(after.income.food).toBeLessThan(before.income.food);
    expect(repairRoad(s, tile(3, -1))?.error).toBeNull();
    expect(stats(s).dormantFields.size).toBe(0);
    expect(stats(s).income.food).toBe(before.income.food);
    expect(stats(s).isolated.has(tile(3, -1))).toBe(false);
  });
  it("does not dim shared wheat or flag producers that can work without a road", () => {
    const { s, tile } = plots();
    tile(1, 1).building = "farm";
    tile(3, 1).building = "farm";
    tile(-3, 1).building = "tower";
    tile(-3, 2).building = "royalMine";
    tile(-3, 3).building = "well";
    const info = stats(s);
    expect(info.fields.has(tile(2, 1))).toBe(true);
    expect(info.dormantFields.has(tile(2, 1))).toBe(false);
    expect(info.dormantFields.has(tile(3, 2))).toBe(true);
    expect(info.isolated.has(tile(3, 1))).toBe(true);
    expect(info.isolated.has(tile(-3, 1))).toBe(true);
    expect(info.isolated.has(tile(-3, 2))).toBe(false);
    expect(info.isolated.has(tile(-3, 3))).toBe(false);
    s.improvements.homesteads = 1;
    s.improvements.scouts = 1;
    const next = stats(s);
    expect(next.dormantFields.size).toBe(0);
    expect(next.isolated.has(tile(3, 1))).toBe(false);
    expect(next.isolated.has(tile(-3, 1))).toBe(false);
  });
});
