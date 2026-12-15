// Run with Node.js 24. This uses the same rules as the browser.
import assert from "node:assert/strict";
import {
  advance,
  newGame,
  stats,
  TICK_SECONDS,
  distance,
  exploration,
  revealCost,
  MAP_SIZE,
} from "../src/game.ts";
import { demoFor } from "../src/demo.ts";
import { playChapter } from "../tests/route.ts";

const s = newGame(0);
const hidden = s.tiles.filter((t) => !t.revealed);
assert.equal(hidden.length + 1, MAP_SIZE ** 2);
const levels = [1, 2, 4, 6, 9];
const rings = Object.groupBy(hidden, distance);
console.log(
  "Карта %d × %d. Цена нажатия и число действий по уровням",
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
      tiles: tiles.length,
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
    const cells = hidden.map((t) => exploration(kingdom, t));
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
