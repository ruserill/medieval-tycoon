import { describe, expect, it } from "vitest";
import {
  type Tile, type State, advance, build, capacity, classicValley, craneReport, directions,
  getTile, hasCrane, hasRoad, isConnected, isPassage, network, newGame, sitePlans, stats,
  woodStorePlan,
} from "../src/game.ts";
import { demolitionPlan, demolish } from "../src/demolition.ts";
import { endpointError, repairPlan, repairRoad } from "../src/roads.ts";
import { parseSave, serialize } from "../src/save.ts";
import { gemBuildingConfirmation, siteMenu, tilePanel } from "../src/ui.ts";
import { previousValley } from "./previous-valley.ts";

const at = (s: State, x: number, y: number) => getTile(s, x, y)!;
const site = (s: State, t: Tile) => tilePanel(s, t, "inspect", stats(s));
function open(s: State, t: Tile) {
  if (!t.revealed) s.explored++;
  t.revealed = true;
  return t;
}
function fixture() {
  const s = classicValley(1000);
  s.level = 14;
  s.gems.balance = 100;
  s.resources = { gold: 1500000, wood: 20000, food: 0 };
  for (let x = 1; x <= 10; x++) for (let y = 0; y <= 6; y++) {
    const t = at(s, x, y);
    if (!t.building) open(s, t).terrain = "grass";
  }
  expect(build(s, at(s, 1, 0), "road")).toBeNull();
  expect(build(s, at(s, 2, 0), "road")).toBeNull();
  return s;
}

describe("shared entrances", () => {
  it.each(["woodStore", "quarry"] as const)("repairs a whole %s block through the easiest edge", (kind) => {
    const s = fixture();
    const row: Tile[] = [];
    for (let y = 1; y <= 3; y++) for (let x = 2; x <= 4; x++) {
      const t = at(s, x, y);
      if (kind === "quarry") t.terrain = "hill";
      expect(build(s, t, kind)).toBeNull();
      row.push(t);
    }
    const center = at(s, 3, 2);
    expect(hasRoad(s, center)).toBe(false);
    expect(isConnected(s, center)).toBe(true);
    expect(build(s, at(s, 5, 2), "farm")).toBeTruthy();
    expect(build(s, at(s, 5, 1), "road")).toBeNull();
    expect(network(s).has("5,1")).toBe(false);
    expect(demolish(s, at(s, 2, 0))).toBeNull();
    const info = stats(s);
    expect(row.every((t) => info.isolated.has(t))).toBe(true);
    expect(info.materialBase.stone).toBe(0);
    expect(info.woodStores).toBe(0);
    const plan = repairPlan(s, center)!;
    expect(plan.sites).toHaveLength(1);
    expect(repairRoad(s, center)?.error).toBeNull();
    expect(row.every((t) => isConnected(s, t))).toBe(true);
    expect(network(s).has("5,1")).toBe(false);
    expect(parseSave(serialize(s))).not.toBeNull();
  });

  it("does not mix sites, admits no diagonal, and restores both sides of a broken line", () => {
    const s = fixture();
    const initial = capacity(s, "wood");
    const a = at(s, 2, 1), join = at(s, 3, 1), far = at(s, 4, 1);
    expect(build(s, a, "woodStore")).toBeNull();
    expect(build(s, at(s, 3, 2), "woodStore")).toBeTruthy();
    expect(build(s, join, "woodStore")).toBeNull();
    expect(siteMenu(s, far, false).split('data-plan="woodStore"')[1].split("</button>")[0])
      .not.toContain("Нужна дорога");
    expect(build(s, far, "woodStore")).toBeNull();
    const hill = at(s, 4, 2);
    hill.terrain = "hill";
    expect(build(s, hill, "quarry")).toBeTruthy();
    expect(demolitionPlan(s, join)?.woodCapacity).toBe(initial + 2500);
    expect(demolish(s, join)).toBeNull();
    expect(stats(s).isolated.has(far)).toBe(true);
    expect(woodStorePlan(s, join)).toMatchObject({ reconnected: 1, limit: initial + 7500 });
    expect(build(s, join, "woodStore")).toBeNull();
    expect(capacity(s, "wood")).toBe(initial + 7500);
    expect(demolish(s, at(s, 2, 0))).toBeNull();
    expect(capacity(s, "wood")).toBe(initial);
    s.improvements.homesteads = 1;
    expect(capacity(s, "wood")).toBe(initial + 7500);
    expect(build(s, hill, "quarry")).toBeTruthy();
    expect(build(s, at(s, 8, 4), "woodStore")).toBeNull();
  });

  it("activates a cut group by a crane without exposing it as a through street", () => {
    const s = fixture();
    const mines = [2, 3, 4].map((x) => at(s, x, 1));
    for (const t of mines) {
      t.terrain = "hill";
      expect(build(s, t, "quarry")).toBeNull();
    }
    expect(demolish(s, at(s, 2, 0))).toBeNull();
    const tower = at(s, 4, 2);
    const before = serialize(s);
    expect(craneReport(s, tower)).toEqual({ count: 1, delta: { stone: 50, food: 0 } });
    expect(gemBuildingConfirmation(s, tower, "quarryCrane", 25)).toContain("+50 камня");
    expect(serialize(s)).toBe(before);
    expect(build(s, tower, "quarryCrane")).toBeNull();
    expect(isPassage(tower)).toBe(false);
    expect(endpointError(s, tower, true)).toBeTruthy();
    expect(build(s, tower, "road", true)).toBeTruthy();
    expect(stats(s).materialBase.stone).toBe(50);
    expect(build(s, at(s, 5, 2), "woodStore")).toBeTruthy();
    expect(site(s, mines[0]).detail).not.toContain("Связано с поместьем");
    expect(demolitionPlan(s, tower)?.materials.stone).toBe(-50);
    expect(demolish(s, tower)).toBeNull();
    expect(s.gems.balance).toBe(75);
    expect(stats(s).materialBase.stone).toBe(0);
    expect(mines.every((t) => t.building === "quarry")).toBe(true);
  });
});

describe("crane on the generated map", () => {
  it("keeps all four boosted faces on new maps, with room around the crane", () => {
    const s = newGame(1000, 6);
    s.resources = { gold: 700000, wood: 3000, food: 0 };
    s.level = 13;
    s.gems.balance = 25;
    const center = open(s, at(s, -7, 12));
    expect(build(s, center, "quarryCrane")).toBeNull();
    for (const [x, y] of directions) {
      const side = open(s, at(s, center.x + x, center.y + y));
      expect(side.terrain).toBe("hill");
      expect(build(s, side, "quarry")).toBeNull();
      expect(hasCrane(s, side)).toBe(true);
    }
    const saved = parseSave(serialize(s))!;
    expect(stats(saved).materialBase.stone).toBe(120);
    expect(site(saved, at(saved, -7, 12)).yieldPanel).toContain("4 из 4");
  });

  it("retains eight old quarries, supplies corners at base rate and persists the whole group", () => {
    const s = previousValley(1000, 110);
    s.resources = { gold: 700000, wood: 3000, food: 0 };
    s.level = 13;
    const center = open(s, at(s, -18, 10));
    const neighbours = directions.map(([x, y]) => open(s, at(s, center.x + x, center.y + y)));
    const corners = [[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([x, y]) => open(s, at(s, center.x + x, center.y + y)));
    s.level = 12;
    expect(sitePlans(s, center)).not.toContain("quarryCrane");
    s.level = 13;
    s.gems.balance = 24;
    const before = serialize(s);
    expect(build(s, center, "quarryCrane")).toMatch(/гемов/);
    expect(siteMenu(s, center, false)).toContain("Открыть магазин гемов");
    expect(serialize(s)).toBe(before);
    s.gems.balance = 25;
    expect(build(s, center, "quarryCrane")).toBeNull();
    expect(s.gems.balance).toBe(0);
    expect(build(s, corners[0], "quarry")).toBeTruthy();
    for (const t of [...neighbours, ...corners]) expect(build(s, t, "quarry")).toBeNull();
    expect(neighbours.every((t) => hasCrane(s, t))).toBe(true);
    expect(corners.every((t) => !hasCrane(s, t) && isConnected(s, t))).toBe(true);
    expect(stats(s).materialBase.stone).toBe(160);
    expect(site(s, center).yieldPanel).toContain("4 из 4");
    expect(site(s, neighbours[0]).yieldPanel).toContain("+30 камня");
    expect(site(s, corners[0]).yieldPanel).toContain("+10 камня");
    const next = parseSave(serialize(s))!;
    expect(stats(next).materialIncome.stone).toBe(160);
    advance(next, 9);
    expect(next.materials.stone).toBe(160);
    advance(next, 3600, true);
    expect(next.materials.stone).toBe(160 + 40 * stats(next).materialIncome.stone);
  });

  it("preserves hill and mountain ground, and never stacks overlapping multipliers", () => {
    const s = fixture();
    const mine = at(s, 4, 3), second = at(s, 5, 3);
    second.terrain = mine.terrain = "hill";
    expect(build(s, at(s, 3, 3), "quarryCrane")).toBeNull();
    expect(build(s, mine, "quarry")).toBeNull();
    expect(craneReport(s, second).delta?.stone).toBe(0);
    expect(build(s, second, "quarryCrane")).toBeNull();
    expect(stats(s).materialBase.stone).toBe(30);
    expect(demolish(s, second)).toBeNull();
    expect(second.terrain).toBe("hill");
    expect(stats(s).materialBase.stone).toBe(30);
    const natural = newGame(1000, 10);
    const mountain = open(natural, natural.tiles.find(t => t.terrain === "mountain" && !t.building && !t.find)!);
    natural.gems.balance = 25;
    natural.level = 13;
    expect(sitePlans(natural, mountain)).toContain("quarryCrane");
    expect(build(natural, mountain, "quarryCrane")).toBeNull();
    const loaded = parseSave(serialize(natural))!;
    const restored = at(loaded, mountain.x, mountain.y);
    expect(restored.building).toBe("quarryCrane");
    expect(demolish(loaded, restored)).toBeNull();
    expect(restored.terrain).toBe("mountain");
  });
});
