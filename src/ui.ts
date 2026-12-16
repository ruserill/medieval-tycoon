import { gemYield, BIOME_NAME } from "./realms.ts";
import { GEM_LEVEL, GEM_STRENGTH_STEP } from "./gems.ts";
import {
  type Price,
  isGemSite,
  isCraft,
  CRAFT_KEYS,
  CRAFTS,
  MATERIAL_NAME,
  forestOffer,
  forestKind,
  FORESTS,
  productivity,
  residents,
  type Resources,
  type Specialty,
  type Banner,
  BANNERS,
  DECORATIONS,
  RESTORATION,
  SPECIALTIES,
  workshopOffer,
  specialtyOffer,
  isWorkshop,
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
  tileById,
  townCentre,
  townCells,
  capacity,
  coins,
  COSTS,
  fieldsForStock,
  harvestsToStock,
  RESOURCE_KEYS,
  foodSupply,
  FOOD_DECAY,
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
  TEST_BALANCE,
  tapGold,
  productionPreview,
  canDemolish,
  canReplaceWithRoad,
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
  buildError,
  isConnected,
  isRoute,
  villageProgress,
  villageCost,
  villageError,
  TICK_SECONDS,
} from "./game";
import {
  endpointError,
  planRoad,
  roadVariants,
  repairPlan,
  type RoadPlan,
} from "./roads";
import {
  EXPEDITION_LEVEL,
  SCOUT_SECONDS,
  nextPlot,
  type runExpedition,
} from "./expedition";
import { demolitionPlan } from "./demolition";

const paths: Record<string, string> = {
  crown: '<path d="m3 8 4 3 5-7 5 7 4-3-2 12H5L3 8Z"/><path d="M6 17h12"/>',
  coin: '<circle cx="12" cy="12" r="8"/><path d="M14 8h-3a2 2 0 0 0 0 4h2a2 2 0 0 1 0 4h-3m2-10v12"/>',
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
  help: '<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 1 1 4 3c-1 .5-1 1-1 2m0 3h.01"/>',
  settings:
    '<path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="3"/><circle cx="15" cy="17" r="3"/>',
  flag: '<path d="M5 22V3m0 1c5-4 9 4 15 0v10c-6 4-10-4-15 0"/>',
  arrow: '<path d="M5 12h14m-5-5 5 5-5 5"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 1v2m0 18v2M1 12h2m18 0h2M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
};
export function icon(name: string, cls = "") {
  return `<svg class="icon ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] ?? paths.leaf}</svg>`;
}
import {
  number,
  rateNumber,
  percentLabel,
  resourceImage,
  resourceNames,
  amount,
  stockLink,
  craftDescription,
  rateLine,
  laterJournal,
  supplyList,
} from "./goods-ui.ts";
export {
  number,
  rateNumber,
  percentLabel,
  resourceImage,
  resourceNames,
  amount,
} from "./goods-ui.ts";

export type Tool = Buildable | "inspect";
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

function upgradeNeeds(s: State, cost: Resources, harvest: number) {
  const units = { gold: "золота", wood: "древесины", food: "еды" };
  const shortages = RESOURCE_KEYS.filter((r) => cost[r] > s.resources[r]).map(
    (r) => `${(cost[r] - s.resources[r]).toLocaleString("ru-RU")} ${units[r]}`,
  );
  let advice = "";
  if (s.resources.food < cost.food) {
    const remaining = harvestsToStock(s.resources.food, harvest, cost.food);
    const needed = fieldsForStock(cost.food);
    advice =
      `<span>В амбаре ${number(s.resources.food)} из ${cost.food}.</span> ` +
      (remaining === null
        ? `<span>Урожай ${rateNumber(harvest)} из ${needed} еды. Расширьте угодья.</span>`
        : `<span>Урожая хватает. Урожаев до цели — ${remaining}.</span>`);
  }
  return `<div id="upgrade-needs" role="status"><strong>Не хватает ${shortages.join(", ")}</strong>${advice}</div>`;
}

export function journal(s: State, info: Info) {
  const goal = levelGoal(s, info);
  if (!goal) {
    const saved = s.level > LEVEL_CAP;
    return `<span class="quest-symbol">${icon("crown")}</span>
      <h2>${saved ? "Ваше королевство" : "Глава пройдена"}</h2>
      <p>${saved ? `Сейчас поселения можно развивать до уровня ${LEVEL_CAP}. Ваши постройки и доход сохранены.` : "Исследуйте новые земли, соединяйте деревни и выращивайте густые леса."}</p>
      <div class="completed">${icon("check")} ${saved ? `Ур. ${s.level} сохранён` : `Уровень ${s.level} из ${LEVEL_CAP}`}</div>`;
  }
  if (goal.suppliesOnly) return laterJournal(s, info, goal);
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
  const needFields = fieldsForStock(cost.food);
  const fieldWarning =
    !ready && cost.food > s.resources.food && needFields > info.income.food
      ? `<p class="field-warning">Для запаса ${cost.food} нужен урожай ${needFields} еды. Сейчас ${rateNumber(info.income.food)}. Расширьте угодья ферм.</p>`
      : "";
  const after =
    ready && cost.food && affordable
      ? foodSupply(
          s.level + 1,
          info.population - info.manorPopulation + residents(s.level + 1),
          s.resources.food - cost.food,
        )
      : undefined;
  const forecast =
    after && after.percent !== info.supply.percent
      ? `<div class="supply-forecast">Останется ${number(after.stock)} еды<br>Доход <strong>${percentLabel(info.supply.percent)} → ${percentLabel(after.percent)}</strong></div>`
      : "";
  const completed = ready && alt && alt.current >= alt.target ? alt : goal;
  return `${ready ? "" : `<span class="quest-symbol">${icon("flag")}</span>`}
    <h2>${title}</h2>
    ${
      ready
        ? `<div class="goal-met">${icon("check")}${completed.label} · ${completed.target} / ${completed.target}</div>`
        : `<p>${description}</p>
      ${meter(goal.label, goal.current, goal.target, "goal-progress")}
      ${alt && !guide ? meter("или " + alt.label, alt.current, alt.target) : ""}`
    }
    ${guide ? `<button id="guide" class="secondary">${icon(guide.road ? "road" : "compass")}${guide.road ? "Выбрать дорогу" : "Показать путь"}</button>` : ""}
    ${fieldWarning}
    ${forecast}
    ${ready ? `<div class="tap-reward">За нажатие <strong>${tapGold(s)} → ${tapGold(s, s.level + 1)} ${resourceImage("gold")}</strong></div>` : ""}
    ${goal.unlock ? `<div class="reward-row"><span>ОТКРОЕТСЯ</span><strong>${goal.unlock}</strong></div>` : ""}
    ${!ready && cost.gold ? `<div class="next-price">Уровень ${s.level + 1} <span>${amount(cost, s)}</span></div>` : ""}
    ${ready && !affordable ? upgradeNeeds(s, cost, info.income.food) : ""}
    ${ready ? `<button class="primary ${cost.food ? "multi-cost" : ""}" id="upgrade" ${affordable ? "" : 'disabled aria-describedby="upgrade-needs"'}><span>Уровень ${s.level + 1} ${icon("arrow")}</span><span>${amount(cost, s) || "Бесплатно"}</span></button>` : ""}`;
}

export const terrainNames = {
  grass: "Солнечный луг",
  forest: "Старый лес",
  water: "Тихая река",
  hill: "Холм",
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
    "Чтобы проложить мост, выберите «Дорога» и нажмите по очереди на оба берега.",
  hill: "С высоты видны окрестности. Здесь можно поставить дозорную башню.",
  vein: "Здесь можно построить шахту. Золотая жила защищена от сноса.",
};

function productionPanel(s: State, t: Tile, b: "farm" | "lumber", info: Info) {
  const p = productionPreview(s, t, b, info);
  const cells: string[] = [];
  for (let dy = -1; dy <= 1; dy++)
    for (let dx = -1; dx <= 1; dx++) {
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
    ? `${production >= 0 ? "+" : ""}${rateNumber(production)} ${b === "farm" ? "еды" : "древесины"} / 9 с`
    : "Нужна дорога";
  const shared = p.sources.length - p.fresh.length;
  return `<div class="production-panel"><div class="neighbours" aria-hidden="true">${cells.join("")}</div><div>
    <strong>${output}</strong>
    <span>${b === "farm" ? "Полей" : "Лесных клеток"} — ${p.fresh.length}${shared ? " · общих " + shared : ""}</span>
    <small>${!p.connected ? "Нужна дорога по стороне" : !p.sources.length ? (b === "farm" ? "Нет свободных лугов" : "Рядом нет леса") : b === "lumber" && p.food < 0 ? "Урожай уменьшится на " + rateNumber(-p.food) : "Дорога подключена"}</small>
    ${p.fertile || p.specialist ? `<small class="bonus">${p.fertile ? "Плодородных полей · " + p.fertile : ""}${p.specialist ? (p.fertile ? " · " : "") + (b === "farm" ? "Хлебопашцы" : "Лесники") + " +25%" : ""}</small>` : ""}
    </div></div>`;
}

export function tilePanel(
  s: State,
  t: Tile,
  tool: Tool,
  info: Info,
  start?: Tile,
  sight?: RuinSight,
) {
  if (t.revealed && tool !== "road") t = townCentre(s, t);
  const connected = isConnected(s, t, info.roads);
  let title = "",
    description = "",
    kicker = "",
    tag = "",
    yieldPanel = "",
    detail = "";
  let label = "",
    error: string | null = null,
    cost: Resources | undefined;
  let action:
    | "tap"
    | "build"
    | "reveal"
    | "restore"
    | "replace"
    | "clear"
    | "demolish"
    | "sow"
    | undefined;
  if (tool === "road" && (start || !canReplaceWithRoad(t))) {
    const plan = start ? planRoad(s, start, t) : undefined;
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
    const actions = `<button id="do-action" class="primary" data-action="route" ${error ? "disabled" : ""}>${button} ${plan?.price ? amount(coins(plan.price)) : icon("arrow")}</button>${error ? `<p class="action-hint">${error}</p>` : ""}`;
    return {
      title: heading,
      description:
        "Выберите две точки. Для пути с поворотом сравните два маршрута. Улицы поселений бесплатны, на реке появится мост.",
      tag: plan?.turn ? "С поворотом" : "Дороги и мосты",
      kicker: start ? `ТОЧКА А · ${start.x} / ${start.y}` : "СТРОИТЕЛЬСТВО",
      detail:
        `<div class="build-cost"><span>ЗА УЧАСТОК</span>${amount(COSTS.road)}</div>` +
        (plan?.earthworks.price
          ? `<div class="build-cost"><span>ЗЕМЛЕКОПЫ · РАЗОВО</span>${amount(coins(plan.earthworks.price))}</div>`
          : ""),
      actions,
    };
  }
  if (!t.revealed) {
    if (sight === undefined) {
      return {
        title: "Земля в тумане",
        tag: "Густой туман",
        kicker: "РАССТОЯНИЕ " + distance(t),
        description: `Обзор от границы — ${sightRange(s)}. Расширяйте его в «Улучшениях» или постройте дозорную башню.`,
        detail: "",
        actions:
          '<button class="primary" id="do-action" disabled>Слишком далеко</button>',
      };
    }
    const {
      total,
      done,
      step,
      left,
      cost: price,
      remaining,
    } = exploration(s, t);
    const [ruined, hint] = ruins[ruinKind(t)];
    const ancient = lostSite(t);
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
    error = revealError(s, t);
    action = "reveal";
  } else if (t.building && tool === "road" && canReplaceWithRoad(t)) {
    title = BUILDINGS[t.building].name;
    tag = "Участок дороги";
    kicker = "ПЕРЕСТРОЙКА";
    description =
      "Здесь можно провести дорогу. Существующая постройка будет снесена без возврата ресурсов.";
    const plan = planRoad(s, t, t, { replace: true });
    cost = coins(plan.price);
    action = "replace";
    label = "Заменить дорогой";
    error = plan.error;
    if (plan.earthworks.price)
      description += ` В цену входит разовый наём землекопов за ${number(plan.earthworks.price)} золота.`;
  } else if (t.ruined && isLandmark(t)) {
    const { gold, wood } = RESTORATION[t.building];
    cost = { gold, wood, food: 0 };
    title = BUILDINGS[t.building].name;
    tag = "Заброшено";
    kicker = "НАСЛЕДИЕ · " + REGIONS[regionAt(t)].name;
    description = BUILDINGS[t.building].description;
    label = "Восстановить";
    action = "restore";
    error = canAfford(s, cost)
      ? null
      : "Не хватает ресурсов для восстановления.";
  } else if (t.building) {
    const b = t.building;
    const main = b === "manor";
    title = main ? LEVEL_NAMES[s.level - 1] : BUILDINGS[b].name;
    description =
      b === "tower" ? towerDescription(s) : BUILDINGS[b].description;
    tag = main ? "Сердце долины" : "Здесь кипит жизнь";
    kicker = "ПОСТРОЙКА";
    if (main || b === "village")
      kicker = `УРОВЕНЬ ${main ? s.level : (t.rank ?? 1)}${townCells(s, t).length === 4 ? " · 2×2" : ""} · РАССТОЯНИЕ ${distance(t)}`;
    if (isDecoration(t)) {
      tag = "Украшение";
      kicker = REGIONS[regionAt(t)].name;
      detail =
        '<small class="site-note">Можно поставить вдали от дороги.</small>';
    } else if (b === "farm" || b === "lumber") {
      tag = connected ? "Работает" : "Нужна дорога";
      detail = productionPanel(s, t, b, info);
    } else if (!connected && !(b === "tower" && s.improvements.scouts)) {
      tag = "Ждёт вашу дорогу";
      detail = `<div class="connection">${icon("road")}Нет дороги к поместью</div>`;
    } else if (main || b === "village") {
      if (main) {
        if (s.level >= LEVEL_CAP)
          description =
            "Нажимайте на столицу, чтобы собирать золото. Доход от поселений и построек поступает каждые 9 секунд.";
        detail = `<div class="manor-benefit">${icon("compass")}Сила клика ${strength(s)}<br>Открыто земель — ${number(s.explored)}</div>`;
      } else if ((t.rank ?? 1) >= LEVEL_CAP) {
        description =
          "Можно менять занятие жителей и продолжать собирать золото за нажатия.";
        detail = '<div class="connection connected">Высший уровень главы</div>';
      } else {
        const { done, total, left } = villageProgress(s, t);
        description =
          "Каждый клик приносит золото и развивает деревню. Отсюда можно продолжить дорогу в любую сторону.";
        detail = meter(
          left ? `Развитие · +${strength(s)} за клик` : "Шкала заполнена",
          done,
          total,
          "village-progress",
        );
        if (left) {
          detail += `<div class="remaining"><strong>Осталось нажатий — ${left}</strong></div>`;
        } else {
          const blocked = villageError(s, t);
          const full = (t.rank ?? 1) >= 6;
          if (full) detail += supplyList(s, villageCost(t), true);
          detail += `<button id="village-upgrade" class="secondary" ${blocked ? "disabled" : ""}>Повысить уровень ${full ? "" : amount(villageCost(t), s)}</button>${blocked ? `<p class="hint">${blocked}</p>` : ""}`;
        }
      }
      detail = rateLine(main ? s.level : (t.rank ?? 1), main) + detail;
      if (b === "village") {
        if ((t.rank ?? 1) >= 2)
          detail += `<button id="specialty" class="secondary">${icon(t.specialty === "food" ? "wheat" : t.specialty === "wood" ? "axe" : "coin")}${t.specialty ? SPECIALTIES[t.specialty].name : "Выбрать занятие"}</button>`;
        else description += " Со 2-го уровня можно выбрать занятие.";
      }
      action = "tap";
      label = `Собрать золото <span>+${tapGold(s)}${resourceImage("gold")}</span>`;
    } else {
      detail = `<div class="connection connected">${icon("check")}${connected ? "Связано с поместьем" : "Обзор без дороги"}</div>`;
    }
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
      description = craftDescription(s.level, b);
      const m = CRAFTS[b].material;
      tag = connected
        ? b === "quarry"
          ? "Защищено от сноса"
          : "Работает"
        : "Нужна дорога";
      detail += `<div class="town-base">${resourceImage(m)} ${MATERIAL_NAME[m]} · ${number(s.materials[m])}</div>${stockLink(s)}`;
    }
    if (isWorkshop(t)) {
      const offer = workshopOffer(s, t);
      kicker = `ПРОИЗВОДСТВО · УР. ${t.tier ?? 1} / 3`;
      if (b === "mine") tag = "Защищено от сноса";
      if (connected && offer)
        detail += `<button id="workshop" class="secondary">${icon("plus")}Улучшить до ур. ${offer.next}</button>`;
      if (b === "mine" && connected)
        description = `Производит ${rateNumber(productivity(s.level).mine * (1 + ((t.tier ?? 1) - 1) / 2))} золота за 9 секунд до поправки на еду.`;
    }
    if (
      !connected &&
      tool === "inspect" &&
      s.level >= UNLOCK.road &&
      !(b === "tower" && s.improvements.scouts) &&
      b !== "bridge"
    ) {
      const repair = repairPlan(s, t, info.roads);
      detail += repair
        ? `<button id="repair-link" class="secondary">${icon("road")}Восстановить связь ${amount(coins(repair.price), s)}</button><p class="hint">Разрывы отмечены на карте.</p>`
        : '<p class="hint">Откройте земли для дороги к поместью.</p>';
    }
    if ((tool === "inspect" || isRoute(t)) && canDemolish(t)) {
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
        t.biome === "mountain" ||
        t.biome === "sand" ||
        t.biome === "marsh" ||
        t.biome === "moor" ||
        t.biome === "coast") &&
      !t.building
    ) {
      title = t.biome === "river" ? "Тихая река" : BIOME_NAME[t.biome];
      if (t.terrain === "water" && t.biome !== "river")
        description =
          "Для переправы проложите прямую дорогу между двумя берегами.";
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
      if (t.forestLevel || t.planted) title = kind.name;
      const stages = Object.values(FORESTS).filter(
        (f) => f.unlock <= Math.max(LEVEL_CAP, s.level),
      );
      kicker = `ЛЕС · СТУПЕНЬ ${t.forestLevel ?? 1} / ${stages.length}`;
      const yieldWood = kind.wood * productivity(s.level).timber;
      const rate = (kind.income * (100 + info.supply.percent)) / 100;
      yieldPanel = `<div class="forest-yield"><div>${resourceImage("gold")}<b>+${rateNumber(rate)} золота</b><span>/ 9 с</span></div>${info.supply.percent ? `<small>Базовый доход +${kind.income} · еда ${percentLabel(info.supply.percent)}</small>` : ""}${info.timber.has(t) ? `<div>${resourceImage("wood")}<b>+${rateNumber((info.plots.get(t)!.total * (100 + info.supply.percent)) / 100)} древесины</b><span>/ 9 с</span></div>` : ""}</div>`;
      description = `Лес приносит золото без дороги. ${info.timber.has(t) ? "Лесопилка получает" : "Соседняя лесопилка получит"} ещё ${number(yieldWood)} древесины до бонусов.`;
      if (next && (tool === "inspect" || tool === "forest")) {
        detail +=
          next.unlock > s.level
            ? `<small class="site-note">${next.name} · с уровня ${next.unlock}</small>`
            : `<button id="grow-forest" class="secondary">${next.name} ${resourceImage(next.gems ? "gems" : "gold")}${number(next.gems || next.gold)}</button>`;
      }
    }
    if (info.fields.has(t)) {
      title = "Пшеничное поле";
      description = `Урожай за цикл — ${rateNumber(info.plots.get(t)!.total)} еды. Если застроить поле, урожай уменьшится.`;
      if (fertile(s, t)) tag = "Плодородное поле";
    }
    if (fertile(s, t) && !info.fields.has(t)) {
      tag = "Плодородный луг";
      description =
        "У реки пшеница даёт 2 еды за цикл вместо 1. Поставьте ферму на соседнем лугу.";
    }
    if (tool === "inspect" && info.fields.has(t)) {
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
    } else if (
      tool !== "inspect" &&
      !(tool === "forest" && t.terrain === "forest")
    ) {
      action = "build";
      label = tool === "forest" ? "Посадить лес" : "Построить";
      cost = COSTS[tool];
      error = buildError(s, t, tool);
      detail = `<strong class="planned">${BUILDINGS[tool].name}</strong>`;
      if (isCraft(tool)) {
        title = BUILDINGS[tool].name;
        description = craftDescription(s.level, tool);
        detail = "";
        kicker = "ПЛАН ПОСТРОЙКИ";
      } else if (tool === "farm" || tool === "lumber") {
        title = BUILDINGS[tool].name;
        description = BUILDINGS[tool].description;
        kicker = "ПЛАН ПОСТРОЙКИ · 3×3";
        detail = t.terrain === "grass" ? productionPanel(s, t, tool, info) : "";
      } else if (tool === "tower" && t.terrain === "hill") {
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
  const actions =
    action === "demolish"
      ? `<button id="do-action" class="secondary demolish" data-action="demolish">${icon("remove")}${label}</button>`
      : action
        ? `
    ${cost ? `<div class="build-cost"><span>${action === "reveal" ? "ЗА НАЖАТИЕ" : "ЦЕНА"}</span><div>${amount(cost, s)}</div></div>` : ""}
    <button id="do-action" class="primary" data-action="${action}" ${error ? "disabled" : ""}>${label}${action !== "tap" ? icon("arrow") : ""}</button>
    ${error ? `<p class="action-hint">${error}</p>` : ""}`
        : "";
  const clearOption =
    action === "build" && error && canClear(t)
      ? `<button class="secondary" data-action="clear">${clearLabel(t)}</button>`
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
    ? `<div class="clear-yield">Изменение дохода за ${TICK_SECONDS} с${change}</div>`
    : "";
}

export function demolitionLabel(t: Tile) {
  if (isCraft(t.building)) return "Снести мастерскую";
  if (isDecoration(t)) return "Убрать постройку";
  switch (t.building) {
    case "road":
      return "Убрать дорогу";
    case "bridge":
      return "Разобрать мост";
    case "house":
      return "Снести дом";
    case "lumber":
      return "Снести лесопилку";
    case "farm":
      return "Снести ферму";
    case "tower":
      return "Снести башню";
    default:
      return "Убрать пшеницу";
  }
}

export function demolitionPanel(s: State, t: Tile) {
  const plan = demolitionPlan(s, t);
  if (!plan) return "";
  const from =
    t.building === "bridge"
      ? "bridge-" + t.bridgeAxis
      : (t.building ?? "field");
  const to = plan.field
    ? "field"
    : t.terrain === "grass"
      ? "grass0"
      : t.terrain;
  const effect = !t.building
    ? "Ферма оставит этот луг свободным. Посев можно возобновить в карточке луга."
    : t.building === "bridge"
      ? "Чтобы вернуть мост, снова соедините берега дорогой."
      : t.building === "tower"
        ? "Холм останется. Обзор с этой башни исчезнет."
        : plan.field
          ? "На месте постройки ферма сразу засеет поле."
          : "На клетке останется свободный луг.";
  return `<div class="eyebrow">РАСЧИСТКА · ${t.x} / ${t.y}</div>
    <h2>${demolitionLabel(t)}?</h2>
    <div class="clear-preview"><img data-art="${from}" alt=""/>${icon("arrow")}<img data-art="${to}" alt=""/></div>
    <p>${effect}${t.building ? " Снос бесплатный, без возврата ресурсов." : ""}</p>
    ${plan.bridges && t.building === "road" ? `<p class="short"><strong>Дорога служит опорой моста. Вместе с ней разберём настил. Секций — ${plan.bridges}.</strong></p>` : ""}
    ${plan.bridges > 1 && t.building === "bridge" ? `<p class="short">Мост разберём целиком. Секций — ${plan.bridges}.</p>` : ""}
    ${plan.disconnected ? `<p class="short">${plan.disconnected === 1 ? "Деревня потеряет связь с поместьем." : `Потеряют связь с поместьем сразу несколько деревень (${plan.disconnected}).`} Уровни и прогресс сохранятся.</p>` : ""}
    ${plan.population ? `<p class="population-change">${resourceImage("population")} Жители <b>${plan.previousPopulation} → ${plan.previousPopulation + plan.population}</b></p>` : ""}
    ${incomeChange({ ...plan.income, ...plan.materials })}
    <div class="clear-buttons">
      <button id="demolish-cancel" class="secondary">Отмена</button>
      <button id="demolish-confirm" class="primary">${demolitionLabel(t).split(" ")[0]}</button>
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
  const variants = roadVariants(s, plan.path[0], plan.path.at(-1)!);
  return `<div class="turns">${variants.map((v, i) => `<button data-bend="${i === 0 ? "x" : "y"}" aria-pressed="${v.axis === plan.axis}" ${v.error && !v.price ? "disabled" : ""}>${routeDiagram(v)}<b>Через ${v.turn!.x} / ${v.turn!.y}</b><span>${v.price ? amount(coins(v.price), s) : v.error}</span>${v.price ? `<small>Мосты · ${v.bridges} ${v.earthworks.price ? " · Землекопы" : ""}</small>` : ""}</button>`).join("")}</div>`;
}
export function roadPanel(s: State, plan: RoadPlan, repair = false) {
  const { price, earthworks, sites } = plan;
  const removed = sites.length === 1 ? sites[0].building : undefined;
  const difference = price - s.resources.gold;
  return `<div class="eyebrow">ДОРОГИ И МОСТЫ</div>
    <h2>${repair ? "Восстановить связь?" : plan.turn ? "Выберите поворот" : removed ? "Заменить дорогой?" : "Проложить дорогу?"}</h2>
    ${plan.turn ? turnOptions(s, plan) : ""}
    ${repair ? `<p>Путь по открытым землям. Новых участков — ${sites.length}, из них мостов — ${plan.bridges}. Действующие дороги и улицы останутся на месте.</p>` : ""}
    ${sites.some((t) => t.terrain === "forest") ? `<p class="short">На пути вырубят лес. Клеток — ${sites.filter((t) => t.terrain === "forest").length}.</p>` : ""}
    ${plan.error && !plan.price ? `<p class="short">${plan.error}</p>` : ""}
    ${removed ? `<p class="short">Постройка «${BUILDINGS[removed].name}» будет снесена без возврата ресурсов.</p>` : ""}
    ${earthworks.price ? "<p>Камни уберут землекопы. Вы нанимаете их один раз на всю долину.</p>" : ""}
    ${earthworks.clay ? `<p>За расчистку холмов вы получите <strong>${earthworks.clay} глины</strong>.</p>` : ""}
    <div class="clear-yield road-price">
      <span>Участки × ${sites.length} <b>${amount(coins(price - earthworks.price))}</b></span>
      ${earthworks.price ? `<span>Землекопы <b>${amount(coins(earthworks.price))}</b></span>` : ""}
      <span>Итого <b>${amount(coins(price), s)}</b></span>
    </div>
    ${difference > 0 ? `<p class="short">Не хватает ${number(Math.ceil(difference))} золота.</p>` : ""}
    <div class="clear-buttons">
      <button id="road-cancel" class="secondary">Отмена</button>
      <button id="road-confirm" class="primary" ${plan.error ? "disabled" : ""}>${earthworks.price ? "Нанять и построить" : "Построить"}</button>
    </div>`;
}

export function clearLabel(t: Tile) {
  return t.terrain === "forest" ? "Вырубить лес" : "Убрать камни";
}

export function clearancePanel(s: State, t: Tile) {
  const plan = clearancePlan(s, t);
  if (!plan) return "";
  const { price, clay, income } = plan;
  const effect =
    t.terrain === "forest"
      ? "Лесов в долине станет на один меньше. На свободном лугу можно снова посадить лес."
      : `Вы получите ${clay} глины. На этом участке больше нельзя будет поставить дозорную башню.`;
  return `<div class="eyebrow">РАСЧИСТКА · ${t.x} / ${t.y}</div>
    <h2>${clearLabel(t)}?</h2>
    <div class="clear-preview"><img data-art="${t.forestLevel && t.forestLevel > 1 ? `forest${t.forestLevel}` : t.terrain}" alt=""/>${icon("arrow")}<img data-art="${income.food ? "field" : "grass0"}" alt=""/></div>
    <p>${effect} ${income.food ? "Ферма сразу засеет поле пшеницей." : "Здесь появится свободный луг."}</p>
    ${incomeChange(income)}
    ${price ? `<p>Для работы нужны землекопы. Наём стоит <strong>${number(price)} золота</strong> один раз на всю долину. Дальше расчистка бесплатна.</p>` : ""}
    ${s.resources.gold < price ? `<p class="short">Не хватает ${number(Math.ceil(price - s.resources.gold))} золота.</p>` : ""}
    <div class="clear-buttons">
      <button id="clear-cancel" class="secondary">Отмена</button>
      <button id="clear-confirm" class="primary" ${s.resources.gold < price ? "disabled" : ""}>${price ? "Нанять и расчистить" : "Расчистить"}</button>
    </div>`;
}

export const extraTools: Buildable[] = [
  "house",
  "tower",
  "mine",
  "gemMine",
  "farm",
  "lumber",
  ...DECORATIONS,
  ...CRAFT_KEYS,
];
export function buildingsMenu(s: State, quick: boolean) {
  return `<div class="eyebrow">МАСТЕРСКАЯ</div><h2>Постройки</h2>
  ${s.level >= 4 ? `<label class="quick"><input id="quick" type="checkbox" ${quick ? "checked" : ""}/> Быстрая стройка одним нажатием по земле</label>` : ""}
  ${stockLink(s)}
  <div class="menu-list">${extraTools
    .filter(
      (b) => !isCraft(b) && (b !== "gemMine" || s.level >= UNLOCK.gemMine),
    )
    .map(
      (b) => `
    ${b === "well" ? '<div class="eyebrow research-heading">Украшения</div>' : ""}
    <button class="menu-row" data-build="${b}" ${s.level < UNLOCK[b] ? "disabled" : ""}>
      <img class="building-thumb" data-art="${b}" alt=""/><span><strong>${BUILDINGS[b].name}</strong><small>${b === "tower" ? towerDescription(s) : b === "mine" ? `На золотой жиле у дороги. Базовый доход — ${number(productivity(s.level).mine)} золота за 9 секунд.` : b === "farm" ? `До семи полей у дороги. Каждое даёт ${number(productivity(s.level).field)} еды до бонусов.` : b === "lumber" ? `До семи лесов у дороги. Древесина зависит от густоты леса.` : BUILDINGS[b].description}</small></span>
      <span>${s.level < UNLOCK[b] ? "Ур. " + UNLOCK[b] : amount(COSTS[b], s)}</span>
    </button>`,
    )
    .join("")}</div>
    <div class="eyebrow research-heading">Знамя королевства</div>
    <div class="banner-list">${(Object.keys(BANNERS) as Banner[]).map((id) => `<button data-banner="${id}" style="--cloth:${BANNERS[id][1]}" aria-pressed="${s.banner === id}">${icon("flag")}${BANNERS[id][0]}</button>`).join("")}</div>
    <a class="album-link" target="_blank" rel="noopener" href="?gallery=towns">${icon("book")} Альбом поселений ${icon("arrow")}</a>`;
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
  const target = to ? lostSite(to) : undefined;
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
export function improvementsMenu(s: State) {
  return `<div class="eyebrow">СОВЕТ МАСТЕРОВ</div><h2>Улучшения</h2>
    <div class="eyebrow research-heading">Исследования · Обзор</div>
    <div class="menu-list">${improvementRow(s, "cartography")}${improvementRow(s, "scouts")}</div>
    <button class="menu-row expedition-row" id="scouts-menu" ${s.level < EXPEDITION_LEVEL ? "disabled" : ""}><span><strong>Разведчики</strong><small>Исследуют земли в ваше отсутствие в пределах заданной суммы.</small></span><b>${s.level < EXPEDITION_LEVEL ? "Ур. " + EXPEDITION_LEVEL : s.expedition ? "Лимит " + number(s.expedition.budget) : "Настроить"}</b></button>
    <div class="eyebrow research-heading">Хозяйство и развитие</div>
    <div class="menu-list">${(Object.keys(IMPROVEMENTS) as Improvement[])
      .filter((id) => id !== "cartography" && id !== "scouts")
      .map((id) => improvementRow(s, id))
      .join("")}</div>`;
}
function improvementRow(s: State, id: Improvement) {
  const row = improvementOffer(s, id),
    error = improvementError(s, id);
  const rank = s.improvements.discount;
  const detail =
    id === "discount"
      ? `Цена за очко исследования · ${landPointPrice(rank)}${rank < row.max ? " → " + landPointPrice(rank + 1) : ""} золота`
      : id === "cartography"
        ? s.improvements.cartography === row.max
          ? `Обзор от границы — ${sightRange(s)}. Дальше видно с башен.`
          : `Обзор от границы · ${ruinRadius(s)} → ${ruinRadius(s) + 1} клетки. Открывать земли нужно по соседству.`
        : row.detail;
  return `<button class="menu-row" data-improve="${id}" ${error ? "disabled" : ""}>
        <span><strong>${row.name} · ${s.improvements[id]} / ${row.max}</strong><small>${detail}${id === "earthworks" ? " Глины в запасе — " + number(s.clay) + "." : ""}</small></span>
        <span>${s.level < row.level || s.improvements[id] === row.max ? error : amount(coins(row.price), s)}</span>
      </button>`;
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
  const village =
    t.building === "village" &&
    (townCentre(s, t).rank ?? 1) < LEVEL_CAP &&
    isConnected(s, t)
      ? villageProgress(s, t)
      : undefined;
  const work = village ?? land;
  const remaining = work ? work.total - work.done : Math.max(5, 2 * power + 1);
  const here = land ? landStrength(s, t) : power;
  const improved = land ? landStrength(s, t, rank + 1) : strength(s, rank + 1);
  const clicks = Math.ceil(remaining / here);
  const next = Math.ceil(remaining / improved);
  const max = rank === IMPROVEMENTS.strength.max;
  const subject = village
    ? "Развитие деревни"
    : land
      ? "Выбранная клетка"
      : "Пример";
  const example = remaining
    ? `
      <strong>${subject} · ${remaining} ед. работы</strong>
      ${here === power ? "" : `<span>Сила на клетке <b>${power} × ${here / power} = ${here}</b></span>`}
      <span>При силе ${here} <b>Нажатий — ${clicks}</b></span>
      ${max ? "" : `<span>При силе ${improved} <b>Нажатий — ${next}</b></span>`}
      ${land ? `<span class="land-total">До открытия <b>${amount(coins(land.remaining))}</b></span>` : ""}`
    : "<strong>Шкала развития деревни заполнена.</strong>";
  const trial = s.powerTrial;
  const additions = [
    1,
    rank,
    GEM_STRENGTH_STEP * (trial?.gems ?? s.gems.rank),
  ].filter(Boolean);
  const mults = [trial?.double ? 2 : 1, trial?.pass ? 1.5 : 1].filter(
    (n) => n !== 1,
  );
  const breakdown = mults.length
    ? `(${additions.join(" + ")}) × ${mults.map((n) => n.toLocaleString("ru-RU")).join(" × ")}`
    : additions.join(" + ");
  const formula =
    additions.length > 1 || mults.length
      ? `${breakdown} → ${power}`
      : "Базовая сила 1";
  return `<div class="resource-heading">${resourceImage("strength")}<div><div class="eyebrow">ЗЕМЛИ И ДЕРЕВНИ</div><h2>Сила клика · ${power}</h2></div></div>
    <div class="production"><strong>${formula}</strong> Артель разведчиков +${rank}</div>
    <p>Очко разведки стоит ${landPointPrice(s.improvements.discount)} золота. Сила сокращает число нажатий при той же цене. На реке сила ×${trial?.river === false ? 1 : 2}, на холме ×${trial?.mountain === false ? 1 : 4}. Удерживайте клетку или кнопку для повтора. Клик по подключённой деревне приносит ${tapGold(s)} золота.</p>
    <div class="power-example">${example}</div>
    <label class="quick"><input id="land-total" type="checkbox" ${s.showLandTotal ? "checked" : ""}/> Показывать на карте остаток до открытия</label>
    <div class="menu-list">${improvementRow(s, "strength")}</div>
    ${trial ? testPowerPanel(trial, power) : s.level >= GEM_LEVEL ? `<button class="secondary supply-link" data-open-gems>${resourceImage("gems")}Самоцветная кирка · +${s.gems.rank * GEM_STRENGTH_STEP} к силе ${icon("arrow")}</button>` : ""}`;
}
export const foodPresets = [0, 50, 100, 150] as const;
export const presetStock = (normal: number, ratio: number) =>
  Math.ceil((normal * ratio) / 100);

function foodPanel(s: State, info: Info, demo: boolean) {
  const {
    supply: { stock, normal, abundant, percent },
    population,
    baseIncome,
    income,
  } = info;
  const maxBonus = TEST_BALANCE.surplusBonus;
  const loss = Math.floor(s.resources.food * FOOD_DECAY);
  // With rounded spoilage it can take one more field to reach a reserve
  // from below than to maintain it once it is in the granary.
  const target =
    stock < normal || income.food < Math.floor(normal * FOOD_DECAY)
      ? normal
      : abundant;
  // Workers can add a quarter unit. A harvest below the whole-field
  // recommendation can still fill the granary if it exceeds spoilage.
  const missing =
    stock < target
      ? harvestsToStock(s.resources.food, income.food, target) === null
        ? fieldsForStock(target) - income.food
        : 0
      : Math.floor(target * FOOD_DECAY) - income.food;
  const goal = target === normal ? "нормы" : "бонуса +" + maxBonus + "%";
  const tip =
    missing > 0
      ? `Для ${goal} не хватает ${rateNumber(missing)} еды за цикл. Освободите луга вокруг фермы или постройте ещё одну.`
      : stock < target
        ? `До ${goal} осталось собрать ${number(target - stock)} еды. Урожая хватает.`
        : "Урожая хватает для максимального бонуса.";
  const scale = (100 * normal) / abundant;
  const fill = Math.min(100, (100 * stock) / abundant);
  const state =
    stock < normal
      ? s.level === UNLOCK.farm
        ? "Первый урожай"
        : "Нехватка еды"
      : stock >= abundant
        ? "Изобилие"
        : stock > normal
          ? "Есть запас"
          : "Норма";
  const mood = percent < 0 ? "low" : percent > 0 ? "high" : "normal";
  return `<section class="granary ${mood}">
    <div class="resource-heading">${resourceImage("food")}<div><div class="eyebrow">ЗАПАС ЕДЫ · ${number(population)} ЖИТ.</div><h2>${number(stock)} <span>/ ${number(normal)}</span></h2></div></div>
    <div class="supply-status"><strong>${state}</strong><b>Доход ${percentLabel(percent)}</b></div>
    <div class="supply-meter" role="meter" aria-label="Запас еды" aria-valuenow="${Math.min(stock, abundant)}" aria-valuemin="0" aria-valuemax="${abundant}" aria-valuetext="${stock} еды при норме ${normal}">
      <i style="width:${fill}%"></i><b style="left:${scale}%"></b>
    </div>
    <div class="supply-scale"><span>0</span><span style="left:${scale}%">Норма ${number(normal)}</span><span>+${maxBonus}% от ${number(abundant)}</span></div>
    ${demo ? `<div class="food-presets"><div class="eyebrow">ПРОБНАЯ КАРТА · ЗАПАС ОТ НОРМЫ</div><div role="group" aria-label="Изменить запас еды">${foodPresets.map((ratio) => `<button data-food="${ratio}" aria-pressed="${stock === presetStock(normal, ratio)}">${ratio}%</button>`).join("")}</div></div>` : ""}
    <div class="supply-rates">
      <div><span>За 9 с</span><span>Базовый доход</span><span>Сейчас</span></div>
      ${(["gold", "wood"] as const).map((r) => `<div><span>${resourceImage(r)}${resourceNames[r]}</span><span>${rateNumber(baseIncome[r])}</span><b>+${rateNumber(income[r])}</b></div>`).join("")}
    </div>
    <div class="harvest"><strong>Урожай +${rateNumber(income.food)} · Порча −${loss}</strong><span>${tip}</span></div>
    <p>Норма — 1 еда на ${TEST_BALANCE.residentsPerFood} жителей. До сбора портится 5% запаса, потери округляются вниз. Еда нужна и для роста поместья.</p>
    <p>${s.level === UNLOCK.farm ? "На этом уровне доход защищён. " : ""}С ${UNLOCK.farm + 1}-го уровня нехватка еды снижает доход максимум на ${TEST_BALANCE.shortagePenalty}%. Жители, урожай и золото за клик сохраняются.</p>
  </section>`;
}

export function resourcePanel(
  s: State,
  id: keyof typeof resourceNames,
  demoFood = false,
) {
  const info = stats(s);
  const { income, population, villages, timber, supply } = info;
  if (id === "food" && s.level >= UNLOCK.farm)
    return foodPanel(s, info, demoFood) + breakdown(info, id);
  const hints = {
    gold: `Нажатие на поместье или подключённую деревню приносит ${tapGold(s)} золота. Каждый уровень поместья добавляет ${TEST_BALANCE.tapGoldPerLevel} золота за нажатие. Бонус «Поясного кошеля» прибавляется отдельно.`,
    wood: `Базовая выработка поместья — ${TEST_BALANCE.baseWood} древесины за 9 секунд. Лесопилки добавляют от ${number(2 * productivity(s.level).timber)} за каждую соседнюю клетку с лесом. Чем гуще лес, тем больше древесины. Сейчас таких клеток — ${timber.size}.`,
    food: `С уровня ${UNLOCK.farm} можно строить фермы. Пшеница растёт на свободных лугах вокруг фермы в квадрате 3×3. Большой запас еды даёт до +${TEST_BALANCE.surplusBonus}% к доходу золота и древесины. До уровня ${UNLOCK.farm + 1} нехватка еды на доход не влияет.`,
    population: `В поместье живут ${number(info.manorPopulation)} человек. Подключено деревень — ${villages}. В них живут ${number(info.villagePopulation)} человек. Каждый подключённый дом добавляет ещё 8. Золото приносят сами постройки. Число жителей определяет норму запаса еды. Сейчас норма — ${number(supply.normal)}, для бонуса +${TEST_BALANCE.surplusBonus}% нужно ${number(supply.abundant)}. Бонус действует с ${UNLOCK.farm}-го уровня. Жители не расходуют запасы и остаются в долине при нехватке еды.`,
  };
  return `<div class="resource-heading">${resourceImage(id)}<div><div class="eyebrow">${resourceNames[id]}</div><h2>${number(id === "population" ? population : s.resources[id])}</h2></div></div>
    ${id === "population" ? "" : `<div class="production"><strong>+${rateNumber(income[id])} за 9 секунд</strong> ${id !== "gold" ? `Запас до ${number(capacity(s, id))}` : ""}</div>`}
    ${breakdown(info, id)}<p>${hints[id]}</p>${stockLink(s)}
    ${id === "gold" && !s.powerTrial ? `<button class="secondary supply-link" data-open-gems>${resourceImage("gems")}${s.gems.exchanged ? "Казна королевства" : "Обменять золото на гемы"} ${icon("arrow")}</button>` : ""}
    ${id === "gold" && s.level >= EXPEDITION_LEVEL ? `<button class="secondary" id="scouts-menu">${icon("compass")}Разведчики · ${s.expedition ? "Лимит " + number(s.expedition.budget) : "Настроить"}</button>` : ""}
    ${s.level >= UNLOCK.farm ? `<button class="secondary supply-link" data-granary>${resourceImage("food")}Запас ${number(supply.stock)} / ${number(supply.normal)} · Доход ${percentLabel(supply.percent)}${icon("arrow")}</button>` : ""}`;
}

export function specialtyPanel(s: State, selected: Tile) {
  const village = townCentre(s, selected);
  return `<div class="eyebrow">ДЕРЕВНЯ · УР. ${village.rank ?? 1}</div><h2>Занятие жителей</h2>
 <p>${village.specialty ? "Смена занятия стоит 500 золота." : "Первый выбор бесплатный."} Помощь соседям работает в пределах двух клеток от края деревни, в том числе по диагонали. Две деревни не удваивают один бонус.</p>
 <div class="specialties">${(Object.keys(SPECIALTIES) as Specialty[])
   .map((id) => {
     const role = SPECIALTIES[id],
       offer = specialtyOffer(s, village, id)!;
     return `<button data-specialty="${id}" ${offer.error ? "disabled" : ""} aria-pressed="${village.specialty === id}">
     ${resourceImage(id)}<span><strong>${role.name}</strong><small>${role.detail}</small></span><b>${offer.error ?? (offer.cost.gold ? amount(offer.cost, s) : "Выбрать")}</b>
     ${village.specialty !== id ? incomeChange(offer.change) || '<small class="no-benefit">Сейчас доход не изменится</small>' : ""}
   </button>`;
   })
   .join("")}</div>`;
}

export function workshopPanel(s: State, t: Tile) {
  const o = workshopOffer(s, t);
  if (!o || !t.building) return "<p>Все улучшения уже куплены.</p>";
  return `<div class="eyebrow">ПРОИЗВОДСТВО · ${o.next - 1} → ${o.next}</div><h2>${BUILDINGS[t.building].name}</h2>
 <p>Каждый уровень добавляет половину базовой выработки. За общий участок отвечает одна постройка с лучшим результатом.</p>
 <div class="clear-yield"><span>Прибавка за 9 с <b>${resourceImage(o.resource)} +${rateNumber(o.gain)}</b></span>
 <span>Стоимость <b>${amount(o.cost, s)}</b></span></div>
 ${!o.gain ? '<p class="short">Сейчас прибавки не будет. Проверьте соседние участки.</p>' : ""}
 ${o.error ? `<p class="short">${o.error}</p>` : ""}
 <div class="clear-buttons"><button id="workshop-cancel" class="secondary">Отмена</button><button id="workshop-confirm" class="primary" ${o.error ? "disabled" : ""}>Улучшить</button></div>`;
}

function breakdown(info: Info, id: keyof Resources | "population") {
  const lines: Array<[string, number]> = [];
  if (id === "population") {
    const villagePeople = info.villagePopulation;
    lines.push(
      ["Поместье", info.manorPopulation],
      ["Деревни", villagePeople],
      ["Дома", info.population - info.manorPopulation - villagePeople],
    );
  } else {
    const labels: Record<keyof Info["sources"], string> = {
      manor: "Поместье",
      villages: "Деревни",
      houses: "Дома",
      woodland: "Все открытые леса",
      mines: "Шахты",
      fields: "Пшеничные поля",
      fertile: "Плодородная почва",
      forests: "Лесопилки",
      chapel: "Часовни",
      orchard: "Яблоневые сады",
      windmill: "Мельницы",
      upgrades: "Улучшения производств",
      specialties: "Занятия жителей",
      ledger: "Книга сборщика",
    };
    for (const k of Object.keys(labels) as Array<keyof typeof labels>)
      lines.push([labels[k], info.sources[k][id]]);
    if (id !== "food")
      lines.push([
        "Запас еды · " + percentLabel(info.supply.percent),
        info.income[id] - info.baseIncome[id],
      ]);
  }
  const total = id === "population" ? info.population : info.income[id];
  const rows = lines.filter(([, v]) => v !== 0);
  return rows.length
    ? `<section class="income-lines"><div class="eyebrow">${id === "population" ? "Расселение" : "Источники за 9 секунд"}</div>${rows.map(([name, qty]) => `<div><span>${name}</span><b>${qty < 0 ? "−" : "+"}${rateNumber(Math.abs(qty))}</b></div>`).join("")}<div><strong>Всего</strong><strong>${rateNumber(total)}</strong></div></section>`
    : "";
}

export function expeditionPanel(s: State, selected: Tile) {
  const active = s.expedition,
    target =
      active?.target !== undefined ? tileById(s, active.target) : undefined;
  const aim = selected.revealed ? undefined : selected;
  const next = nextPlot(s, aim);
  const price = next && exploration(s, next).cost.gold;
  const max = Math.floor(s.resources.gold);
  return `<div class="eyebrow">РАЗВЕДКА ЗА ГРАНИЦЕЙ</div>
 <h2>Разведчики</h2>
 ${active ? `<div class="current-order">Действующий приказ · ${target ? `клетка ${target.x} / ${target.y}` : "ближние земли"}<br>Осталось до лимита <strong>${number(active.budget)} золота</strong><button class="secondary" id="scouts-stop">Отозвать разведчиков</button></div>` : ""}
 <p>Пока вы в отъезде, отряд делает одно нажатие за ${SCOUT_SECONDS} секунд в течение первого часа. Учитываются ваша сила и скидки. Золото тратится из казны по мере работы.</p>
 <p>Лимит действует до исчерпания или достижения цели. Остаток переходит на следующий выход из игры. Новое поручение заменит предыдущее.</p>
 ${
   !next
     ? "<p>Все клетки исследованы.</p>"
     : `
 <div class="scout-order"><strong>${aim ? "К цели · " + aim.x + " / " + aim.y : "Освоить ближние земли"}</strong>
 <p>${aim ? "Отряд пойдёт к выбранной клетке от ближайшей границы." : "Чтобы указать цель, выберите на карте закрытую клетку и снова зайдите сюда."} Первое нажатие стоит ${number(price!)} золота.</p>
 <form id="commission"><label for="scout-budget">Лимит золота · в казне ${number(max)}</label>
 <input id="scout-budget" type="number" step="1" inputmode="numeric" min="1" max="${max}" value="${Math.min(max, active?.budget ?? Math.max(500, price!))}" required />
 <div id="order-error" role="alert"></div>
 <button type="submit" class="primary" ${max < price! ? "disabled" : ""}>${max < price! ? "Мало золота" : active ? "Заменить приказ" : "Отправить при выходе"}</button></form></div>`
 }`;
}

export function expeditionReport(o: ReturnType<typeof runExpedition>) {
  if (!o.status && !o.steps) return "";
  return `<div class="current-order"><strong>Разведка · открыто клеток ${o.cells}</strong>
 <p>Нажатий — ${o.steps}. Расход — ${number(o.spent)} золота.${o.reward ? " Награда за поселения — " + number(o.reward) + " золота." : ""} ${o.status || "Остаток лимита — " + number(o.left) + " золота."}</p></div>`;
}
