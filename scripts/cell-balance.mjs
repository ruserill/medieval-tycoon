// Run with Node.js 24. This uses the same rules as the browser.
import assert from "node:assert/strict";
import {
  advance,
  seedValley,
  lostSite,
  classicValley,
  isConnected,
  isTownCentre,
  reveal,
  DISCOVERY_GOLD,
  LEVEL_NAMES,
  stats,
  TICK_SECONDS,
  distance,
  exploration,
  landWork,
  landPointPrice,
  plotWork,
  MAP_SIZE,
} from "../src/game.ts";
import { repairRoad } from "../src/roads.ts";
import { parseSave, serialize } from "../src/save.ts";
import { demoFor } from "../src/demo.ts";
import { playChapter } from "../tests/route.ts";
import { playCampaign } from "../tests/campaign.ts";

const s = classicValley(0);
const original = seedValley(0);
const veins = (world) => world.tiles.filter((t) => t.terrain === "vein");
assert.deepEqual(veins(s), veins(original));
const ruins = (world) => world.tiles.filter((t) => lostSite(world,t));
assert.deepEqual(ruins(s), ruins(original));
const hidden = s.tiles.filter((t) => !t.revealed);
assert.equal(hidden.length + s.explored, MAP_SIZE ** 2);
// All four tiles in a village are restored with a single shared payment.
const projects = hidden.filter((t) => t.partOf === undefined);
assert.equal(s.explored, 4);
assert.equal(
  projects.length + 3 * projects.filter((t) => t.building === "village").length,
  hidden.length,
);
const unit = landPointPrice(0);
const powers = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const rings = Object.groupBy(projects, distance);
console.log(
  "Начальный участок %d × %d. Прочность и полная цена каждого вида местности при ставке %d золота за очко. Деревня 2×2 учитывается один раз.",
  MAP_SIZE,
  MAP_SIZE,
  unit,
);
console.table(
  [1, 2, 3, 4, 5, 8, 10, 15, 16, 30, 31, 40, 41, 50].map((d) => ({
    d,
    sites: rings[d].length,
    grassHP: landWork(d),
    grass: landWork(d) * unit,
    forest: landWork(d, "forest") * unit,
    river: landWork(d, "river") * unit,
    hill: landWork(d, "hill") * unit,
  })),
);
const totalWork = projects.reduce((n, t) => n + plotWork(t), 0);
console.log(
  "Полные ромбы лугов и фактические расходы на нашей карте. Столбец ×2 приведён для сравнения с замерами.",
);
console.table(
  [15, 30, 50].map((d) => {
    let grass = 0,
      doubled = 0;
    for (let r = 1; r <= d; r++) {
      grass += 4 * r * landWork(r) * unit;
      // The reference test doubles unrounded base HP, not the gold price.
      const factor = r <= 15 ? 1 : r <= 30 ? 1.5 : r <= 40 ? 2 : 3;
      doubled += 4 * r * Math.round(r * factor) * unit;
    }
    const plots = projects.filter((t) => distance(t) <= d);
    const points = plots.reduce((n, t) => n + plotWork(t), 0);
    return {
      d,
      grass,
      "grass ×2": doubled,
      projects: plots.length,
      points,
      gold: points * unit,
      discounted: points * landPointPrice(1),
    };
  }),
);
console.log(
  "Суммарные расходы на карту без вычета наград при фиксированной силе",
);
console.table(
  powers.map((power) => {
    const level = LEVEL_NAMES.length;
    const kingdom = {
      ...s,
      level,
      improvements: { ...s.improvements, strength: power - 1 },
    };
    const cells = projects.map((t) => exploration(kingdom, t));
    const gold = cells.reduce((n, c) => n + c.remaining, 0);
    assert.equal(gold, totalWork * unit);
    return { power, taps: cells.reduce((n, c) => n + c.left, 0), gold };
  }),
);
const { report, state: castle } = playChapter(4);
assert.equal(report.at(-1).level, 9);
console.log("Маршрут до замка при 4 секундах на выбор земли или постройки");
console.table(report);
console.log(
  "Покупка силы сразу после повышения уровня. На каждый ранг отведено две секунды.",
);
console.table(
  [
    [5, 0],
    [5, 1],
    [5, 2],
    [6, 1],
    [6, 2],
  ].map(([level, ranks]) => {
    const route = ranks ? playChapter(4, 9, { level, ranks }).report : report;
    const finish = route.at(-1);
    assert.equal(finish.goldSpent, report.at(-1).goldSpent);
    return {
      boughtAt: ranks ? level : "—",
      power: 1 + ranks,
      secondsTo6: route.find((r) => r.level === 6).seconds,
      secondsTo7: route.find((r) => r.level === 7).seconds,
      secondsTo9: finish.seconds,
      landTaps: finish.paidTaps,
      landGold: finish.goldSpent,
      settlementTaps: finish.settlementTaps,
    };
  }),
);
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
const full = classicValley(0);
full.level = LEVEL_NAMES.length;
full.improvements.strength = 8;
const funds = 1_000_000_000;
full.resources.gold = funds;
const ordered = [...full.tiles].sort((a, b) => distance(a) - distance(b));
const villages = ordered.filter(
  (t) => isTownCentre(t) && t.building === "village",
);
const estimates = projects.map((t) => exploration(full, t));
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
const deposits = ordered.filter((t) => t.terrain === "vein");
assert.equal(deposits.length, veins(original).length);
assert.equal(
  ordered.filter((t) => t.ruined).length,
  ruins(original).length,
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
console.log(
  "Проверка полностью открытого начального участка при силе 9 на уровне %d",
  full.level,
);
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
const seed = Number(process.argv[2] ?? 7);
assert.ok(Number.isInteger(seed) && seed >= 0 && seed <= 0xffffffff, "Нужен целый номер карты от 0 до 4294967295");
console.log("Прохождение новой карты %d до уровня 11 без выдачи ресурсов", seed);
console.table(playCampaign(seed).report);
