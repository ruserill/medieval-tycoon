import { describe, expect, it } from "vitest";
import {
  type State,
  RUIN_RADIUS,
  DISCOVERY_GOLD,
  MAP_MIN,
  MAP_MAX,
  visibleRuins,
  ruinKind,
  newGame,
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
  it("shows exactly seven side steps from the manor and previews the true terrain", () => {
    const s = newGame(0);
    const before = serialize(s);
    const ruins = visibleRuins(s);
    expect(RUIN_RADIUS).toBe(7);
    expect(ruins.size).toBe(112);
    expect(ruins.get(at(s, 4, 3))).toBe(7);
    expect(ruins.has(at(s, 4, 4))).toBe(false);
    expect(ruins.has(at(s, 0, 0))).toBe(false);
    expect(
      [...ruins.keys()].filter((t) => t.building === "village"),
    ).toHaveLength(4);
    const kinds = new Set<string>();
    for (const [t, depth] of ruins) {
      expect(t.revealed).toBe(false);
      expect(depth).toBe(Math.abs(t.x) + Math.abs(t.y));
      expect(canReveal(s, t)).toBe(depth === 1);
      const kind = t.building === "village" ? "village" : t.terrain;
      expect(ruinKind(t)).toBe(kind);
      expect(ruinTexture(t)).toMatch(new RegExp("^ruin-" + kind + "-[0-9]+$"));
      kinds.add(kind);
    }
    expect(kinds).toEqual(
      new Set(["village", "grass", "water", "forest", "hill", "vein"]),
    );
    expect(serialize(s)).toBe(before);
  });
  it("previewing a distant village cannot claim its reward, connect it, build or tap there", () => {
    const s = newGame(0);
    s.level = 9;
    const before = serialize(s);
    const target = at(s, 0, 4);
    expect(visibleRuins(s).has(target)).toBe(true);
    expect(reveal(s, target)).toBeTruthy();
    expect(build(s, at(s, 0, 3), "house")).toBeTruthy();
    expect(tapSettlement(s, target)).toBeTruthy();
    expect(buildRoad(s, at(s, 0, 0), target).error).toBeTruthy();
    expect(stats(s)).toMatchObject({ villages: 0, population: 25 });
    expect(serialize(s)).toBe(before);
  });
  it("does not extend vision for partial work, even after reloading", () => {
    let s = newGame(0);
    for (let i = 1; i <= 3; i++) expect(reveal(s, at(s, 0, i))).toBeNull();
    const before = s.resources.gold;
    const ruin = at(s, 0, 4);
    const texture = ruinTexture(ruin);
    const price = exploration(s, ruin).cost.gold;
    expect(reveal(s, ruin)).toBeNull();
    s = parseSave(serialize(s))!;
    const village = at(s, 0, 4);
    expect(ruinTexture(village)).toBe(texture);
    expect(village.work).toBe(1);
    expect(s.explored).toBe(4);
    expect(visibleRuins(s).get(at(s, 0, 10))).toBe(7);
    expect(visibleRuins(s).has(at(s, 0, 11))).toBe(false);
    expect(s.resources.gold).toBe(before - price);
    expect(reveal(s, village)).toBeNull();
    expect(village).toMatchObject({ revealed: true, building: "village" });
    expect(visibleRuins(s).has(village)).toBe(false);
    expect(visibleRuins(s).get(at(s, 0, 11))).toBe(7);
    expect(visibleRuins(s).has(at(s, 0, 12))).toBe(false);
    expect(s.explored).toBe(5);
    expect(s.resources.gold).toBe(before - 2 * price + DISCOVERY_GOLD);
  });
  it("uses the nearest restored plot even at the edges, with no wrapping or extra halos", () => {
    const s = newGame(0);
    const origins = [
      [0, 0],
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
        ...origins.map(([x, y]) => Math.abs(x - t.x) + Math.abs(y - t.y)),
      );
      expect(ruins.get(t)).toBe(d > 0 && d <= 7 ? d : undefined);
    }
    s.tiles.forEach((t) => (t.revealed = true));
    expect(visibleRuins(s).size).toBe(0);
  });
  it("adds the connected tower's clear square without spreading from its corners", () => {
    const s = newGame(0);
    s.level = 5;
    const hill = at(s, -2, 2);
    hill.revealed = true;
    expect(build(s, hill, "tower")).toBeNull();
    const corner = at(s, -6, 6);
    expect(visibleRuins(s).has(corner)).toBe(false);
    for (const [x, y] of [
      [-1, 0],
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
    expect(visibleRuins(s).get(at(s, -7, 7))).toBe("tower");
    expect(visibleRuins(s).has(at(s, -8, 7))).toBe(false);
  });
});
