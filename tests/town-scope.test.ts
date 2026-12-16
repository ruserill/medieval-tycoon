import { describe, it, expect } from "vitest";
import {
  advance,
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
import { capitalScope, villageScope } from "../src/town-scope.ts";
const at = (s: State, x: number, y: number) => getTile(s, x, y)!;
describe("town cards and mapped areas", () => {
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
      expect(marked.every(isForestPlot)).toBe(true);
      expect(marked).toContain(corner);
      expect(marked).not.toContain(hidden);
      expect(marked.includes(remote)).toBe(level === 4);
      expect(journal(s, info)).toContain("show-goal-area");
      expect(capitalScope(s, info, [remote])!.marked).toEqual(
        level === 4 ? [remote] : marked,
      );
    }
    s.level = 7;
    const heart = capitalScope(s, stats(s), s.tiles)!.zone;
    expect(heart).toHaveLength(41);
    expect(heart.filter((t) => t.revealed).length).toBe(
      levelGoal(s)!.alternate!.current,
    );
    for (const level of [3, 6, 8, 9]) {
      s.level = level;
      const info = stats(s);
      expect(capitalScope(s, info, s.tiles)!.marked).toHaveLength(
        levelGoal(s, info)!.current,
      );
    }
  });
  it("reaches two spaces from each edge of a village, including the corners, for working producers only", () => {
    const s = demoTowns(),
      hub = at(s, 3, -1),
      v = at(s, 4, -2);
    const before = villageScope(s, v, stats(s));
    expect(before.zone).toHaveLength(36);
    expect(before.zone).toContain(at(s, 6, -4));
    expect(before.zone).not.toContain(at(s, 7, -4));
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
    const before = stats(s),
      click = settlementTapGold(s, v);
    expect(townPayout(2, false, "gold")).toEqual({
      base: 90,
      bonus: 22.5,
      total: 112.5,
    });
    expect(townPayout(2, true, "gold").bonus).toBe(0);
    expect(specialize(s, v, "gold")).toBeNull();
    expect(settlementTapGold(s, v)).toBe(click);
    const info = stats(s);
    expect(info.income.gold - before.income.gold).toBe(36.25);
    for (const t of townCells(s, v)) {
      const detail = tilePanel(s, t, "inspect", info).detail;
      expect(detail).toContain("+181,25 / 9 с");
      expect(detail).toContain("+36,25 от торговцев (+25%)");
    }
    expect(
      ledgerPanel(s, villageCost(s, v), hub.rank!, false, hub.specialty),
    ).toContain("181,25 → 193,75");
    const saved = parseSave(serialize(s))!;
    expect(advance(saved, 9).gold).toBe(info.income.gold);
    s.resources.food = info.supply.abundant;
    expect(tilePanel(s, v, "inspect", stats(s)).detail).toContain(
      "+199,38 / 9 с",
    );
    expect(specialize(s, hub, "wood")).toBeNull();
    const after = tilePanel(s, v, "inspect", stats(s)).detail;
    expect(after).toContain("+159,5 / 9 с");
    expect(after).not.toContain("merchant-bonus");
  });
});
