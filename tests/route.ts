import {
  type Buildable,
  advance,
  build,
  buyImprovement,
  distance,
  exploration,
  getTile,
  improvementOffer,
  isConnected,
  isTownCentre,
  classicValley,
  reveal,
  stats,
  tapSettlement,
  upgrade,
  upgradeCost,
  upgradeVillage,
  villageProgress,
  villageCost,
  COSTS,
} from "../src/game.ts";
import { buildRoad, planRoad } from "../src/roads.ts";

function check(error: string | null) {
  if (error) throw Error(error);
}

// Only use real game actions. Time per action is a scenario input, not a game requirement.
export function playChapter(
  secondsPerTile = 3,
  stopAt = 9,
  research?: { level: 5 | 6; ranks: number },
) {
  const state = classicValley(0);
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
    const { villages, income, population, forests, fields } = stats(state);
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
      fields: fields.size,
      harvest: income.food,
      settlementTaps: state.settlementTaps,
    };
  }
  function earn(target: number) {
    while (state.resources.gold < target) {
      check(tapSettlement(state, home));
      wait(0.35);
    }
  }
  function study(id:"purse"|"strength", target:number) {
    while(state.improvements[id]<target) {
      earn(improvementOffer(state,id).price);
      check(buyImprovement(state,id));
      wait(2);
    }
  }
  function grow() {
    const price = upgradeCost(state);
    earn(price.gold);
    for (
      let i = 0;
      (state.resources.food < price.food ||
        state.resources.wood < price.wood) &&
      i < 200;
      i++
    )
      wait(9);
    wait(6);
    const error = upgrade(state);
    if (error) throw Error(error + " " + JSON.stringify(snapshot()));
    report.push(snapshot());
    if (research?.level === state.level) {
      for (let rank = 0; rank < research.ranks; rank++) {
        earn(improvementOffer(state, "strength").price);
        check(buyImprovement(state, "strength"));
        wait(2);
      }
    }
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
  function route(x1: number, y1: number, x2: number, y2: number) {
    const a = getTile(state, x1, y1)!,
      b = getTile(state, x2, y2)!;
    wait(2 * secondsPerTile);
    earn(planRoad(state, a, b).price);
    check(buildRoad(state, a, b).error);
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
  route(0, 0, 0, 4);
  for (let i = 0; i < 3; i++) {
    check(buyImprovement(state, "purse"));
    wait(2);
  }
  for (const [x, y] of [
    [-1, 0],
    [-2, 0],
    [-3, 0],
  ])
    open(x, y);
  grow();
  for (const [x, y] of [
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
  route(0, 0, -3, 0);
  route(0, 0, 3, 0);
  grow();
  expandTo(74);
  // Keep the gold vein at (-3, 3) for a mine. Approach from the south.
  for (let x = -1; x >= -4; x--) open(x, 4);
  open(-4, 3);
  route(0, 4, -4, 4);
  place(-2, 1, "road");
  place(-2, 2, "tower");
  place(2, -1, "road");
  // Leave the northern 3×3 meadow clear for the first crop.
  const plots = rings
    .filter(
      (t) =>
        t.revealed &&
        t.x !== 0 &&
        !t.building &&
        t.terrain === "grass" &&
        !(t.y <= -3 && Math.abs(t.x) <= 1),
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
  route(0, 0, 0, -3);
  place(0, -4, "farm");
  study("purse",6);
  for (const t of state.tiles.filter(
    (t) => t.revealed && t.building === "village" && t.partOf === undefined,
  )) {
    for (let rank = 1; rank < 4; rank++) {
      const n = villageProgress(state, t).left;
      for (let i = 0; i < n; i++) {
        check(tapSettlement(state, t));
        wait(0.35);
      }
      earn(villageCost(state, t).gold);
      check(upgradeVillage(state, t));
      wait(2);
    }
  }
  grow();
  study("purse",8);
  study("strength",2);
  grow();
  // Cross the river, then sow the six grass plots around the second farm.
  for (let x = 4; x <= 8; x++) open(x, 0);
  route(3, 0, 6, 0);
  for (let x = 6; x <= 8; x++) {
    open(x, 1);
    open(x, -1);
  }
  place(7, 0, "farm");
  // Six connected villages plus the manor have to reach rank 5. Take
  // the western and northern roads without paving the mine or a wheat field.
  for (let y = -1; y >= -9; y--) open(-2, y);
  route(-2, 0, -2, -9);
  open(-5, 0);
  route(-3, 0, -5, 0);
  for (let x = -5; x >= -9; x--) open(x, 1);
  route(-5, 0, -5, 1);
  route(-5, 1, -9, 1);
  open(-3, -4);
  open(-3, -5);
  open(-4, -4);
  place(-4, -4, "forest");
  place(-3, -4, "lumber");
  // The new roads can cost forest plots. Restore the 25-plot milestone
  // before requesting rank five from the connected villages.
  for (const t of rings) {
    if (stats(state).forests >= 25) break;
    if (t.revealed && !t.building && t.terrain === "grass" && !stats(state).fields.has(t))
      place(t.x, t.y, "forest");
  }
  for (const t of state.tiles.filter(
    (t) => isTownCentre(t) && t.building === "village" && isConnected(state, t),
  )) {
    while ((t.rank ?? 1) < 5) {
      const taps = villageProgress(state, t).left;
      for (let i = 0; i < taps; i++) {
        check(tapSettlement(state, t));
        wait(0.35);
      }
      earn(villageCost(state, t).gold);
      check(upgradeVillage(state, t));
      wait(2);
    }
  }
  grow();
  return { state, report };
}
