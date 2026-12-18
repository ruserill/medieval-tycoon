import { describe, expect, it } from "vitest";
import {
  type State, advance, area, build, buyImprovement, climateCounts, climateFactor, climateReport, getTile,
  goalMet, heatForLevel, improvementOffer, levelGoal, pave, researchLock, skipOffer, skipTask, stats, strength, townCells,
  upgrade, upgradeCost, upgradeError, villageGoal, villageCost, villageError, newGame, stoneCapacity, isTownCentre,
} from "../src/game";
import { parseSave, serialize, settleOffline } from "../src/save";
import { buildRoad, planRoad } from "../src/roads";
import { returnBonus } from "../src/rewards";
import { demoGrowth } from "../src/demo";
import { improvementsMenu, journal, tilePanel } from "../src/ui";
import { CHAPTER_STUDIES } from "../src/chapter-studies";

const home = (s: State) => getTile(s, 0, 0)!;
const here = (s: State) => getTile(s, 3, -1)!;
const at = (s: State, x: number, y: number) => getTile(s, x, y)!;

describe("ordinary kingdom in chapter two", () => {
  it.each([11,12,13,14,15,16,17,18,19,20,21,22])("has a real check for level %i", level => {
    const s = demoGrowth(level);
    const task = levelGoal(s)!;
    expect(!!task.suppliesOnly).toBe(level === 13);
    expect(!!task.both).toBe(level === 20 || level === 21);
    expect(journal(s, stats(s))).toContain(task.title);
    if (level !== 13)
      expect(task.target).toBe([130,10,0,15,12,169,350,250,150,550,800,24][level-11]);
  });
  it("counts odd and even original hub coordinates, including when a corner is selected", () => {
    const s = demoGrowth(19);
    const v = here(s);
    for(const t of townCells(s,v)) expect(villageGoal(s,t)?.target).toBe(100);
    v.rank = 15;
    for(const t of townCells(s,v)) expect(villageGoal(s,t)?.target).toBe(10);
    const even = s.tiles.find(t=>isTownCentre(t) && t.building === "village" && t.x % 2 === 0)!;
    even.rank = 18;
    expect(villageGoal(s,even)?.target).toBe(250);
    even.rank = 15;
    expect(villageGoal(s,even)?.target).toBe(12);
    even.rank = 17;
    expect(villageGoal(s,even)?.target).toBe(25);
  });
  it("checks a square around the hub and treats a bridge as water", () => {
    const s = demoGrowth(16);
    const square = area(s,home(s),6);
    for (const t of square) t.revealed = true;
    const corner = at(s,6,6);
    corner.revealed = false;
    expect(levelGoal(s)).toMatchObject({current:168,target:169});
    corner.revealed = true;
    expect(goalMet(levelGoal(s)!)).toBe(true);
    s.level = 21;
    for (const t of square) t.terrain="grass";
    for (const t of square.slice(0,44)) Object.assign(t,{terrain:"water",building:"bridge"});
    s.explored = 800;
    expect(goalMet(levelGoal(s)!)).toBe(false);
    Object.assign(corner,{terrain:"forest",forestLevel:2});
    expect(levelGoal(s)?.alternate?.current).toBe(45);
    expect(goalMet(levelGoal(s)!)).toBe(true);
  });
  it.each([[0,550],[1,545],[15,475]])("applies guild rank %i to the local points requirement only",(guild,target)=>{
    const s = demoGrowth(20);
    s.improvements.guild = guild;
    here(s).rank = 20;
    for (const task of [levelGoal(s),villageGoal(s,here(s))]) {
      expect(task?.target).toBe(550);
      expect(task?.alternate?.target).toBe(target);
      expect(task?.description).toContain(String(target));
    }
  });
  it("needs BOTH checks and does not use points from the other settlement", () => {
    const s = demoGrowth(20);
    s.explored = 550;
    here(s).taps=999;
    home(s).taps=549;
    expect(goalMet(levelGoal(s)!)).toBe(false);
    home(s).taps = 550;
    expect(goalMet(levelGoal(s)!)).toBe(true);
    s.explored=549;
    expect(goalMet(levelGoal(s)!)).toBe(false);
  });
  it("skips both checks only once, persisting until heat and supplies are paid", () => {
    const s = demoGrowth(20);
    s.gems.balance=500;
    s.resources.food=0;
    expect(skipOffer(s,home(s))?.cost.gems).toBe(150);
    expect(skipTask(s,home(s))).toBeNull();
    expect(skipTask(s,home(s))).toBeTruthy();
    expect(s.gems.balance).toBe(350);
    const saved=parseSave(serialize(s))!;
    expect(saved).toBeTruthy();
    expect(levelGoal(saved)?.skipped).toBe(true);
    expect(villageGoal(saved,here(saved))?.skipped).not.toBe(true);
    expect(upgradeError(saved)).toMatch(/тепла/);
    const active = saved.tiles.find(t=>t.building==="quarry")!;
    active.building="charcoalYard";
    expect(upgradeError(saved)).toMatch(/ресурсы/);
    saved.resources.food=5000;
    expect(upgrade(saved)).toBeNull();
    expect(saved.level).toBe(21);
    expect(home(saved).skippedAt).toBeUndefined();
    expect(saved.gems.balance).toBe(350);
  });
  it("keeps a village skip through a road cut and checks the cap",()=>{
    const s = demoGrowth(21);
    const t = here(s);
    s.gems.balance=150;
    expect(skipTask(s,townCells(s,t)[2])).toBeNull();
    expect(villageGoal(s,t)?.skipped).toBe(true);
    expect(villageError(s,t)).toMatch(/тепла/);
    for(const cell of s.tiles) if(cell.building==="road") delete cell.building;
    expect(villageError(s,t)).toMatch(/дорога/);
    expect(t.skippedAt).toBe(20);
    t.rank=21;
    delete t.skippedAt;
    expect(skipOffer(s,t)).toBeUndefined();
  });
  it("charges exact prices for a mixed paved line, once, and never downgrades",()=>{
    const s = newGame(100,0);
    s.level = 14;
    const path = [1,2,3,4].map(x=>at(s,x,0));
    for (const t of path) {t.revealed=true;t.terrain="grass";delete t.find;}
    path[1].building="road";
    path[2].terrain="water";path[2].biome="river";
    s.resources.gold=9000;s.materials.stone=199;
    const line=()=>buildRoad(s,path[0],path[3],{paved:true});
    expect(planRoad(s,path[0],path[3],{paved:true})).toMatchObject({price:9000,stone:200,bridges:1});
    expect(line().error).toMatch(/камня/);
    expect(s.resources.gold).toBe(9000);
    expect(path.some(t=>t.paved)).toBe(false);
    s.materials.stone=200;
    expect(line().error).toBeNull();
    expect(path.every(t=>t.paved)).toBe(true);
    expect(s.materials.stone).toBe(0);
    expect(s.resources.gold).toBe(0);
    expect(stats(s).sources.paving.gold).toBe(4);
    expect(line().error).toBeTruthy();
    expect(buildRoad(s,path[0],path[3]).error).toBeTruthy();
    expect(pave(s,path[2])).toBeTruthy();
    expect(stats(s).paved).toBe(4);
  });
  it("preserves paving and counts disconnected plots for the 15 percent goal",()=>{
    const s=demoGrowth(14);
    expect(goalMet(levelGoal(s)!)).toBe(false);
    const roads = s.tiles.filter(t=>t.building==="road");
    const count=Math.ceil(stats(s).roadsBuilt*.15);
    for(const t of roads.slice(0,count)){
      expect(goalMet(levelGoal(s)!)).toBe(false);
      expect(pave(s,t)).toBeNull();
    }
    expect(goalMet(levelGoal(s)!)).toBe(true);
    expect(stats(parseSave(serialize(s))!).paved).toEqual(count);
  });
});

describe("research and supply", () => {
  it("hides unavailable rifts, retains 20 types and 52 ranks, and uses the actual price of each rank",()=>{
    const s = demoGrowth(23);
    const menu=improvementsMenu(s);
    let count=0,total=0;
    for(const [id,spec] of Object.entries(CHAPTER_STUDIES)){
      const key=id as keyof typeof CHAPTER_STUDIES;
      if (key==="riftFill") {
        expect(menu).not.toContain('data-study="riftFill"');
        expect(buyImprovement(s,key,"gems")).toBeTruthy();
        continue;
      }
      expect(menu).toContain('data-study="'+key+'"');
      count++;total+=spec.max;
      for(let rank=0;rank<spec.max;rank++) {
        s.improvements[key]=rank;
        const offer=improvementOffer(s,key);
        expect(offer.price).toBe(spec.goldFrom && s.level>=spec.goldFrom?spec.gold[rank] : 0);
        expect(offer.gemPrice).toBe(spec.gems[rank]??0);
      }
    }
    expect([count,total]).toEqual([20,52]);
  });
  it("checks ranks, prerequisites, and strength in the correct order",()=>{
    const s = newGame(100,25);
    s.level=20;
    expect(researchLock(s,"stoneStorage")).toContain("0 / 3");
    s.improvements.dailySkips=1;
    s.improvements.riftFill=1;
    expect(researchLock(s,"stoneStorage")).toContain("0 / 3");
    s.gems.rank=3;
    expect(researchLock(s,"stoneStorage")).toBeNull();
    s.improvements.masterStrength=9;
    expect(researchLock(s,"expertStrength")).toContain("10");
    s.improvements.masterStrength=10;
    s.gems.balance=300;
    expect(buyImprovement(s,"expertStrength","gems")).toBeNull();
    s.improvements.doubleStrength=1;
    s.improvements.premiumStrength=3;
    expect(strength(s)).toBe(2*(1+15+20+3+30));
  });
  it("rounds gold and materials separately for both kinds of settlement",()=>{
    const s=demoGrowth(17);
    here(s).rank=17;
    s.improvements.townSupplies=1;
    expect(upgradeCost(s)).toEqual({gold:553000,food:3060,wood:6800,stone:16200});
    s.improvements.townDiscount=10;
    expect(upgradeCost(s).gold).toBe(497000);
    expect(villageCost(s,here(s))).toEqual(upgradeCost(s));
    s.level=20;
    expect(upgradeCost(s)).toEqual({gold:689000,food:4250,wood:11900,stone:38300});
  });
  it("applies the worst climate penalty at strict boundaries, only to passive gold",()=>{
    expect([20,21,22].map(heatForLevel)).toEqual([60,30,30]);
    expect(climateFactor(11,110000,-5000)).toBe(1);
    expect(climateFactor(12,100000,0)).toBe(1);
    expect(climateFactor(12,100050,0)).toBe(.95);
    expect(climateFactor(20,100051,-600)).toBe(.75);
    expect(climateFactor(20,100200,-601)).toBe(.70);
    expect(climateFactor(20,100000,-3501)).toBe(.40);
    expect(climateFactor(20,0,0)).toBe(1.1);
    const c=climateReport(23,{...climateCounts(),activeYards:1,yards:2,demand:120,quarries:2,lilies:3,ports:1,forestCover:15,townSmoke:60});
    expect(c).toMatchObject({smoke:100195,heat:150,demand:120,free:30,effect:-15});
  });
  it("caps stone for regular and tripled ticks, then allows a single offline ad over the cap",()=>{
    const s=demoGrowth(12);
    s.materials.stone = 1999;
    expect(stoneCapacity(s)).toBe(2000);
    advance(s,9);
    expect(s.materials.stone).toBe(2000);
    s.materials.stone=1999;
    const first = settleOffline(s,3600).receipt;
    expect(returnBonus(s,first)?.stone).toBe(1);
    expect(first.stone).toEqual({before:1999,after:2000});
  });
});
