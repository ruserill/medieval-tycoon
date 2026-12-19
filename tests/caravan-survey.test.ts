import { describe, expect, it } from "vitest";
import { type State, newGame, getTile, distance } from "../src/game.ts";
import { parseSave, serialize } from "../src/save.ts";
import { die, readJournal, salvageRoll } from "../src/find-data.ts";
import { surveyFinds, salvage, placeChests } from "../src/finds.ts";

function map() {
  const s = newGame(100, 6);
  s.resources.gold = 1000000;
  return s;
}
const tile = (s: State, x: number, y: number) => getTile(s, x, y)!;
function open(s: State, x: number, y: number) {
  const t = tile(s, x, y);
  if (!t.revealed) s.explored++;
  t.revealed = true;
  return t;
}

describe("the last branches of a frontier survey", () => {
  it("only rolls the 25-per-thousand cart after distance, cut-tree and terrain tests", () => {
    const s = map();
    expect(s.tiles.filter(t => t.find === "wreck-cart")).toHaveLength(0);
    const cart = tile(s, 0, -17);
    const stump = tile(s, 1, 16);
    const near = tile(s, -7, -2);
    for (const t of [cart, stump, near]) expect(die(s, t, 55, 1, 1000)).toBeLessThanOrEqual(25);
    expect(die(s, stump, 63, 1, 100)).toBeLessThanOrEqual(30);
    expect(distance(near)).toBeLessThanOrEqual(15);
    surveyFinds(s, [open(s, 1, -17), open(s, 0, 16), open(s, -6, -2)]);
    expect(cart.find).toBe("wreck-cart");
    expect(stump.find).toBeUndefined();
    expect(near.find).toBeUndefined();
  });

  it("uses a single count for all neighbours, including untouched wreckage covered by a chest", () => {
    for (const [clears, boosted] of [[350, false], [351, true]] as const) {
      const s = map();
      const reserved = tile(s, -6, 0);
      expect(reserved.find).toBe("wreck-caravan");
      // One charted but still unrestored wreck. The other is deep in fog.
      open(s, -5, 0);
      placeChests(s, [reserved]);
      expect(reserved.coveredFind).toBe("wreck-caravan");
      const sites = [tile(s, 7, -24), tile(s, -8, -19)];
      const sources = [open(s, 6, -24), open(s, -9, -19), open(s, 3, -23)];
      surveyFinds(s, sources, clears);
      expect(tile(s, 3, -24).find).toBe("wreck-caravan"); // normal 1% roll
      for (const t of sites) {
        expect(die(s, t, 54, 1, 100)).toBeGreaterThan(1);
        expect(die(s, t, 54, 1, 100)).toBeLessThanOrEqual(8);
        expect(t.find).toBe(boosted ? "wreck-caravan" : undefined);
      }
      // A new approach to the same visible plot cannot reroll that plot.
      surveyFinds(s, [open(s, 8, -24)], 10000);
      expect(sites[0].find).toBe(boosted ? "wreck-caravan" : undefined);
    }
  });

  it("retains the combined count after salvage, excludes regular carts and counts the special ruin remnant once", () => {
    const s = map();
    const old = JSON.parse(serialize(s));
    delete old.finds.caravans;
    expect(parseSave(JSON.stringify(old))!.finds!.caravans).toBe(0);
    expect(readJournal({ ...s.finds, caravans: -1 }, 1)).toBeNull();
    s.level = 10;
    const caravan = open(s, -6, 0);
    expect(salvage(s, caravan, "wreck-caravan", 300)).toBeTruthy();
    expect(salvage(s, caravan, "wreck-caravan", 300)).toBeUndefined();
    expect(s.finds!.caravans).toBe(1);
    const ordinary = open(s, 0, -17);
    ordinary.find = "wreck-cart";
    expect(salvage(s, ordinary, "wreck-cart", 300)).toBeTruthy();
    expect(s.finds!.caravans).toBe(1);
    const city = s.tiles.find(t => !t.revealed && !t.building && !t.find && t.terrain === "grass" &&
      t.biome === "meadow" && !t.soil && salvageRoll(s, t, "ruin-large", 300).next === "wreck-cart")!;
    open(s, city.x, city.y);
    city.find = "ruin-large";
    expect(salvage(s, city, "ruin-large", 300)).toMatchObject({ next: "wreck-cart" });
    const copy = parseSave(serialize(s))!;
    const remnant = tile(copy, city.x, city.y);
    expect(remnant.ruinCart).toBe(true);
    expect(copy.finds!.caravans).toBe(1);
    expect(salvage(copy, remnant, "wreck-cart", 300)).toBeTruthy();
    expect(remnant.ruinCart).toBeUndefined();
    expect(parseSave(serialize(copy))!.finds!.caravans).toBe(2);
  });
});
