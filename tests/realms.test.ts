import { describe, expect, it } from "vitest";
import {
  addChunk,
  applyTownLots,
  CHUNKS,
  chunkId,
  classicValley,
  directions,
  distance,
  exploration,
  getTile,
  isGemSite,
  isConnected,
  isTownCentre,
  newGame,
  plotWork,
  reveal,
  seedValley,
  tileIndex,
  townCells,
  townLots,
  visibleRuins,
  WORLD_CELLS,
  WORLD_RADIUS,
  type State,
} from "../src/game";
import {
  acceptsTown,
  DISTANT_TOWNS,
  FIXED_TOWNS,
  forestChance,
  generateTile,
  gemYield,
  MARKETS,
  retiredGoldVein,
  townChance,
  townRadius,
} from "../src/realms";
import { parseSave, restore, serialize } from "../src/save";
import { planRoad } from "../src/roads";
import { previousValley } from "./previous-valley";

const tile = (s: State, x: number, y: number) => getTile(s, x, y)!;
const p = (x: number, y: number) => ({ x, y });
function explorePath(s: State, path: readonly (readonly [number, number])[]) {
  for (const [x, y] of path) {
    const t = tile(s, x, y);
    while (!t.revealed) expect(reveal(s, t)).toBeNull();
  }
}
describe("campaign geography", () => {
  it("every reach has side neighbours across chart boundaries, with no 2×2 river blocks", () => {
    const s = newGame(0, 7);
    for (let id = 0; id < CHUNKS.length; id++) addChunk(s, id);
    let reaches = 0;
    const broken: string[] = [];
    for (const { x, y, biome } of s.tiles) {
      if (biome !== "river") continue;
      reaches++;
      const east = getTile(s, x + 1, y),
        south = getTile(s, x, y + 1);
      const adjacent = [
        east,
        south,
        getTile(s, x - 1, y),
        getTile(s, x, y - 1),
      ];
      const exits = adjacent.filter((t) => t?.terrain === "water").length;
      if (adjacent.some((t) => t?.biome === "sea") && exits > 2)
        broken.push(`river protrudes past banks at ${x},${y}`);
      const border = Math.max(Math.abs(x), Math.abs(y)) === WORLD_RADIUS;
      if (
        exits < (border ? 1 : 2) ||
        !adjacent.some((t) => t?.biome === "river")
      )
        broken.push(`gap at ${x},${y}`);
      if (
        east?.biome === "river" &&
        south?.biome === "river" &&
        getTile(s, x + 1, y + 1)?.biome === "river"
      )
        broken.push(`wide at ${x},${y}`);
    }
    expect(reaches).toBeGreaterThan(500);
    expect(broken).toEqual([]);
  }, 15000);

  it("uses the same sea mask inside a channel and stops where the banks disappear", () => {
    // Both rows were formerly painted as river on every chart. The first
    // coastal row is part of the seeded shoreline, the second is open here.
    for (const seed of [7, 0, 38181, 1, 0xffffffff, 7]) {
      for (const version of [2, 3] as const) {
        expect(generateTile(seed, 0, 15, version).biome).toBe("river");
        for (const y of [16, 17]) {
          const current = generateTile(seed, 0, y, version);
          const coast = generateTile(seed, 0, y, 1);
          if (coast.biome === "sea") expect(current.biome).toBe("sea");
          if (current.biome !== "river") continue;
          expect(generateTile(seed, 1, y, version).terrain).not.toBe("water");
          expect(generateTile(seed, -1, y, version).terrain).not.toBe("water");
        }
      }
    }
    expect(generateTile(38181, 0, 16, 5).biome).toBe("river");
    expect(generateTile(38181, 0, 17, 5).biome).toBe("sea");
    expect(generateTile(7, 0, 16, 5).biome).toBe("sea");
    expect(generateTile(38181, 0, 16).biome).toBe("sea");
    expect(generateTile(7, 0, 16).biome).toBe("river");
    expect(generateTile(7, 0, 17).biome).toBe("sea");
  });

  it("preserves remaining work and finds on old mouths without accepting arbitrary biome changes", () => {
    const s = previousValley(0, 7);
    tile(s, 0, 15).revealed = true;
    s.explored++;
    const paid = tile(s, 0, 16);
    const wreck = tile(s, 0, 17);
    paid.biome = wreck.biome = "river";
    paid.work = 3;
    wreck.find = "wreck-boat";
    const remaining = plotWork(paid) - paid.work;
    const saved = serialize(s);
    const next = parseSave(saved)!;
    const loaded = tile(next, 0, 16);
    expect(loaded.biome).toBe("sea");
    expect(plotWork(loaded) - loaded.work!).toBe(remaining);
    expect(tile(next, 0, 17)).toMatchObject({ biome: "sea", find: "wreck-boat" });
    expect(tile(parseSave(serialize(next))!, 0, 16)).toEqual(loaded);
    const unrelated = tile(s, 0, 18);
    unrelated.biome = "river";
    unrelated.revealed = true;
    s.explored++;
    expect(parseSave(serialize(s))).toBeNull();
  });

  it("keeps a legacy two-tile crossing usable, without allowing it on the new chart", () => {
    const fresh = newGame(0, 7);
    const old = seedValley(0, 7, 1);
    expect(applyTownLots(old, townLots(fresh))).toBe(true);
    old.explored = 4;
    old.level = 8;
    old.resources.wood = 112;
    old.improvements.cartography = 2;
    for (let y = -2; y >= -6; y--) {
      const t = tile(old, 0, y);
      t.revealed = true;
      old.explored++;
      if (t.terrain === "water") {
        t.building = "bridge";
        t.bridgeAxis = "y";
      } else {
        t.terrain = "grass";
        t.building = "road";
      }
    }
    const save = JSON.parse(serialize(old));
    delete save.geography;
    delete save.improvements.uniformTax;
    delete save.improvements.saw;
    delete save.gems.skips;
    const restored = parseSave(JSON.stringify(save))!;
    expect(restored.geography).toBe(1);
    expect(restored.improvements.cartography).toBe(2);
    expect(restored.improvements.saw).toBe(0);
    expect(restored.resources.wood).toBe(112);
    expect(restored.gems.skips).toBe(0);
    expect(tile(restored, 0, -5).building).toBe("bridge");
    expect(isConnected(restored, tile(restored, 0, -6))).toBe(true);
    expect(
      planRoad(restored, tile(restored, 0, -1), tile(restored, 0, -6)).error,
    ).toMatch(/соединены/);
    expect(parseSave(serialize(restored))?.geography).toBe(1);
    expect(tile(fresh, 0, -5).terrain).not.toBe("water");
    save.geography = 2;
    expect(parseSave(JSON.stringify(save))).toBeNull();
    save.geography = 3;
    expect(parseSave(JSON.stringify(save))).toBeNull();
  });

  it("keeps a seed and both starting villages stable while the scenery changes between games", () => {
    const a = newGame(0, 0),
      b = newGame(0, 7);
    expect(a.tiles).toEqual(newGame(0, 0).tiles);
    expect(
      a.tiles.filter((t) => t.terrain === "forest").map((t) => [t.x, t.y]),
    ).not.toEqual(
      b.tiles.filter((t) => t.terrain === "forest").map((t) => [t.x, t.y]),
    );
    expect(a.explored).toBe(4);
    for (const [x, y] of [
      [0, 0],
      [0, 4],
      [5, -2],
    ]) {
      const t = tile(a, x, y);
      const yard = townCells(a, t);
      expect(yard).toHaveLength(4);
      expect(yard.every((n) => n.revealed === (x === 0 && y === 0))).toBe(true);
    }
    for (const [x, y] of [
      [-4, -6],
      [-2, 9],
      [4, 4],
      [6, 9],
    ]) {
      expect(tile(a, x, y).terrain).toBe("vein");
      expect(isGemSite(tile(a, x, y))).toBe(false);
    }
    expect(restore(serialize(a), 0, 99).state.worldSeed).toBe(0);
    expect([forestChance(25), forestChance(26)]).toEqual([35, 15]);
  });

  it("keeps the first gold vein eight steps from the capital across world seeds", () => {
    for (const seed of [0, 1, 7, 12, 43, 12345, 0xffffffff]) {
      const s = newGame(0, seed);
      const early = s.tiles.filter(
        (t) => t.terrain === "vein" && !isGemSite(t) && distance(t) <= 15,
      );
      expect(early.map(distance).sort((a, b) => a - b)).toEqual([
        8, 10, 11, 15,
      ]);
      expect(early.find((t) => distance(t) === 8)).toMatchObject({
        x: 4,
        y: 4,
        revealed: false,
      });
    }
  });

  it("checks all exclusion bands and restricts the 25% chance to the nearby ring", () => {
    const cutoffs = [6, 12, 20, 30, 40, 100, 150, 200];
    expect([...cutoffs, 201].map(townRadius)).toEqual([
      3, 4, 5, 6, 8, 10, 12, 15, 20,
    ]);
    expect(cutoffs.map((d) => townRadius(d + 1))).toEqual([
      4, 5, 6, 8, 10, 12, 15, 20,
    ]);
    const origin = [p(0, 0)];
    expect(townChance(p(4, 4), origin)).toBe(0);
    expect(townChance(p(5, 2), origin)).toBe(0.25);
    expect(townChance(p(8, 0), origin)).toBe(0);
    expect(townChance(p(9, 0), origin)).toBe(0);
    expect(townChance(p(25, 0), origin)).toBe(0);
    expect(townChance(p(26, 0), origin)).toBe(1);
    expect(townChance(p(23, 1), [p(5, 0)])).toBe(0);
    expect(townChance(p(24, 1), [p(5, 0)])).toBe(1);
    expect(townChance(p(14, 3), origin)).toBe(1);
    expect(townChance(p(291, 0), [])).toBe(0);
    expect(townChance(p(8, 160), [])).toBe(0);
    for (const [x, y] of MARKETS) expect(townChance(p(x + 15, y), [])).toBe(0);
    const count = Array.from({ length: 4000 }, (_, i) =>
      acceptsTown(i, p(5, 2), origin),
    ).filter(Boolean).length;
    expect(count).toBeGreaterThan(900);
    expect(count).toBeLessThan(1100);
  });

  it("allows exactly the documented starter sites before terrain and courtyard checks", () => {
    const capital = p(0, 0),
      east = p(5, -2),
      south = p(0, 4);
    const initial = [p(-4, -2), p(-4, 2), p(-2, -4), p(4, 2)];
    for (const towns of [
      [capital],
      [capital, south],
      [capital, east],
      [east, south, capital],
    ]) {
      const eligible = towns.includes(east) ? initial : [...initial, p(2, -4)];
      for (let x = -6; x <= 6; x++)
        for (let y = -6; y <= 6; y++) {
          if (Math.abs(x) + Math.abs(y) > 6) continue;
          const chance = eligible.some((t) => t.x === x && t.y === y)
            ? 0.25
            : 0;
          expect(townChance(p(x, y), towns), `(${x},${y})`).toBe(chance);
        }
    }
    // (4,-2) is predetermined grass in the reference. In this valley it
    // already lies in the physical margin of the eastern 2×2 courtyard.
    expect(townChance(p(4, -2), [capital])).toBe(0);
    // The southern village's Manhattan guard applies even before sighting.
    expect(townChance(p(2, 7), [capital])).toBe(0);
    expect(townChance(p(2, 8), [capital])).toBe(0.25);
  });

  it("uses x then y for the first outer town but lets every hard exclusion win", () => {
    const site = p(8, 0),
      capital = p(0, 0);
    expect(townChance(site, [capital, p(-1, 2)])).toBe(0.25);
    expect(townChance(site, [p(-1, 2), p(-1, 1), capital])).toBe(0);
    expect(townChance(site, [capital, p(-1, 1), p(-1, -2)])).toBe(0.25);
    expect(townChance(site, [p(-1, 2), p(4, 4)])).toBe(0);
    expect(townChance(p(9, 0), [p(0, -2), capital])).toBe(0);
    expect(townChance(p(19, -1), [p(1, 0)])).toBe(1);
    expect(townChance(p(20, -1), [p(2, 0)])).toBe(0);
    expect(townChance(p(198, 1), [p(178, -2), p(180, 0)])).toBe(0);
    expect(townChance(p(199, 1), [p(179, -2), p(181, 0)])).toBe(0.25);
  });

  it("can unblock a capital line when an earlier town enters the outer square", () => {
    const capital = p(0, 0);
    expect(townChance(p(0, -5), [capital, p(-4, -2)])).toBe(0.25);
    expect(townChance(p(0, -5), [capital, p(-4, 2)])).toBe(0.25);
    expect(townChance(p(-4, 0), [capital, p(-2, -4)])).toBe(0.25);
    expect(townChance(p(-4, -1), [capital, p(-2, -4)])).toBe(0);
    expect(townChance(p(-4, -1), [capital, p(-8, -3)])).toBe(0.25);
  });

  it("cannot exhaust the initial 400 towns in the first 41 restorations", () => {
    const s = newGame(0, 7);
    // Even counting every reserved village and every neighbour as a new
    // town overestimates the number of generated centres in this window.
    const upperBound =
      1 + FIXED_TOWNS.length + (s.explored + 41) * directions.length;
    expect(upperBound).toBeLessThan(400);
  });

  it("counts a reserved village once a corner is scouted, even before restoration", () => {
    const west = [
      [-2, -1],
      [-3, -1],
      [-4, -1],
      [-5, -1],
      [-6, -1],
      [-6, -2],
    ] as const;
    for (const view of ["fog", "edge", "restored", "map", "tower", "offline"]) {
      const s = newGame(0, 6);
      s.resources.gold = 1e7;
      if (view === "tower" || view === "offline") {
        explorePath(s, [
          [1, -1],
          [2, -1],
        ]);
        tile(s, 2, -1).building = "tower";
        if (view === "tower") s.improvements.scouts = 1;
      } else if (view !== "fog") {
        explorePath(s, [
          [1, -1],
          [2, -1],
          [3, -1],
        ]);
        if (view === "map") s.improvements.cartography = 1;
        else explorePath(s, [[4, -1]]);
        if (view === "restored") explorePath(s, [[5, -1]]);
      }
      const east = tile(s, 5, -2);
      const seen = east.revealed || visibleRuins(s).has(east);
      expect(seen, view).toBe(view !== "fog" && view !== "offline");
      explorePath(s, west);
      expect(isTownCentre(tile(s, -7, -2)), view).toBe(!seen);
    }
  });

  it("counts earlier random villages and never rerolls the same frontier from a second side", () => {
    const west = [
      [-2, 0],
      [-3, 0],
      [-3, 1],
      [-3, 2],
    ] as const;
    const north = [
      [0, -2],
      [0, -3],
      [0, -4],
    ] as const;
    const a = newGame(0, 142);
    explorePath(a, west);
    expect(tile(a, -4, 2)).toMatchObject({
      building: "village",
      revealed: false,
    });
    const copy = parseSave(serialize(a))!;
    explorePath(copy, north);
    // (-4,2) precedes (0,0) in the outer square of (0,-5).
    expect(isTownCentre(tile(copy, 0, -5))).toBe(true);
    const b = newGame(0, 142);
    explorePath(b, north);
    expect(visibleRuins(b).has(tile(b, 0, -5))).toBe(true);
    expect(tile(b, 0, -5).building).toBeUndefined();
    explorePath(b, west);
    const loaded = parseSave(serialize(b))!;
    explorePath(loaded, [
      [1, -4],
      [1, -5],
    ]);
    expect(isTownCentre(tile(loaded, -4, 2))).toBe(true);
    expect(tile(loaded, 0, -5).building).toBeUndefined();
  });

  it("continues the saved settlement rules when the next survey first exposes a village", () => {
    // On the published v5 map the first westward frontier at (-4,0)
    // produces a 2×2 village. On v6 the capital blocks this line.
    const old = previousValley(100, 2);
    explorePath(old, [[-2, 0]]);
    const saved = serialize(old);
    const fresh = newGame(100, 2);
    explorePath(fresh, [[-2, 0], [-3, 0]]);
    expect(tile(fresh, -4, 0).building).toBeUndefined();
    const resumed = parseSave(saved)!;
    explorePath(resumed, [[-3, 0]]);
    const again = parseSave(serialize(resumed))!;
    expect(again.geography).toBe(5);
    const centre = tile(again, -4, 0);
    expect(centre.building).toBe("village");
    expect(townCells(again, centre).map(({ x, y }) => [x, y])).toEqual([
      [-4, 0], [-5, -1], [-5, 0], [-4, -1],
    ]);
  });

  it("keeps a legacy courtyard on a now forbidden line of the capital", () => {
    const s = newGame(0, 1);
    expect(applyTownLots(s, [[tileIndex(-4, 0), -1, 1]])).toBe(true);
    const saved = serialize(s),
      copy = parseSave(saved)!;
    expect(serialize(copy)).toBe(saved);
    expect(townCells(copy, tile(copy, -4, 0))).toHaveLength(4);
    expect(townChance(p(-4, 0), [p(0, 0)])).toBe(0);
  });

  it("keeps the first 2×2 village at one price when clicked through different cells", () => {
    const s = newGame(0, 7);
    for (const y of [1, 2, 3, 3]) expect(reveal(s, tile(s, 0, y))).toBeNull();
    const village = tile(s, 0, 4),
      other = tile(s, 1, 4);
    expect(visibleRuins(s).has(village)).toBe(true);
    expect(exploration(s, village)).toMatchObject({ total: 4, remaining: 400 });
    expect(reveal(s, village)).toBeNull();
    expect(exploration(s, other)).toMatchObject({ done: 1, remaining: 300 });
    const copy = parseSave(serialize(s))!;
    for (let i = 0; i < 3; i++)
      expect(reveal(copy, tile(copy, 0, 4))).toBeNull();
    expect(copy.explored).toBe(11);
    expect(copy.resources.gold).toBe(11200);
    expect(reveal(copy, tile(copy, 1, 4))).toBeTruthy();
    expect(copy.resources.gold).toBe(11200);
  });

  it("stores procedural courtyards across save boundaries and never re-rolls a sighted site", () => {
    const s = newGame(0, 7);
    s.resources.gold = 1e7;
    const targets = s.tiles
      .filter((t) => distance(t) <= 12)
      .sort((a, b) => distance(a) - distance(b));
    for (const t of targets)
      while (!t.revealed) expect(reveal(s, t)).toBeNull();
    const lots = townLots(s);
    expect(lots.length).toBeGreaterThan(3);
    const save = serialize(s),
      copy = parseSave(save)!;
    expect(townLots(copy)).toEqual(lots);
    expect(serialize(copy)).toEqual(save);
    const seen = new Set<string>();
    for (const t of copy.tiles.filter(isTownCentre)) {
      const cells = townCells(copy, t);
      expect(cells).toHaveLength(4);
      for (const c of cells) {
        expect(c.revealed).toBe(t.revealed);
        for (let x = c.x - 1; x <= c.x + 1; x++)
          for (let y = c.y - 1; y <= c.y + 1; y++) {
            const n = tile(copy, x, y);
            expect(n.terrain !== "vein" || isGemSite(n)).toBe(true);
          }
        expect(["water", "vein"]).not.toContain(c.terrain);
        expect(c.biome).not.toBe("marsh");
        const id = c.x + "," + c.y;
        expect(seen.has(id)).toBe(false);
        seen.add(id);
      }
    }
  });

  it("uses the same geography in every chart order, including 52 hand-placed market settlements", () => {
    const s = newGame(0, 7);
    for (let i = CHUNKS.length - 1; i >= 0; i--) addChunk(s, i);
    expect(s.tiles).toHaveLength(WORLD_CELLS);
    expect(DISTANT_TOWNS).toHaveLength(52);
    expect(
      Math.min(...DISTANT_TOWNS.map(([x, y]) => Math.abs(x) + Math.abs(y))),
    ).toBe(145);
    expect(s.tiles.filter(isTownCentre)).toHaveLength(FIXED_TOWNS.length + 1);
    for (const [x, y] of FIXED_TOWNS) {
      const t = tile(s, x, y);
      expect(t.building).toBe("village");
      expect(townCells(s, t)).toHaveLength(4);
    }
    const deposits = s.tiles.filter(isGemSite);
    expect(deposits).toHaveLength(8);
    expect(deposits.reduce((n, t) => n + gemYield(t), 0)).toBe(22);
    const ids = new Set(s.tiles.map((t) => t.biome));
    for (const id of [
      "sea",
      "lake",
      "river",
      "island",
      "fjord",
      "marsh",
      "mountain",
      "moor",
      "sand",
    ] as const)
      expect(ids.has(id)).toBe(true);
    const second = newGame(0, 7);
    for (const n of [25, -26, WORLD_RADIUS, -WORLD_RADIUS]) {
      const x = n,
        y = 1;
      addChunk(second, chunkId(x, y));
      expect(tile(s, x, y)).toEqual(tile(second, x, y));
      expect(tile(second, x, y)).toEqual(generateTile(7, x, y));
    }
    const copy = parseSave(serialize(s))!;
    expect(copy.tiles).toHaveLength(WORLD_CELLS);
    expect(
      copy.tiles
        .filter(isTownCentre)
        .map((t) => townCells(copy, t).length)
        .every((n) => n === 4),
    ).toBe(true);
  }, 20000);

  it("keeps existing charts intact while adding modern terrain on a legacy frontier", () => {
    const legacy = classicValley(0);
    const oldTerrain = legacy.tiles.map((t) => t.terrain);
    const s = restore(serialize(legacy), 0, 7).state;
    expect(s.tiles.map((t) => t.terrain)).toEqual(oldTerrain);
    expect(tile(s, 5, 0).terrain).toBe("water");
    expect(tile(s, 5, 0).biome).toBeUndefined();
    addChunk(s, chunkId(25, 0));
    expect(tile(s, 25, 0)).toEqual(generateTile(7, 25, 0));
    const newer = restore(serialize(s), 0, 9);
    expect(newer.invalid).toBe(false);
    expect(newer.state.worldSeed).toBe(7);
    expect(newer.state.classicCharts).toEqual([chunkId(0, 0)]);
    expect(tile(newer.state, 5, 0)).toEqual(tile(legacy, 5, 0));
    expect(tile(newer.state, 25, 0)).toEqual(tile(s, 25, 0));
  });

  it("charges river, open sea, sand and mountains separately at equal distance", () => {
    const tile = generateTile(0, 10, 0);
    expect(plotWork({ ...tile, terrain: "water", biome: "river" })).toBe(8);
    expect(plotWork({ ...tile, terrain: "water", biome: "sea" })).toBe(10);
    expect(plotWork({ ...tile, terrain: "grass", biome: "sand" })).toBe(3);
    expect(plotWork({ ...tile, terrain: "hill", biome: "mountain" })).toBe(13);
    expect(plotWork({ ...tile, terrain: "grass", biome: "marsh" })).toBe(8);
  });
});

describe("gold outside the settlement perimeter", () => {
  it("reserves all twelve border plots of the capital and all fixed courtyards independently of chart order", () => {
    let retired = 0;
    for (const seed of [0, 7, 19, 42, 99, 121, 234, 567, 12345, 0xffffffff]) {
      for (const [x, y] of [[-1, -1], ...FIXED_TOWNS]) {
        for (let i = x - 1; i <= x + 2; i++)
          for (let j = y - 1; j <= y + 2; j++) {
            const n = generateTile(seed, i, j);
            if (n.terrain === "vein") expect(isGemSite(n)).toBe(true);
            if (retiredGoldVein(n)) retired++;
          }
      }
    }
    expect(retired).toBeGreaterThan(0);
  });
  it("preserves a discovered legacy vein and a working mine abutting a distant town", () => {
    const s = newGame(0, 7);
    addChunk(s, chunkId(177, 126));
    const n = tile(s, 177, 126);
    expect(retiredGoldVein(n)).toBe(true);
    expect(tile(s, 178, 126).building).toBe("village");
    n.revealed = true;
    n.terrain = "vein";
    s.explored++;
    s.level = 8;
    for (const b of [undefined, "mine", "royalMine"] as const) {
      if (b) n.building = b;
      const saved = parseSave(serialize(s))!;
      expect(tile(saved, n.x, n.y)).toEqual(n);
    }
  });
});
