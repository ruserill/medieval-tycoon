import { describe, expect, it } from "vitest";
import { demoValley } from "../src/demo.ts";
import {
  advance,
  build,
  buildCost,
  canReplaceWithRoad,
  capacity,
  getTile,
  hasRoad,
  isConnected,
  sitePlans,
  stats,
  unlockAt,
} from "../src/game.ts";
import { demolish, demolitionPlan } from "../src/demolition.ts";
import { repairRoad } from "../src/roads.ts";
import { offerFor, purchase } from "../src/market.ts";
import { parseSave, restore, serialize } from "../src/save.ts";
import { demolitionPanel, resourcePanel, siteMenu, tilePanel } from "../src/ui.ts";

function valley() {
  const s = demoValley(1000);
  s.level = 14;
  s.resources = { gold: 50000, wood: 2000, food: 0 };
  const at = (x: number, y: number) => getTile(s, x, y)!;
  return { s, at, store: at(1, 2), road: at(0, 2) };
}

describe("wood storage", () => {
  it("quotes the two costs on a meadow from level 14 and charges only on success", () => {
    const { s, store, road } = valley();
    s.level = 13;
    expect(unlockAt(14)).toBe("Склад древесины");
    expect(sitePlans(s, store)).not.toContain("woodStore");
    const rejected = () => {
      const before = serialize(s);
      expect(build(s, store, "woodStore")).toBeTruthy();
      expect(serialize(s)).toEqual(before);
    };
    rejected();
    s.level = 14;
    expect(sitePlans(s, store)).toContain("woodStore");
    expect(sitePlans(s, road)).not.toContain("woodStore");
    s.resources.gold = 13999;
    rejected();
    s.resources.gold = 14000;
    s.resources.wood = 399;
    rejected();
    s.resources.wood = 400;
    s.improvements.townDiscount = 10;
    expect(buildCost(s, "woodStore")).toEqual({ gold: 14000, wood: 400, food: 0 });
    const menu = siteMenu(s, store, false).split('data-plan="woodStore"')[1].split("</button>")[0];
    expect(menu).toMatch(/\+2\s500 мест/);
    expect(menu).toMatch(/14\s000/);
    expect(menu).toContain("400");
    const info = stats(s);
    const plan = tilePanel(s, store, "woodStore", info);
    expect(plan.yieldPanel).toMatch(/500 → 3\s000/);
    expect(build(s, store, "woodStore")).toBeNull();
    expect(s.resources).toMatchObject({ gold: 0, wood: 0 });
    expect(stats(s).income).toEqual(info.income);
    expect(canReplaceWithRoad(store)).toBe(false);
    expect(build(s, store, "road", true)).toBeTruthy();
    expect(store.building).toBe("woodStore");
    rejected();
  });

  it("shares an entrance by side and counts each connected store once with or without homesteads", () => {
    const { s, at, store, road } = valley();
    const far = at(2, 2);
    const initial = capacity(s, "wood");
    expect(build(s, at(1, 1), "road")).toBeNull();
    expect(hasRoad(s, far)).toBe(false);
    expect(build(s, far, "woodStore")).toMatch(/Диагональ/);
    expect(s.resources.wood).toBe(2000);
    expect(build(s, store, "woodStore")).toBeNull();
    expect(capacity(s, "wood")).toBe(initial + 2500);
    expect(demolish(s, road)).toBeNull();
    expect(isConnected(s, store)).toBe(true);
    expect(hasRoad(s, far)).toBe(false);
    expect(build(s, far, "woodStore")).toBeNull();
    expect(isConnected(s, far)).toBe(true);
    expect(capacity(s, "wood")).toBe(initial + 5000);
    s.improvements.homesteads = 1;
    s.improvements.racks = 2;
    const info = stats(s);
    expect(info.woodStores).toBe(2);
    expect(capacity(s, "wood", info)).toBe(initial + 5000 + 7000);
    expect(resourcePanel(s, "wood")).toContain("Склады × 2");
    const copy = parseSave(serialize(s))!;
    expect(capacity(copy, "wood")).toBe(capacity(s, "wood", info));
  });

  it("quotes the whole change when another store reconnects through the new yard", () => {
    const { s, at, store } = valley();
    expect(demolish(s, at(2, 1))).toBeNull();
    expect(build(s, store, "road")).toBeNull();
    expect(build(s, at(2, 2), "road")).toBeNull();
    expect(build(s, at(3, 2), "woodStore")).toBeNull();
    expect(demolish(s, store)).toBeNull();
    const before = serialize(s);
    const plan = tilePanel(s, store, "woodStore", stats(s));
    expect(plan.yieldPanel).toMatch(/500 → 5\s500/);
    expect(serialize(s)).toBe(before);
    expect(build(s, store, "woodStore")).toBeNull();
    expect(capacity(s, "wood")).toBe(5500);
  });

  it("keeps over-limit stock across road loss, ticks, reload, repair and demolition", () => {
    const { s, store, road } = valley();
    const initial = capacity(s, "wood");
    expect(build(s, store, "woodStore")).toBeNull();
    const full = initial + 2500;
    s.resources.wood = full - 0.2;
    expect(advance(s, 9).wood).toBeCloseTo(0.2);
    const before = serialize(s);
    expect(demolitionPlan(s, road)).toMatchObject({
      previousWoodCapacity: full,
      woodCapacity: initial,
    });
    expect(demolitionPanel(s, road)).toContain("Запас сохранится");
    expect(serialize(s)).toBe(before);
    expect(demolish(s, road)).toBeNull();
    expect(stats(s).isolated.has(store)).toBe(true);
    expect(capacity(s, "wood")).toBe(initial);
    const cut = tilePanel(s, store, "inspect", stats(s));
    expect(cut.tag).toBe("Нужна дорога");
    expect(cut.detail).toContain('id="repair-link"');
    expect(advance(s, 90).wood).toBe(0);
    expect(advance(s, 3600, true).wood).toBe(0);
    expect(s.resources.wood).toBe(full);
    const copy = restore(serialize(s), s.lastSaved + 3600000).state;
    expect(copy.resources.wood).toBe(full);
    expect(capacity(copy, "wood")).toBe(initial);
    copy.improvements.homesteads = 1;
    expect(capacity(copy, "wood")).toBe(full);
    const gems = s.gems.balance;
    expect(purchase(s, offerFor(s, "wood", 1000), 1000)).toBeTruthy();
    expect(s.gems.balance).toBe(gems);
    expect(repairRoad(s, store)?.error).toBeNull();
    expect(capacity(s, "wood")).toBe(full);
    const gold = s.resources.gold;
    expect(demolish(s, store)).toBeNull();
    expect(s.resources.gold).toBe(gold - 1500);
    expect(capacity(s, "wood")).toBe(initial);
    expect(parseSave(serialize(s))!.resources.wood).toBe(full);
  });

  it("rejects a store on the wrong terrain or before its unlock, including on load", () => {
    const { s, store } = valley();
    store.terrain = "forest";
    expect(build(s, store, "woodStore")).toMatch(/луг/);
    store.building = "woodStore";
    expect(parseSave(serialize(s))).toBeNull();
    store.terrain = "grass";
    expect(parseSave(serialize(s))).toBeTruthy();
    s.level = 13;
    expect(parseSave(serialize(s))).toBeNull();
  });
});
