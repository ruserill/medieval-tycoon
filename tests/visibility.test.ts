import { describe, expect, it } from "vitest";
import {
  type State,
  RUIN_RADIUS,
  SCOUT_RADIUS,
  ruinRadius,
  towerRadius,
  towerPreview,
  buyImprovement,
  DISCOVERY_GOLD,
  MAP_MIN,
  MAP_MAX,
  visibleRuins,
  townCells,
  ruinKind,
  classicValley,
  getTile,
  canReveal,
  reveal,
  exploration,
  build,
  stats,
  tapSettlement,
} from "../src/game.ts";
import { buildRoad } from "../src/roads.ts";
import { parseSave, serialize } from "../src/save.ts";
import { ruinTexture } from "../src/ruins.ts";

const at = (s: State, x: number, y: number) => getTile(s, x, y)!;
describe("ruins between restored land and deep fog", () => {
  it("starts with only the eight directly researchable neighbours", () => {
    const s = classicValley(0);
    const before = serialize(s);
    const ruins = visibleRuins(s);
    expect(RUIN_RADIUS).toBe(1);
    expect(ruinRadius(s)).toBe(1);
    expect(ruins.size).toBe(8);
    expect(ruins.has(at(s, 1, 1))).toBe(false);
    expect(ruins.has(at(s, -3, 0))).toBe(false);
    for (const t of s.tiles) {
      expect(ruins.has(t)).toBe(canReveal(s, t));
      if (ruins.has(t)) expect(ruins.get(t)).toBe(1);
    }
    expect(serialize(s)).toBe(before);
  });
  it("research increases the view but not the reach, and always falls short of towers", () => {
    const s = classicValley(0);
    s.level = 10;
    s.resources.gold = 2000000;
    expect(buyImprovement(s, "cartography")).toBe("С уровня 11");
    s.level = 11;
    s.resources.gold--;
    expect(buyImprovement(s, "cartography")).toBe("Мало золота");
    expect(s.resources.gold).toBe(1999999);
    s.resources.gold++;
    expect(buyImprovement(s, "cartography")).toBeNull();
    expect(s.resources.gold).toBe(0);
    expect(ruinRadius(s)).toBe(2);
    expect(visibleRuins(s).size).toBe(22);
    expect(visibleRuins(s).get(at(s, 1, 1))).toBe(2);
    expect(canReveal(s, at(s, 1, 1))).toBe(false);
    expect(buyImprovement(s, "cartography")).toBe("Изучено");
    const loaded = parseSave(serialize(s))!;
    expect(ruinRadius(loaded)).toBe(2);
    const ruins = visibleRuins(loaded);
    expect(ruins.get(at(loaded, -3, 0))).toBe(2);
    expect(ruins.has(at(loaded, 0, 4))).toBe(false);
    expect(loaded.explored).toBe(4);
    for (const [t, depth] of ruins) {
      expect(depth).toBe(
        Math.min(
          ...townCells(loaded, t).map(
            (n) =>
              Math.min(Math.abs(n.x), Math.abs(n.x + 1)) +
              Math.min(Math.abs(n.y), Math.abs(n.y + 1)),
          ),
        ),
      );
      expect(canReveal(loaded, t)).toBe(depth === 1);
    }
    // A previous edition sold two ranks. Keep both without selling a third.
    s.improvements.cartography = 2;
    const legacy = parseSave(serialize(s))!;
    expect(ruinRadius(legacy)).toBe(3);
    expect(visibleRuins(legacy).size).toBe(39);
    expect(ruinRadius(legacy)).toBeLessThan(SCOUT_RADIUS);
    expect(buyImprovement(legacy, "cartography")).toBe("Изучено");
  });
  it("shows the true ruined terrain across the entire map", () => {
    const s = classicValley(0);
    const kinds = new Set<string>();
    for (const t of s.tiles) {
      if (t.revealed) continue;
      const kind = t.building === "village" ? "village" : t.terrain;
      expect(ruinKind(t)).toBe(kind);
      expect(ruinTexture(t)).toMatch(new RegExp("^ruin-" + kind + "-[0-9]+$"));
      kinds.add(kind);
    }
    expect(kinds).toEqual(
      new Set(["village", "grass", "water", "forest", "hill", "vein"]),
    );
  });
  it("migrates old saves to one ring without losing open land or partial work", () => {
    const s = classicValley(0);
    for (const y of [1, 2, 3, 3, 4]) expect(reveal(s, at(s, 0, y))).toBeNull();
    const old = JSON.parse(serialize(s));
    delete old.improvements.cartography;
    delete old.landRules;
    const loaded = parseSave(JSON.stringify(old))!;
    expect(loaded).toEqual(s);
    expect(ruinRadius(loaded)).toBe(1);
    expect(at(loaded, 0, 4).work).toBe(1);
    for (const rank of [-1, 3, 0.5, null, "1"]) {
      old.improvements.cartography = rank;
      expect(parseSave(JSON.stringify(old))).toBeNull();
    }
  });
  it("previewing a distant village cannot claim its reward, connect it, build or tap there", () => {
    const s = classicValley(0);
    s.level = 9;
    s.improvements.cartography = 2;
    const before = serialize(s);
    const target = at(s, -3, 0);
    expect(visibleRuins(s).has(target)).toBe(true);
    expect(reveal(s, target)).toBeTruthy();
    expect(build(s, at(s, 0, 3), "house")).toBeTruthy();
    expect(tapSettlement(s, target)).toBeTruthy();
    expect(buildRoad(s, at(s, 0, 0), target).error).toBeTruthy();
    expect(stats(s)).toMatchObject({ villages: 0, population: 420 });
    expect(serialize(s)).toBe(before);
  });
  it("does not extend vision for partial work, even after reloading", () => {
    let s = classicValley(0);
    for (const i of [1, 2, 3, 3]) expect(reveal(s, at(s, 0, i))).toBeNull();
    const before = s.resources.gold;
    const ruin = at(s, 0, 4);
    const texture = ruinTexture(ruin);
    const price = exploration(s, ruin).cost.gold;
    expect(reveal(s, ruin)).toBeNull();
    s = parseSave(serialize(s))!;
    const village = at(s, 0, 4);
    expect(ruinTexture(village)).toBe(texture);
    expect(village.work).toBe(1);
    expect(s.explored).toBe(7);
    expect(visibleRuins(s).get(at(s, 0, 4))).toBe(1);
    expect(visibleRuins(s).get(at(s, 0, 5))).toBe(1);
    expect(visibleRuins(s).has(at(s, 0, 6))).toBe(false);
    expect(s.resources.gold).toBe(before - price);
    expect(reveal(s, village)).toBeNull();
    expect(village).toMatchObject({ revealed: true, building: "village" });
    expect(visibleRuins(s).has(village)).toBe(false);
    expect(visibleRuins(s).get(at(s, 0, 6))).toBe(1);
    expect(visibleRuins(s).has(at(s, 0, 7))).toBe(false);
    expect(s.explored).toBe(11);
    expect(s.resources.gold).toBe(before - 2 * price + DISCOVERY_GOLD);
  });
  it("uses the nearest restored plot even at the edges, with no wrapping or extra halos", () => {
    const s = classicValley(0);
    s.improvements.cartography = 2;
    const origins = [
      [0, 0],
      [-1, -1],
      [-1, 0],
      [0, -1],
      [MAP_MIN, MAP_MAX],
      [MAP_MAX, MAP_MIN],
      [7, 2],
      [-2, 5],
      [2, 5],
      [-5, 2],
    ];
    for (const [x, y] of origins) at(s, x, y).revealed = true;
    const ruins = visibleRuins(s);
    for (const t of s.tiles) {
      const d = Math.min(
        ...townCells(s, t).flatMap((n) =>
          origins.map(([x, y]) => Math.abs(x - n.x) + Math.abs(y - n.y)),
        ),
      );
      expect(ruins.get(t)).toBe(d > 0 && d <= 3 ? d : undefined);
    }
    s.tiles.forEach((t) => (t.revealed = true));
    expect(visibleRuins(s).size).toBe(0);
  });
  it("previews only additional sight, excluding overlap, walking range and the map edge", () => {
    const s = classicValley(0);
    s.level = 5;
    s.improvements.cartography = 2;
    const chosen = at(s, MAP_MAX, MAP_MAX);
    const other = at(s, MAP_MAX - 2, MAP_MAX);
    Object.assign(chosen, { revealed: true, terrain: "hill" });
    Object.assign(other, { revealed: true, terrain: "hill" });
    expect(towerPreview(s, chosen).active).toBe(false);
    s.improvements.scouts = 1;
    const without = towerPreview(s, chosen);
    expect(without.active).toBe(true);
    expect(without.extra.length).toBeGreaterThan(0);
    expect(
      without.extra.every((t) => !t.revealed && !visibleRuins(s).has(t)),
    ).toBe(true);
    expect(build(s, other, "tower")).toBeNull();
    // The other tower covers this entire corner.
    expect(towerPreview(s, chosen).extra).toEqual([]);
    delete other.building;
    const before = visibleRuins(s);
    const preview = towerPreview(s, chosen);
    expect(build(s, chosen, "tower")).toBeNull();
    expect(towerPreview(s, chosen)).toEqual(preview);
    const added = [...visibleRuins(s).keys()].filter((t) => !before.has(t));
    expect(new Set(added)).toEqual(new Set(preview.extra));
    expect(preview.extra.every((t) => !canReveal(s, t))).toBe(true);
  });
  it("adds the connected tower's clear square without spreading from its corners", () => {
    const s = classicValley(0);
    s.level = 5;
    s.improvements.cartography = 2;
    expect(towerRadius(s)).toBe(4);
    const hill = at(s, -2, 2);
    hill.revealed = true;
    expect(build(s, hill, "tower")).toBeNull();
    const corner = at(s, -6, 6);
    expect(visibleRuins(s).has(corner)).toBe(false);
    for (const [x, y] of [
      [-2, 0],
      [-2, 1],
    ]) {
      const road = at(s, x, y);
      road.revealed = true;
      expect(build(s, road, "road")).toBeNull();
    }
    const sight = visibleRuins(s);
    expect(sight.get(corner)).toBe("tower");
    expect(sight.has(at(s, -7, 6))).toBe(false);
    delete at(s, -2, 1).building;
    expect(visibleRuins(s).has(corner)).toBe(false);
    s.improvements.scouts = 1;
    expect(towerRadius(s)).toBe(5);
    expect(visibleRuins(s).get(at(s, -7, 7))).toBe("tower");
    expect(visibleRuins(s).has(at(s, -8, 7))).toBe(false);
  });
});
