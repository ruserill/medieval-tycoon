import { ACTIVE_TICKS, ACTIVE_TAPS } from "./gems.ts";
import {
  build,
  CHAPTER_LEVELS,
  RELEASE_LEVEL,
  LEVEL_CAP,
  emptyResearch,
  CRAFT_KEYS,
  CRAFTS,
  MATERIALS,
  upgradeCost,
  type ForestLevel,
  distance,
  addChunk,
  chunkId,
  extendWorld,
  getTile,
  classicValley as newGame,
  startingTerrain as campaign,
  reveal,
  stats,
  townCentre,
  restoreLandmark,
  discoverSite,
  villageNeed,
  type State,
} from "./game.ts";
import { newJournal, type Find } from "./find-data.ts";
import { buildRoad } from "./roads.ts";

// Keep the starting stock of existing review maps stable across UI changes.
const sampleFood = (s: State) => Math.ceil(stats(s).population / 2);

const landmarks = [
  { title: "Ферма", icon: "farm", x: 0, y: -4 },
  { title: "Лесопилка", icon: "axe", x: -3, y: -4 },
  { title: "Мост", icon: "road", x: 5, y: 0 },
] as const;
const crossing = [
  { title: "У дороги", icon: "house", x: 3, y: -1 },
  { title: "Переправа", icon: "road", x: 6, y: -1 },
  { title: "За рекой", icon: "house", x: 9, y: -1 },
] as const;
const rebuilding = [
  { title: "Дом", icon: "house", x: 2, y: 1 },
  { title: "Камни", icon: "axe", x: -2, y: 2 },
  { title: "Мост", icon: "road", x: 5, y: 0 },
  { title: "Дорога", icon: "road", x: 6, y: 2 },
] as const;
const shipments = [
  { title: "Пшеница", icon: "wheat", x: 0, y: -2 },
  { title: "Дрова", icon: "wood", x: -2, y: -2 },
  { title: "Золото", icon: "coin", x: 2, y: -1 },
  { title: "Мост", icon: "road", x: 5, y: 0 },
] as const;
const lookout = [
  { title: "Башня", icon: "compass", x: -2, y: 2 },
  { title: "Граница", icon: "leaf", x: 2, y: 0 },
  { title: "В тумане", icon: "house", x: 3, y: -1 },
] as const;
// Paired grass plots on either side of the first band, then two distant
// terrain examples. Use the actual campaign coordinates and reveal rules.
const priceSites = [
  { title: "Луг 15", icon: "leaf", x: 7, y: -8 },
  { title: "Луг 16", icon: "leaf", x: 7, y: -9 },
  { title: "Река 31", icon: "compass", x: 7, y: -24 },
  { title: "Холм 41", icon: "flag", x: 18, y: -23 },
] as const;
const routes = [
  { title: "Замок", icon: "crown", x: 0, y: 0 },
  { title: "Деревни", icon: "house", x: -3, y: 0 },
  { title: "За рекой", icon: "road", x: 6, y: 0 },
] as const;

function must(error: string | null) {
  if (error) throw Error(error);
}

function countLand(s: State) {
  for (const t of s.tiles)
    if (t.partOf !== undefined) t.revealed = townCentre(s, t).revealed;
  s.explored = s.tiles.filter((t) => t.revealed).length;
  extendWorld(s, s.tiles);
}

// A separate, disposable playtest on the normal terrain. Use the same costs,
// placement checks, road network and production rules as the campaign.
export function demoValley(now = Date.now(), withCrew = true) {
  const s = newGame(now);
  if (withCrew) s.improvements.earthworks = 1;
  s.level = 9;
  s.improvements.strength = 8;
  // Leave enough for the other demo routes to build a second farm or
  // level the western hill after buying the house.
  s.resources.gold = 30000;
  s.resources.wood = 75;
  for (const t of s.tiles) {
    t.revealed =
      distance(t) <= 9 || (t.x >= 4 && t.x <= 8 && Math.abs(t.y) <= 4);
  }
  countLand(s);
  const tile = (x: number, y: number) => getTile(s, x, y)!;
  for (const [x, y] of [
    [0, -3],
    [-3, 0],
    [0, 4],
    [7, 0],
  ]) {
    must(buildRoad(s, tile(0, 0), tile(x, y)).error);
  }
  must(buildRoad(s, tile(-2, 0), tile(-2, -2)).error);
  must(buildRoad(s, tile(-3, -2), tile(-3, -3)).error);
  must(build(s, tile(landmarks[0].x, landmarks[0].y), "farm"));
  must(build(s, tile(landmarks[1].x, landmarks[1].y), "lumber"));
  for (const [x, y] of [
    [-2, -4],
    [-4, -4],
    [-2, -3],
  ])
    must(build(s, tile(x, y), "forest"));
  must(build(s, tile(2, 1), "house"));
  must(build(s, tile(2, -1), "road"));
  must(build(s, tile(2, -2), "mine"));
  s.resources.food = sampleFood(s);
  return s;
}

// Keep one village in ruins right next to the road. Restoring it completes
// the first connection. The player can then extend that street over the river.
function demoCrossing() {
  const s = newGame();
  s.improvements.earthworks = 1;
  s.level = 2;
  const tile = (x: number, y: number) => getTile(s, x, y)!;
  const ruins = tile(crossing[0].x, crossing[0].y);
  for (const t of s.tiles) {
    if (t.x >= 0 && t.x <= 10 && Math.abs(t.y + 1) <= 1 && t !== ruins)
      t.revealed = true;
  }
  countLand(s);
  must(buildRoad(s, tile(0, -1), tile(2, -1)).error);
  return s;
}

const townSites = [
  { title: "Посёлок", icon: "house", x: 3, y: -1 },
  { title: "Мост", icon: "road", x: 5, y: 0 },
  { title: "Мельница", icon: "wheat", x: 2, y: -4 },
  { title: "Часовня", icon: "house", x: -4, y: -2 },
] as const;

export function demoTowns(ruinedChapel = false, now = Date.now()) {
  const s = demoValley(now);
  const at = (x: number, y: number) => getTile(s, x, y)!;
  s.resources.gold = 80000;
  s.resources.wood = 650;
  must(reveal(s, at(9, -1)));
  must(buildRoad(s, at(7, 0), at(8, 0)).error);
  must(buildRoad(s, at(8, 0), at(8, -1)).error);
  // The western street links both villages without paving the vein at (−3, 3).
  must(buildRoad(s, at(-4, 0), at(-4, 3)).error);
  must(buildRoad(s, at(0, -3), at(1, -4), { bend: "x" }).error);
  must(buildRoad(s, at(3, 0), at(3, 1)).error);
  must(build(s, at(6, -1), "farm"));
  must(build(s, at(2, -3), "farm"));
  for (const [x, y] of [
    [-4, -2],
    [2, -4],
  ]) {
    const t = at(x, y);
    t.revealed = false;
    discoverSite(s, t);
    t.revealed = true;
    if (!ruinedChapel || t.building !== "chapel") must(restoreLandmark(s, t));
  }
  must(build(s, at(1, 2), "lantern"));
  must(build(s, at(-2, 1), "garden"));
  must(build(s, at(2, 2), "well"));
  at(-3, 0).rank = 4;
  at(0, 4).rank = 9;
  at(9, -1).rank = 2;
  at(-4, 3).rank = 8;
  const village = at(3, -1);
  village.rank = 6;
  village.taps = villageNeed(s, village);
  s.resources.food = sampleFood(s);
  return s;
}

const frontier = [
  { title: "Рубеж", icon: "compass", x: 20, y: 0 },
  { title: "Ферма", icon: "farm", x: 17, y: 0 },
  { title: "Переправа", icon: "road", x: 5, y: 0 },
  { title: "Поместье", icon: "crown", x: 0, y: 0 },
] as const;

export function demoWorld() {
  const s = demoValley();
  const at = (x: number, y: number) => getTile(s, x, y)!;
  s.improvements.strength = 10;
  s.resources.gold = 500000;
  s.resources.wood = 1500;
  for (const t of s.tiles) {
    if (t.x < 8 || t.x > 19 || Math.abs(t.y) > 3 || t.revealed) continue;
    discoverSite(s, t);
    t.revealed = true;
  }
  countLand(s);
  // Bend round the gold vein at (15, 0). The last grass tile is one
  // completed survey away from loading the neighbouring chart.
  must(buildRoad(s, at(7, 0), at(13, 0)).error);
  must(buildRoad(s, at(13, 0), at(13, 1)).error);
  must(buildRoad(s, at(13, 1), at(19, 1)).error);
  must(build(s, at(17, 0), "farm"));
  s.resources.food = sampleFood(s);
  return s;
}

const industries = [
  [-3, 2],
  [-1, -2],
  [1, 1],
  [6, 1],
  [7, 1],
  [8, 1],
  [-1, 2],
] as const;
const grove = [
  [-3, -5],
  [-2, -5],
  [-4, -4],
  [-2, -4],
  [-4, -3],
] as const;
export function demoGrowth(level = 9) {
  const s = demoTowns();
  s.level = level;
  s.gems.balance = 100;
  const at = (x: number, y: number) => getTile(s, x, y)!;
  const near = at(3, -1);
  near.rank = Math.max(1, level - 1);
  near.taps = villageNeed(s, near);
  if (level >= 9 && level <= CHAPTER_LEVELS) {
    // Match the chapter's prerequisites in this disposable demo as well.
    for (const t of s.tiles)
      if (distance(t) <= 10 || Math.abs(t.x + 7) + Math.abs(t.y + 8) <= 6)
        t.revealed = true;
    countLand(s);
    must(buildRoad(s, at(-4, 0), at(-5, 0)).error);
    must(buildRoad(s, at(-5, 0), at(-5, 1)).error);
    must(buildRoad(s, at(-5, 1), at(-9, 1)).error);
    for (const t of [at(-9, 1), at(-3, 0), at(9, -1)]) t.rank = 5;
  }
  for (const [i, [x, y]] of industries.entries()) {
    const b = CRAFT_KEYS[i];
    const c = CRAFTS[b];
    if (c.unlock > level) continue;
    s.resources.gold = c.price.gold;
    s.resources.wood = c.price.wood;
    for (const key of MATERIALS) s.materials[key] = c.price[key] ?? 0;
    must(build(s, at(x, y), b));
  }
  const depth =
    level >= 206 ? 5 : level >= 92 ? 4 : level >= 51 ? 3 : level >= 11 ? 2 : 1;
  for (const [i, [x, y]] of grove.entries())
    if (i > 0 && i < depth) at(x, y).forestLevel = (i + 1) as ForestLevel;
  const next = upgradeCost(s);
  const price = upgradeCost({ ...s, level: level - 1 });
  s.resources.gold = next.gold + price.gold + 1000000;
  s.resources.wood = next.wood + price.wood + 500;
  s.resources.food = Math.max(
    Math.ceil(sampleFood(s) * 1.5),
    Math.ceil(next.food * 1.5 + price.food),
  );
  for (const m of MATERIALS) s.materials[m] = (next[m] ?? 0) + (price[m] ?? 0);
  return s;
}
export function setArtLevel(s: State, level: number) {
  s.level = level;
  for (const tile of s.tiles) {
    if (
      tile.building === "village" &&
      tile.revealed &&
      tile.partOf === undefined
    ) {
      tile.rank = level;
      tile.taps = 0;
    }
  }
}

function artValley(level: number) {
  const s = newGame();
  s.level = 9;
  s.improvements.earthworks = 1;
  s.resources.gold = 100000;
  s.resources.wood = 700;
  for (const t of s.tiles) t.revealed = distance(t) <= 8;
  countLand(s);
  const at = (x: number, y: number) => getTile(s, x, y)!;
  for (const [x, y] of [
    [-3, 0],
    [0, 4],
    [6, 0],
  ])
    must(buildRoad(s, at(0, 0), at(x, y), { bend: "x" }).error);
  must(buildRoad(s, at(-4, 0), at(-4, 3)).error);
  setArtLevel(s, level);
  s.resources.food = sampleFood(s);
  return s;
}

export function demoFor(name: string | null, atLevel = 0) {
  if (name === "rifts") {
    // Both plots occur naturally in this valley. Only reveal the surrounding
    // ground and supply an isolated budget for the two fills.
    const state = campaign(Date.now(), 36);
    state.level = 18;
    Object.assign(state.improvements, { strength: 10, purse: 8, ledger: 6, scouts: 1, riftFill: 1 });
    const sites = [
      { title: "Малый", icon: "compass", x: -62, y: 30 },
      { title: "Большой", icon: "flag", x: -63, y: 31 },
    ];
    const center = { x: -62.5, y: 30.5 };
    addChunk(state, chunkId(sites[0].x, sites[0].y));
    for (const t of state.tiles)
      if (Math.abs(t.x - center.x) + Math.abs(t.y - center.y) <= 8) t.revealed = true;
    countLand(state);
    state.resources.gold = 1500000;
    state.clay = 175;
    return {
      name, state, sites, title: "Разломы",
      intro: "Засыпка уже изучена. Глины хватит на оба разлома.",
      view: { selected: sites[0], center, zoom: 1.25, keepVisible: true },
    };
  }
  if (name === "promotion") {
    const level =
      Number.isInteger(atLevel) && atLevel >= 2
        ? Math.min(RELEASE_LEVEL, atLevel)
        : 8;
    const state = artValley(level);
    state.improvements = emptyResearch();
    const center = { title: "Столица", icon: "crown", x: 0, y: 0 };
    return {
      name,
      state,
      title: "Королевская грамота",
      intro: "Посмотрите, что открывается при повышении уровня столицы.",
      sites: [center],
      view: { selected: center, center, zoom: 1.2 },
    };
  }
  if (name === "mill") {
    const state = demoValley();
    const at = (x: number, y: number) => getTile(state, x, y)!;
    // The eastern farm crosses the boundary. Only its western row is milled.
    // A second patch by the road makes the full bonus easy to compare.
    for (let x = -9; x <= -4; x++) {
      for (let y = -3; y <= 3; y++) {
        const t = at(x, y);
        t.revealed = true;
        if (x >= -7 && x <= -5 && y > 0 && y < 3) t.terrain = "grass";
      }
    }
    countLand(state);
    const mill = at(-7, 0),
      chapel = at(7, 1);
    for (const site of [mill, chapel]) {
      site.terrain = "grass";
      site.building = site === mill ? "windmill" : "chapel";
      site.ruined = true;
    }
    state.resources.gold = 30000;
    must(buildRoad(state, at(-4, 0), at(-6, 0)).error);
    must(build(state, at(-6, 1), "farm"));
    must(restoreLandmark(state, mill));
    must(restoreLandmark(state, chapel));
    const sites = [
      { title: "Мельница", icon: "wheat", x: mill.x, y: mill.y },
      { title: "Край зоны", icon: "farm", x: 0, y: -4 },
      { title: "Часовня", icon: "house", x: chapel.x, y: chapel.y },
      { title: "Мост", icon: "road", x: 5, y: 0 },
    ];
    return {
      name,
      state,
      title: "От поля до мельницы",
      intro:
        "Выберите мельницу, чтобы увидеть поля с двойным урожаем. У часовни за рекой священник идёт по мосту в деревню и обратно.",
      sites,
      view: {
        selected: sites[0],
        center: { x: -4, y: -1 },
        zoom: 1.25,
        fitWidth: 560,
      },
    };
  }
  if (name === "finds") {
    const state = demoTowns();
    state.level = 15;
    state.resources.gold = 1250000;
    state.finds = newJournal();
    state.gems.balance = 200;
    const mark = (x:number,y:number,find:Find,hidden=false) => {
      const t = getTile(state,x,y)!;
      t.find = find;
      t.revealed = !hidden;
    };
    mark(3,4,"ruin-large");
    mark(4,2,"ruin-medium");
    mark(1,3,"ruin-small");
    mark(2,5,"rubble");
    mark(-1,-2,"monument");
    mark(-3,3,"abandoned");
    // The widened reach below the bridge is a lake on this demo map.
    for (const t of state.tiles)
      if (t.terrain === "water" && t.x >= 5 && t.x <= 6 && t.y >= 1 && t.y <= 4)
        t.biome = "lake";
    mark(5,1,"wreck-boat");
    mark(6,3,"wreck-ship");
    mark(7,1,"wreck-cart");
    mark(-1,5,"wreck-caravan");
    mark(4,5,"chest",true);
    mark(-2,6,"chest-rare",true);
    countLand(state);
    const sites = [
      { title: "Руины", icon: "house", x: 3, y: 4 },
      { title: "Сундук", icon: "coin", x: 4, y: 5 },
      { title: "Корабль", icon: "compass", x: 6, y: 3 },
      { title: "Шахта", icon: "axe", x: -3, y: 3 },
    ];
    return {
      name, state, sites, title:"Находки долины",
      intro:"Разберите руины, исследуйте сундук и почините шахту. Эта карта не меняет вашу партию.",
      view: {selected:sites[0], center:{x:3,y:3},zoom:1,fitWidth:340},
    };
  }
  if (name === "mines") {
    // Use natural deposits on the campaign map and the real road entrances.
    const state = campaign(Date.now(), 7);
    const at = (x: number, y: number) => getTile(state, x, y)!;
    state.level = 8;
    state.resources.gold = 30000;
    state.gems.balance = 100;
    for (const t of state.tiles) t.revealed = distance(t) <= 16;
    countLand(state);
    const sites = [
      { title: "Обычная", icon: "coin", x: 4, y: 4 },
      { title: "Королевская", icon: "crown", x: 6, y: 9 },
      { title: "Жила", icon: "compass", x: -2, y: 9 },
    ];
    must(buildRoad(state, at(0, 0), at(0, 4)).error);
    must(buildRoad(state, at(0, 4), at(3, 4)).error);
    // Two farms keep the sample stock near equilibrium.
    must(build(state, at(3, 3), "farm"));
    must(build(state, at(1, 1), "farm"));
    must(build(state, at(4, 4), "mine"));
    must(build(state, at(6, 9), "royalMine"));
    state.resources.food = sampleFood(state);
    return {
      name,
      state,
      title: "Золотые копи",
      intro:
        "Обычная шахта даёт 100 золота у дороги, королевская — 250 без неё. Выберите свободную жилу и постройте любую за пробную валюту.",
      sites,
      view: {
        selected: sites[1],
        center: { x: 5, y: 6.5 },
        zoom: 1.65,
        fitWidth: 310,
      },
    };
  }
  if (name === "art") {
    const level =
      Number.isInteger(atLevel) && atLevel >= 1 && atLevel <= 11 ? atLevel : 1;
    const sites = [
      { title: "Столица", icon: "crown", x: 0, y: 0 },
      { title: "Деревня", icon: "house", x: 3, y: -1 },
    ];
    return {
      name,
      title: "Дворы поселений",
      intro:
        "Сравните рисунки на одной карте. Уровень меняется сразу у всех поселений.",
      sites,
      state: artValley(level),
      view: {
        selected: sites[0],
        center: { x: 1.25, y: -1.25 },
        zoom: 1.65,
        fitWidth: 440,
      },
    };
  }
  if (name === "levels" || name === "forests") {
    const forest = name === "forests";
    const level = Math.min(
      LEVEL_CAP,
      Number.isInteger(atLevel) && atLevel >= 9 ? atLevel : forest ? 206 : 9,
    );
    const state = demoGrowth(level);
    if (!forest && level >= 21 && level <= RELEASE_LEVEL) {
      // This disposable tour starts after a successful promotion. Both
      // the capital and its near-level village need a working supply.
      must(build(state, getTile(state, 3, 2)!, "charcoalYard"));
      if (level >= 22) {
        must(build(state, getTile(state, 7, -1)!, "charcoalYard"));
        must(build(state, getTile(state, 5, 1)!, "lilies"));
      }
    }
    const sites = [
      { title: "Столица", icon: "crown", x: 0, y: 0 },
      { title: "Деревня", icon: "house", x: 3, y: -1 },
      { title: "Лес", icon: "leaf", x: -3, y: -5 },
      ...(level >= 12
        ? [{ title: "Каменоломня", icon: "axe", x: -3, y: 2 }]
        : []),
    ];
    const center = sites[forest ? 2 : 0];
    return {
      name,
      title: forest ? "Густота леса" : "Рост королевства",
      intro: forest
        ? "Сравните доход лесов у лесопилки и вырастите один из них."
        : level >= LEVEL_CAP
          ? "Столица достигла высшего уровня. Повысьте уровень соседней деревни."
          : "Повысьте уровень столицы или соседней деревни. Все расходы в демо остаются в этой долине.",
      sites,
      state,
      view: { selected: center, center, zoom: 1.2 },
    };
  }
  if (name === "shop") {
    const state = demoGrowth(atLevel === 11 ? 11 : 10);
    state.gems.balance = 1000;
    state.gems.charges = 10;
    state.improvements.racks = 1; // Room for the 150-cycle timber trade.
    return {
      name,
      title: "Королевская лавка",
      intro:
        "В этой долине можно проверить покупки и супернажатия. При перезагрузке всё вернётся в исходное состояние.",
      sites: routes,
      state,
      view: { selected: routes[0], center: routes[0], zoom: 1.04 },
    };
  }
  if (name === "gems") {
    const state = demoValley();
    state.gems.balance = 1000;
    state.gems.dailyTaken = false;
    state.gems.ticks = ACTIVE_TICKS;
    state.gems.taps = ACTIVE_TAPS - 1;
    state.settlementTaps = ACTIVE_TAPS - 1;
    return {
      name,
      title: "Магазин гемов",
      intro:
        "В этой пробной долине у вас 1 000 гемов. Загляните на рынок. Для второй награды закройте магазин и один раз нажмите пробел.",
      sites: routes,
      state,
      view: { selected: routes[0], center: routes[0], zoom: 1.2 },
    };
  }
  if (name === "world") {
    return {
      name,
      title: "Восточный рубеж",
      intro:
        "Откройте луг на отметке 20 / 0 за два нажатия. Карта вырастет с 50×50 до 150×150 во все стороны. Нажмите «Весь мир», чтобы увидеть пределы королевства.",
      sites: frontier,
      view: { selected: frontier[0], center: { x: 18, y: 0 }, zoom: 1.15 },
      state: demoWorld(),
    };
  }
  if (name === "prices" || name === "power") {
    const state = newGame();
    state.level = 5;
    const practice = name === "power";
    state.resources.gold = practice ? 2000000 : 120000;
    state.improvements.strength = practice ? 0 : 4;
    if (practice)
      state.powerTrial = {
        gems: 0,
        pass: false,
        double: false,
        burst: 1,
        rapid: false,
        river: true,
        mountain: true,
      };
    state.showLandTotal = true;
    for (const t of state.tiles) {
      const valley = t.x >= -1 && t.x <= 10 && t.y >= -23 && t.y <= 1;
      const upland = t.x >= 10 && t.x <= 20 && t.y >= -22 && t.y <= -18;
      if (
        (!valley && !upland) ||
        priceSites.some((p) => p.x === t.x && p.y === t.y)
      )
        continue;
      discoverSite(state, t);
      t.revealed = true;
    }
    countLand(state);
    return {
      name,
      state,
      title: practice ? "Сила клика" : "Цена земли",
      intro: practice
        ? "Нажмите на руку вверху, чтобы купить первые два ранга за 8 000 и 13 000. Удерживайте палец на земле для разведки. Все улучшения останутся в этой пробной долине."
        : "Число рядом с названием — расстояние от поместья. Сравните два луга по разные стороны границы. На карте виден остаток до открытия, в карточке — цена следующего клика.",
      sites: priceSites,
      view: { selected: priceSites[0], center: priceSites[0], zoom: 1.4 },
    };
  }
  if (name === "towns" || name === "bridge") {
    const state = demoTowns(true);
    const site = townSites[name === "towns" ? 0 : 1];
    return {
      name,
      state,
      title: "Посёлки у реки",
      intro:
        "Поднимите посёлок до 7-го уровня и выберите занятие. У моста встречаются возчики и жители. У дороги можно восстановить старую часовню.",
      sites: townSites,
      view: {
        selected: site,
        center: site,
        zoom: name === "towns" ? 1.24 : 1.75,
      },
    };
  }
  if (name === "delivery") {
    const state = demoValley();
    must(build(state, getTile(state, 7, 1)!, "farm"));
    return {
      name,
      state,
      title: "Доставки в деревни",
      intro:
        "Возчики везут урожай, брёвна и золото до ближайшей деревни и возвращаются налегке. Выберите груз, чтобы найти дорогу, или загляните на мост.",
      sites: shipments,
      view: { selected: landmarks[0], center: { x: 0, y: -2 }, zoom: 1.45 },
    };
  }
  if (name === "fog") {
    const state = newGame();
    state.level = 11;
    state.improvements.strength = 8;
    state.resources.gold = 2065000;
    state.resources.food = sampleFood(state);
    state.improvements.earthworks = 1;
    const tile = (x: number, y: number) => getTile(state, x, y)!;
    for (const t of state.tiles)
      t.revealed = distance(t) <= 2 || (t.x === -2 && (t.y === 1 || t.y === 2));
    tile(-3, 1).revealed = true;
    countLand(state);
    must(buildRoad(state, tile(0, 0), tile(-2, 0)).error);
    must(buildRoad(state, tile(-2, 0), tile(-2, 1)).error);
    must(build(state, tile(-2, 2), "tower"));
    return {
      name,
      state,
      title: "Дозор на холме",
      intro:
        "Башня показывает руины в радиусе четырёх клеток. За правой границей виден один ряд. Выберите «В тумане» и изучите картографию в «Улучшениях».",
      sites: lookout,
      view: { selected: lookout[0], center: lookout[0], zoom: 0.92 },
    };
  }
  if (name === "roads" || name === "food" || name === "build") {
    const state = demoValley(Date.now(), name !== "build");
    const tile = (x: number, y: number) => getTile(state, x, y)!;
    must(reveal(state, tile(9, -1)));
    must(buildRoad(state, tile(7, 0), tile(8, 0)).error);
    must(buildRoad(state, tile(8, 0), tile(8, -1)).error);
    if (name === "build") {
      must(build(state, tile(6, 2), "road"));
      state.resources.gold = 30000;
      state.resources.food = sampleFood(state);
      return {
        name,
        state,
        title: "Перестройка",
        intro:
          "«Дорога» покажет отдельный участок у реки. Дважды нажмите на него для сноса. Попробуйте снести дом, разобрать мост или провести дорогу через камни.",
        sites: rebuilding,
        view: { selected: rebuilding[0], center: rebuilding[0] },
      };
    }
    must(buildRoad(state, tile(-4, 0), tile(-4, 3)).error);
    state.resources.food = sampleFood(state);
    if (name === "food") {
      state.resources.food = Math.floor(state.resources.food / 2);
      return {
        name,
        state,
        title: "Амбары долины",
        intro:
          "Нажмите на еду вверху. В пробной долине можно менять запас и сравнивать порчу с урожаем. Основная игра сохранится отдельно.",
        sites: landmarks,
        view: { selected: landmarks[0], center: landmarks[0] },
      };
    }
    return {
      name,
      state,
      title: "Дороги долины",
      intro:
        "Жители ходят из замка в пять деревень и обратно. Слева путь идёт через другую деревню, справа пересекает реку. Это пробная карта без сохранения.",
      sites: routes,
      view: { selected: routes[0], center: routes[0] },
    };
  }
  if (name === "ruins")
    return {
      name,
      title: "Две деревни",
      intro:
        "Восстановите руины у дороги. Выберите «Дорога» и нажмите на обе деревни. Мост появится сам. Прогресс основной игры сохранится.",
      sites: crossing,
      view: { selected: crossing[0], center: crossing[1] },
      state: demoCrossing(),
    };
  if (name === "farm")
    return {
      name,
      title: "Поля и леса",
      intro:
        "Здесь можно строить и проверять доход. Пробная карта сбросится после перезагрузки. Ваша игра сохранится отдельно.",
      sites: landmarks,
      view: { selected: landmarks[0], center: landmarks[0] },
      state: demoValley(),
    };
}
