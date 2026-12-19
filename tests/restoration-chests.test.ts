import { describe, expect, it } from "vitest";
import {
  type State, type Tile, getTile, newGame, townCells, plotWork, exploration,
  reveal, stats, upgrade, canReveal, landPointPrice,
} from "../src/game.ts";
import {
  alignChestProgress, chestSites, onCastleUpgrade, onDiscovery, pendingChests,
  placeChests, restorationChestSite, type DiscoveryReceipt,
} from "../src/finds.ts";
import { chestLoot, die, isChest, validFind } from "../src/find-data.ts";
import { findGain, previewFind } from "../src/find-ui.ts";
import { simplifiedNumber } from "../src/promotional-rounding.ts";
import { tilePanel } from "../src/ui.ts";
import { parseSave, serialize } from "../src/save.ts";

function valley(seed = 0) {
  const s = newGame(100, seed);
  s.resources.gold = 100000;
  return s;
}
const at = (s: State, x: number, y: number) => getTile(s, x, y)!;
function finish(s: State, t: Tile) {
  const reports: DiscoveryReceipt[] = [];
  const clicks = exploration(s, t).left;
  for (let i = 0; i < clicks; i++) expect(reveal(s, t, (r) => reports.push(r))).toBeNull();
  expect(t.revealed).toBe(true);
  return reports;
}
function west(s = valley()) {
  finish(s, at(s, -2, 0));
  finish(s, at(s, -3, 0));
  return s;
}
function rolls(...values: number[]) {
  return () => {
    const n = values.shift();
    if (n === undefined) throw new Error("Unexpected extra random draw");
    return n;
  };
}

describe("the ordinary chest frontier and the separate castle survey", () => {
  it("scans only one of fifteen columns and toggles the Y parity once per scan", () => {
    const s = west();
    const seen = restorationChestSite(s, false, rolls(.2, .11, .5, 0));
    expect(seen).toBe(at(s, -4, 0));
    // After x=-4,y even, the next scan uses x=-3, y odd.
    expect(restorationChestSite(s, true, rolls(.9, .8, .2, 0))).toBe(at(s, -3, -1));
    expect(restorationChestSite(parseSave(serialize(s))!, true, rolls(.2, .8, .4, 0)))
      .toMatchObject({ x: -4, y: 0 });
  });
  it("does not use a nearby substitute after an empty scan, a payment or a lost coin flip", () => {
    expect(restorationChestSite(valley(), false, rolls(.2))).toBeUndefined();
    const s = west();
    expect(reveal(s, at(s, -4, 0))).toBeNull();
    expect(restorationChestSite(s, false, rolls(.2))).toBeUndefined();
    expect(restorationChestSite(west(), false, rolls(.2, .11, .501))).toBeUndefined();
    expect(restorationChestSite(west(), true, rolls(.2, .99, .501))).toBeUndefined();
  });
  it("can go into unseen fog at 11.1% but never with only one free slot", () => {
    const s = west();
    const fog = restorationChestSite(s, false, rolls(.2, .111, 0, .99, .1, .99, .1));
    expect(fog).toBe(at(s, -9, -5));
    const other = west();
    expect(restorationChestSite(other, true, rolls(.2, .111, .4, 0))).toBe(at(other, -4, 0));
    const third = west();
    third.level = 2;
    expect(restorationChestSite(third, false, rolls(.2, .12, .4, 0))).toBe(at(third, -4, 0));
  });
  it("stops after exactly 15 blocked fog attempts without placing a visible chest", () => {
    const s = west();
    placeChests(s, [at(s, -9, -5)], true);
    let draws = 0;
    const random = rolls(.2, .12, 0, ...Array(15).fill([.99, .1, .99, .1]).flat());
    expect(restorationChestSite(s, false, () => { draws++; return random(); })).toBeUndefined();
    expect(draws).toBe(63);
    expect(pendingChests(s)).toEqual([at(s, -9, -5)]);
  });
  it("counts the chest being opened against the cap, and keeps the scan for the next eligible roll", () => {
    const s = west();
    const [a, b] = chestSites(s, 3).filter(t => t.x !== -4);
    placeChests(s, [a, b]);
    s.finds!.progress = 8;
    a.revealed = true;
    const r = onDiscovery(s, a, 1, { gold: 123 });
    expect(r).toMatchObject({ loot: { gold: 123 } });
    expect(pendingChests(s)).toEqual([b]);
    expect(s.finds).toMatchObject({ opened: 1, progress: 0 });
    expect(restorationChestSite(s, true, rolls(.2, .9, .4, 0))).toBe(at(s, -4, 0));
  });
  it("only rolls on a successful capital promotion and can exceed the normal cap", () => {
    const s = west();
    placeChests(s, chestSites(s, 3).filter(t => t.x !== -4).slice(0, 2));
    expect(pendingChests(s)).toHaveLength(2);
    expect(upgrade(s)).toBeTruthy();
    expect(pendingChests(s)).toHaveLength(2);
    const home = at(s, 0, 0);
    home.taps = home.presses = s.settlementTaps = 40;
    expect(upgrade(s)).toBeNull();
    expect(pendingChests(s)).toHaveLength(3);
    const chest = at(s, -4, 0);
    expect(chest.find).toBe("chest");
    expect(chest.fogChest).toBeUndefined();
    expect(s.finds!.progress).toBe(2);
    expect(pendingChests(parseSave(serialize(s))!)).toHaveLength(3);
    s.level = 3;
    onCastleUpgrade(s);
    expect(pendingChests(s)).toHaveLength(3);
  });
  it("keeps an empty castle survey for the session, and drops it on reload", () => {
    const s = valley();
    s.level = 2;
    onCastleUpgrade(s);
    west(s);
    onCastleUpgrade(s);
    expect(pendingChests(s)).toHaveLength(0);
    const resumed = parseSave(serialize(s))!;
    onCastleUpgrade(resumed);
    expect(pendingChests(resumed)).toEqual([at(resumed, -4, 0)]);
  });
  it("uses the original restoration total after moving from interval 9 to 15", () => {
    const s = valley();
    s.explored = 41;
    s.level = 19;
    alignChestProgress(s);
    expect(s.finds!.progress).toBe(1);
    s.level = 20;
    alignChestProgress(s);
    expect(s.finds!.progress).toBe(7);
  });
});

describe("a chest and its original plot survive progress and reloads", () => {
  it("centres one chest on four quarters, pays once for each source and reveals one village", () => {
    const s = valley(4);
    const v = at(s, 0, 4);
    placeChests(s, townCells(s, v), true);
    expect(pendingChests(s)).toEqual([v]);
    expect(plotWork(v)).toBe(12);
    for (let y = 1; y <= 3; y++) finish(s, at(s, 0, y));
    const statsBefore = stats(s);
    const cells = townCells(s, v);
    const quote = tilePanel(s, v, "inspect", statsBefore, undefined, 1);
    for (const cell of cells) {
      expect(tilePanel(s, cell, "inspect", statsBefore, undefined, 1).yieldPanel).toBe(quote.yieldPanel);
      expect(reveal(s, cell)).toBeNull();
    }
    const next = parseSave(serialize(s))!;
    const restored = at(next, 0, 4);
    expect(restored).toMatchObject({ work: 4, building: "village", fogChest: true });
    const quarters = townCells(next, restored);
    const before = next.resources.gold;
    const [report] = finish(next, quarters[3]);
    expect(report).toMatchObject({ id: "chest", loot: { gold: 7010 }, villageGold: 3000 });
    expect("id" in report && findGain(report)).toContain("Деревня");
    expect(next.resources.gold - before).toBe(7010 + 3000 - 8 * 100);
    expect(next.finds).toMatchObject({ opened: 1, progress: 7 });
    expect(quarters.every(c => c.revealed && !c.find && !canReveal(next, c))).toBe(true);
    expect(parseSave(serialize(next))!.finds).toEqual(next.finds);
  });
  it("keeps a fixed ruin, including its work and later salvage action", () => {
    const s = valley();
    const t = at(s, -6, -3);
    expect(t.find).toBe("ruin-small");
    const basic = plotWork(t);
    placeChests(s, [t], true);
    expect(validFind(t)).toBe(true);
    expect(t.coveredFind).toBe("ruin-small");
    expect(Math.abs(plotWork(t) - 3 * basic)).toBeLessThanOrEqual(1);
    const n = at(s, -6, -2);
    n.revealed = true;
    s.explored++;
    const next = parseSave(serialize(s))!;
    const site = at(next, -6, -3);
    finish(next, site);
    expect(site).toMatchObject({ find: "ruin-small", revealed: true });
    expect(site.coveredFind).toBeUndefined();
    expect(site.fogChest).toBeUndefined();
    expect(parseSave(serialize(next))!.finds!.opened).toBe(1);
  });
  it("applies the terrain multiplier and rounds once in fog, and triples rounded work on visible plots", () => {
    for (const [x, visible, fog] of [[6, 9, 10], [10, 18, 17]]) {
      const t: Tile = { x, y: 0, terrain: "forest", biome: "grove", find: "chest", revealed: false };
      expect(plotWork(t)).toBe(visible);
      expect(plotWork({ ...t, fogChest: true })).toBe(fog);
    }
  });
  it("does not overwrite reserved objects or accept nested chests, orphan flags or a false training cart", () => {
    const s = valley();
    const t = at(s, -4, 0);
    placeChests(s, [t]);
    expect(isChest(t.find)).toBe(true);
    const data = JSON.parse(serialize(s));
    const found = data.tiles.find((v: Tile) => v.x === t.x && v.y === t.y);
    for (const props of [{coveredFind:"chest"},{coveredFind:"abandoned"},{fogChest:1},{find:undefined, fogChest:true},{ruinCart:true}]) {
      Object.assign(found, t, props);
      expect(parseSave(JSON.stringify(data))).toBeNull();
      for (const key of Object.keys(props)) delete found[key];
    }
  });
  it("adds 270 on a three-point meadow, independently of the final tap and the chest study", () => {
    const s = valley();
    const t: Tile = { x: 6, y: 0, terrain: "grass", biome: "meadow", find: "chest", revealed: false };
    const gold = 6000 + 130 * die(s, t, 12, 5, 10);
    expect(plotWork(t)).toBe(9);
    for (const work of [undefined, 1, 7, 8]) {
      t.work = work;
      expect(chestLoot(s, t, "chest", 130).gold).toBe(gold + 270);
    }
    s.improvements.chestGold = 1;
    expect(chestLoot(s, t, "chest", 130).gold).toBe(Math.round(gold * 1.1) + 270);
    s.improvements.discount = 5;
    expect(landPointPrice(5)).toBe(90);
    const quoted = Math.round(gold * 1.1) + 243;
    expect(chestLoot(s, t, "chest", 130).gold).toBe(quoted);
    expect(previewFind(s, t, 130, 90).yieldPanel.replace(/\s/g,"")).toContain("+" + quoted);
  });
  it("uses the ordinary rounding scale, including the missing 10,000 step", () => {
    expect([270, 1000, 1049, 1050, 10050, 123456, 1060000].map(n => simplifiedNumber(n)))
      .toEqual([270, 1000, 1000, 1100, 10000, 123000, 1100000]);
  });
});
