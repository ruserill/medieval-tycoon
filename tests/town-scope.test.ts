import { describe, it, expect } from "vitest";
import {
  advance,
  upgradeVillage,
  villageNeed,
  nearbySpecialist,
  getTile,
  levelGoal,
  townCells,
  stats,
  specialize,
  settlementTapGold,
  type State,
  villageCost,
  townPayout,
  isForestPlot,
} from "../src/game.ts";
import { demoGrowth, demoTowns } from "../src/demo.ts";
import { parseSave, serialize } from "../src/save.ts";
import { tilePanel, journal } from "../src/ui.ts";
import { ledgerPanel } from "../src/goods-ui.ts";
import { capitalScope, villageScope, isNaturePlot, nearbyTask } from "../src/town-scope.ts";
const at = (s: State, x: number, y: number) => getTile(s, x, y)!;
describe("town cards and mapped areas", () => {
  it.each([16, 21])("keeps the task outline, markers and hint together at rank %i", (rank) => {
    const s = demoGrowth(rank + 1);
    const hub = at(s, 3, -1);
    const part = townCells(s, hub).at(-1)!;
    expect(hub.rank).toBe(rank);
    const corner = at(s, hub.x + 6, hub.y + 6);
    Object.assign(corner, { revealed: true, terrain: "grass" });
    const target = nearbyTask(rank, hub);
    expect(target).toEqual({ radius: 6, nature: rank === 21 });
    const info = stats(s);
    const scope = villageScope(s, part, info, true);
    expect(scope.zone).toHaveLength(169);
    expect(scope.marked.includes(corner)).toBe(rank === 16);
    corner.terrain = "water";
    expect(villageScope(s, part, info, true).marked).toContain(corner);
    expect(nearbyTask(21, { ...hub, x: -225 })).toBeUndefined();
    expect(nearbyTask(21, { ...hub, x: 224 })?.radius).toBe(6);
  });

  it("counts a forest once at any distance in chapter four, and within the actual 11×11 square at level ten", () => {
    const s = demoGrowth(10);
    const corner = at(s, -5, -5),
      remote = at(s, -6, -5),
      hidden = at(s, -4, -5);
    for (const t of [corner, remote, hidden])
      Object.assign(t, {
        revealed: true,
        terrain: "forest",
        forestLevel: 5,
        building: undefined,
      });
    hidden.revealed = false;
    for (const level of [4, 10]) {
      s.level = level;
      const info = stats(s),
        goal = levelGoal(s, info)!;
      const { zone, marked } = capitalScope(s, info, s.tiles)!;
      expect(zone.length).toBe(level === 4 ? 0 : 121);
      expect(marked.length).toBe(goal.current);
      expect(marked.every(level===4 ? isForestPlot:isNaturePlot)).toBe(true);
      expect(marked).toContain(corner);
      expect(marked).not.toContain(hidden);
      expect(marked.includes(remote)).toBe(level === 4);
      expect(journal(s, info)).toContain("show-goal-area");
      expect(capitalScope(s, info, [remote])!.marked).toEqual(
        level === 4 ? [remote] : marked,
      );
    }
    s.level = 7;
    expect(capitalScope(s,stats(s),s.tiles)).toBeUndefined();
    expect(levelGoal(s)).toMatchObject({target:10,label:"Уровни улучшений"});
    expect(journal(s,stats(s))).not.toContain("show-goal-area");
    for (const level of [3, 6, 8, 9]) {
      s.level = level;
      const info = stats(s);
      expect(capitalScope(s, info, s.tiles)!.marked).toHaveLength(
        levelGoal(s, info)!.current,
      );
    }
  });
  it("reaches four spaces from each edge of a rank seven village, including the corners, for working producers only", () => {
    const s = demoTowns(),
      hub = at(s, 3, -1),
      v = at(s, 4, -2);
    hub.rank = 7;
    const before = villageScope(s, v, stats(s));
    expect(before.zone).toHaveLength(100);
    expect(before.zone).toContain(at(s, 8, -6));
    expect(before.zone).not.toContain(at(s, 9, -6));
    expect(before.active).toBe(false);
    expect(before.marked).toEqual([]);
    expect(specialize(s, v, "food")).toBeNull();
    const info = stats(s);
    const area = villageScope(s, hub, info);
    expect(villageScope(s, v, info)).toEqual(area);
    expect(area.active).toBe(true);
    expect(area.marked).toContain(at(s, 2, -3));
    expect(area.marked.every((t) => t.building === "farm")).toBe(true);
    expect(new Set(area.marked).size).toBe(area.marked.length);
    expect(villageScope(s, v, { ...info, roads: new Set() }).marked).toEqual(
      [],
    );
    expect(specialize(s, hub, "gold")).toBeNull();
    expect(villageScope(s, v, stats(s))).toEqual({
      zone: townCells(s, hub),
      marked: [],
      active: true,
    });
  });
  it("includes the merchants once in the town's tick, breakdown and next rank, never in the click", () => {
    const s = demoTowns(),
      v = at(s, 4, -2),
      hub = at(s, 3, -1);
    hub.rank = 7;
    const before = stats(s),
      click = settlementTapGold(s, v);
    expect(townPayout(2, false, "gold").bonus).toBe(0);
    expect(townPayout(7, false, "gold")).toEqual({
      base: 155,
      bonus: 38.75,
      total: 193.75,
    });
    expect(townPayout(7, true, "gold").bonus).toBe(0);
    expect(specialize(s, v, "gold")).toBeNull();
    expect(settlementTapGold(s, v)).toBe(click);
    const info = stats(s);
    expect(info.income.gold - before.income.gold).toBe(38.75);
    for (const t of townCells(s, v)) {
      const detail = tilePanel(s, t, "inspect", info).detail;
      expect(detail).toContain("+194 / 9 сек");
      expect(detail).toContain("+39 от торговцев (+25%)");
    }
    expect(
      ledgerPanel(s, villageCost(s, v), hub.rank!, false, hub.specialty),
    ).toContain("194 → 219");
    const saved = parseSave(serialize(s))!;
    expect(advance(saved, 9).gold).toBe(info.income.gold);
    s.resources.food = 1000;
    expect(tilePanel(s, v, "inspect", stats(s)).detail).toContain(
      "+194 / 9 сек",
    );
    expect(specialize(s, hub, "wood")).toBeNull();
    const after = tilePanel(s, v, "inspect", stats(s)).detail;
    expect(after).toContain("+155 / 9 сек");
    expect(after).not.toContain("merchant-bonus");
  });
  it("keeps a legacy selection inactive until the village itself reaches seven", () => {
    const old = demoTowns();
    at(old, 3, -1).specialty = "gold";
    const s = parseSave(serialize(old))!,
      q = at(s, 4, -2),
      v = at(s, 3, -1);
    expect(v.specialty).toBe("gold");
    const saved = serialize(s);
    for (const role of ["gold", "food", "wood"] as const) {
      expect(specialize(s, q, role)).toContain("7-го уровня деревни");
    }
    expect(serialize(s)).toBe(saved);
    const info = stats(s);
    expect(info.sources.specialties.gold).toBe(0);
    expect(villageScope(s, v, info).zone).toHaveLength(4);
    expect(tilePanel(s, q, "inspect", info).detail).toContain(
      "Торговцы с 7-го уровня",
    );
    expect(upgradeVillage(s, q)).toBeNull();
    expect(stats(s).sources.specialties.gold).toBe(38.75);
    expect(
      parseSave(serialize(s))!.tiles.find((t) => t.rank === 7)?.specialty,
    ).toBe("gold");
  });
  it("adds the fifth ring to both the preview and real harvest on promotion to ten", () => {
    const s = demoGrowth(10),
      v = at(s, 3, -1),
      q = at(s, 4, -2);
    v.rank = 9;
    v.taps = villageNeed(s, v);
    s.improvements.homesteads = 1;
    const site = at(s, 1, -7),
      plot = at(s, 1, -8);
    Object.assign(site, { terrain: "grass", building: "farm", revealed: true });
    Object.assign(plot, {
      terrain: "grass",
      building: undefined,
      revealed: true,
    });
    expect(specialize(s, q, "food")).toBeNull();
    const before = stats(s);
    expect(villageScope(s, q, before).zone).toHaveLength(100);
    expect(villageScope(s, q, before).marked).not.toContain(site);
    expect(before.plots.get(plot)?.bonus).toBe(0);
    expect(nearbySpecialist(s, site, "farm")).toBeUndefined();
    expect(upgradeVillage(s, q)).toBeNull();
    const after = stats(s),
      scope = villageScope(s, q, after);
    expect(scope.zone).toHaveLength(144);
    expect(scope.marked).toContain(site);
    expect(scope.marked).not.toContain(plot);
    expect(nearbySpecialist(s, site, "farm")).toBe(v);
    expect(nearbySpecialist(s, plot, "farm")).toBeUndefined();
    expect(nearbySpecialist(s, at(s, 9, -7), "farm")).toBe(v);
    expect(nearbySpecialist(s, at(s, 9, -7), "lumber")).toBeUndefined();
    expect(after.plots.get(plot)?.bonus).toBeGreaterThan(0);
    expect(after.income.food).toBeGreaterThan(before.income.food);
  });
});
