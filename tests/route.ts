import {
  type Buildable,
  advance,
  build,
  buyImprovement,
  distance,
  exploration,
  getTile,
  newGame,
  reveal,
  stats,
  tapSettlement,
  upgrade,
  upgradeCost,
  upgradeVillage,
  villageNeed,
  villageCost,
  COSTS,
} from "../src/game.ts";

function check(error: string | null) {
  if (error) throw Error(error);
}

// Only use real game actions. Time per action is a scenario input, not a game requirement.
export function playChapter(secondsPerTile = 3, stopAt = 9) {
  const state = newGame(0);
  let ms = 0,
    paidTaps = 0,
    goldSpent = 0;
  const report: Array<ReturnType<typeof snapshot>> = [];
  const home = getTile(state, 0, 0)!;
  function wait(seconds: number) {
    advance(state, seconds);
    ms += Math.round(seconds * 1000);
  }
  function snapshot() {
    const { villages, income, population, forests } = stats(state);
    return {
      level: state.level,
      seconds: Math.round(ms / 1000),
      cells: state.explored,
      paidTaps,
      goldSpent,
      settlements: villages + 1,
      population,
      forests,
      gold: Math.floor(state.resources.gold),
      income: income.gold,
      food: Math.floor(state.resources.food),
      fields: income.food,
      settlementTaps: state.settlementTaps,
    };
  }
  function earn(target: number) {
    while (state.resources.gold < target) {
      check(tapSettlement(state, home));
      wait(0.35);
    }
  }
  function grow() {
    const price = upgradeCost(state);
    earn(price.gold);
    for (let i = 0; state.resources.food < price.food && i < 120; i++) wait(9);
    wait(6);
    const error = upgrade(state);
    if (error) throw Error(error + " " + JSON.stringify(snapshot()));
    report.push(snapshot());
  }
  function open(x: number, y: number) {
    const t = getTile(state, x, y)!;
    if (t.revealed) return;
    wait(secondsPerTile);
    while (!t.revealed) {
      const price = exploration(state, t).cost.gold;
      earn(price);
      check(reveal(state, t));
      goldSpent += price;
      paidTaps++;
      wait(0.4);
    }
  }
  function place(x: number, y: number, b: Buildable) {
    open(x, y);
    wait(secondsPerTile);
    earn(COSTS[b].gold);
    check(build(state, getTile(state, x, y)!, b));
  }
  const rings = [...state.tiles].sort((a, b) => distance(a) - distance(b));
  function expandTo(count: number) {
    for (const t of rings) {
      if (state.explored >= count) break;
      open(t.x, t.y);
    }
  }

  wait(8);
  for (let i = 0; i < 40; i++) {
    check(tapSettlement(state, home));
    wait(0.35);
  }
  grow();
  for (let i = 1; i <= 4; i++) open(0, i);
  for (let i = 1; i <= 3; i++) place(0, i, "road");
  for (let i = 0; i < 3; i++) {
    check(buyImprovement(state, "purse"));
    wait(2);
  }
  for (const [x, y] of [
    [-1, 0],
    [-2, 0],
    [-3, 0],
    [1, 0],
    [2, 0],
    [3, 0],
    [3, -1],
    [1, 1],
    [1, 2],
    [-1, 1],
    [-1, 2],
  ])
    open(x, y);
  grow();
  for (const x of [-1, -2, 1, 2, 3]) place(x, 0, "road");
  grow();
  expandTo(61);
  for (const x of [-1, -2, -3]) place(x, 3, "road");
  open(-4, 3);
  place(-2, 1, "road");
  place(-2, 2, "tower");
  place(2, -1, "road");
  const plots = rings
    .filter(
      (t) =>
        t.revealed && distance(t) >= 4 && !t.building && t.terrain === "grass",
    )
    .reverse();
  while (stats(state).forests < 25) {
    const field = plots.pop();
    if (!field) throw Error("No free plots");
    place(field.x, field.y, "forest");
  }
  grow();
  place(2, -2, "mine");
  expandTo(80);
  grow();
  if (stopAt === 6) return { state, report };
  place(1, 1, "farm");
  place(0, -1, "farm");
  for (const t of state.tiles.filter(
    (t) => t.revealed && t.building === "village",
  )) {
    for (let rank = 1; rank < 4; rank++) {
      const n = villageNeed(state, t);
      for (let i = 0; i < n; i++) {
        check(tapSettlement(state, t));
        wait(0.35);
      }
      earn(villageCost(t).gold);
      check(upgradeVillage(state, t));
      wait(2);
    }
  }
  grow();
  grow();
  // 11 fields plateau at 220 food. Extend a road and cultivate the northern meadows.
  expandTo(120);
  for (const y of [-1, -2, -3]) place(-2, y, "road");
  place(-2, -4, "farm");
  grow();
  return { state, report };
}
