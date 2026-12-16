import { describe, it, expect } from "vitest";
import {
  type State,
  applyTownLots,
  area,
  getTile,
  classicValley,
  seedValley,
  distance,
  canReveal,
  townCentre,
  townCells,
  isSettlement,
  isTownCentre,
  lostSite,
  tileIndex,
  townMidpoint,
  townLots,
  network,
  tapSettlement,
  villageProgress,
  upgradeVillage,
  stats,
  exploration,
  reveal,
  DISCOVERY_GOLD,
  FIRST_TASK_TAPS,
  canDemolish,
} from "../src/game.ts";
import { parseSave, restore, serialize } from "../src/save.ts";
import { buildRoad } from "../src/roads.ts";
import { demolish } from "../src/demolition.ts";
import { villagePaths } from "../src/traffic.ts";
const at = (s: State, x: number, y: number) => getTile(s, x, y)!;
describe("towns occupy four plots but act as one settlement", () => {
  it("fits all 51 sites, including those near a ford or a border", () => {
    const s = classicValley(0);
    const seed = seedValley(0);
    expect(s.tiles.filter((cell) => cell.terrain === "vein")).toEqual(
      seed.tiles.filter((cell) => cell.terrain === "vein"),
    );
    expect(s.tiles.filter(lostSite)).toEqual(seed.tiles.filter(lostSite));
    expect(s.tiles.filter(isSettlement)).toHaveLength(204);
    expect(townLots(s)).toHaveLength(51);
    expect(townMidpoint(s, at(s, 0, 0))).toEqual({ x: -0.5, y: -0.5 });
    expect(s.explored).toBe(4);
    expect(network(s).size).toBe(4);
    for (const hub of s.tiles.filter(isTownCentre)) {
      const cells = townCells(s, hub);
      expect(cells).toHaveLength(4);
      const middle = townMidpoint(s, hub);
      for (const cell of cells) {
        expect(townCentre(s, cell)).toBe(hub);
        expect(cell.terrain).toBe("grass");
        expect(Math.abs(cell.x - middle.x)).toBe(0.5);
        expect(Math.abs(cell.y - middle.y)).toBe(0.5);
        expect(cell.building).toBe(hub.building);
        expect(canDemolish(cell)).toBe(false);
      }
    }
    expect(parseSave(serialize(s))).toEqual(s);
  });
  it("pools taps, income, unlocking and population and sends one route to a village", () => {
    const s = classicValley(0),
      home = at(s, 0, 0);
    const quarters = townCells(s, home);
    for (let i = 0; i < FIRST_TASK_TAPS; i++)
      expect(tapSettlement(s, quarters[i % 4])).toBeNull();
    expect(home.taps).toBe(40);
    for (const i of [1, 2, 3, 3]) expect(reveal(s, at(s, 0, i))).toBeNull();
    const v = at(s, 0, 4);
    const gold = s.resources.gold;
    expect(reveal(s, v)).toBeNull();
    expect(exploration(s, at(s, 1, 5))).toEqual(exploration(s, v));
    expect(reveal(s, v)).toBeNull();
    expect(s.resources.gold).toBe(gold - 200 + DISCOVERY_GOLD);
    expect(s.explored).toBe(11);
    s.level = 2;
    expect(buildRoad(s, home, v).price).toBe(24);
    const cells = townCells(s, v);
    for (const cell of cells) {
      expect(cell.revealed).toBe(true);
      expect(reveal(s, cell)).toBeTruthy();
      expect(demolish(s, cell)).toBeTruthy();
      for (let i = 0; i < 10; i++) expect(tapSettlement(s, cell)).toBeNull();
    }
    expect(villageProgress(s, cells[2]).done).toBe(40);
    expect(upgradeVillage(s, cells[3])).toBeNull();
    expect(v.rank).toBe(2);
    expect(villageProgress(s, cells[1]).done).toBe(0);
    expect(stats(s)).toMatchObject({
      villages: 1,
      population: 45 + 45,
      baseIncome: { gold: 140 + 90 },
    });
    expect(villagePaths(s)).toHaveLength(1);
    expect(parseSave(serialize(s))).toEqual(s);
  });
  it("saves work started from the far corner and extends the street from another side", () => {
    let s = classicValley(0);
    s.level = 1;
    const edge = at(s, 1, 5);
    at(s, 2, 5).revealed = true;
    s.explored++;
    expect(canReveal(s, at(s, 0, 4))).toBe(false);
    expect(reveal(s, edge)).toBeNull();
    s = parseSave(serialize(s))!;
    expect(exploration(s, at(s, 1, 5)).done).toBe(1);
    expect(reveal(s, at(s, 1, 5))).toBeNull();
    s.level = 2;
    for (const y of [1, 2, 3, 3]) expect(reveal(s, at(s, 0, y))).toBeNull();
    expect(buildRoad(s, at(s, 0, 0), at(s, 0, 5)).price).toBe(24);
    expect(buildRoad(s, at(s, 1, 5), at(s, 2, 5)).price).toBe(8);
    expect(network(s).has("2,5")).toBe(true);
  });
  it("repairs a partial upgrade with a forest in every corner and preserves street access", () => {
    const s = seedValley(0);
    s.level = 9;
    const home = at(s, 0, 0);
    const others = townLots(classicValley(0)).filter(
      ([i]) => i !== tileIndex(0, 0),
    );
    expect(applyTownLots(s, others)).toBe(true);
    for (const t of area(s, home, 2)) {
      if (t.building) continue;
      t.revealed = true;
      t.terrain =
        Math.abs(t.x) === 1 && Math.abs(t.y) === 1 ? "forest" : "grass";
      if (distance(t) === 1) t.building = "road";
    }
    at(s, 0, -2).building = "farm";
    at(s, 2, 0).terrain = "vein";
    at(s, 2, 0).building = "mine";
    at(s, 2, 0).tier = 3;
    s.explored = s.tiles.filter((t) => t.revealed).length;
    const original = stats(s);
    const { state: fixed, needsBackup, blocked } = restore(serialize(s), 0);
    expect(needsBackup).toBe(true);
    expect(blocked).toHaveLength(0);
    expect(townLots(fixed)).toHaveLength(51);
    expect(
      townCells(fixed, at(fixed, 0, 0)).filter((t) => t.street),
    ).toHaveLength(2);
    expect(at(fixed, 0, -2)).toEqual(at(s, 0, -2));
    expect(at(fixed, 2, 0)).toEqual(at(s, 2, 0));
    expect(fixed.resources).toEqual(s.resources);
    expect(stats(fixed).baseIncome).toEqual(original.baseIncome);
    expect(stats(fixed).forests).toBe(original.forests);
    const reloaded = restore(serialize(fixed), 0);
    expect(reloaded.needsBackup).toBe(false);
    expect(reloaded.state).toEqual(fixed);
  });
  it("uncovers buried deposits in the fog without moving a restored or in-progress village", () => {
    for (const stage of ["hidden", "restoring", "restored", "scout"]) {
      const s = seedValley(0);
      s.level = 9;
      const centre = at(s, 12, -23);
      const index = tileIndex(centre.x, centre.y);
      const lots = townLots(classicValley(0)).filter(([i]) => i !== index);
      // The former northeast lot covered a vein at (12, -24).
      expect(applyTownLots(s, [...lots, [index, 1, -1]])).toBe(true);
      if (stage === "restoring") {
        at(s, 11, -23).revealed = true;
        centre.work = 1;
      } else if (stage === "restored") {
        for (const cell of townCells(s, centre)) cell.revealed = true;
        centre.rank = 4;
      } else if (stage === "scout") {
        s.expedition = { budget: 500, target: tileIndex(12, -24) };
      }
      s.explored = s.tiles.filter((t) => t.revealed).length;
      const fixed = parseSave(serialize(s))!;
      expect(townLots(fixed)).toHaveLength(51);
      if (stage === "hidden") {
        expect(at(fixed, 12, -24).terrain).toBe("vein");
      } else {
        expect(fixed).toEqual(s);
      }
      expect(parseSave(serialize(fixed))).toEqual(fixed);
    }
  });
  it("expands a surrounded, still hidden legacy village only after the player discovers it", () => {
    const s = seedValley(0);
    s.level = 2;
    const village = at(s, 3, -1);
    for (const t of area(s, village, 1)) {
      if (t === village) continue;
      t.revealed = true;
      s.explored++;
    }
    const upgraded = parseSave(serialize(s))!;
    const v = at(upgraded, 3, -1);
    const gold = upgraded.resources.gold;
    expect(v.revealed).toBe(false);
    const opened = upgraded.explored;
    expect(reveal(upgraded, v)).toBeNull();
    expect(v.revealed).toBe(false);
    expect(reveal(upgraded, v)).toBeNull();
    expect(townCells(upgraded, v)).toHaveLength(4);
    expect(upgraded.explored).toBe(opened + 1);
    expect(upgraded.resources.gold).toBe(gold - 200 + DISCOVERY_GOLD);
    expect(at(upgraded, 2, -2).terrain).toBe("vein");
    expect(parseSave(serialize(upgraded))).toEqual(upgraded);
  });
  it("flags a blocked old town instead of demolishing any surrounding buildings", () => {
    const s = seedValley(0);
    s.level = 2;
    for (const t of s.tiles.filter((t) => distance(t) === 1)) {
      t.terrain = "grass";
      t.revealed = true;
      t.building = "house";
      s.explored++;
    }
    const raw = JSON.parse(serialize(s));
    delete raw.towns;
    delete raw.banner;
    const { state: migrated, blocked } = restore(JSON.stringify(raw), 0);
    expect(blocked).toEqual([at(migrated, 0, 0)]);
    expect(migrated.tiles.filter((t) => t.building === "house")).toHaveLength(
      4,
    );
    expect(townCells(migrated, at(migrated, 0, 0))).toHaveLength(1);
    expect(townLots(migrated)).toHaveLength(50);
    expect(parseSave(serialize(migrated))).toEqual(migrated);
    expect(stats(migrated).population).toBe(stats(s).population);
    for (const t of [at(migrated, 0, -1), at(migrated, -1, 0)])
      expect(demolish(migrated, t)).toBeNull();
    const retried = restore(serialize(migrated), 0);
    expect(retried.blocked).toHaveLength(0);
    expect(townLots(retried.state)).toHaveLength(51);
  });
  it("rejects orphaned quarters, duplicate lots, invalid offsets or incomplete restoration", () => {
    for (const mutate of [
      (data: any) => data.towns.push(data.towns[0]),
      (data: any) => (data.towns[0][1] = 2),
      (data: any) => (data.tiles[0].partOf = 12),
      (data: any) => (data.tiles[0].taps = 1),
      (data: any) => {
        data.tiles.shift();
        data.explored--;
      },
    ]) {
      const data = JSON.parse(serialize(classicValley(0)));
      mutate(data);
      expect(parseSave(JSON.stringify(data))).toBeNull();
    }
  });
});
