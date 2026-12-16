// Run with Node.js 24. This uses the same rules as the browser.
import assert from "node:assert/strict";
import {
  advance,
  seedValley,
  lostSite,
  newGame,
  isConnected,
  isTownCentre,
  reveal,
  DISCOVERY_GOLD,
  LEVEL_NAMES,
  stats,
  TICK_SECONDS,
  distance,
  exploration,
  revealCost,
  MAP_SIZE,
} from "../src/game.ts";
import { repairRoad } from "../src/roads.ts";
import { parseSave, serialize } from "../src/save.ts";
import { demoFor } from "../src/demo.ts";
import { playChapter } from "../tests/route.ts";

const s = newGame(0);
const original = seedValley(0);
const veins = (world) => world.tiles.filter((t) => t.terrain === "vein");
assert.deepEqual(veins(s), veins(original));
assert.deepEqual(s.tiles.filter(lostSite), original.tiles.filter(lostSite));
const hidden = s.tiles.filter((t) => !t.revealed);
assert.equal(hidden.length + s.explored, MAP_SIZE ** 2);
// All four tiles in a village are restored with a single shared payment.
const projects = hidden.filter((t) => t.partOf === undefined);
assert.equal(s.explored, 4);
assert.equal(
  projects.length + 3 * projects.filter((t) => t.building === "village").length,
  hidden.length,
);
const levels = [1, 2, 4, 6, 9];
const rings = Object.groupBy(projects, distance);
console.log(
  "Карта %d × %d. Цена нажатия и число действий по уровням. Каждая деревня 2×2 учитывается один раз.",
  MAP_SIZE,
  MAP_SIZE,
);
console.table(
  [1, 2, 3, 4, 5, 6, 8, 10, 15, 20, 25, 30, 40, 50].map((d) => {
    const tiles = rings[d];
    const land = tiles.find((t) => t.terrain !== "water");
    const water = tiles.find((t) => t.terrain === "water");
    return {
      d,
      sites: tiles.length,
      gold: land ? revealCost(s, land).gold : "—",
      river: water ? revealCost(s, water).gold : "—",
      taps: levels
        .map((level) => exploration({ ...s, level }, tiles[0]).left)
        .join(" / "),
    };
  }),
);
console.log(
  "Суммарные расходы на карту без вычета наград при фиксированной силе",
);
console.table(
  levels.map((level) => {
    const kingdom = { ...s, level };
    const cells = projects.map((t) => exploration(kingdom, t));
    return {
      level,
      taps: cells.reduce((n, c) => n + c.left, 0),
      gold: cells.reduce((n, c) => n + c.remaining, 0),
    };
  }),
);
const { report, state: castle } = playChapter(4);
assert.equal(report.at(-1).level, 9);
console.log("Маршрут до замка при 4 секундах на выбор земли или постройки");
console.table(report);
function supplySnapshot(state) {
  const { population, supply, income } = stats(state);
  return {
    population,
    food: supply.stock,
    normal: supply.normal,
    abundant: supply.abundant,
    percent: supply.percent,
    gold: income.gold,
    wood: income.wood,
    harvest: income.food,
  };
}
const testValley = demoFor("food").state;
const { normal } = stats(testValley).supply;
console.log("Зависимость выплаты от запасов в пробной долине");
console.table(
  [0, 0.5, 1, 1.5].map((share) => {
    testValley.resources.food = Math.ceil(share * normal);
    return supplySnapshot(testValley);
  }),
);
console.log("Восстановление дохода после покупки замка по числу урожаев");
console.table(
  Array.from({ length: 14 }, (_, cycle) => {
    if (cycle) advance(castle, TICK_SECONDS);
    return { cycle, ...supplySnapshot(castle) };
  }),
);
console.log("Темп при разном времени на выбор");
console.table(
  [1, 2, 3, 4, 5].map((pace) => {
    const { report } = playChapter(pace);
    const six = report.find((row) => row.level === 6);
    return {
      pace,
      level6Seconds: six.seconds,
      incomeAt6: six.income,
      settlementTapsAt6: six.settlementTaps,
      level9Seconds: report.at(-1).seconds,
    };
  }),
);

// Check that shared town costs match a real expansion along every frontier.
// Give the test kingdom enough gold to isolate geography from idle earnings.
const full = newGame(0);
full.level = LEVEL_NAMES.length;
const funds = 1_000_000_000;
full.resources.gold = funds;
const ordered = [...full.tiles].sort((a, b) => distance(a) - distance(b));
const villages = ordered.filter(
  (t) => isTownCentre(t) && t.building === "village",
);
const estimates = projects.map((t) =>
  exploration({ ...s, level: full.level }, t),
);
let paidTaps = 0;
for (const t of ordered) {
  while (!t.revealed) {
    assert.equal(reveal(full, t), null);
    paidTaps++;
  }
}
const cost = funds - full.resources.gold + villages.length * DISCOVERY_GOLD;
assert.equal(
  paidTaps,
  estimates.reduce((n, t) => n + t.left, 0),
);
assert.equal(
  cost,
  estimates.reduce((n, t) => n + t.remaining, 0),
);
assert.equal(full.explored, MAP_SIZE ** 2);
const deposits = veins(full);
assert.equal(deposits.length, veins(original).length);
assert.equal(
  ordered.filter((t) => t.ruined).length,
  original.tiles.filter(lostSite).length,
);
for (const t of villages) {
  if (!isConnected(full, t)) assert.equal(repairRoad(full, t)?.error, null);
}
for (const t of deposits) {
  assert.equal(t.terrain, "vein");
  assert.equal(t.building, undefined);
}
const info = stats(full);
assert.equal(info.villages, villages.length);
assert.deepEqual(parseSave(serialize(full)), full);
console.log("Проверка полностью открытой карты на уровне %d", full.level);
console.table([
  {
    cells: full.explored,
    paidTaps,
    cost,
    villages: info.villages,
    deposits: deposits.length,
    landmarks: ordered.filter((t) => t.ruined).length,
    bridges: ordered.filter((t) => t.building === "bridge").length,
  },
]);
