import {
  type Improvement,
  type Tile,
  type Producer,
  type Price,
  advance,
  area,
  build,
  buildCost,
  buyImprovement,
  distance,
  exploration,
  fieldsForStock,
  getTile,
  goalMet,
  hasRoad,
  improvementOffer,
  improveWorkshop,
  isConnected,
  isTownCentre,
  levelGoal,
  newGame,
  productionPreview,
  reveal,
  stats,
  tapSettlement,
  upgrade,
  upgradeCost,
  upgradeVillage,
  villageCost,
  villageProgress,
  workshopOffer,
} from "../src/game.ts";
import { repairPlan, repairRoad } from "../src/roads.ts";
import { parseSave, serialize } from "../src/save.ts";

// A deliberately simple free-play route. It never writes to the kingdom.
// Times are input for a repeatable scenario, not a forecast of player speed.
export function playCampaign(seed: number, income: "wait" | "tap" = "wait") {
  const s = newGame(0, seed);
  const home = getTile(s, 0, 0)!;
  const rings = [...s.tiles].sort((a, b) => distance(a) - distance(b));
  let time = 0,
    paidTaps = 0,
    landGold = 0,
    cursor = 0;
  const report: ReturnType<typeof snapshot>[] = [];
  function snapshot() {
    const info = stats(s);
    return {
      level: s.level,
      seconds: Math.round(time * 1000) / 1000,
      cells: s.explored,
      paidTaps,
      landGold,
      taps: s.settlementTaps,
      towns: s.tiles.filter((t) => isTownCentre(t) && t.revealed).length,
      connected: info.villages + 1,
      forests: info.forests,
      fields: info.fields.size,
      gold: Math.floor(s.resources.gold),
      food: Math.floor(s.resources.food),
      wood: Math.floor(s.resources.wood),
      income: info.income.gold,
      harvest: info.income.food,
    };
  }
  function check(error: string | null | undefined) {
    if (error !== null)
      throw Error(
        `Seed ${seed}, level ${s.level}: ${error ?? "missing route"}`,
      );
  }
  function wait(seconds: number) {
    advance(s, seconds);
    time += seconds;
  }
  function earn(gold: number) {
    for (let i = 0; s.resources.gold < gold; i++) {
      if (income === "tap") {
        if (i >= 5000) check("no tap income");
        tap(home, 1);
        continue;
      }
      if (i >= 20) check("no gold income");
      const cycles = Math.ceil(
        (gold - s.resources.gold) / stats(s).income.gold,
      );
      wait(9 * cycles);
    }
  }
  function afford(p: Price) {
    earn(p.gold);
    for (
      let i = 0;
      s.resources.wood < p.wood || s.resources.food < p.food;
      i++
    ) {
      if (i >= 250) check("no sustainable production");
      wait(9);
    }
  }
  function tap(t: Tile, count: number) {
    for (let i = 0; i < count; i++) {
      check(tapSettlement(s, t));
      wait(0.35);
    }
  }
  function study(id: Improvement, ranks: number) {
    for (let i = 0; i < ranks; i++) {
      earn(improvementOffer(s, id).price);
      check(buyImprovement(s, id));
      wait(2);
    }
  }
  function openNext() {
    while (rings[cursor]?.revealed) cursor++;
    const t = rings[cursor++];
    if (!t || distance(t) > 24) throw Error("Starting territory exhausted");
    wait(2);
    while (!t.revealed) {
      const price = exploration(s, t).cost.gold;
      earn(price);
      check(reveal(s, t));
      landGold += price;
      paidTaps++;
      wait(0.35);
    }
  }
  function expandTo(count: number) {
    while (s.explored < count) openNext();
  }
  function grow() {
    const goal = levelGoal(s)!;
    if (!goalMet(goal))
      check(goal.label + " " + goal.current + "/" + goal.target);
    afford(upgradeCost(s));
    check(upgrade(s));
    wait(2);
    if (!parseSave(serialize(s))) check("unreadable save");
    report.push(snapshot());
  }
  function connectVillage(info: ReturnType<typeof stats>) {
    for (const t of rings) {
      if (
        !t.revealed ||
        !isTownCentre(t) ||
        t.building !== "village" ||
        isConnected(s, t, info.roads)
      )
        continue;
      const plan = repairPlan(s, t, info.roads);
      if (!plan) continue;
      earn(plan.price);
      check(repairRoad(s, t)?.error);
      wait(3);
      return true;
    }
    return false;
  }
  function villages(n: number, rank: number) {
    for (;;) {
      const info = stats(s);
      const towns = rings.filter(
        (t) => t.revealed && isTownCentre(t) && t.building === "village",
      );
      const connected = towns.filter((t) => isConnected(s, t, info.roads));
      if (connected.length >= n) {
        if (rank >= 5) while (stats(s).forests < 25) openNext();
        for (const t of connected.slice(0, n))
          while ((t.rank ?? 1) < rank) {
            tap(t, villageProgress(s, t).left);
            afford(villageCost(s, t));
            check(upgradeVillage(s, t));
            wait(2);
          }
        return;
      }
      if (!connectVillage(info)) openNext();
    }
  }
  function place(producer: Producer) {
    const info = stats(s);
    const key = producer === "farm" ? "food" : "wood";
    const candidates = rings.filter(
      (t) =>
        t.revealed &&
        !t.building &&
        !t.find &&
        t.terrain === "grass" &&
        !info.fields.has(t) &&
        hasRoad(s, t, info.roads),
    );
    const best = candidates
      .map((t) => ({ t, gain: productionPreview(s, t, producer, info)[key] }))
      .sort((a, b) => b.gain - a.gain)[0];
    if (!best || !best.gain) return false;
    afford(buildCost(s, producer));
    check(build(s, best.t, producer));
    wait(3);
    return true;
  }
  function growFood(target: number) {
    while (stats(s).income.food < fieldsForStock(target)) {
      const t = rings.find((t) => t.building === "farm" && workshopOffer(s, t));
      if (t) {
        afford(workshopOffer(s, t)!.cost);
        check(improveWorkshop(s, t));
        wait(2);
      } else if (!place("farm")) {
        // Surveying more land cannot free a road frontage surrounded by
        // existing buildings. Extend the network using a real village link.
        if (!connectVillage(stats(s))) expandTo(s.explored + 25);
      }
    }
  }
  tap(home, 40);
  grow();
  expandTo(16);
  grow();
  villages(2, 1);
  grow();
  while (!goalMet(levelGoal(s)!)) openNext();
  grow();
  expandTo(60);
  grow();
  study("strength", 2);
  study("purse", 4);
  villages(4, 4);
  growFood(120);
  grow();
  study("purse", 4);
  grow();
  // Repair roads without losing the global woodland requirement.
  while (stats(s).forests < 25) openNext();
  villages(6, 5);
  while (!place("lumber")) expandTo(s.explored + 25);
  growFood(250);
  grow();
  while (!goalMet(levelGoal(s)!)) openNext();
  growFood(480);
  grow();
  while (!goalMet(levelGoal(s)!)) {
    const info = stats(s);
    const t = area(s, home, 5).find(
      (t) =>
        t.revealed &&
        t.terrain === "grass" &&
        !t.building &&
        !t.find &&
        !info.fields.has(t),
    );
    if (!t) throw Error("No free ground for the royal grove");
    earn(buildCost(s, "forest").gold);
    check(build(s, t, "forest"));
    wait(2);
  }
  growFood(800);
  grow();
  return { state: s, report };
}
