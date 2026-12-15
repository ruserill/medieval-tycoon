import { describe, it, expect } from "vitest";
import {
  type State,
  getTile,
  newGame,
  seedValley,
  distance,
  canReveal,
  townCentre,
  townCells,
  isSettlement,
  isTownCentre,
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
import { parseSave, serialize } from "../src/save.ts";
import { buildRoad } from "../src/roads.ts";
import { demolish } from "../src/demolition.ts";
import { villagePaths } from "../src/traffic.ts";
const at = (s: State, x: number, y: number) => getTile(s, x, y)!;
describe("towns occupy four plots but act as one settlement", () => {
  it("fits all 51 sites, including those near a ford or a border", () => {
    const s = newGame(0);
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
    const s = newGame(0),
      home = at(s, 0, 0);
    const quarters = townCells(s, home);
    for (let i = 0; i < FIRST_TASK_TAPS; i++)
      expect(tapSettlement(s, quarters[i % 4])).toBeNull();
    expect(home.taps).toBe(40);
    for (let i = 1; i <= 3; i++) expect(reveal(s, at(s, 0, i))).toBeNull();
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
      for (let i = 0; i < 5; i++) expect(tapSettlement(s, cell)).toBeNull();
    }
    expect(villageProgress(s, cells[2]).done).toBe(40);
    expect(upgradeVillage(s, cells[3])).toBeNull();
    expect(v.rank).toBe(2);
    expect(villageProgress(s, cells[1]).done).toBe(0);
    expect(stats(s)).toMatchObject({
      villages: 1,
      population: 60,
      baseIncome: { gold: 233 },
    });
    expect(villagePaths(s)).toHaveLength(1);
    expect(parseSave(serialize(s))).toEqual(s);
  });
  it("saves work started from the far corner and extends the street from another side", () => {
    let s = newGame(0);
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
    for (let y = 1; y <= 3; y++) expect(reveal(s, at(s, 0, y))).toBeNull();
    expect(buildRoad(s, at(s, 0, 0), at(s, 0, 5)).price).toBe(24);
    expect(buildRoad(s, at(s, 1, 5), at(s, 2, 5)).price).toBe(8);
    expect(network(s).has("2,5")).toBe(true);
  });
  it("keeps every building and original compact towns in crowded old saves", () => {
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
    const migrated = parseSave(JSON.stringify(raw))!;
    expect(migrated.tiles.filter((t) => t.building === "house")).toHaveLength(
      4,
    );
    expect(townCells(migrated, at(migrated, 0, 0))).toHaveLength(1);
    expect(townLots(migrated)).toHaveLength(50);
    expect(parseSave(serialize(migrated))).toEqual(migrated);
    expect(stats(migrated).population).toBe(stats(s).population);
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
      const data = JSON.parse(serialize(newGame(0)));
      mutate(data);
      expect(parseSave(JSON.stringify(data))).toBeNull();
    }
  });
});
