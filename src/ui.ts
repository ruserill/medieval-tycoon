import { SHIPYARD, boatError, fishingYield, FISH_LABEL, isOpenWater, portBank } from "./game.ts";
import { findsLink } from "./find-cabinet.ts";
import { boostedIncome, incomeMultiplier } from "./reward-data.ts";
import { foodLoss } from "./food-cycles.ts";
import { findName } from "./find-data.ts";
import { previewFind, salvageCard, obeliskCard } from "./find-ui.ts";
import { nearbyTask, villageScope } from "./town-scope.ts";
import { mountainTexture, quarryTexture } from "./biome-art";
import { gemYield, BIOME_NAME } from "./realms.ts";
import { FOREST_CAPTIONS, forestTexture } from "./forest-textures.ts";
import { GEM_LEVEL, GEM_STRENGTH_LEVEL, GEM_STRENGTH_STEP } from "./gems.ts";
import {
  type Price,
  isGemSite,
  isMountain,
  MOUNTAIN_LEVEL,
  isCraft,
  CRAFTS,
  MATERIAL_NAME,
  forestOffer,
  type ForestLevel,
  plantableForests,
  forestKind,
  FORESTS,
  productivity,
  type Resources,
  type Specialty,
  type Banner,
  BANNERS,
  DECORATIONS,
  buildCost,
  groundPlan,
  riftPlot,
  studyRanks,
  studyVisible,
  PAVING,
  CHARCOAL,
  LILIES,
  pavingCost,
  swampPlot,
  soilAt,
  restorationCost,
  restorationError,
  area,
  productionRadius,
  timberYield,
  goldMineYield,
  type GoldMine,
  isGoldMine,
  goldMineBase,
  sitePlans,
  FLATTEN_GOLD,
  WOOD_PER_FOREST,
  CLAY_PER_HILL,
  WINDMILL_RADIUS,
  millReport,
  fieldYield,
  SPECIALTIES,
  HEART_LEVEL,
  GROVE_LEVEL,
  GROVE_RADIUS,
  radiusLabel,
  specialtyRadius,
  PAYMENT_ERROR,
  isGemShortage,
  workshopPrice,
  workshopOffer,
  specialtyOffer,
  isLandmark,
  isDecoration,
  towerDiscovery,
  regionAt,
  REGIONS,
  fertile,
  lostSite,
  type State,
  type Tile,
  type Buildable,
  type Improvement,
  BUILDINGS,
  levelGoal,
  goalMet,
  stats,
  getTile,
  townCentre,
  townCells,
  capacity,
  coins,
  COSTS,
  earthworksPlan,
  fieldsForStock,
  harvestsToStock,
  foodReserve,
  RELEASE_LEVEL,
  foodDecay,
  LEVEL_CAP,
  LEVEL_NAMES,
  IMPROVEMENTS,
  improvementError,
  improvementOffer,
  upgradeCost,
  canAfford,
  canReveal,
  besideNetwork,
  UNLOCK,
  tapGold,
  settlementTapGold,
  researchLock,
  improvementIds,
  productionPreview,
  lumberPlan,
  woodStorePlan,
  woodStoreSize,
  quarrySize,
  craneSize,
  stoneCapacity,
  housePreview,
  HOUSE,
  canDemolish,
  canClear,
  clearancePlan,
  roadAccess,
  strength,
  landStrength,
  GEM_STRENGTH_PRICES,
  landPointPrice,
  distance,
  type RuinSight,
  type RuinKind,
  ruinKind,
  ruinRadius,
  towerRadius,
  towerPreview,
  exploration,
  revealError,
  WATER_ACCESS_HINT,
  buildError,
  isConnected,
  isRoute,
  villageProgress,
  villageStep,
  goldReserve,
  CLICK_REFILL_PERCENT,
  recordedPresses,
  villageGoal,
  RANK_TWO_POWER,
  MILL_CAPACITY,
  WOOD_STORE,
  QUARRY_CRANE,
  craneReport,
  craftYield,
  quarryFactor,
  hasSiteAccess,
  hasRoad,
  RACK_CAPACITY,
  type Goal,
  heatError,
  heatForLevel,
  skipOffer,
  villageCost,
  villageCastleLock,
  villageError,
  TICK_SECONDS,
} from "./game";
import {
  bridgePlans,
  endpointError,
  planRoad,
  roadVariants,
  roadPrice,
  repairPlan,
  type RoadPlan,
} from "./roads";
import { demolitionPlan } from "./demolition";
import { studyIcon, type StudyIcon } from "./study-icons";
import { offerFor } from "./market";

const paths: Record<string, string> = {
  crown: '<path d="m3 8 4 3 5-7 5 7 4-3-2 12H5L3 8Z"/><path d="M6 17h12"/>',
  wood: '<path d="m4 15 11-9 5 5-11 9Z"/><ellipse cx="6.5" cy="17.5" rx="3" ry="3"/><path d="m9 13 9-7M6 17h1"/>',
  wheat:
    '<path d="M12 21V4m0 5C7 9 5 6 6 3c4 0 6 2 6 6Zm0 6c-5 0-7-3-6-6 4 0 6 2 6 6Zm0-3c5 0 7-3 6-6-4 0-6 2-6 6Zm0 6c5 0 7-3 6-6-4 0-6 2-6 6Z"/>',
  people:
    '<circle cx="9" cy="8" r="3"/><path d="M3 20v-3a6 6 0 0 1 12 0v3m2-15a3 3 0 0 1 0 6m1 3a5 5 0 0 1 3 5"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="m16 8-2 6-6 2 2-6 6-2Z"/>',
  remove:
    '<path d="M4 6h16M9 6V3h6v3m3 0-1 14a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1L6 6m4 4v7m4-7v7"/>',
  road: '<path d="m5 21 3-18m11 18L16 3M12 4v3m0 4v3m0 4v3"/>',
  farm: '<path d="M4 20V10l8-6 8 6v10H4Zm5 0v-7h6v7M2 10l10-8 10 8"/>',
  axe: '<path d="m6 21 9-17m-3 2 6-3 4 7-7 1-3-5Z"/>',
  house: '<path d="m3 11 9-8 9 8M5 10v11h14V10m-9 11v-7h4v7"/>',
  leaf: '<path d="M19 3C8 2 3 7 5 14s14 5 14-11ZM4 21 15 9"/>',
  book: '<path d="M12 5c-3-3-7-2-9-1v15c3-2 6-2 9 0 3-2 6-2 9 0V4c-2-1-6-2-9 1Zm0 0v14"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  focus:
    '<path d="M8 3H3v5m13-5h5v5M3 16v5h5m8 0h5v-5"/><circle cx="12" cy="12" r="3"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M11 11h1v5m-1 0h2m-1-9v.4"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 1 1 4 3c-1 .5-1 1-1 2m0 3h.01"/>',
  flag: '<path d="M5 22V3m0 1c5-4 9 4 15 0v10c-6 4-10-4-15 0"/>',
  arrow: '<path d="M5 12h14m-5-5 5 5-5 5"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 1v2m0 18v2M1 12h2m18 0h2M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
};
export function icon(name: string, cls = "") {
  if (name === "coin")
    return `<img class="icon ${cls}" src="/icons/gold.svg" alt="" />`;
  return `<svg class="icon ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] ?? paths.leaf}</svg>`;
}
import {
  number,
  rateNumber,
  detailedRate,
  resourceImage,
  resourceNames,
  resourceHeading,
  amount,
  paymentAttrs,
  missingResources,
  stockLink,
  craftDescription,
  rateLine,
  laterJournal,
  supplyList,
  storageWarning,
} from "./goods-ui.ts";
export {
  number,
  rateNumber,
  resourceImage,
  resourceNames,
  amount,
} from "./goods-ui.ts";

export type Tool = Buildable | "inspect" | "clear";
export type Info = ReturnType<typeof stats>;
const meter = (label: string, value: number, goal: number, id = "") => {
  const count = Math.min(value, goal);
  return `<div class="progress-label"><span>${label}</span><strong>${count} / ${goal}</strong></div>
  <div class="progress-track" ${id ? 'id="' + id + '"' : ""} role="progressbar" aria-label="${label}" aria-valuenow="${count}" aria-valuemin="0" aria-valuemax="${goal}"><i style="width:${(100 * count) / goal}%"></i></div>`;
};

// Point out the three intervening tiles from the tutorial without buying them for the player.
export function firstRoute(s: State, info: Info) {
  if (s.level < 2 || s.level > 3 || info.villages) return;
  const route = [1, 2, 3, 4].map((y) => getTile(s, 0, y)!);
  const dark = route.find((t) => !t.revealed);
  if (dark) return { tile: dark, road: false };
  const gap = route.slice(0, 3).find((t) => t.building !== "road");
  if (gap) return { tile: gap, road: true };
}

function upgradeNeeds(s: State, cost: Resources, income: Resources) {
  const harvest = income.food;
  const shortages = missingResources(s, cost).map((r) => r.text);
  let advice = "";
  if (s.resources.wood < cost.wood && !income.wood)
    advice = s.improvements.homesteads
      ? "<span>Постройте лесопилку рядом с лесом.</span>"
      : "<span>Постройте лесопилку у дороги рядом с лесом.</span>";
  if (s.resources.food < cost.food) {
    const remaining = harvestsToStock(
      s.resources.food,
      harvest,
      cost.food,
      foodDecay(s),
      s,
    );
    const needed = fieldsForStock(cost.food, foodDecay(s));
    advice +=
      `<span>В амбаре ${number(s.resources.food)} из ${cost.food}.</span> ` +
      (remaining === null
        ? `<span>Урожай ${rateNumber(harvest)} из ${needed} еды. Расширьте угодья.</span>`
        : `<span>Урожая хватает. Урожаев до цели — ${remaining}.${
            remaining > 40 && harvest <= cost.food * foodDecay(s)
              ? ` Для более быстрого сбора увеличьте урожай до ${Math.floor(cost.food * foodDecay(s)) + 1} еды за цикл.`
              : ""
          }</span>`);
  }
  return `<div id="upgrade-needs" role="status"><strong>Не хватает ${shortages.join(", ")}</strong>${advice}</div>`;
}

function nextTask(s: State, info: Info, t: Tile, goal: Goal) {
  const capital = t.building === "manor";
  const rank = capital ? s.level : t.rank ?? 1;
  const alt = goal.alternate;
  const second = alt ? meter((goal.both ? "" : "или ") + alt.label, alt.current, alt.target) : "";
  const done = goalMet(goal);
  const local = !done && nearbyTask(rank, t);
  const skip = done || goal.suppliesOnly ? undefined : skipOffer(s, t, info);
  const heat = heatForLevel(rank);
  const cold = heatError(rank, info.climate.free);
  return `<div class="chapter-task" ${capital ? "" : 'id="village-task"'}>
    ${goal.suppliesOnly ? "" : done
      ? `<div class="goal-met">${icon("check")}${goal.skipped ? "Задание пропущено" : "Задание выполнено"}</div>`
      : `<p>${goal.description}</p>${meter(goal.label, goal.current, goal.target, capital ? "goal-progress" : "")}${second}`}
    ${local ? `<button class="scope-note" id="${capital ? "show-goal-area" : "show-village-task"}">${icon("compass")}Показать радиус ${local.radius}</button>` : ""}
    ${skip ? `<button class="secondary skip-task" data-skip-task="${capital ? "manor" : "village"}" ${paymentAttrs(skip.error, skip.cost)}>Пропустить ${amount(skip.cost, s)}</button>` : ""}
    ${heat && rank < RELEASE_LEVEL ? `<p class="heat-need${cold ? " short" : ""}">${cold || "Тепло для повышения · " + heat + " из " + info.climate.free}</p>` : ""}
  </div>`;
}

export function journal(s: State, info: Info) {
  const goal = levelGoal(s, info);
  if (!goal) {
    const saved = s.level > LEVEL_CAP;
    return `<h2 class="quest-heading"><span class="quest-symbol">${icon("crown")}</span><span>${saved ? "Ваше королевство" : "Глава пройдена"}</span></h2>
      <p>${saved ? `Сейчас поселения можно развивать до уровня ${LEVEL_CAP}. Ваши постройки и запасы сохранены.` : "Исследуйте новые земли, соединяйте деревни и выращивайте густые леса."}</p>
      <div class="completed">${icon("check")} ${saved ? `Ур. ${s.level} сохранён` : `Уровень ${s.level} из ${LEVEL_CAP}`}</div>`;
  }
  if (s.level >= 11) return laterJournal(s, info, goal, nextTask(s, info, getTile(s, 0, 0)!, goal));
  const ready = goalMet(goal);
  const cost = upgradeCost(s);
  const affordable = canAfford(s, cost);
  const guide = !ready && firstRoute(s, info);
  let title = goal.title,
    description = goal.description;
  if (guide) {
    title = guide.road ? "Дорога к соседям" : "За туманом";
    description = guide.road
      ? "Выберите «Дорога», нажмите на поместье и затем на деревню. Весь путь появится сразу."
      : "Открывайте клетки влево и вниз от поместья. Найдите деревню и соедините её дорогой.";
  }
  const alt = goal.alternate;
  const needFields = fieldsForStock(cost.food, foodDecay(s));
  const fieldWarning =
    !ready && cost.food > s.resources.food && needFields > info.income.food
      ? `<p class="field-warning">Для запаса ${cost.food} нужен урожай ${needFields} еды. Сейчас ${rateNumber(info.income.food)}. Расширьте угодья ферм.</p>`
      : "";
  const mapLabel =
    s.level === 4
      ? "Лес по всей карте"
      : s.level === 10
        ? "Природа в радиусе 5"
        : "";
  const completed = ready && alt && alt.current >= alt.target ? alt : goal;
  return `<h2 class="quest-heading">${ready ? "" : `<span class="quest-symbol">${icon("flag")}</span>`}<span>${title}</span></h2>
    ${
      ready
        ? `<div class="goal-met">${icon("check")}${completed.label} · ${completed.target} / ${completed.target}</div>`
        : `<p>${description}</p>
      ${meter(goal.label, goal.current, goal.target, "goal-progress")}
      ${alt && !guide ? meter("или " + alt.label, alt.current, alt.target) : ""}`
    }
    ${mapLabel ? `<button id="show-goal-area" class="secondary" title="Показать на карте">${icon("compass")}${mapLabel}</button>` : ""}
    ${guide ? `<button id="guide" class="secondary">${icon(guide.road ? "road" : "compass")}${guide.road ? "Выбрать дорогу" : "Показать путь"}</button>` : ""}
    ${fieldWarning}
    ${ready ? `<div class="tap-reward">За нажатие <strong>${tapGold(s, s.level, true, info.villages)} → ${tapGold(s, s.level + 1, true, info.villages)} ${resourceImage("gold")}</strong></div>` : ""}
    ${goal.unlock ? `<div class="reward-row"><span>ОТКРОЕТСЯ</span><strong>${goal.unlock}</strong></div>` : ""}
    ${!ready && cost.gold ? `<div class="next-price">Уровень ${s.level + 1} <span>${amount(cost, s)}</span></div>` : ""}
    ${ready && !affordable ? upgradeNeeds(s, cost, info.income) : ""}
    ${ready ? `<button class="primary ${cost.food ? "multi-cost" : ""}" id="upgrade" ${paymentAttrs(!affordable, cost)} ${affordable ? "" : 'aria-describedby="upgrade-needs"'}><span>Уровень ${s.level + 1} ${icon("arrow")}</span><span>${amount(cost, s) || "Бесплатно"}</span></button>` : ""}`;
}

export const terrainNames = {
  grass: "Солнечный луг",
  forest: FORESTS[1].name,
  water: "Тихая река",
  hill: "Каменистый холм",
  mountain: "Гора",
  vein: "Золотая жила",
};
const ruins: Record<RuinKind, [string, string]> = {
  grass: [
    "Заброшенный луг",
    "После расчистки здесь будет луг для строительства и посевов.",
  ],
  forest: [
    "Засохший лес",
    "После восстановления лес принесёт золото, а у лесопилки даст и древесину.",
  ],
  water: [
    "Засорённая река",
    "Расчистите русло, чтобы провести мост между берегами.",
  ],
  hill: [
    "Осыпавшийся холм",
    "На восстановленном холме можно поставить дозорную башню.",
  ],
  vein: [
    "Расколотая жила",
    "Под обломками виднеется золото. После восстановления здесь можно построить шахту.",
  ],
  village: [
    "Руины деревни",
    "Восстановите деревню, затем соедините её дорогой с поместьем.",
  ],
};
const terrainHints = {
  grass: "Здесь можно посадить лес, проложить дорогу или поставить дом.",
  forest:
    "Поставьте лесопилку на соседнем лугу, чтобы добывать древесину без вырубки леса.",
  water:
    "Для моста нужны два открытых берега по разные стороны одной клетки воды. Оставьте на берегах место для дороги.",
  mountain: `Снести гору можно с ${MOUNTAIN_LEVEL}-го уровня столицы. Для дороги выберите путь в обход. Башню можно ставить только на холме.`,
  hill: "С высоты видны окрестности. Здесь можно поставить дозорную башню.",
  vein: "Здесь можно построить шахту. Золотая жила защищена от сноса.",
};

function housePanel(s: State, t: Tile, info: Info) {
  const built = t.building === "house";
  const { free, limit, built: count } = info.housing;
  const slots = built
    ? `Домов в долине · ${count} из ${limit}`
    : `Свободно мест · ${free} из ${limit}`;
  if (!built && !free) return `<div class="house-yield">${slots}</div>`;
  const p = housePreview(s, t, info);
  const gold = built ? p.gold : p.delta.gold;
  const jobs = p.employed ? ` · Работа рядом +${HOUSE.jobBonus}` : "";
  const resourceDelta = p.delta.wood
    ? `${resourceImage("wood")} ${p.delta.wood > 0 ? "+" : ""}${rateNumber(p.delta.wood)}`
    : "";
  const result =
    gold < 0
      ? `<b class="house-loss">${resourceImage("gold")} −${rateNumber(-gold)} золота / 9 сек</b>`
      : p.connected
        ? `<b>${resourceImage("population")} +${HOUSE.residents} ${resourceImage("gold")} +${rateNumber(gold)} ${resourceDelta} / 9 сек</b>`
        : "<b>Без дороги дом пустует</b>";
  let harvest = "";
  if (p.delta.food < 0) {
    const target = upgradeCost(s).food;
    const short =
      harvestsToStock(s.resources.food, p.harvest, target, foodDecay(s), s) ===
      null;
    const warning = short
      ? `Урожай ${rateNumber(p.harvest)} · Для уровня нужно ${fieldsForStock(target, foodDecay(s))} еды за 9 сек`
      : `Дом займёт поле · Урожай ${rateNumber(p.delta.food)} / 9 сек`;
    harvest = `<small>${warning}</small>`;
  }
  return `<div class="house-yield">${result}<span>${slots}${jobs}</span>${harvest}</div>`;
}

// A free cut now happens immediately. If a producer can be affected, show
// the change in recurring income separately from the one-time log reward.
function fellingImpact(s: State, t: Tile, info: Info) {
  if (
    !info.timber.has(t) &&
    !area(s, t, productionRadius(s, "farm")).some(
      (n) => n.revealed && n.building === "farm",
    )
  )
    return "";
  const plan = clearancePlan(s, t);
  if (!plan) return "";
  const changes = (["gold", "wood", "food"] as const)
    .map((key) => {
      const n = plan.income[key];
      if (!n) return "";
      const amount = (n > 0 ? "+" : "−") + rateNumber(Math.abs(n));
      return `<span class="${n > 0 ? "gain" : "loss"}" title="${resourceNames[key]}">${resourceImage(key, resourceNames[key])}${amount}</span>`;
    })
    .join("");
  return changes
    ? `<div class="felling-change">После рубки за ${TICK_SECONDS} сек${changes}</div>`
    : "";
}

function lumberStorage() {
  return `<b class="lumber-storage">${resourceImage("supplies")}Склад древесины <span>+${number(MILL_CAPACITY)}</span></b>`;
}

function productionPanel(
  s: State,
  t: Tile,
  b: "farm" | "lumber",
  info: Info,
  exact = false,
) {
  const p = productionPreview(s, t, b, info);
  const cells: string[] = [];
  const radius = productionRadius(s, b);
  for (let dy = -radius; dy <= radius; dy++)
    for (let dx = -radius; dx <= radius; dx++) {
      const n = getTile(s, t.x + dx, t.y + dy);
      const center = dx === 0 && dy === 0;
      const validRoad = n && roadAccess(t, n, info.roads);
      const active = n && p.fresh.includes(n);
      const shared = n && p.sources.includes(n) && !active;
      const kind = center
        ? "hub"
        : validRoad
          ? "access"
          : active
            ? "yield"
            : shared
              ? "shared"
              : "empty";
      const text = center
        ? icon(b === "farm" ? "farm" : "axe")
        : validRoad
          ? icon("road")
          : active
            ? resourceImage(b === "farm" ? "food" : "wood")
            : shared
              ? "•"
              : "";
      cells.push(`<span class="${kind}">${text}</span>`);
    }
  const production = b === "farm" ? p.food : p.wood;
  const output = p.connected
    ? `${production >= 0 ? "+" : ""}${exact ? detailedRate(production) : rateNumber(production)} ${b === "farm" ? "еды" : "древесины"} / 9 сек`
    : "Нужна дорога";
  const shared = p.sources.length - p.fresh.length;
  return `<div class="production-panel"><div class="neighbours${radius > 1 ? " extended" : ""}" aria-hidden="true">${cells.join("")}</div><div>
    <strong>${output}</strong>
    ${b === "lumber" && s.level <= RELEASE_LEVEL ? lumberStorage() : ""}
    <span>${b === "farm" ? "Полей" : "Лесных клеток"} — ${p.fresh.length}${shared ? " · общих " + shared : ""}</span>
    <small>${!p.connected ? "Нужна дорога по стороне" : !p.sources.length ? (b === "farm" ? "Нет свободных лугов" : "Рядом нет леса") : b === "lumber" && p.food < 0 ? "Урожай уменьшится на " + rateNumber(-p.food) : s.improvements.homesteads ? "Работает без дороги" : "Дорога подключена"}</small>
    ${shared ? `<small>Общие ${b === "farm" ? "поля" : "клетки леса"} учитываются один раз. Работает более производительная ${b === "farm" ? "ферма" : "лесопилка"}.</small>` : ""}
    ${p.milled ? `<small class="bonus">Мельница ×2 · полей ${p.milled}</small>` : ""}
    ${p.fertile || p.specialist ? `<small class="bonus">${p.fertile ? "Плодородных полей · " + p.fertile : ""}${p.specialist ? (p.fertile ? " · " : "") + (b === "farm" ? "Хлебопашцы" : "Лесники") + " +25%" : ""}</small>` : ""}
    </div></div>`;
}

function minePanel(
  s: State,
  b: GoldMine,
  working: boolean,
  tier = 1,
) {
  const base = goldMineBase(s, b);
  const actual = working
    ? goldMineYield(s, b, tier)
    : 0;
  const effects = [
    `База ${rateNumber(base)}`,
    s.improvements.mining && `Горное дело +${s.improvements.mining * 5}%`,
    tier > 1 && `Шахта +${(tier - 1) * 50}%`,
  ].filter(Boolean);
  return `<div class="forest-yield mine-yield"><div>${resourceImage("gold")}<b>+${rateNumber(actual)} золота</b><span>/ ${TICK_SECONDS} сек</span></div>
    <small>${effects.join(" · ")}</small></div>`;
}

function mineComparison(s: State, t: Tile, info: Info) {
  const prior = isConnected(s, t, info.roads)
    ? goldMineYield(s, "mine", t.tier)
    : 0;
  const next = goldMineYield(s, "royalMine");
  return `${rateNumber(prior)} → ${rateNumber(next)} золота / ${TICK_SECONDS} сек`;
}

function planLine(symbol: string, text: string, warning = false) {
  return `<span class="plan-line${warning ? " plan-warning" : ""}">${resourceImage(symbol)}<span>${text}</span></span>`;
}

function planRate(key: "gold" | "wood" | "food", value: number, prefix = "") {
  const units = { gold: "золота", wood: "древесины", food: "еды" };
  const sign = value > 0 ? "+" : value < 0 ? "−" : "";
  return planLine(key, `${prefix}${sign}${rateNumber(Math.abs(value))} ${units[key]} / ${TICK_SECONDS} сек`, value < 0);
}

function houseCaption(s: State, t: Tile, info: Info) {
  const people = planLine("population", `+${HOUSE.residents} жителя`);
  if (!info.housing.free || !besideNetwork(s, t, info.roads)) {
    const reason = info.housing.free ? "Без дороги дом пустует" : "Нет свободных мест";
    return people +
      planLine("gold", `+${HOUSE.gold}–${HOUSE.gold + HOUSE.jobBonus} золота / ${TICK_SECONDS} сек`) +
      `<span class="plan-warning">${reason}</span>`;
  }
  const p = housePreview(s, t, info);
  const delta = p.delta;
  return people + planRate("gold", p.gold) +
    (rateNumber(delta.gold) !== rateNumber(p.gold) ? planRate("gold", delta.gold, "В долине ") : "") +
    (delta.food ? planRate("food", delta.food) : "") +
    (delta.wood ? planRate("wood", delta.wood) : "");
}

function lumberCaption(s: State, t: Tile, info: Info) {
  const p = lumberPlan(s, t, info);
  const wood = p.delta?.wood ?? p.wood;
  const income = p.sources.length
    ? planRate("wood", wood, p.connected ? "" : "С дорогой ")
    : planLine("wood", `+${number(timberYield(s))} древесины с клетки / ${TICK_SECONDS} сек`);
  const reason = !p.sources.length ? "Рядом нет леса" :
    !p.connected ? "Нужна дорога" : !wood ? "Лес уже учтён" : "";
  return income +
    (p.storage ? planLine("supplies", `Склад древесины +${number(p.storage)}`) : "") +
    (p.delta?.food ? planRate("food", p.delta.food) : "") +
    (p.delta?.gold ? planRate("gold", p.delta.gold, "В долине ") : "") +
    (reason ? `<span class="plan-warning">${reason}</span>` : "");
}

function woodStoreCaption(s: State, t: Tile, info: Info) {
  const capacityLine = planLine("supplies", `+${number(woodStoreSize(s))} мест`);
  if (!hasSiteAccess(s, t, "woodStore", info.roads))
    return capacityLine + '<span class="plan-warning">Нужна дорога или склад</span>';
  return capacityLine + (info.fields.has(t) ? '<span class="plan-warning">Займёт поле</span>' : "");
}

function woodStorePanel(
  s: State,
  info: Info,
  active: boolean,
  plan?: ReturnType<typeof woodStorePlan>,
) {
  const total = capacity(s, "wood", info);
  const bonus = `+${number(woodStoreSize(s))} мест`;
  const line = plan
    ? `Вместимость · ${number(total)} → ${number(plan.limit)}`
    : `Запас · ${number(s.resources.wood)} / ${number(total)}`;
  const restored = plan?.reconnected
    ? `<small>Вернётся за подключение · +${number(plan.reconnected * woodStoreSize(s))} мест</small>`
    : "";
  return `<div class="forest-yield wood-store-yield"><div>${resourceImage("wood")}<b>${active ? bonus : bonus + " с дорогой"}</b></div>${restored}<small>${line}</small></div>`;
}

function quarrySummary(s: State, t: Tile, info: Info) {
  const active = hasSiteAccess(s, t, "quarry", info.roads);
  const factor = quarryFactor(s, t);
  const base = (craftYield(s.level, "quarry") + s.improvements.stoneTools) * factor;
  const rate = rateNumber(base);
  const link = !active
    ? s.level < QUARRY_CRANE.level ? "Нужна дорога к группе" : "Нужна дорога или башня"
    : factor > 1
      ? `Крановая башня ×${factor}`
      : hasRoad(s, t, info.roads) ? "У дороги" : "Через соседнюю каменоломню";
  const label = `+${rate} камня / ${TICK_SECONDS} сек`;
  return {
    caption: planLine("stone", label) +
      `<span${active ? "" : ' class="plan-warning"'}>${link}</span>`,
    panel: `<div class="forest-yield quarry-yield"><div>${resourceImage("stone")}<b>${active ? label : "Добыча остановлена"}</b></div><small>${link}</small><small>Склад камня · +${number(quarrySize(s))}${active ? "" : " при подключении"}</small></div>`,
  };
}

function cranePanel(s: State, t: Tile, info: Info) {
  const { count, delta } = craneReport(s, t, info);
  const changes = delta
    ? `<small>В долине · +${rateNumber(delta.stone)} камня / ${TICK_SECONDS} сек</small>` +
      (delta.food < 0 ? `<small class="short">Поле · −${rateNumber(-delta.food)} еды / ${TICK_SECONDS} сек</small>` : "")
    : "";
  return `<div class="forest-yield"><div>${resourceImage("stone")}<b>Каменоломни ×${QUARRY_CRANE.factor} · ${count} из 4</b></div><small>Склад камня · +${number(craneSize(s))}</small>${changes}</div>`;
}

function siteButton(
  s: State,
  t: Tile,
  b: Buildable,
  info: Info,
  level: ForestLevel = 1,
  paved = false,
) {
  const promotion = b === "royalMine" && t.building === "mine";
  const art =
    b === "quarry"
      ? quarryTexture(t)
      : b === "forest"
        ? forestTexture(t, level)
        : b === "tower" && s.improvements.scouts
          ? "tower-scout"
          : b;
  const title = promotion
    ? "Улучшить до королевской"
    : b === "road"
      ? paved ? "Каменная дорога" : "Начать дорогу"
      : b === "forest"
        ? FORESTS[level].name
        : BUILDINGS[b].name;
  const work = b === "road" ? earthworksPlan(s, [t]) : undefined;
  const cost: Price = work
    ? paved ? { ...pavingCost(1, 0), gold: PAVING.gold + work.price } : coins(COSTS.road.gold + work.price)
    : buildCost(s, b, level, t);
  const caption = b === "charcoalYard" ? `+${CHARCOAL.heat} тепла · +${CHARCOAL.smoke} дыма`
    : b === "lilies" ? `−${-LILIES.smoke} дыма · без дороги`
    : paved ? `+${PAVING.income} золота / ${TICK_SECONDS} сек`
    : promotion
    ? mineComparison(s, t, info)
    : isGoldMine(b)
      ? `+${rateNumber(goldMineYield(s, b))} за ${TICK_SECONDS} сек · ${b === "royalMine" ? "без дороги" : "у дороги"}`
      : b === "tower"
        ? `Обзор · радиус ${towerRadius(s)}`
        : b === "road"
          ? work?.price
            ? work.hire
              ? "С расчисткой и наймом"
              : "С расчисткой"
            : t.terrain === "forest"
              ? "С вырубкой леса"
              : t.terrain === "hill"
                ? "С расчисткой"
                : "Цена за клетку"
          : b === "forest"
            ? `+${rateNumber(FORESTS[level].income)} золота / ${TICK_SECONDS} сек${soilAt(t) || t.find === "rubble" ? " · с расчисткой" : ""}`
            : b === "house"
              ? houseCaption(s, t, info)
              : b === "farm"
                ? `+${number(fieldYield(s))} еды с поля`
                : b === "lumber"
                  ? lumberCaption(s, t, info)
                  : b === "gemMine"
                    ? `+${gemYield(t)} гем. в день`
                    : b === "woodStore"
                      ? woodStoreCaption(s, t, info)
                      : b === "quarryCrane"
                        ? planLine("stone", `×${QUARRY_CRANE.factor} · по четырём сторонам`)
                        : b === "quarry"
                          ? quarrySummary(s, t, info).caption
                          : isCraft(b)
                            ? MATERIAL_NAME[CRAFTS[b].material] + " · у дороги"
                            : "Украшение";
  const payment = cost.gems ? buildError(s, t, b, false, level, info) : null;
  return `<button type="button" class="site-option" data-plan="${b}"${paved ? ' data-stone="true"' : ""} ${b === "forest" ? `data-tree="${level}"` : ""} ${promotion || isGemShortage(payment) ? paymentAttrs(payment, cost) : ""}>
    <span class="site-art">${b === "road" ? '<img class="road-mark" src="/icons/tools/road.svg" alt=""/>' : `<img class="building-thumb" data-art="${art}" alt=""/>`}</span>
    <span><strong>${title}</strong><small>${caption}</small></span>
    <span class="site-price">${b === "quarryCrane" && s.storedCranes ? `На складе · ${s.storedCranes}` : amount(cost, s)}</span>
  </button>`;
}

function siteOptions(s: State, t: Tile, info: Info, plans: Buildable[]) {
  // Put the two road / growing actions first on a meadow. Forest ranks are
  // separate quotes here and still share the toolbar's planting rules.
  const sorted =
    t.terrain === "grass"
      ? [...plans].sort((a, b) => {
          const order = (v: Buildable) =>
            v === "road" ? 0 : v === "forest" ? 1 : 2;
          return order(a) - order(b);
        })
      : plans;
  return sorted.flatMap((b) =>
    b === "forest"
      ? plantableForests(s)
          .reverse()
          .map((level) => siteButton(s, t, b, info, level))
      : b === "road" && s.level >= PAVING.level
        ? [siteButton(s, t, b, info), siteButton(s, t, b, info, 1, true)]
        : [siteButton(s, t, b, info)],
  );
}

export function plantingMenu(s: State, t: Tile) {
  return `<section class="planting-menu">
    <div class="eyebrow">ЛЕСНИЧЕСТВО</div>
    <h2>Какой лес посадить?</h2>
    <div class="planting-options">${plantableForests(s)
      .map((level) => {
        const tree = FORESTS[level];
        return `<button type="button" class="planting-card" data-plant="${level}" ${paymentAttrs(tree.gems > s.gems.balance, { gems: tree.gems })}>
        <strong>${tree.name}</strong>
        <img class="planting-art" data-art="${forestTexture(t, level)}" alt="${FOREST_CAPTIONS[level]}">
        <span class="plant-income">${resourceImage("gold")}+${tree.income} золота</span>
        <span class="plant-income">${resourceImage("wood")}+${rateNumber(timberYield(s))} древесины</span>
        <span class="plant-price">${amount(buildCost(s, "forest", level), s)}</span>
      </button>`;
      })
      .join("")}</div>
    <p>Доход за ${TICK_SECONDS} сек. Для древесины нужна лесопилка. Выберите лес, затем свободный луг.${s.improvements.gardening ? " Если нужна расчистка, её цена добавится в карточке участка." : ""}</p>
  </section>`;
}

export function quickSwitch(s: State, quick: boolean) {
  return s.level >= 4
    ? `<label class="quick"><input id="quick" type="checkbox" ${quick ? "checked" : ""}/> Быстрая стройка на нескольких клетках</label>`
    : "";
}

// The plot owns the only list of blueprints. Keep the terrain-specific
// actions (including planting on rubble) in the same scrollable card.
export function siteMenu(
  s: State,
  t: Tile,
  quick: boolean,
  info = stats(s),
  plans = sitePlans(s, t),
) {
  if (!plans.length) return "";
  const options = siteOptions(s, t, info, plans);
  const grass = t.terrain === "grass" || t.find === "rubble";
  const repeat = s.level >= 4 && grass && plans.some(b => b !== "road");
  const title = t.find === "rubble" ? "Посадить лес с расчисткой" : "Построить здесь";
  return `<div class="site-list${grass ? " meadow-plans" : ""}">
    ${grass ? `<div class="site-caption"><strong><span>${title} · </span>${options.length}</strong>
      ${repeat ? `<label><input id="plot-quick" type="checkbox" ${quick ? "checked" : ""} aria-label="Быстрая стройка на нескольких клетках"/>Быстрая стройка</label>` : ""}
    </div>` : ""}
    <div class="site-options">${options.join("")}</div>
  </div>`;
}

function harborCard(s: State, t: Tile, info: Info) {
  const { ships } = info;
  const dock = t.building === "shipyard";
  const active = t.boat ? ships.working.has(t) : ships.sea.has(t);
  const shore = portBank(s, t);
  const title = dock ? SHIPYARD.name : t.boat ? "Неводник"
    : t.fish ? FISH_LABEL[t.fish] : BIOME_NAME[t.biome!];
  const summary = ships.slots || ships.boats
    ? `На рыбалке · ${ships.used}   Мест на верфях · ${ships.slots}`
    : ships.ports ? "Нет связи с замком" : "Для рыбалки нужна верфь";
  if (dock) return {
    title,
    tag: active ? "Подключена" : "Нет связи с замком",
    kicker: "ПОРТ",
    yieldPanel: `<div class="forest-yield harbor-yield"><div><b>${summary}</b></div><small>Разведка по воде · до ${ships.radius} клеток</small></div>`,
    description: active
      ? (s.level < SHIPYARD.boatLevel ? "Лодку можно отправить с 16-го уровня." : "Выберите клетку воды, чтобы отправить лодку.")
      : "Верните дорогу, чтобы ловить рыбу и снабжать поселения.",
    detail: t.fish ? `<p>${FISH_LABEL[t.fish]} у причала</p>` : "",
    actions: `<button id="do-action" class="secondary demolish" data-action="demolish">${icon("remove")}Разобрать верфь</button>`,
  };
  const canFish = s.level >= SHIPYARD.boatLevel;
  const fishingError = t.boat ? null : boatError(s, t, ships);
  const catchLabel = t.boat && active ? "Улов" : "Возможный улов";
  const fishLine = t.fish === "huge" ? "Нужна лодка побольше"
    : `${catchLabel} +${fishingYield(s, t)}`;
  const status = !canFish ? "Рыбалка откроется на 16-м уровне"
    : t.boat && !active ? "Нет связи с замком · улов не поступает"
    : !t.boat && ships.slots && ships.used >= ships.slots ? "Все места заняты · верните лодку"
    : summary;
  const yieldPanel = `<div class="forest-yield harbor-yield">
    <div>${resourceImage("food")}<b>${fishLine}</b>${t.fish !== "huge" ? "<span>/ 9 сек</span>" : ""}</div>
    <small>${status}</small></div>`;
  const buttons: string[] = [];
  if (t.boat) {
    buttons.push('<button id="return-boat" class="secondary" data-action="return-boat">Вернуть лодку</button>');
  } else if (!fishingError) {
    buttons.push('<button class="primary" data-action="send-boat">Отправить лодку</button>');
  }
  let dockError: string | null = null;
  if (shore && s.level >= SHIPYARD.level) {
    const price = buildCost(s, "shipyard");
    dockError = buildError(s, t, "shipyard", false, 1, info);
    buttons.push(`<button class="${buttons.length ? "secondary" : "primary"}" data-action="shipyard" ${paymentAttrs(dockError, price)}><span>Построить верфь</span> ${amount(price, s)}</button>`);
  }
  const hint = dockError ?? (!ships.sea.has(t) && canFish && (t.boat ? active : !fishingError)
    ? "Нет пути к верфи. После стройки, сноса или загрузки улов прекратится." : "");
  return {
    title,
    tag: t.boat ? (active ? "На рыбалке" : "Нет связи") : shore ? "У берега" : "Открытая вода",
    kicker: t.boat && t.fish ? FISH_LABEL[t.fish] : "РЫБАЛКА",
    yieldPanel,
    description: canFish
      ? (s.improvements.fishingNets ? "Лодка ловит рыбу в квадрате 5×5 с центром на своей клетке." : "Лодка ловит рыбу на своей клетке и восьми соседних, включая диагонали.")
      : "Малая верфь доступна с 15-го уровня, лодка с 16-го.",
    detail: "",
    actions: buttons.join("") + (hint ? `<p class="action-hint">${hint}</p>` : ""),
  };
}

function airYield(b: "charcoalYard" | "lilies", active: boolean) {
  return `<div class="forest-yield"><div>${b === "lilies" ? `<b>−${-LILIES.smoke} дыма</b>`
    : `<b>+${active ? CHARCOAL.heat : 0} тепла</b><span>+${CHARCOAL.smoke} дыма</span>`}</div></div>`;
}

function bridgeOptions(s: State, t: Tile, plans: RoadPlan[], info: Info, flowers: boolean) {
  const buttons = plans.map((plan) => {
    const { axis, path, sites, paved, earthworks } = plan;
    const cost = roadPrice(plan);
    const roads = sites.length - plan.bridges;
    const route = `${axis.toUpperCase()} ${path[0][axis]} → ${path.at(-1)![axis]}`;
    const changes = [
      roads ? `Дорога × ${roads}` : "Подъезды готовы",
      earthworks.forests ? "рубка леса" : "",
      earthworks.hills ? "расчистка холма" : "",
      sites.some((plot) => info.fields.has(plot)) ? "через поле" : "",
    ].filter(Boolean);
    return `<button type="button" class="site-option" data-bridge="${axis}"${paved ? ' data-stone="true"' : ""} ${paymentAttrs(!!plan.error, cost)}>
      <span class="site-art"><img data-art="${paved ? "paved-" : ""}bridge-${axis}" alt=""/></span>
      <span><strong>${paved ? "Каменный мост" : "Построить мост"}</strong><small>${route} · ${changes.join(" · ")}</small></span>
      <span class="site-price">${amount(cost, s)}</span>
    </button>`;
  });
  if (flowers) buttons.push(siteButton(s, t, "lilies", info));
  return `<div class="site-list bridge-plans"><div class="site-options">${buttons.join("")}</div></div>`;
}

export function tilePanel(
  s: State,
  t: Tile,
  tool: Tool,
  info: Info,
  start?: Tile,
  sight?: RuinSight,
  planting: ForestLevel = 1,
  paved = false,
  quick = false,
) {
  if (tool === "clear") {
    const crew = IMPROVEMENTS.earthworks;
    const hill =
      s.level < crew.level
        ? `Холмы с уровня ${crew.level}.`
        : `Холм · ${number(FLATTEN_GOLD)} золота.${s.improvements.earthworks ? "" : ` Первый наём · ещё ${number(crew.price)}.`}`;
    return {
      title: "Снос и расчистка",
      kicker: "ВЫБЕРИТЕ КЛЕТКУ",
      tag: "Снос",
      description: `Лес даёт +${WOOD_PER_FOREST} древесины, холм — +${CLAY_PER_HILL} глины. Платный снос требует подтверждения. Башня вернётся на склад.`,
      yieldPanel: "",
      detail: `<div class="clear-rate">${hill}</div>`,
      actions: '<button class="secondary" id="end-clear">Завершить</button>',
    };
  }
  if (t.revealed && tool !== "road") t = townCentre(s, t);
  if (t.revealed && t.find && tool === "inspect") {
    if (t.find === "monument") return obeliskCard();
    const card = salvageCard(s, t, info.baseIncome.gold);
    if (card) {
      if (t.find === "rubble" && s.improvements.gardening)
        card.detail += siteMenu(s, t, quick, info);
      return card;
    }
  }
  if (
    tool === "inspect" && t.revealed && isOpenWater(t) && !t.find &&
    (!t.building || t.building === "shipyard") &&
    (s.level >= SHIPYARD.level || t.fish)
  ) return harborCard(s, t, info);
  if (
    t.revealed &&
    !t.find &&
    !t.building &&
    t.terrain === "water" &&
    (tool === "inspect" || (tool === "road" && !start))
  ) {
    const plans = bridgePlans(s, t, paved);
    if (tool === "inspect" && s.level >= PAVING.level)
      plans.push(...bridgePlans(s, t, true));
    const flowers = tool === "inspect" && !isOpenWater(t) && s.level >= LILIES.level;
    if (plans.length || flowers)
      return {
        title: t.biome && t.biome !== "river" ? BIOME_NAME[t.biome] : terrainNames.water,
        tag: plans.length ? "Переправа" : "Свободная река",
        kicker: flowers ? "НА РЕКЕ" : "ДОРОГИ И МОСТЫ",
        description: !plans.length ? BUILDINGS.lilies.description :
          s.level < PAVING.level ? "В цену входят мост и недостающие участки дороги. Готовые подъезды бесплатны." :
          "Цена за весь переход. Каменный мост включает мощение грунтовых подъездов.",
        yieldPanel: "",
        detail: bridgeOptions(s, t, plans, info, flowers),
        actions: "",
      };
  }
  const connected = isConnected(s, t, info.roads);
  let title = "",
    description = "",
    kicker = "",
    tag = "",
    yieldPanel = "",
    detail = "";
  let label = "",
    error: string | null = null,
    cost: Price | undefined;
  let action:
    | "tap"
    | "build"
    | "reveal"
    | "restore"
    | "clear"
    | "demolish"
    | "sow"
    | undefined;
  // After finishing at the river, show the bridge that was just built.
  // It is not a request to start another route on water.
  if (tool === "road" && (start || t.building !== "bridge")) {
    const plan = start ? planRoad(s, start, t, { paved }) : undefined;
    const same = !!start && start === t;
    const cancel = same && !!start.building;
    const error = cancel ? null : plan ? plan.error : endpointError(s, t);
    const heading = !start
      ? "Дороги и мосты"
      : same
        ? "Начало дороги"
        : "Конец дороги";
    const button = cancel
      ? "Сменить начало"
      : !start
        ? "Выбрать начало"
        : same
          ? "Один участок"
          : "Построить дорогу";
    const actions = `<button id="do-action" class="primary" data-action="route" ${paymentAttrs(!!error, plan && !plan.earthworks.locked ? roadPrice(plan) : undefined)}>${button} ${plan?.price ? amount(roadPrice(plan), s) : icon("arrow")}</button>${error ? `<p class="action-hint">${error}</p>` : ""}`;
    return {
      title: heading,
      yieldPanel: "",
      description:
        "Начните на суше. Выберите реку, чтобы закончить путь мостом, или дальний берег, чтобы продолжить дорогу. Мост перекрывает одну клетку реки.",
      tag: plan?.turn ? "С поворотом" : "Дороги и мосты",
      kicker: start ? `ТОЧКА А · ${start.x} / ${start.y}` : "СТРОИТЕЛЬСТВО",
      detail:
        `<div class="build-cost road-rate${plan?.price ? " has-total" : ""}"><span>${paved ? "КАМЕНЬ" : "ЗА УЧАСТОК"}</span><div>${amount(paved ? pavingCost(1,0) : COSTS.road, s)}</div></div>` +
        (plan?.earthworks.hire
          ? `<div class="build-cost"><span>НАЁМ · РАЗОВО</span>${amount(coins(plan.earthworks.hire))}</div>`
          : "") +
        (plan?.earthworks.fee
          ? `<div class="build-cost"><span>РАСЧИСТКА × ${plan.earthworks.hills}</span>${amount(coins(plan.earthworks.fee))}</div>`
          : ""),
      actions,
    };
  }
  if (!t.revealed) {
    if (sight === undefined) {
      return {
        title: "Земля в тумане",
        yieldPanel: "",
        tag: "Густой туман",
        kicker: "РАССТОЯНИЕ " + distance(t),
        description: `Обзор от границы — ${sightRange(s)}. Расширяйте его в «Улучшениях» или постройте дозорную башню.`,
        detail: "",
        actions:
          '<button class="primary" id="do-action" disabled>Слишком далеко</button>',
      };
    }
    t = townCentre(s, t);
    const {
      total,
      done,
      step,
      left,
      cost: price,
      remaining,
    } = exploration(s, t);
    const [ruined, hint] = isMountain(t)
      ? ["Гора", terrainHints.mountain]
      : t.terrain === "water" && (t.biome === "sea" || t.biome === "lake")
        ? [BIOME_NAME[t.biome], terrainHints.water]
        : ruins[ruinKind(t)];
    const ancient = lostSite(s, t);
    title = done
      ? "Разведка идёт"
      : ancient
        ? "Руины · " + BUILDINGS[ancient].name
        : ruined;
    description =
      t.building === "village" &&
      townCells(s, t).some((n) => besideNetwork(s, n, info.roads))
        ? "Дорога уже подведена. После восстановления деревня присоединится к поместью."
        : hint;
    if (t.building === "village" && townCells(s, t).length === 4)
      description += " Все четыре клетки откроются вместе.";
    if (ancient)
      description =
        "Под обломками видна старая постройка. После разведки её можно восстановить.";
    if (isGemSite(t)) {
      title = "Самоцветная жила";
      description =
        Math.max(LEVEL_CAP, s.level) < UNLOCK.gemMine
          ? "Добыча самоцветов в этой главе пока недоступна."
          : `После разведки здесь можно построить самоцветную шахту с уровня ${UNLOCK.gemMine}.`;
    }
    const power = landStrength(s, townCentre(s, t));
    const base = strength(s);
    const bonus = power === base ? "" : ` ×${power / base}`;
    kicker = `РАССТОЯНИЕ ${distance(townCentre(s, t))} · СИЛА ${base}${bonus}`;
    tag = done
      ? ruined
      : sight === "tower"
        ? "Видно с башни"
        : sight === 1
          ? "На границе"
          : `До владений · ${sight} кл.`;
    if (t.find) {
      ({ title, description, yieldPanel } = previewFind(
        s,
        t,
        info.baseIncome.gold,
        remaining,
      ));
      if (done) tag = "Разведка идёт";
    }
    error = revealError(s, t);
    if (error === WATER_ACCESS_HINT)
      return {
        title: t.find ? title : ruined,
        tag: info.ships.ports ? "Далеко от верфи" : "Нужен порт",
        kicker: "РАССТОЯНИЕ " + distance(t),
        description: t.find ? description : "",
        yieldPanel,
        detail: done ? meter("Уже расчищено", done, total, "tile-progress") : "",
        actions: `<p class="action-hint">${info.ships.ports
          ? `Нужен путь по открытой воде от верфи. Дальность · ${info.ships.radius} клеток по сторонам.`
          : error}</p>`,
      };
    cost = price;
    detail =
      meter(
        `Следующий клик · +${step}${bonus ? ` (${bonus.trim()})` : ""}`,
        done,
        total,
        "tile-progress",
      ) +
      `<div class="remaining${left === 1 && !done ? " single-step" : ""}"><strong>Осталось нажатий — ${left}</strong> ${left > 1 ? `<span>Ещё ${amount(coins(remaining))}</span>` : ""}</div>`;
    label = done ? "Продолжить" : "Исследовать";
    action = "reveal";
  } else if (t.ruined && isLandmark(t)) {
    cost = restorationCost(s, t.building);
    title = BUILDINGS[t.building].name;
    tag = "Заброшено";
    kicker = "НАСЛЕДИЕ · " + REGIONS[regionAt(t)].name;
    description = BUILDINGS[t.building].description;
    label = "Восстановить";
    action = "restore";
    error = restorationError(s, t.building);
  } else if (t.building) {
    const b = t.building;
    const main = b === "manor";
    title = main ? LEVEL_NAMES[s.level - 1] : BUILDINGS[b].name;
    description =
      b === "tower" || isGoldMine(b) || b === "farm" || b === "lumber"
        ? buildingDescription(s, b)
        : BUILDINGS[b].description;
    tag = main ? "Сердце долины" : "Здесь кипит жизнь";
    kicker = "ПОСТРОЙКА";
    if (main || b === "village")
      kicker = `УРОВЕНЬ ${main ? s.level : (t.rank ?? 1)}${townCells(s, t).length === 4 ? " · 2×2" : ""} · РАССТОЯНИЕ ${distance(t)}`;
    if (isRoute(t)) {
      const bridge = b === "bridge";
      if (t.paved) {
        title = bridge ? "Каменный мост" : "Каменная дорога";
        yieldPanel = `<div class="forest-yield"><div>${resourceImage("gold")}<b>+${PAVING.income} золота / ${TICK_SECONDS} сек</b></div></div>`;
        description = "Мощёный участок приносит золото даже без связи с замком.";
      } else if (tool === "inspect" && s.level >= PAVING.level && !isOpenWater(t)) {
        const price = pavingCost(1, Number(bridge));
        detail = `<button id="pave-route" class="primary" ${paymentAttrs(!canAfford(s,price),price)}>
          <span>${bridge ? "Каменный мост" : "Замостить"}</span><span>${amount(price,s)}</span></button>
          <small class="site-note">+${PAVING.income} золота / ${TICK_SECONDS} сек</small>`;
      }
      tag = connected ? "Связано с замком" : t.paved ? "Мощение" : bridge ? "Деревянный настил" : "Грунт";
      if (!connected)
        detail = '<div class="connection road-missing">Нет дороги к поместью</div>' + detail;
      kicker = "ДОРОГИ И МОСТЫ";
    } else if (b === "charcoalYard" || b === "lilies") {
      tag = b === "lilies" ? "Без дороги" : connected ? "Работает" : "Нужна дорога";
      kicker = "ТЕПЛО И ДЫМ";
      yieldPanel = airYield(b, connected);
    } else if (isDecoration(t)) {
      tag = "Украшение";
      kicker = REGIONS[regionAt(t)].name;
      detail =
        '<small class="site-note">Можно поставить вдали от дороги.</small>';
    } else if (isGoldMine(b)) {
      tag = "Защищено от сноса";
      kicker = "ДОБЫЧА ЗОЛОТА";
      yieldPanel = minePanel(s, b, connected, t.tier);
      if (
        (tool === "inspect" || tool === "royalMine") &&
        sitePlans(s, t).includes("royalMine")
      )
        detail = `<div class="site-options mine-promotion">${siteButton(s, t, "royalMine", info)}</div>`;
      description =
        b === "royalMine"
          ? "Добывает золото без дороги."
          : connected
            ? "Шахта подключена к дороге."
            : "Подведите дорогу, чтобы начать добычу.";
    } else if (b === "house") {
      tag = connected ? "Заселён" : "Нужна дорога";
      yieldPanel = housePanel(s, t, info);
    } else if (b === "quarryCrane") {
      tag = "Без дороги";
      kicker = "ДОБЫЧА КАМНЯ";
      yieldPanel = cranePanel(s, t, info);
    } else if (b === "woodStore") {
      tag = connected ? "Работает" : "Нужна дорога";
      kicker = "ХРАНЕНИЕ";
      description = !connected
        ? "Запас сохранён. Подведите дорогу к любому складу в группе."
        : s.improvements.homesteads
          ? "«Дальние хутора» позволяют хранить древесину без дороги."
          : hasRoad(s, t, info.roads)
            ? "Склад подключён к дороге."
            : "Подключён через соседний склад. Общего подъезда хватает для всей группы.";
      yieldPanel = woodStorePanel(s, info, connected);
    } else if (b === "farm" || b === "lumber") {
      tag = connected ? "Работает" : "Нужна дорога";
      kicker = t.tier ? `ПРОИЗВОДСТВО · УР. ${t.tier}` : "ПРОИЗВОДСТВО";
      const price = connected && workshopPrice(s, t);
      detail = productionPanel(s, t, b, info, !!price || t.tier === 2);
      if (price) {
        const short = s.gems.balance < price.gems && isGemShortage(workshopOffer(s, t, info)?.error);
        detail += `<button id="workshop" class="secondary" ${paymentAttrs(short, price)}><span>Улучшить +50%</span>${amount(price)}</button>`;
      }
    } else if (!connected && !(b === "tower" && s.improvements.scouts)) {
      tag = "Ждёт вашу дорогу";
      detail = '<div class="connection road-missing">Нет дороги к поместью</div>';
    } else if (main || b === "village") {
      const reserve = goldReserve(s, t);
      let upgrade = "";
      let specialty = "";
      yieldPanel = `<div class="gold-reserve${reserve.available ? "" : " empty"}" id="town-limit"
        style="--reserve:${(reserve.available / reserve.max) * 100}%" title="Клики с золотом. Запас пополняется каждые 9 секунд">
        <span>Клики с золотом</span>
        <b>${reserve.available} / ${reserve.max}</b>
        <small>+${reserve.refill} / 9 сек</small></div>`;
      if (main) {
        if (s.level === 4)
          description =
            "Галочкой отмечена каждая открытая клетка леса на всей карте. Даже самая густая роща даёт одну клетку.";
        if (s.level === 10)
          description =
            "Внутри контура засчитываются открытые клетки леса и воды. Галочки показывают, какие уже учтены.";
        if (s.level === 7)
          description =
            "Купите суммарно 10 уровней улучшений. Повторные уровни тоже учитываются.";
        if (s.level >= LEVEL_CAP)
          description =
            "Нажимайте на столицу, чтобы собирать золото. Доход от поселений и построек поступает каждые 9 секунд.";
        detail = `<div class="manor-benefit">${icon("compass")}Сила клика ${strength(s)}</div>`;
      } else if ((t.rank ?? 1) >= LEVEL_CAP) {
        description =
          "Можно менять занятие жителей и продолжать собирать золото за нажатия.";
        detail = '<div class="connection connected">Высший уровень главы</div>';
      } else {
        const { done, total, left } = villageProgress(s, t);
        const task = villageGoal(s, t, info);
        const cost = villageCost(s, t);
        const complete = !task || task.suppliesOnly || goalMet(task);
        const rank = t.rank ?? 1;
        const castleLock = villageCastleLock(s, rank);
        if (total) {
          detail = meter(
            left
              ? reserve.available
                ? `Развитие · +${villageStep(s, t)} за клик`
                : "Развитие · ждём золота"
              : "Шкала заполнена",
            done,
            total,
            "village-progress",
          );
          if (left)
            detail += `<div class="remaining"><strong>Ещё нажатий — ${left}</strong></div>`;
        } else if (task && rank >= 11) {
          detail = nextTask(s, info, t, task);
        } else if (task) {
          const alt = task.alternate;
          const met =
            task.current < task.target && alt && alt.current >= alt.target
              ? alt
              : task;
          detail = complete
            ? `<div id="village-task" class="goal-met">${icon("check")}${met.label} · ${met.target} / ${met.target}</div>`
            : `<div id="village-task"><p>${task.description}</p>${meter(task.label, task.current, task.target)}${alt ? meter("или " + alt.label, alt.current, alt.target) : ""}</div>`;
          if (rank === HEART_LEVEL || rank === GROVE_LEVEL)
            detail += `<button class="scope-note" id="show-village-task">${icon("compass")}${rank === HEART_LEVEL ? "Земли в радиусе 4" : "Природа в радиусе 5"}</button>`;
        }
        if (!complete) {
          if (castleLock)
            detail += `<div class="village-lock">${castleLock}</div>`;
          detail += `<div class="next-price">Уровень ${rank + 1} <span>${amount(cost, s)}</span></div>`;
        } else {
          const blocked = villageError(s, t, info);
          const full = rank >= 6;
          upgrade = `<button id="village-upgrade" class="primary" ${paymentAttrs(blocked, cost)}>
            <span>Повысить уровень ${icon("arrow")} ${rank + 1}</span>
            <span class="village-price">${amount(cost, s)}</span>
            ${castleLock ? `<span class="village-lock">${castleLock}</span>` : ""}
          </button>`;
          const storage = full ? storageWarning(s, cost, info) : "";
          const reason = blocked && !castleLock && !storage && !detail.includes(blocked);
          detail = `${reason ? `<div class="village-lock">${blocked}</div>` : ""}${detail}${full ? supplyList(s, cost) : ""}${storage}`;
        }
      }
      detail =
        rateLine(
          main ? s.level : (t.rank ?? 1),
          main,
          t.specialty,
        ) + detail;
      if (b === "village") {
        const radius = specialtyRadius(t.rank);
        if (!radius) {
          const label = t.specialty
            ? SPECIALTIES[t.specialty].name
            : "Специализация";
          description = t.specialty
            ? "Выбранное занятие сохранено. Бонус вернётся, когда деревня достигнет нужного уровня."
            : "Собирайте золото нажатием. Повышайте уровень деревни, чтобы выбрать занятие жителей.";
          detail =
            `<small class="specialty-unlock">${label} с ${HEART_LEVEL}-го уровня деревни</small>` +
            detail;
        } else {
          if (t.specialty) {
            specialty = `<button id="specialty" class="secondary">${icon(t.specialty === "food" ? "wheat" : t.specialty === "wood" ? "axe" : "coin")}${SPECIALTIES[t.specialty].name}</button>`;
          } else {
            specialty = `<button id="specialty" class="secondary specialty-needed" aria-label="Специализация не выбрана. Выбрать специализацию бесплатно">
              <span class="specialty-mark" aria-hidden="true">!</span>
              <span>Выбрать специализацию<small>Бесплатно</small></span>
              ${icon("arrow")}
            </button>`;
          }
          if (t.specialty === "gold") {
            description =
              "Торговцы дают +25% к доходу за 9 секунд. За клик сумма прежняя.";
          } else {
            const scope = villageScope(s, t, info);
            const sites = t.specialty === "food" ? "Ферм" : "Лесопилок";
            const range = radiusLabel(radius);
            description = t.specialty
              ? SPECIALTIES[t.specialty].detail
              : "Выберите специализацию для жителей.";
            description += ` Радиус от края двора — ${range}.`;
            const label = t.specialty
              ? `${sites} с бонусом +25% · ${scope.marked.length}`
              : `Показать зону · ${range}`;
            detail += `<button type="button" class="scope-note" id="show-village-area" title="Показать область деревни">${icon("compass")}${label}</button>`;
          }
        }
      }
      detail = upgrade + specialty + detail;
      detail += `<div class="town-record"><span>Нажатия <b>${number(recordedPresses(t))}</b></span><span>Очки <b>${number(t.taps ?? 0)}</b></span></div>`;
      action = "tap";
      label = reserve.available
        ? `<span>Собрать золото</span> <span>${resourceImage("gold")}+${number(settlementTapGold(s, t, info.villages))}</span>`
        : `<span>Запас пуст</span><span>+${reserve.refill} через <time id="refill-left">${TICK_SECONDS - Math.floor(s.tickMs / 1000)}</time> сек</span>`;
      if (!reserve.available)
        description =
          "Нажатия засчитываются только при сборе золота. Заряды супернажатий сохраняются.";
    } else {
      detail = `<div class="connection connected">${icon("check")}${connected ? "Связано с поместьем" : "Обзор без дороги"}</div>`;
    }
    if (t.tier && (b === "farm" || b === "lumber"))
      title = b === "farm" ? "Конный амбар" : "Каменная лесопилка";
    if (b === "tower") {
      tag = "Радиус обзора · " + towerRadius(s);
      detail = towerPanel(s, t, info);
    }
    if (isLandmark(t)) tag = "Защищено от сноса";
    if (b === "gemMine") {
      const paid = t.gemDay !== undefined && t.gemDay >= s.gems.day;
      tag = "Защищено от сноса";
      description =
        "Жила приносит " +
        gemYield(t) +
        " гем. за день. Сбор вручную при действующей дороге.";
      detail += `<button id="collect-gems" class="secondary" ${paid || !connected ? "disabled" : ""}>${resourceImage("gems")}${paid ? "Сегодня уже собрано" : "Собрать +" + gemYield(t)}</button>`;
    }
    if (isCraft(b)) {
      description = b === "quarry" ? BUILDINGS.quarry.description : craftDescription(s.level, b);
      if (b === "quarry") {
        // A shared quarry entrance may lead only to a crane, not the capital.
        detail = "";
        yieldPanel = quarrySummary(s, t, info).panel;
      }
      const m = CRAFTS[b].material;
      tag = connected ? "Работает" : "Нужна дорога";
      detail += `<div class="town-base">${resourceImage(m)} ${MATERIAL_NAME[m]} · ${number(s.materials[m])}${b === "quarry" ? " / " + number(stoneCapacity(s, info)) : ""}</div>${b === "quarry" && !connected ? "" : stockLink(s)}`;
    }
    if (
      !connected &&
      tool === "inspect" &&
      s.level >= UNLOCK.road &&
      !(b === "tower" && s.improvements.scouts) &&
      b !== "bridge"
    ) {
      const repair = repairPlan(s, t, info.roads, info.fields);
      detail += repair
        ? `<button id="repair-link" class="secondary">${b === "woodStore" ? "Подключить" : "Восстановить связь"} ${amount(coins(repair.price), s)}</button>`
        : b === "quarry"
          ? ""
          : '<p class="hint">Откройте земли для дороги к поместью.</p>';
    }
    if ((tool === "inspect" || (tool !== "road" && isRoute(t))) && canDemolish(t)) {
      action = "demolish";
      label = demolitionLabel(t);
    }
  } else {
    title = t.planted ? BUILDINGS.forest.name : terrainNames[t.terrain];
    description = t.planted
      ? BUILDINGS.forest.description
      : terrainHints[t.terrain];
    kicker = "РАССТОЯНИЕ " + distance(t);
    tag = info.fields.has(t)
      ? "Урожай фермы"
      : info.timber.has(t)
        ? "Угодья лесопилки"
        : "Земля долины";
    if (
      t.biome &&
      (t.terrain === "water" ||
        isMountain(t) ||
        t.biome === "sand" ||
        t.biome === "marsh" ||
        t.biome === "moor" ||
        t.biome === "coast") &&
      !t.building
    ) {
      title = t.biome === "river" ? "Тихая река" : BIOME_NAME[t.biome];
      if (isMountain(t)) {
        title = terrainNames.mountain;
        description =
          s.level < MOUNTAIN_LEVEL
            ? terrainHints.mountain
            : "После сноса горы здесь будет луг. Землекопы и дорожные мастера не снижают стоимость сноса.";
        if (s.level >= UNLOCK.quarry)
          description +=
            " Здесь можно поставить каменоломню без сноса горы.";
      }
    }
    const ground = groundPlan(s, t);
    if (ground && tool === "inspect") {
      title = ground.name;
      tag = riftPlot(t) ? "Нужно засыпать" : swampPlot(t) ? "Нужно осушить" : "Нужно орошение";
      description = riftPlot(t)
        ? "Мастера засыплют разлом глиной. На лугу можно будет строить, прокладывать дороги и сеять пшеницу."
        : swampPlot(t)
        ? "После осушения можно строить и сеять пшеницу."
        : ground.soil === "sand" ? "Песок → пустыня → луг. Для строительства и посевов нужны оба шага. Дорогу можно проложить сразу."
        : "Оросите землю до луга для стройки и посевов. Близость воды не нужна. Дорогу можно проложить сразу.";
    }
    if (isGemSite(t)) {
      title = "Самоцветная жила";
      description =
        Math.max(LEVEL_CAP, s.level) < UNLOCK.gemMine
          ? "Добыча самоцветов в этой главе пока недоступна."
          : `Запас в ${gemYield(t)} гем. в день. Постройте самоцветную шахту с ${UNLOCK.gemMine}-го уровня и подведите дорогу.`;
    }
    if (t.terrain === "forest") {
      const kind = forestKind(t);
      const next = forestOffer(s, t);
      title = kind.name;
      const stages = Object.values(FORESTS).filter(
        (f) => f.unlock <= Math.max(LEVEL_CAP, s.level),
      );
      const stage = t.forestLevel ?? 1;
      kicker = `${FOREST_CAPTIONS[stage].toUpperCase()} · СТУПЕНЬ ${stage} / ${stages.length}`;
      const yieldWood = timberYield(s);
      yieldPanel = `<div class="forest-yield forest-income"><div>${resourceImage("gold")}<b>+${rateNumber(kind.income)} золота</b><span>/ 9 сек</span></div>${info.timber.has(t) ? `<div>${resourceImage("wood")}<b>+${rateNumber(info.plots.get(t)!.total)} древесины</b><span>/ 9 сек</span></div>` : ""}</div>`;
      description = `Лес приносит золото без дороги. ${info.timber.has(t) ? "Лесопилка получает" : "Соседняя лесопилка получит"} ещё ${number(yieldWood)} ед. древесины до бонусов.`;
      if (next && (tool === "inspect" || tool === "forest")) {
        detail +=
          next.unlock > s.level
            ? `<small class="site-note">${next.name} · с уровня ${next.unlock}</small>`
            : `<button id="grow-forest" class="secondary" ${paymentAttrs(isGemShortage(next.error), { gems: next.gems })}>${next.name} ${resourceImage(next.gems ? "gems" : "gold")}${number(next.gems || next.gold)}</button>`;
      }
    }
    if (info.fields.has(t)) {
      title = "Пшеничное поле";
      description = `Урожай за цикл — ${rateNumber(info.plots.get(t)!.total)} еды. Если застроить поле, урожай уменьшится.`;
      if (fertile(s, t)) tag = "Плодородное поле";
      if (info.plots.get(t)?.milling) tag = "Мельница ×2";
    }
    if (info.dormantFields.has(t)) {
      title = "Пшеничное поле";
      tag = "Нет дороги";
      description = "Урожай не поступает. Восстановите дорогу к ферме, чтобы возобновить сбор.";
      yieldPanel = '<div class="connection">' + icon("road") + 'Нет связи с фермой · 0 еды</div>';
    }
    if (fertile(s, t) && !info.plantedFields.has(t)) {
      tag = "Плодородный луг";
      description =
        "У воды урожай пшеницы удваивается. Поставьте ферму на соседнем лугу.";
    }
    if (tool === "inspect") {
      const plans = sitePlans(s, t);
      if (t.terrain === "vein" && !isGemSite(t)) {
        tag = "Защищено от сноса";
        description = plans.length
          ? "На жиле можно построить одну шахту. Снести её нельзя."
          : `Добыча золота откроется на уровне ${UNLOCK.mine}.`;
      }
      if (t.find === "abandoned") {
        title = findName(t.find);
        description =
          "После ремонта шахта добывает золото у дороги. Вместо ремонта можно построить новую шахту.";
        tag = "Требуется ремонт";
        detail += `<button type="button" class="secondary repair-find" data-watch="31" ${s.level < 5 ? "disabled" : ""}>Починить шахту <small>${s.level < 5 ? "С уровня 5" : "За просмотр"}</small></button>`;
      }
      if (isMountain(t) && !plans.length && s.level < MOUNTAIN_LEVEL)
        description = "Пока строить на горе нельзя. Проведите дорогу в обход.";
      detail += siteMenu(s, t, quick, info, plans);
    }
    if (tool === "inspect" && info.plantedFields.has(t)) {
      action = "demolish";
      label = demolitionLabel(t);
    } else if (tool === "inspect" && t.fallow) {
      description =
        "Посев пшеницы на этом лугу приостановлен. Можно строить или снова разрешить посев.";
      action = "sow";
      label = "Возобновить посев";
    } else if (tool === "inspect" && canClear(t)) {
      action = "clear";
      label = clearLabel(t);
      if (t.terrain === "forest") detail += fellingImpact(s, t, info);
      if (isMountain(t) && s.level < MOUNTAIN_LEVEL)
        error = `С уровня ${MOUNTAIN_LEVEL}`;
    } else if (
      tool !== "inspect" &&
      !(tool === "forest" && t.terrain === "forest")
    ) {
      action = "build";
      label = tool === "forest" ? "Посадить лес" : "Построить";
      cost = buildCost(s, tool, planting, t);
      error = buildError(s, t, tool, false, planting, info);
      detail = `<strong class="planned">${BUILDINGS[tool].name}</strong>`;
      if (tool === "lilies" || tool === "charcoalYard") {
        title = BUILDINGS[tool].name;
        description = BUILDINGS[tool].description;
        kicker = "ПЛАН ПОСТРОЙКИ";
        tag = tool === "lilies" ? "Без дороги" : "У воды";
        yieldPanel = airYield(tool, true);
        detail = "";
      } else if (tool === "quarryCrane") {
        title = QUARRY_CRANE.name;
        kicker = "ПЛАН ПОСТРОЙКИ";
        tag = "Без дороги";
        description = BUILDINGS.quarryCrane.description;
        detail = "";
        yieldPanel = cranePanel(s, t, info);
        label = s.storedCranes ? `Поставить со склада · ${s.storedCranes}` : "К покупке";
        if (s.storedCranes) cost = undefined;
      } else if (isCraft(tool)) {
        title = BUILDINGS[tool].name;
        description = tool === "quarry" ? BUILDINGS.quarry.description : craftDescription(s.level, tool);
        if (tool === "quarry") {
          tag = "Добыча камня";
          yieldPanel = quarrySummary(s, t, info).panel;
        }
        detail = "";
        kicker = "ПЛАН ПОСТРОЙКИ";
      } else if (isGoldMine(tool)) {
        title = BUILDINGS[tool].name;
        tag = tool === "royalMine" ? "Без дороги" : "У дороги";
        kicker = "ПЛАН ПОСТРОЙКИ";
        const onGold = t.terrain === "vein" && !isGemSite(t);
        description = !onGold
          ? buildingDescription(s, tool)
          : tool === "mine" && !connected
            ? "Доход начнёт поступать после подключения дороги. Снести шахту нельзя."
            : "Шахта займёт жилу навсегда. Снести её нельзя.";
        detail = "";
        if (onGold) yieldPanel = minePanel(s, tool, true);
        if (cost.gems) label = "К покупке";
      } else if (tool === "forest" && t.terrain === "grass") {
        const tree = FORESTS[planting];
        title = tree.name;
        kicker = "ПОСАДКА ЛЕСА";
        tag = FOREST_CAPTIONS[planting];
        description =
          "Золото поступает без дороги. Для древесины нужна лесопилка.";
        const clearing = s.improvements.gardening && (soilAt(t) || t.find === "rubble");
        detail = clearing
          ? '<p class="hint">В цену входит расчистка участка и посадка леса.</p>'
          : info.fields.has(t)
            ? '<p class="hint">Посадка заменит пшеничное поле.</p>'
            : "";
        yieldPanel = `<div class="forest-yield"><div>${resourceImage("gold")}<b>+${rateNumber(tree.income)} золота</b><span>/ ${TICK_SECONDS} сек</span></div></div>`;
        if (cost.gems) label = "К покупке";
      } else if (cost.gems && t.terrain === "grass") {
        title = BUILDINGS[tool].name;
        tag = "Украшение";
        kicker = "ПОКУПКА ЗА ГЕМЫ";
        description = BUILDINGS[tool].description;
        detail = info.fields.has(t)
          ? '<p class="hint">Украшение займёт пшеничное поле.</p>'
          : "";
        label = "К покупке";
      } else if (tool === "house" && t.terrain === "grass") {
        title = BUILDINGS.house.name;
        kicker = "ИЗМЕНЕНИЕ ДОХОДА ДОЛИНЫ";
        description = info.housing.free
          ? BUILDINGS.house.description
          : "Столица и каждая подключённая деревня дают место для одного дома.";
        tag = "План постройки";
        detail = "";
        yieldPanel = housePanel(s, t, info);
      } else if (tool === "woodStore" && t.terrain === "grass") {
        const plan = woodStorePlan(s, t, info);
        title = WOOD_STORE.name;
        kicker = "ПЛАН ПОСТРОЙКИ";
        tag = !plan ? "Нужна дорога" : s.improvements.homesteads
          ? "Без дороги" : hasRoad(s, t, info.roads) ? "У дороги" : "Через склад";
        description = s.improvements.homesteads
          ? "«Дальние хутора» позволяют хранить древесину без дороги."
          : BUILDINGS.woodStore.description;
        detail = info.fields.has(t) ? '<p class="hint">Склад займёт пшеничное поле.</p>' : "";
        yieldPanel = woodStorePanel(s, info, !!plan, plan);
      } else if (tool === "farm" || tool === "lumber") {
        title = BUILDINGS[tool].name;
        description = buildingDescription(s, tool);
        kicker =
          "ПЛАН ПОСТРОЙКИ · " +
          (productionRadius(s, tool) === 2 ? "5×5" : "3×3");
        detail = t.terrain === "grass" ? productionPanel(s, t, tool, info) : "";
      } else if (tool === "tower" && t.terrain === "hill" && !isMountain(t)) {
        title = BUILDINGS.tower.name;
        description = towerDescription(s);
        kicker = "ПЛАН ПОСТРОЙКИ";
        detail = towerPanel(s, t, info);
      } else if (
        !connected &&
        tool !== "forest" &&
        !DECORATIONS.some((d) => d === tool) &&
        !(tool === "tower" && s.improvements.scouts)
      )
        detail += '<p class="hint">Для работы понадобится дорога.</p>';
    }
  }
  if (t.revealed && t.building === "windmill" && tool === "inspect") {
    const { active, fields, shared, bonus } = millReport(s, t, info);
    const scope = `Радиус ${WINDMILL_RADIUS} · полей ${fields.length}`;
    tag = t.ruined ? "Заброшено" : active ? "Урожай ×2" : "Нужна дорога";
    kicker = `${scope}${shared ? " · общих " + shared : ""}`;
    yieldPanel = `<div class="forest-yield mill-yield"><div>${resourceImage("food")}<b>${active ? "С полей" : "Возможная прибавка"} +${rateNumber(bonus)}</b><span>/ ${TICK_SECONDS} сек</span></div>
      <small>${shared ? "Общие поля удваиваются один раз." : "Урожай ×2 · радиус " + WINDMILL_RADIUS + " клеток"}</small></div>`;
  }
  if (tool === "inspect" && t.revealed) {
    const job = groundPlan(s, t);
    if (job) {
      const locked = job.lock || !canAfford(s, job.cost);
      const note = job.lock || (job.soil === "sand" ? "Ещё 24 000 золота до луга" : "");
      detail = `<div class="soil-work"><button type="button" class="primary" id="reclaim-ground" ${paymentAttrs(locked, job.cost)}>
        <span>${job.action} → ${job.result.toLowerCase()}</span><span>${amount(job.cost, s, true)}</span></button>
        ${note ? `<small>${note}</small>` : ""}</div>` + detail;
    }
  }
  const woodReward =
    t.terrain === "forest"
      ? `<span class="clear-gain">${resourceImage("wood")}+${WOOD_PER_FOREST} древесины</span>`
      : "";
  const actions =
    action === "demolish"
      ? `<button id="do-action" class="secondary demolish" data-action="demolish">${icon("remove")}${label}</button>`
      : action
        ? `
    ${cost ? `<div class="build-cost"><span>${action === "reveal" ? "ЗА НАЖАТИЕ" : "ЦЕНА"}</span><div>${amount(cost, s)}</div></div>` : ""}
    <button id="do-action" class="primary" data-action="${action}" ${paymentAttrs((action === "tap" && t.goldClicks === 0) || error, cost)}>${label}${action === "tap" ? "" : action === "clear" && woodReward ? woodReward : icon("arrow")}</button>
    ${error ? `<p class="action-hint">${error}</p>` : ""}`
        : "";
  const clearOption =
    action === "build" &&
    error &&
    canClear(t) &&
    (!isMountain(t) || s.level >= MOUNTAIN_LEVEL)
      ? `<button class="secondary" data-action="clear">${clearLabel(t)}${woodReward}</button>`
      : "";
  return {
    title,
    description,
    kicker,
    tag,
    detail,
    yieldPanel,
    actions: actions + clearOption,
  };
}

function incomeChange(income: Price) {
  const change = Object.entries(income)
    .filter(([, n]) => n !== 0)
    .map(
      ([r, n]) =>
        `<span>${resourceImage(r)} ${resourceNames[r as keyof Resources] ?? MATERIAL_NAME[r as keyof typeof MATERIAL_NAME]} <b>${n > 0 ? "+" : ""}${rateNumber(n)}</b></span>`,
    )
    .join("");
  return change
    ? `<div class="clear-yield">Изменение дохода за ${TICK_SECONDS} сек${change}</div>`
    : "";
}

export function demolitionLabel(t: Tile) {
  if (t.building === "quarry") return "Снести каменоломню";
  if (isCraft(t.building)) return "Снести мастерскую";
  if (isDecoration(t)) return "Убрать постройку";
  switch (t.building) {
    case "road":
      return "Убрать дорогу";
    case "bridge":
      return "Разобрать мост";
    case "house":
      return "Снести дом";
    case "shipyard":
      return "Разобрать верфь";
    case "woodStore":
      return "Снести склад";
    case "lumber":
      return "Снести лесопилку";
    case "farm":
      return "Снести ферму";
    case "charcoalYard":
      return "Снести угольный двор";
    case "lilies":
      return "Убрать кувшинки";
    case "quarryCrane":
      return "Убрать на склад";
    case "tower":
      return "Снести башню";
    default:
      return "Убрать пшеницу";
  }
}

export function gemBuildingConfirmation(
  s: State,
  t: Tile,
  building: Buildable,
  price: number,
  planting: ForestLevel = 1,
) {
  const forest = building === "forest";
  const mine = building === "royalMine";
  const crane = building === "quarryCrane";
  const promotion = mine && t.building === "mine";
  const info = stats(s);
  return `<div class="eyebrow">${forest ? "ПОСАДКА ЛЕСА" : promotion ? "УЛУЧШЕНИЕ ШАХТЫ" : mine ? "ЗОЛОТАЯ ЖИЛА" : crane ? "ДОБЫЧА КАМНЯ" : "УКРАШЕНИЕ"} · X ${t.x} · Y ${t.y}</div>
    <h2>${forest ? FORESTS[planting].name : BUILDINGS[building].name}</h2>
    <div class="decoration-offer">
    <div class="clear-preview">${promotion ? `<img data-art="mine" alt="Обычная шахта"/>${icon("arrow")}` : ""}<img data-art="${forest ? forestTexture(t, planting) : building}" alt=""/></div>
    <div class="clear-yield"><span>Цена ${forest ? amount(buildCost(s, building, planting, t), s) : gemCost(price)}</span>
      <span>Доступно ${gemCost(s.gems.balance)}</span>
      <span>Останется ${gemCost(s.gems.balance - price)}</span></div></div>
    ${promotion ? `<p class="mine-comparison"><strong>${mineComparison(s, t, info)}</strong><br>Шахта на этой жиле станет королевской. Вернуть прежнюю шахту нельзя.</p>` : ""}
    ${crane ? cranePanel(s, t, info) + `<p>${BUILDINGS.quarryCrane.description}</p>` : ""}
    ${!crane && info.fields.has(t) ? '<p class="short">Здесь растёт пшеница. Участок перестанет давать урожай.</p>' : ""}
    <p class="hint">${mine ? `База · ${number(goldMineBase(s, building))} золота за ${TICK_SECONDS} сек. Работает без дороги. Снести шахту нельзя.` : crane ? "Башню можно убрать на склад и поставить снова бесплатно." : "При сносе гемы не возвращаются."}</p>
    <div class="clear-buttons"><button id="decoration-cancel" class="secondary">Отмена</button>
    <button id="decoration-confirm" class="primary">${promotion ? "Улучшить" : "Купить"} за ${gemCost(price)}</button></div>`;
}

export function demolitionPanel(s: State, t: Tile, preview?: string) {
  const plan = demolitionPlan(s, t);
  if (!plan) return "";
  const from = preview ?? (t.building === "bridge"
      ? (t.paved ? "paved-" : "") + "bridge-" + t.bridgeAxis
      : t.building === "shipyard" ? "shipyard-" + s.banner : (t.building ?? "field"));
  const to = plan.field
    ? "field"
    : t.terrain === "grass"
      ? "grass0"
      : isMountain(t) ? mountainTexture(t) : t.terrain;
  const effect = !t.building
    ? "Ферма оставит этот луг свободным. Посев можно возобновить в карточке луга."
    : t.building === "shipyard"
      ? "Вода останется открытой. Другие верфи могут потерять связь с замком."
    : t.building === "bridge"
      ? "Чтобы вернуть мост, снова соедините берега дорогой."
      : t.building === "quarryCrane"
        ? "Башня вернётся на склад. Поставить её снова можно бесплатно. Без другой башни или подъезда добыча в группе остановится."
        : t.building === "quarry" ? "Под каменоломней останется " + (isMountain(t) ? "гора." : "холм.")
        : t.building === "lilies" ? "Освободится клетка реки."
        : t.building === "tower"
        ? "Холм останется. Обзор с этой башни исчезнет."
        : plan.field
          ? "На месте постройки ферма сразу засеет поле."
          : "На клетке останется свободный луг.";
  return `<div class="eyebrow">РАСЧИСТКА · ${t.x} / ${t.y}</div>
    <h2>${demolitionLabel(t)}?</h2>
    <div class="clear-preview"><img data-art="${from}" alt=""/>${icon("arrow")}<img data-art="${to}" alt=""/></div>
    <p>${effect}${isDecoration(t) ? " При сносе гемы не возвращаются." : plan.price || t.building === "quarryCrane" ? "" : t.building ? " Снос бесплатный, без возврата ресурсов." : ""}</p>
    ${t.tier && (t.building === "farm" || t.building === "lumber") ? '<p class="short">Улучшение будет потеряно. Гемы не возвращаются.</p>' : ""}
    ${plan.heatChange ? `<p>Свободное тепло · ${plan.heatChange > 0 ? "+" : ""}${number(plan.heatChange)}</p>` : ""}
    ${plan.smokeChange ? `<p>Дым · ${plan.smokeChange > 0 ? "+" : ""}${number(plan.smokeChange)}</p>` : ""}
    ${plan.stoneCapacity !== plan.previousStoneCapacity ? `<p class="short"><strong>Склад камня · ${number(plan.previousStoneCapacity)} → ${number(plan.stoneCapacity)}.</strong> Запас сохранится.</p>` : ""}
    ${plan.woodCapacity !== plan.previousWoodCapacity ? `<p class="short"><strong>Вместимость для древесины · ${number(plan.previousWoodCapacity)} → ${number(plan.woodCapacity)}.</strong> Запас сохранится.</p>` : ""}
    ${plan.bridges && t.building === "road" ? `<p class="short"><strong>Дорога служит опорой моста. Вместе с ней разберём настил. Секций — ${plan.bridges}.</strong></p>` : ""}
    ${plan.bridges > 1 && t.building === "bridge" ? `<p class="short">Мост разберём целиком. Секций — ${plan.bridges}.</p>` : ""}
    ${plan.disconnected ? `<p class="short">${plan.disconnected === 1 ? "Деревня потеряет связь с поместьем." : `Потеряют связь с поместьем сразу несколько деревень (${plan.disconnected}).`} Уровни и прогресс сохранятся.</p>` : ""}
    ${plan.population ? `<p class="population-change">${resourceImage("population")} Жители <b>${plan.previousPopulation} → ${plan.previousPopulation + plan.population}</b></p>` : ""}
    ${incomeChange({ ...plan.income, ...plan.materials })}
    ${plan.error ? `<p class="short">${plan.error}</p>` : ""}
    <div class="clear-buttons">
      <button id="demolish-cancel" class="secondary">Отмена</button>
      <button id="demolish-confirm" class="primary" ${plan.error ? "disabled" : ""}>${demolitionLabel(t).split(" ")[0]}${plan.price ? amount(coins(plan.price), s) : ""}</button>
    </div>`;
}

// Both options share a projection and a scale so players can compare turns.
function routeDiagram(plan: RoadPlan) {
  const a = plan.path[0],
    b = plan.path.at(-1)!;
  const d = Math.max(1, Math.abs(b.x - a.x) + Math.abs(b.y - a.y)),
    scale = 100 / d;
  const point = (t: Tile) => {
    const x = t.x - (a.x + b.x) / 2,
      y = t.y - (a.y + b.y) / 2;
    return [60 + (x - y) * scale, 34 + (x + y) * scale * 0.5];
  };
  const pts = plan.path.map((t) => point(t).join(",")).join(" ");
  const circle = (t: Tile, r: number, fill: string) => {
    const [x, y] = point(t);
    return `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="#fcf6db" stroke-width="1"/>`;
  };
  return `<svg viewBox="0 0 120 68" aria-hidden="true"><polyline points="${pts}" fill="none" stroke="#766143" stroke-width="7" stroke-linejoin="round"/><polyline points="${pts}" fill="none" stroke="#e9b65b" stroke-width="4" stroke-linejoin="round"/>${plan.path
    .filter((t) => t.terrain === "water")
    .map((t) => circle(t, 3.8, "#4997ae"))
    .join("")}${circle(a, 5, "#537552")}${circle(b, 5, "#b35b36")}</svg>`;
}
function turnOptions(s: State, plan: RoadPlan) {
  const variants = roadVariants(s, plan.path[0], plan.path.at(-1)!, plan.paved);
  return `<div class="turns">${variants.map((v, i) => `<button data-bend="${i === 0 ? "x" : "y"}" aria-pressed="${v.axis === plan.axis}" ${v.error && !v.price ? "disabled" : ""}>${routeDiagram(v)}<b>Через ${v.turn!.x} / ${v.turn!.y}</b><span>${v.price ? amount(roadPrice(v), s) : v.error}</span>${v.price ? `<small>Мосты · ${v.bridges} ${v.earthworks.price ? " · Землекопы" : ""}</small>` : ""}</button>`).join("")}</div>`;
}
export function clearanceReward(
  s: State,
  gain: { wood: number; clay: number },
) {
  return [
    gain.wood
      ? `+${gain.wood} древесины` +
        (s.level < UNLOCK.lumber ? ` (в запас до ур. ${UNLOCK.lumber})` : "")
      : "",
    gain.clay ? `+${gain.clay} глины` : "",
  ]
    .filter(Boolean)
    .join(" · ");
}

export function roadPanel(s: State, plan: RoadPlan, repair = false) {
  const { price, earthworks, sites } = plan;
  const removed = sites.length === 1 && !isRoute(sites[0]) ? sites[0].building : undefined;
  const difference = price - s.resources.gold;
  const fields = stats(s).fields;
  const wheat = sites.filter((t) => fields.has(t)).length;
  return `<div class="eyebrow">ДОРОГИ И МОСТЫ</div>
    <h2>${repair ? "Восстановить связь?" : plan.turn ? "Выберите поворот" : removed ? "Заменить дорогой?" : plan.bridges === 1 ? "Построить мост?" : "Проложить дорогу?"}</h2>
    ${plan.paved ? `<p>Мощение · +${number(plan.sites.length * PAVING.income)} золота / ${TICK_SECONDS} сек</p>` : ""}
    ${plan.turn ? turnOptions(s, plan) : ""}
    ${repair ? `<p>Путь по открытым землям. Новых участков — ${sites.length}, из них мостов — ${plan.bridges}. Действующие дороги и улицы останутся на месте.</p>` : ""}
    ${wheat ? `<p class="short">Дорога займёт пшеничные поля · ${wheat}. Урожай с них пропадёт.</p>` : ""}
    ${earthworks.forests ? `<p class="short">На пути вырубят лес. Клеток — ${earthworks.forests}.</p>` : ""}
    ${plan.error && (!plan.price || earthworks.locked) ? `<p class="short">${plan.error}</p>` : ""}
    ${removed ? `<p class="short">Постройка «${BUILDINGS[removed].name}» будет снесена без возврата ресурсов.</p>` : ""}
    ${earthworks.hire ? "<p>Камни уберут землекопы. Вы нанимаете их один раз на всю долину.</p>" : ""}
    ${earthworks.wood || earthworks.clay ? `<p>За расчистку <strong>${clearanceReward(s, earthworks)}</strong></p>` : ""}
    <div class="clear-yield road-price">
      <span>Участки × ${sites.length} <b>${amount({ ...roadPrice(plan), gold: price - earthworks.price })}</b></span>
      ${earthworks.hire ? `<span>Наём землекопов <b>${amount(coins(earthworks.hire))}</b></span>` : ""}
      ${earthworks.hills ? `<span>Расчистка × ${earthworks.hills} <b>${earthworks.fee ? amount(coins(earthworks.fee)) : "Бесплатно"}</b></span>` : ""}
      <span>Итого <b>${amount(roadPrice(plan), s)}</b></span>
    </div>
    ${difference > 0 ? `<p class="short">Не хватает ${number(Math.ceil(difference))} золота.</p>` : ""}
    ${plan.stone > s.materials.stone ? `<p class="short">Не хватает ${number(Math.ceil(plan.stone - s.materials.stone))} камня.</p>` : ""}
    <div class="clear-buttons">
      <button id="road-cancel" class="secondary">Отмена</button>
      <button id="road-confirm" class="primary" ${paymentAttrs(!!plan.error, !earthworks.locked ? roadPrice(plan) : undefined)}>${earthworks.hire ? "Нанять и построить" : "Построить"}</button>
    </div>`;
}

export function clearLabel(t: Tile) {
  return t.terrain === "forest"
    ? "Вырубить лес"
    : isMountain(t)
      ? "Снести гору"
      : "Убрать камни";
}

export function clearancePanel(s: State, t: Tile) {
  const plan = clearancePlan(s, t);
  if (!plan) return "";
  const { price, income, cost, hire, fee, mountains } = plan;
  const enough = canAfford(s, cost);
  const effect =
    t.terrain === "forest"
      ? "Лес можно посадить заново."
      : mountains
        ? "Восстановить гору после сноса нельзя."
        : "На этом участке больше нельзя будет поставить дозорную башню.";
  return `<div class="eyebrow">РАСЧИСТКА · ${t.x} / ${t.y}</div>
    <h2>${clearLabel(t)}?</h2>
    <div class="clear-preview"><img data-art="${t.terrain === "forest" ? forestTexture(t) : mountains ? mountainTexture(t) : t.terrain}" alt=""/>${icon("arrow")}<img data-art="${income.food ? "field" : "grass0"}" alt=""/></div>
    ${mountains ? "" : `<p class="clear-award">${resourceImage(plan.wood ? "wood" : "clay")}Разово <strong>${clearanceReward(s, plan)}</strong></p>`}
    <p>${effect} ${income.food ? "Ферма сразу засеет поле пшеницей." : "Здесь появится свободный луг."}</p>
    ${incomeChange(income)}
    ${plan.locked ? `<p class="short">${mountains ? "Снос горы" : "Наём землекопов"} с ${mountains ? MOUNTAIN_LEVEL : IMPROVEMENTS.earthworks.level}-го уровня столицы.</p>` : ""}
    ${
      price
        ? `<div class="clear-yield road-price">
      ${hire ? `<span>Наём землекопов · разово <b>${amount(coins(hire))}</b></span>` : ""}
      ${hire && fee ? `<span>Расчистка холма <b>${amount(coins(fee))}</b></span>` : ""}
      <span>${mountains ? "Снос горы" : hire ? "Итого" : "Расчистка холма"} <b>${amount(cost, s)}</b></span></div>`
        : ""
    }
    ${s.resources.gold < price ? `<p class="short">Не хватает ${number(Math.ceil(price - s.resources.gold))} золота.</p>` : ""}
    ${cost.resin && s.materials.resin < cost.resin ? `<p class="short">Не хватает ${number(Math.ceil(cost.resin - s.materials.resin))} смолы.</p>` : ""}
    <div class="clear-buttons">
      <button id="clear-cancel" class="secondary">Отмена</button>
      <button id="clear-confirm" class="primary" ${paymentAttrs(plan.locked || !enough, plan.locked ? undefined : cost)}>${hire ? "Нанять и расчистить" : mountains ? "Снести гору" : "Расчистить"}</button>
    </div>`;
}

function buildingDescription(s: State, b: Buildable) {
  if (b === "house") {
    const { free, limit } = stats(s).housing;
    return `У дороги · +${HOUSE.residents} жителя. За 9 сек семья даёт ${HOUSE.gold} золота, в двух клетках от фермы, лесопилки или шахты — ${HOUSE.gold + HOUSE.jobBonus}. Свободно мест ${free} из ${limit}.`;
  }
  if (b === "tower") return towerDescription(s);
  if (isGoldMine(b))
    return `На золотой жиле ${b === "mine" ? "у дороги" : "без дороги"}. База · ${rateNumber(goldMineBase(s, b))} золота за ${TICK_SECONDS} сек.${s.improvements.mining ? ` С горным делом · ${rateNumber(goldMineYield(s, b))}.` : ""}`;
  if (b === "farm" || b === "lumber") {
    const side = 2 * productionRadius(s, b) + 1;
    const free = !!s.improvements.homesteads;
    const place = `На лугу${free ? ", дорога не нужна" : " у дороги"}. Вокруг ${side}×${side} клеток.`;
    return b === "farm"
      ? `${place} По ${number(fieldYield(s))} еды с поля до бонусов.`
      : `${place} По ${number(timberYield(s))} ед. древесины с клетки леса.`;
  }
  return BUILDINGS[b].description;
}
export function realmStats(s: State) {
  const info = stats(s);
  // Older saves may have a total without a per-village breakdown.
  const clicks = Math.max(
    s.settlementTaps,
    info.towns.reduce((sum, t) => sum + recordedPresses(t), 0),
  );
  const ranks = studyRanks(s);
  const filled = s.tiles.reduce((n, t) => n + (t.soil === "filledRift" ? 1 : 0), 0);
  const row = (image: string, name: string, value: string) =>
    `<div class="book-row">${resourceImage(image)}<span>${name}</span><b>${value}</b></div>`;
  return `<section class="resource-dialog kingdom-report">
    ${resourceHeading("tools/stats", "Статистика", "Уровень " + s.level)}
    <div class="resource-body">
      <div class="production"><span>Доход долины</span><strong>За ${TICK_SECONDS} сек</strong></div>
      <div class="resource-paper">
        ${row("gold", "Золото", "+" + rateNumber(boostedIncome(s, info.income.gold)))}
        ${s.level >= UNLOCK.farm ? row("food", "Урожай", "+" + rateNumber(boostedIncome(s, info.income.food))) : ""}
        ${s.level >= UNLOCK.lumber ? row("wood", "Древесина", "+" + rateNumber(boostedIncome(s, info.income.wood))) : ""}
      </div>
      <strong>Владения</strong>
      <div class="resource-paper">
        ${row("tools/inspect", "Открыто земель", number(s.explored))}
        ${row("population", "Жители", number(info.population))}
        ${row("road", "Деревни на связи", number(info.villages) + " из " + number(Math.max(0, info.towns.length - 1)))}
        ${row("tools/forest", "Лесные клетки", number(info.forests))}
        ${filled ? row("tools/inspect", "Засыпано разломов", number(filled)) : ""}
        ${row("tools/improve", "Уровни улучшений", number(ranks))}
        ${row("strength", "Клики по поселениям", number(clicks))}
      </div>
      ${s.finds ? findsLink() : ""}
      ${stockLink(s)}
    </div></section>`;
}

export function bannerPicker(s: State) {
  return `<div class="eyebrow research-heading">Знамя королевства</div>
    <div class="banner-list">${(Object.keys(BANNERS) as Banner[]).map((id) => `<button data-banner="${id}" style="--cloth:${BANNERS[id][1]}" aria-pressed="${s.banner === id}">${icon("flag")}${BANNERS[id][0]}</button>`).join("")}</div>`;
}

export function sightRange(s: State) {
  const n = ruinRadius(s);
  return n + (n === 1 ? " клетка" : " клетки");
}
function towerPanel(s: State, t: Tile, info: Info) {
  const { active, extra } = towerPreview(s, t, info.roads);
  const status = active
    ? t.building
      ? "Видно только с этой башни"
      : "Новых клеток в обзоре"
    : "Нужна дорога · После подключения";
  const to = towerDiscovery(s, t, info.roads);
  const target = to ? lostSite(s, to) : undefined;
  const title = target
    ? BUILDINGS[target].name
    : to?.building === "village"
      ? "Деревня"
      : "Золотая жила";
  return `<div class="connection tower-sight${active ? " connected" : ""}">${icon(active ? "compass" : "road")}${status} · ${extra.length}</div>${to ? `<button class="secondary" id="tower-finding">${icon("compass")}${title} · ${to.x} / ${to.y}</button>` : ""}`;
}
function towerDescription(s: State) {
  const place = s.improvements.scouts
    ? "На любом холме, даже без дороги"
    : "На холме у дороги";
  return (
    place +
    ". Радиус обзора — " +
    towerRadius(s) +
    (towerRadius(s) === 4 ? " клетки." : " клеток.")
  );
}
function studyHorizon(s: State) {
  return Math.min(s.level + 1, Math.max(LEVEL_CAP, s.level));
}

export function improvementsMenu(s: State) {
  if (s.level < IMPROVEMENTS.purse.level) return "";
  const horizon = studyHorizon(s);
  const groups = new Map<number, string[]>();
  let completed = 0;
  function add(level: number, full: boolean, render: () => string) {
    if (level > horizon) return;
    if (full) {
      completed++;
      if (s.hideCompletedStudies) return;
    }
    if (!groups.has(level)) groups.set(level, []);
    groups.get(level)!.push(render());
  }
  for (const id of improvementIds) {
    if (!studyVisible(s, id)) continue;
    const { level, max } = IMPROVEMENTS[id];
    add(level, s.improvements[id] >= max, () => improvementRow(s, id));
  }
  if (!s.powerTrial)
    add(GEM_STRENGTH_LEVEL, s.gems.rank >= GEM_STRENGTH_PRICES.length, () =>
      gemPowerRow(s),
    );
  return `<div class="eyebrow">СОВЕТ МАСТЕРОВ</div><h2>Улучшения</h2>
    <div class="study-balance">${amount(coins(s.resources.gold))}${!s.powerTrial ? gemCost(s.gems.balance) : ""}</div>
    <button type="button" class="secondary" id="study-filter" aria-pressed="${!!s.hideCompletedStudies}">
      <span class="filter-check" aria-hidden="true">${icon("check")}</span>
      Скрыть изученные <span class="filter-count">${completed}</span>
    </button>
    ${
      groups.size
        ? [...groups]
            .sort(([a], [b]) => a - b)
            .map(
              ([
                level,
                rows,
              ]) => `<div class="eyebrow research-heading">Столица · уровень ${level}</div>
      <div class="menu-list">${rows.join("")}</div>`,
            )
            .join("")
        : '<p class="study-empty" role="status">Все исследования этой главы изучены.</p>'
    }`;
}
const gemCost = (n: number) =>
  `<span class="study-gems" aria-label="Гемы ${number(n)}">${resourceImage("gems")}${number(n)}</span>`;
function gemPowerRow(s: State) {
  const rank = s.gems.rank;
  const price = GEM_STRENGTH_PRICES[rank];
  const locked = s.level < GEM_STRENGTH_LEVEL || !price;
  const shop = !locked && s.gems.balance < price;
  return `<button class="menu-row study-choice" data-study-gems="gemStrength" data-study="gemStrength" ${locked ? "disabled" : paymentAttrs(shop, { gems: price })}>
    ${studyIcon("gemStrength")}
    <span class="study-copy"><strong>Самоцветная кирка <b>${rank} / ${GEM_STRENGTH_PRICES.length}</b></strong><small>+${GEM_STRENGTH_STEP} к силе клика навсегда</small></span>
    <span>${s.level < GEM_STRENGTH_LEVEL ? "С уровня " + GEM_STRENGTH_LEVEL : price ? gemCost(price) : "Изучено"}</span></button>`;
}
function improvementRow(s: State, id: Improvement) {
  const row = improvementOffer(s, id);
  const rank = s.improvements[id];
  const lock = researchLock(s, id);
  const detail =
    id === "discount"
      ? `Цена за очко исследования · ${landPointPrice(rank)}${rank < row.max ? " → " + landPointPrice(rank + 1) : ""} золота`
      : id === "cartography"
        ? rank >= row.max
          ? `Обзор от границы — ${sightRange(s)}. Дальше видно с башен.`
          : `Обзор от границы · ${ruinRadius(s)} → ${ruinRadius(s) + 1} клетки. Открывать земли нужно по соседству.`
        : row.detail;
  const gemOnly = !row.price && row.gemPrice > 0;
  const currency = gemOnly ? "gems" : "gold";
  const price = gemOnly ? gemCost(row.gemPrice) : amount(coins(row.price), s);
  const alt = !gemOnly && !!row.gemPrice && !lock && !s.powerTrial;
  return `<div class="study-row${alt ? " dual" : ""}" data-study="${id}">
    <button class="menu-row study-choice" ${gemOnly ? "data-study-gems" : "data-improve"}="${id}" ${paymentAttrs(improvementError(s, id, currency), { [currency]: gemOnly ? row.gemPrice : row.price })}>
      ${studyIcon(id)}
      <span class="study-copy"><strong>${row.name} <b>${rank} / ${Math.max(row.max, rank)}</b></strong><small>${detail}${id === "earthworks" ? " Глины в запасе — " + number(s.clay) + "." : ""}</small></span>
      <span>${lock || price}</span></button>
    ${alt ? `<button class="alternate-gems" data-study-gems="${id}" aria-label="${row.name} за ${row.gemPrice} гемов" ${paymentAttrs(improvementError(s, id, "gems"), { gems: row.gemPrice })}>или ${gemCost(row.gemPrice)}</button>` : ""}
  </div>`;
}
// The pickaxe shares the research UI but keeps its original five-rank wallet.
export function gemStudyOffer(s: State, id: StudyIcon) {
  if (id === "gemStrength") {
    const offer = offerFor(s, "strength", s.lastSaved);
    return {
      rank: s.gems.rank,
      gemPrice: offer.price,
      error: offer.error,
      max: GEM_STRENGTH_PRICES.length,
      name: "Самоцветная кирка",
      detail: `Сила клика ${strength(s)} → ${strength(s) + offer.quantity}. Цена разведки не меняется.`,
    };
  }
  return {
    ...improvementOffer(s, id),
    rank: s.improvements[id],
    error: improvementError(s, id, "gems"),
  };
}

export function studyConfirmation(
  s: State,
  id: StudyIcon,
  rank: number,
  price: number,
) {
  const row = gemStudyOffer(s, id);
  const changed = rank !== row.rank || price !== row.gemPrice;
  const error = changed
    ? "Условия изменились. Проверьте сумму ещё раз."
    : row.error;
  return `<div class="eyebrow">ИССЛЕДОВАНИЕ · ${rank + 1} / ${row.max}</div>
    <h2 class="study-title">${studyIcon(id)}<span>${row.name}</span></h2><p>${row.detail}</p>
    <div class="clear-yield"><span>Цена ${gemCost(price)}</span><span>Доступно ${gemCost(s.gems.balance)}</span>
    ${!error ? `<span>Останется ${gemCost(s.gems.balance - price)}</span>` : ""}</div>
    ${error ? `<p class="short">${error}</p>` : ""}
    <div class="clear-buttons"><button id="study-cancel" class="secondary">Отмена</button>
    <button id="study-confirm" class="primary" ${paymentAttrs(error, { gems: price })}>Изучить за ${gemCost(price)}</button></div>`;
}

function testPowerPanel(
  trial: NonNullable<State["powerTrial"]>,
  power: number,
) {
  const toggle = (
    id: "double" | "pass" | "rapid" | "river" | "mountain",
    label: string,
  ) =>
    `<label class="quick"><input type="checkbox" data-trial="${id}" ${trial[id] ? "checked" : ""}>${label}</label>`;
  const ranks = [0, ...GEM_STRENGTH_PRICES]
    .map((_, rank) => {
      const price = GEM_STRENGTH_PRICES.slice(0, rank).reduce(
        (sum, n) => sum + n,
        0,
      );
      return `<option value="${rank}" ${trial.gems === rank ? "selected" : ""}>${rank ? "+" + rank * 5 + " за " + price + " гемов" : "Без бонуса"}</option>`;
    })
    .join("");
  return `<fieldset class="power-lab"><legend>Пробные усиления</legend>
    <label>Сила за гемы<select data-trial="gems">${ranks}</select></label>
    <label>Суперклик<select data-trial="burst">${[1, 5, 10].map((n) => `<option value="${n}" ${n === trial.burst ? "selected" : ""}>${n === 1 ? "Выкл." : "×" + n}</option>`).join("")}</select></label>
    ${toggle("river", "Река ×2")}${toggle("mountain", "Каменистый холм ×4")}
    ${toggle("double", "Двойная сила ×2")}${toggle("pass", "Бонус пропуска ×1,5")}
    ${toggle("rapid", "Быстрое удержание · 13,3 клика в секунду")}
    <small>Усиления доступны бесплатно до перезагрузки. В основной долине ничего не изменится.</small>
    <button id="finish-trial" class="primary">К карте · Сила ${power} ${icon("arrow")}</button>
    </fieldset>`;
}

export function strengthPanel(s: State, t: Tile) {
  const rank = s.improvements.strength;
  const power = strength(s);
  const land = canReveal(s, t) ? exploration(s, t) : undefined;
  const remaining = land ? land.total - land.done : Math.max(5, 2 * power + 1);
  const here = land ? landStrength(s, t) : power;
  const improved = land ? landStrength(s, t, rank + 1) : strength(s, rank + 1);
  const clicks = Math.ceil(remaining / here);
  const next = Math.ceil(remaining / improved);
  const max = rank === IMPROVEMENTS.strength.max;
  const subject = land ? "Выбранная клетка" : "Пример открытия земли";
  const example = `
      <strong>${subject} · ${remaining} ед. работы</strong>
      ${here === power ? "" : `<span>Сила на клетке <b>${power} × ${here / power} = ${here}</b></span>`}
      <span>При силе ${here} <b>Нажатий — ${clicks}</b></span>
      ${max ? "" : `<span>При силе ${improved} <b>Нажатий — ${next}</b></span>`}
      ${land ? `<span class="land-total">До открытия <b>${amount(coins(land.remaining))}</b></span>` : ""}`;
  const trial = s.powerTrial;
  const pickaxe = `Самоцветная кирка · +${s.gems.rank * GEM_STRENGTH_STEP} к силе`;
  const additions = [
    1,
    rank,
    s.improvements.masterStrength * RANK_TWO_POWER,
    s.improvements.expertStrength * 3,
    s.improvements.premiumStrength * 10,
    GEM_STRENGTH_STEP * (trial?.gems ?? s.gems.rank),
  ].filter(Boolean);
  const mults = [(trial?.double ?? s.improvements.doubleStrength) ? 2 : 1, trial?.pass ? 1.5 : 1].filter(
    (n) => n !== 1,
  );
  const breakdown = mults.length
    ? `(${additions.join(" + ")}) × ${mults.map((n) => n.toLocaleString("ru-RU")).join(" × ")}`
    : additions.join(" + ");
  const formula =
    additions.length > 1 || mults.length
      ? `${breakdown} → ${power}`
      : "Базовая сила 1";
  return `<section class="resource-dialog power-book">
    ${resourceHeading("strength", "Сила клика", number(power))}
    <div class="resource-body">
    <div class="production"><strong>${formula}</strong><span>${IMPROVEMENTS.strength.name} +${rank}</span></div>
    <div class="power-example resource-paper">${example}</div>
    <div class="resource-paper">
      <div class="book-row">${resourceImage("gold")}<span>Очко разведки</span><b>${landPointPrice(s.improvements.discount)} золота</b></div>
      <div class="book-row">${resourceImage("tools/inspect")}<span>Сила на реке</span><b>×${trial?.river === false ? 1 : 2}</b></div>
      <div class="book-row">${resourceImage("stone")}<span>Сила на холме</span><b>×${trial?.mountain === false ? 1 : 4}</b></div>
      <p>Чем выше сила, тем меньше нажатий при той же цене. Удерживайте клетку или кнопку для повтора. Сила не меняет золото и очки развития поселения.</p>
    </div>
    <label class="quick"><input id="land-total" type="checkbox" ${s.showLandTotal ? "checked" : ""}/> Показывать на карте остаток до открытия</label>
    ${studyHorizon(s) >= IMPROVEMENTS.strength.level ? `<div class="menu-list">${improvementRow(s, "strength")}</div>` : ""}
    ${studyHorizon(s) >= IMPROVEMENTS.masterStrength.level ? `<div class="menu-list">${improvementRow(s, "masterStrength")}</div>` : ""}
    ${trial ? testPowerPanel(trial, power)
      : s.gems.rank === GEM_STRENGTH_PRICES.length
        ? `<p>${pickaxe} · Изучено</p>`
        : s.level >= GEM_LEVEL
          ? `<button class="secondary supply-link" data-open-pickaxe>${resourceImage("gems")}${pickaxe} ${icon("arrow")}</button>`
          : ""}
    </div></section>`;
}
// Only available in the isolated food demo, in whole units.
export const foodPresets = [0, 150, 300, 450] as const;

function foodPanel(s: State, info: Info, demo: boolean) {
  const stock = s.resources.food;
  const harvest = boostedIncome(s, info.income.food);
  const loss = foodLoss(s);
  const reserve = foodReserve(s, harvest);
  const estimate = reserve
    ? `С нуля можно накопить около ${number(reserve)} еды.`
    : "Урожая пока нет. Откройте луга у работающей фермы.";
  const next = Math.min(capacity(s, "food"), stock - loss + harvest);
  return `<section class="resource-dialog granary" data-book="food">
    ${resourceHeading("food", "Запас еды", number(stock))}
    <div class="resource-body">
      <div class="granary-column">
        <div class="harvest resource-paper">
          <strong>Урожай +${rateNumber(harvest)} · Порча −${number(loss)}</strong>
          <span>После следующего сбора · ${number(next)} еды</span>
          ${s.level <= RELEASE_LEVEL ? `<span id="harvest-estimate">${estimate}</span>` : ""}
        </div>
        ${demo ? `<div class="food-presets"><div class="eyebrow">ПРОБНАЯ КАРТА · ЗАПАС ЕДЫ</div><div role="group" aria-label="Изменить запас еды">${foodPresets.map((amount) => `<button data-food="${amount}" aria-pressed="${stock === amount}">${amount}</button>`).join("")}</div></div>` : ""}
        <p>Еда нужна для повышения уровня поселений. Перед сбором портится ${s.improvements.cellar ? "1%" : "от 4,5 до 5,5%"} запаса. Если потери меньше 2 единиц, еда сохраняется.${s.premiumFood ? ` Куплено за гемы · ${number(s.premiumFood)}. Когда останется столько или меньше, порчи не будет.` : ""}</p>
      </div>
      <div class="granary-column">
        ${breakdown(info, "food", s)}
      </div>
    </div></section>`;
}

function resourceNote(s: State, id: keyof typeof resourceNames, info: Info) {
  const { timber, villages } = info;
  switch (id) {
    case "gold": {
      const rate = tapGold(s, s.level, true, villages);
      const network = rate - tapGold(s, s.level, true, 0);
      const reserve = goldReserve(s, getTile(s, 0, 0)!);
      return `<div class="resource-paper reserve-guide">
        <div class="book-pair"><strong>Клик по замку</strong><b>${reserve.available ? `+${number(rate)} ${resourceImage("gold")}` : '<span class="penalty">Запас пуст</span>'}</b></div>
        <p>За ${TICK_SECONDS} сек замок восстанавливает ${CLICK_REFILL_PERCENT.manor}% запаса кликов, деревня — ${CLICK_REFILL_PERCENT.village}%. Без запаса нет ни золота, ни очков.</p>
        <p>${s.improvements.uniformTax ? "«Единая подать» даёт деревням ставку старшего поселения." : "В деревне ставка зависит от её уровня."}${network ? ` За связь с деревнями в ставке замка уже учтено +${number(network)}.` : ""}${s.improvements.collector ? " Королевская печать удваивает сумму." : ""}</p>
      </div>`;
    }
    case "wood": {
      const width = 2 * productionRadius(s, "lumber") + 1;
      const limit = capacity(s, "wood", info);
      const fill = limit ? Math.min(100, (100 * s.resources.wood) / limit) : 0;
      return `<div class="resource-paper">
        <div class="book-pair"><strong>Склад древесины</strong><b>${number(s.resources.wood)} / ${number(limit)}</b></div>
        ${limit ? `<div class="supply-meter"><i style="width:${fill}%"></i></div>` : ""}
        ${s.level <= RELEASE_LEVEL
          ? `<div class="book-row"><img src="/icons/resources/lumber.png" alt=""><span>Лесопилки × ${info.sawmills}</span><b>+${number(MILL_CAPACITY * info.sawmills)} мест</b></div>`
          : `<div class="book-row">${resourceImage("supplies")}<span>Базовый склад</span><b>${number(productivity(s.level).woodCapacity)} мест</b></div>`}
        ${s.level >= WOOD_STORE.level ? `<div class="book-row">${resourceImage("wood")}<span>Склады × ${info.woodStores}</span><b>+${number(info.woodStores * woodStoreSize(s))} мест</b></div>` : ""}
        ${s.resources.wood > limit && limit ? "<p>Запас сохранён. Заготовка возобновится, когда появится место.</p>" : ""}
        ${s.improvements.racks ? `<div class="book-row">${resourceImage("supplies")}<span>Поленницы</span><b>+${number(s.improvements.racks * RACK_CAPACITY)} мест</b></div>` : ""}
        <p>${!limit ? "Постройте лесопилку для постоянной заготовки. " : ""}Вырубка даёт +${WOOD_PER_FOREST} древесины за клетку даже при полном складе.</p>
      </div>
      <p>В зоне ${width}×${width} лесопилки собирают по ${number(timberYield(s))} ед. древесины с клетки до бонусов. Общий лес учитывается один раз. Всего клеток — ${number(timber.size)}.</p>`;
    }
    case "population":
      return `<div class="resource-paper">
        <div class="book-row"><img src="/icons/resources/village.png" alt=""><span>Подключено деревень</span><b>${number(villages)}</b></div>
        <div class="book-row"><img src="/icons/resources/house.png" alt=""><span>За дом с дорогой</span><b>+${HOUSE.residents} жит.</b></div>
      </div>
      <p>В долине учитываются жители столицы, подключённых деревень и домов поселенцев.</p>`;
    case "food":
      return `<p>С уровня ${UNLOCK.farm} можно строить фермы. Пшеница растёт на свободных лугах вокруг фермы в квадрате ${s.improvements.farmRadius ? "5×5" : "3×3"}. Еда нужна для повышения уровня поселений.</p>`;
  }
}

export function resourcePanel(
  s: State,
  id: keyof typeof resourceNames,
  demoFood = false,
) {
  const info = stats(s);
  const { income, population } = info;
  if (id === "food" && s.level >= UNLOCK.farm)
    return foodPanel(s, info, demoFood);
  const total = id === "population" ? population : s.resources[id];
  return `<section class="resource-dialog" data-book="${id}">
    ${resourceHeading(id, resourceNames[id], number(total))}
    <div class="resource-body">
      ${id === "population" ? "" : `<div class="production"><strong>+${rateNumber(boostedIncome(s, income[id]))} за ${TICK_SECONDS} сек</strong><span>${id === "wood" ? "Заготовка" : "Доход долины"}</span></div>`}
      ${breakdown(info, id, s)}
      ${id === "gold" && s.level >= 12 ? `<button class="secondary stock-link" data-climate="smoke">Дым и тепло · ${info.climate.effect > 0 ? "+" : ""}${info.climate.effect}%</button>` : ""}
      ${id === "gold" && s.level >= 3 ? findsLink(true) : ""}
      ${resourceNote(s, id, info)}
      ${stockLink(s)}
    </div></section>`;
}

export function specialtyPanel(s: State, selected: Tile) {
  const village = townCentre(s, selected);
  const radius = specialtyRadius(village.rank);
  const header = `<header class="system-title">
    <img src="/icons/resources/village.png" alt="">
    <div><small>Деревня · ур. ${village.rank ?? 1}</small><h2 id="specialty-title">Специализация</h2></div>
  </header>`;
  if (!radius)
    return `<section class="specialty-book">${header}<p>Выбор откроется на ${HEART_LEVEL}-м уровне деревни.</p></section>`;

  const current = village.specialty;
  const roles = Object.keys(SPECIALTIES) as Specialty[];
  const connected = isConnected(s, village);
  const choices = roles.map((id) => {
    if (id === current && connected) {
      // Quoting a repeat selection gives zero. For the active card, quote
      // its actual contribution against this same village without a role.
      // Never change the live village, even temporarily.
      const tiles = s.tiles.slice();
      const bare = { ...village, specialty: undefined };
      tiles[tiles.indexOf(village)] = bare;
      return { id, offer: specialtyOffer({ ...s, tiles }, bare, id)! };
    }
    return { id, offer: specialtyOffer(s, village, id)! };
  });
  const price = choices.find(({ id }) => id !== current)!.offer.cost;
  const shortage = missingResources(s, price)[0];
  const notice = !connected
    ? "Подключите деревню к дороге"
    : shortage
      ? `Не хватает ${shortage.text}`
      : current
        ? `Смена · ${amount(price, s)}`
        : "Первый выбор бесплатный";

  function changeLine(id: Specialty, change: Resources) {
    if (!roles.some((key) => change[key]))
      return `<span class="trade-effect trade-idle">${resourceImage(id, resourceNames[id])}Без прибавки</span>`;
    const order = [id, ...roles.filter((key) => key !== id)];
    const items = order
      .filter((key) => change[key] || key === id)
      .map((key) => {
        const n = change[key];
        const sign = n > 0 ? "+" : n < 0 ? "−" : "";
        return `<span class="trade-delta ${n < 0 ? "loss" : n > 0 ? "gain" : "neutral"}">
          ${resourceImage(key, resourceNames[key])}${sign}${rateNumber(Math.abs(n))}
        </span>`;
      })
      .join("");
    const label = id === current ? "Сейчас" : current ? "При смене" : "Прибавка";
    return `<span class="trade-effect"><span>${label}</span>${items}</span>`;
  }

  return `<section class="specialty-book" aria-labelledby="specialty-title">
    ${header}
    <div class="trade-status">
      <strong class="${!connected || shortage ? "warning" : ""}">${notice}</strong>
      <span>${icon("compass")}Радиус · ${radiusLabel(radius)}</span>
    </div>
    <div class="specialties" role="group" aria-label="Занятие жителей">
      ${choices.map(({ id, offer }) => {
        const active = id === current;
        const role = SPECIALTIES[id];
        const action = active
          ? icon("check") + "Выбрано"
          : !connected
            ? "Нужна дорога"
            : offer.cost.gold
              ? `<span>Сменить</span>${amount(offer.cost, s)}`
              : `Выбрать ${icon("arrow")}`;
        return `<button type="button" data-specialty="${id}" aria-pressed="${active}" ${active ? "disabled" : paymentAttrs(offer.error, offer.cost)}>
          <img class="trade-portrait" src="/art/specialty/${id}.png" alt="">
          <strong>${role.name}</strong>
          <span class="trade-description">${role.detail.replace("9 секунд", "9 сек")}</span>
          ${changeLine(id, offer.change)}
          <span class="trade-action">${action}</span>
        </button>`;
      }).join("")}
    </div>
    <p class="trade-rules">Бонус к доходу за ${TICK_SECONDS} сек. Радиус от края деревни, включая диагонали.${radius < GROVE_RADIUS ? ` С ${GROVE_LEVEL}-го уровня — ${radiusLabel(GROVE_RADIUS)}.` : ""} Одинаковые бонусы не складываются.</p>
  </section>`;
}

export function workshopPanel(s: State, t: Tile) {
  const o = workshopOffer(s, t);
  if (!o || !t.building) return "<p>Улучшение недоступно.</p>";
  const remain = s.gems.balance - o.cost.gems;
  return `<div class="eyebrow">ПРОИЗВОДСТВО · X ${t.x} · Y ${t.y}</div>
 <h2>${BUILDINGS[t.building].name} · II</h2>
 <p>Эта ${o.resource === "food" ? "ферма" : "лесопилка"} даст на 50% больше с учётом бонусов. Общие участки обслуживает самое производительное здание.</p>
 <div class="clear-yield">
 <span>Прибавка за ${TICK_SECONDS} сек <b>${resourceImage(o.resource)} +${detailedRate(o.gain)}</b></span>
 <span>Доступно ${gemCost(s.gems.balance)}</span>
 <span>${remain < 0 ? "Не хватает" : "Останется"} ${gemCost(Math.abs(remain))}</span></div>
 ${o.error && o.error !== PAYMENT_ERROR.gems ? `<p class="short">${o.error}</p>` : ""}
 <p class="hint">При сносе улучшение пропадёт. Гемы не возвращаются.</p>
 <div class="clear-buttons"><button id="workshop-cancel" class="secondary">Отмена</button><button id="workshop-confirm" class="primary" ${paymentAttrs(o.error, o.cost)}>Улучшить ${gemCost(o.cost.gems)}</button></div>`;
}

const sourceLabels: Record<keyof Info["sources"], [string, string]> = {
  manor: ["Поместье", resourceImage("crown")],
  villages: ["Деревни", '<img src="/icons/resources/village.png" alt="">'],
  houses: ["Дома", '<img src="/icons/resources/house.png" alt="">'],
  woodland: ["Все открытые леса", resourceImage("tools/forest")],
  monuments: ["Древний обелиск", '<img src="/art/finds/monument.png" alt="">'],
  mines: ["Золотые шахты", '<img src="/icons/resources/mine.png" alt="">'],
  royalMines: [
    "Королевские шахты",
    '<img src="/icons/resources/royalMine.png" alt="">',
  ],
  paving: ["Каменные дороги и мосты", resourceImage("tools/road")],
  fishing: ["Улов лодок", resourceImage("food")],
  fields: ["Пшеничные поля", resourceImage("food")],
  fertile: [
    "Плодородная почва",
    '<img src="/icons/resources/fertile.png" alt="">',
  ],
  forests: ["Лесопилки", '<img src="/icons/resources/lumber.png" alt="">'],
  chapel: ["Часовни", '<img src="/icons/resources/chapel.png" alt="">'],
  windmill: ["Мельницы", '<img src="/icons/resources/windmill.png" alt="">'],
  milling: ["Удвоение урожая", '<img src="/icons/studies/harvest.png" alt="">'],
  upgrades: ["Улучшения производств", resourceImage("tools/improve")],
  specialties: ["Занятия жителей", resourceImage("population")],
  ledger: ["Книга сборщика", '<img src="/icons/studies/ledger.png" alt="">'],
};

function breakdown(info: Info, id: keyof Resources | "population", s?: State) {
  const lines: Array<[string, string, number, string?]> = [];
  if (id === "population") {
    const villagePeople = info.villagePopulation;
    lines.push(
      [...sourceLabels.manor, info.manorPopulation],
      [...sourceLabels.villages, villagePeople],
      [
        ...sourceLabels.houses,
        info.population - info.manorPopulation - villagePeople,
      ],
    );
  } else {
    for (const k of Object.keys(sourceLabels) as Array<
      keyof typeof sourceLabels
    >)
      lines.push([...sourceLabels[k], info.sources[k][id]]);
  }
  const total =
    id === "population"
      ? info.population
      : s ? boostedIncome(s, info.income[id]) : info.income[id];
  if (id === "gold" && info.climate.effect)
    lines.push([
      `Дым и тепло · ${info.climate.effect > 0 ? "+" : ""}${info.climate.effect}%`,
      resourceImage("gold"), info.income.gold - Math.round(info.baseIncome.gold),
      info.climate.effect < 0 ? "loss" : "bonus",
    ]);
  if (s && id !== "population" && total !== info.income[id])
    lines.push([
      "Доход ×" + incomeMultiplier(s),
      resourceImage(id),
      total - info.income[id],
      "bonus",
    ]);
  const signed = (qty: number) => {
    if (qty < 0 && qty > -0.5) return "− менее 1";
    const sign = qty < 0 ? "−" : id === "population" ? "" : "+";
    return sign + rateNumber(Math.abs(qty));
  };
  const rows = lines.filter(([, , v]) => v !== 0);
  if (!rows.length) return "";
  return `<section class="income-lines resource-paper">
    <div class="book-pair"><strong>${id === "population" ? "Расселение" : id === "food" ? "Урожай" : "Источники"}</strong><span>${id === "population" ? "Жители" : `За ${TICK_SECONDS} сек`}</span></div>
    ${rows
      .map(
        ([name, glyph, qty, mood]) => `<div class="book-row">
      ${glyph}<span>${name}</span><b class="${mood ?? ""}">${signed(qty)}</b>
    </div>`,
      )
      .join("")}
    <div class="book-pair book-total"><strong>Всего</strong><b>${rateNumber(total)}</b></div>
  </section>`;
}
