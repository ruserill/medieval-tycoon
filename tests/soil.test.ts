import { describe, expect, it } from "vitest";
import {
  type State, type Tile, newGame, reclaimGround, soilAt, groundPlan, build, buildError,
  buildCost, buyImprovement, getTile, productionTiles, sitePlans, stats, plotWork, fertile, landWork,
} from "../src/game.ts";
import { terrainBand } from "../src/biome-zones.ts";
import { biomeTexture } from "../src/biome-art.ts";
import { tileIndex } from "../src/regions.ts";
import { generateTile } from "../src/realms.ts";
import { buildRoad, planRoad } from "../src/roads.ts";
import { parseSave, serialize } from "../src/save.ts";
import { tilePanel } from "../src/ui.ts";

function open(s: State, t: Tile) {
  if (!t.revealed) s.explored++;
  t.revealed = true;
  return t;
}
function setup(level = 9) {
  const s = newGame(0, 0);
  s.level = level;
  s.resources.gold = 150000;
  return s;
}
function find(s: State, soil: ReturnType<typeof soilAt>) {
  return open(s, s.tiles.find(t=>soilAt(t) === soil && !t.building && !t.find)!);
}

describe("valley terrain from geography 4 onward", () => {
  it("keeps all three P04 variants stable across irrigation, paving and removal", () => {
    const seen = new Set<string>();
    for (let x = -6; x <= 6; x++) {
      const tile: Tile = { x, y: 1, terrain: "grass", biome: "sand", revealed: true };
      const sand = biomeTexture(tile)!;
      seen.add(sand);
      expect(biomeTexture({ ...tile, revealed: false })).toBeUndefined();
      const desert: Tile = { ...tile, soil: "desert" };
      expect(biomeTexture(desert)).toBe(sand.replace("sand", "desert"));
      for (const paved of [undefined, true] as const) {
        expect(biomeTexture({ ...tile, building: "road", paved })).toBe("land-sand-road");
        desert.building = "road";
        desert.paved = paved;
        expect(biomeTexture(desert)).toBe("land-desert-road");
        delete desert.building;
        delete desert.paved;
        expect(biomeTexture(desert)).toBe(sand.replace("sand", "desert"));
      }
      expect(biomeTexture({ ...tile, soil: "cleared", biome: "meadow" })).toMatch(/^land-meadow[012]$/);
      expect(biomeTexture({ ...tile, biome: "coast" })).toMatch(/^land-coast[012]$/);
    }
    expect(seen).toEqual(new Set(["land-sand-0", "land-sand-1", "land-sand-2"]));
  });

  it("uses the B03 peat and rocky variants only on revealed, unoccupied marshland", () => {
    const seen = new Set<string>();
    for (let x = -6; x <= 6; x++) {
      const t: Tile = { x, y: 1, terrain: "grass", biome: "marsh", revealed: true };
      const peat = biomeTexture(t)!;
      seen.add(peat);
      expect(biomeTexture({ ...t, soil: "rockSwamp" })).toBe(peat.replace("swamp", "rockSwamp"));
      expect(biomeTexture({ ...t, revealed: false })).toBeUndefined();
      expect(biomeTexture({ ...t, terrain: "water" })).toMatch(/^water-marsh[012]$/);
      expect(biomeTexture({ ...t, building: "house" })).toMatch(/^land-marsh[012]$/);
    }
    expect(seen).toEqual(new Set(["land-swamp-0", "land-swamp-1", "land-swamp-2"]));
  });

  it("allows meadow construction on the coast and checks water for fertility", () => {
    const s = setup(15);
    const t = open(s, s.tiles.find(t =>
      t.biome === "coast" && !t.building && !t.find && fertile(s, t))!);
    const meadow = open(s, s.tiles.find(t =>
      t.biome === "meadow" && !t.building && !t.find && !fertile(s, t))!);
    expect(sitePlans(s, t)).toEqual(sitePlans(s, meadow));
    expect(sitePlans(s, t)).toContain("farm");
    expect(groundPlan(s, t)).toBeUndefined();
    expect(tilePanel(s, t, "inspect", stats(s)).description).toContain("У воды");
    meadow.biome = "coast";
    expect(fertile(s, meadow)).toBe(false);
  });

  it("uses strict circles, including decimal radii and centres across the border", () => {
    const band = (x:number,y:number) => terrainBand(tileIndex(x,y));
    expect(band(-6,16)).toBeUndefined();
    expect(band(-8,13)).toBe("dry");
    expect(band(-7,14)).toBe("dry");
    expect(band(18,-24)).toBe("bogCentre");
    expect(band(19,-24)).toBe("bogInner");
    expect(band(20,-24)).toBe("bogOuter");
    expect(band(-36,29)).toBe("range");
    expect(band(-35,29)).toBeUndefined();
    expect(band(50,-230)).toBe("dry");
    expect(band(224,193)).toBe("arid");
  });

  it.each([0, 8, 16, 24])("preserves the first swamp and dry plots on eight maps starting at %i", (start) => {
    for(let i=start;i<start+8;i++) {
      const centre = generateTile(i,18,-24);
      expect(soilAt(centre)).toBe("swamp");
      for(const [x,y] of [[-8,13],[-7,14]]) {
        const t = generateTile(i,x,y);
        expect(["sand","meadow","downs"]).toContain(t.biome);
        expect(t.terrain).not.toBe("water");
      }
    }
  });

  it("does not grow fields or allow sites, permits roads, preserves them through both irrigation steps", () => {
    const s=setup(8);
    const t=find(s,"sand");
    const near=getTile(s,t.x+1,t.y)!;
    const before=s.resources.gold;
    expect(productionTiles(s,near,"farm")).not.toContain(t);
    expect(sitePlans(s,t)).toEqual(["road"]);
    for(const kind of ["house","farm","lumber","forest","well"] as const)
      expect(buildError(s,t,kind)).toMatch(/оросите/);
    expect(reclaimGround(s,t)).toMatch(/9/);
    expect(s.resources.gold).toBe(before);
    expect(buildRoad(s,t,t).error).toBeNull();
    s.level=9;
    expect(tilePanel(s,t,"inspect",stats(s)).detail).toContain("reclaim-ground");
    expect(groundPlan(s,t)?.cost.gold).toBe(35000);
    expect(reclaimGround(s,t)).toBeNull();
    expect(soilAt(t)).toBe("desert");
    expect(t.building).toBe("road");
    const loaded=parseSave(serialize(s))!;
    const restored=getTile(loaded,t.x,t.y)!;
    expect(groundPlan(loaded,restored)?.cost.gold).toBe(24000);
    expect(reclaimGround(loaded,restored)).toBeNull();
    expect(loaded.resources.gold).toBe(before-8-59000);
    expect(restored).toMatchObject({biome:"meadow",building:"road"});
    expect(reclaimGround(loaded,restored)).toBeTruthy();
    expect(getTile(parseSave(serialize(loaded))!,t.x,t.y)).toMatchObject({biome:"meadow",building:"road"});
  });
  it("makes a desert available to a farm only after irrigation and does not require nearby water",()=>{
    const s=setup();
    const t=find(s,"desert");
    const near=getTile(s,t.x+1,t.y)!;
    expect(productionTiles(s,near,"farm")).not.toContain(t);
    expect(fertile(s,t)).toBe(false);
    s.resources.gold=23999;
    expect(reclaimGround(s,t)).toBeTruthy();
    s.resources.gold++;
    expect(reclaimGround(s,t)).toBeNull();
    expect(s.resources.gold).toBe(0);
    expect(productionTiles(s,near,"farm")).toContain(t);
    expect(sitePlans(s,t)).toContain("farm");
  });
  it("requires a crew and clay before building or routing on either swamp",()=>{
    const s=setup(4);
    const t=open(s,getTile(s,18,-24)!);
    const rock=open(s,getTile(s,19,-24)!);
    expect(soilAt(t)).toBe("swamp");
    expect(soilAt(rock)).toBe("rockSwamp");
    expect(sitePlans(s,t)).toEqual([]);
    expect(reclaimGround(s,t)).toMatch(/Землекопы/);
    expect(planRoad(s,t,t).error).toMatch(/болото/);
    expect(build(s,t,"road")).toMatch(/болото/);
    expect(reclaimGround(s,rock)).toMatch(/Землекопы/);
    expect(buyImprovement(s,"earthworks")).toMatch(/уровня 5/);
    s.level=5;
    expect(buyImprovement(s,"earthworks")).toBeNull();
    expect(s.resources.gold).toBe(131000);
    s.clay=4;
    expect(reclaimGround(s,t)).toBeTruthy();
    expect(s.clay).toBe(4);
    s.clay++;
    expect(reclaimGround(s,t)).toBeNull();
    expect(s.clay).toBe(0);
    expect(s.resources.gold).toBe(131000);
    const loaded=parseSave(serialize(s))!;
    expect(biomeTexture(getTile(loaded,18,-24)!)).toMatch(/^land-meadow[012]$/);
    expect(biomeTexture(getTile(loaded,19,-24)!)).toBe(biomeTexture(rock));
    expect(plotWork(rock)).toBe(landWork(43,"rockSwamp",24));
    s.clay=4;
    expect(reclaimGround(s,rock)).toBeNull();
    expect(s.clay).toBe(0);
    expect(s.resources.gold).toBe(76000);
    expect(buildRoad(s,rock,rock).error).toBeNull();
  });
  it("charges every preparation step for gardening, including quick planting and rubble",()=>{
    const s=setup(23);
    s.improvements.gardening=1;
    const sand=find(s,"sand");
    expect(buildCost(s,"forest",2,sand).gold).toBe(67500);
    s.resources.gold=67499;
    expect(build(s,sand,"forest",false,2)).toBeTruthy();
    expect(soilAt(sand)).toBe("sand");
    s.resources.gold++;
    expect(build(s,sand,"forest",false,2)).toBeNull();
    expect(s.resources.gold).toBe(0);
    expect(sand).toMatchObject({biome:"meadow",terrain:"forest",forestLevel:2});
    expect(getTile(parseSave(serialize(s))!,sand.x,sand.y)?.forestLevel).toBe(2);
    const swamp=find(s,"swamp");
    s.resources.gold=700;
    s.clay=5;
    expect(build(s,swamp,"forest")).toMatch(/Землекопы/);
    s.improvements.earthworks=1;
    expect(build(s,swamp,"forest")).toBeNull();
    expect(s.resources.gold+s.clay).toBe(0);
    const lot=open(s,getTile(s,1,0)!);
    lot.find="rubble";
    expect(buildCost(s,"forest",1,lot).gold).toBe(13700);
    s.resources.gold=13700;
    expect(build(s,lot,"forest")).toBeNull();
    expect(lot.find).toBeUndefined();
    expect(lot.terrain).toBe("forest");
    expect(s.resources.gold).toBe(0);
  });
});
