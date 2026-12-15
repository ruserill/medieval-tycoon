import {
  type Resources,
  type State,
  type Tile,
  type Buildable,
  type Improvement,
  BUILDINGS,
  levelGoal,
  goalMet,
  stats,
  getTile,
  capacity,
  coins,
  COSTS,
  fieldsForStock,
  LEVEL_NAMES,
  IMPROVEMENTS,
  improvementError,
  upgradeCost,
  canAfford,
  UNLOCK,
  TEST_BALANCE,
  tapGold,
  productionPreview,
  canReplaceWithRoad,
  routeLink,
  key,
  strength,
  distance,
  scoutedTiles,
  exploration,
  revealError,
  buildError,
  isConnected,
  villageNeed,
  villageCost,
  villageError,
} from "./game";
import { endpointError, planRoad } from "./roads";

const paths: Record<string, string> = {
  crown: '<path d="m3 8 4 3 5-7 5 7 4-3-2 12H5L3 8Z"/><path d="M6 17h12"/>',
  coin: '<circle cx="12" cy="12" r="8"/><path d="M14 8h-3a2 2 0 0 0 0 4h2a2 2 0 0 1 0 4h-3m2-10v12"/>',
  wood: '<path d="m4 15 11-9 5 5-11 9Z"/><ellipse cx="6.5" cy="17.5" rx="3" ry="3"/><path d="m9 13 9-7M6 17h1"/>',
  wheat:
    '<path d="M12 21V4m0 5C7 9 5 6 6 3c4 0 6 2 6 6Zm0 6c-5 0-7-3-6-6 4 0 6 2 6 6Zm0-3c5 0 7-3 6-6-4 0-6 2-6 6Zm0 6c5 0 7-3 6-6-4 0-6 2-6 6Z"/>',
  people:
    '<circle cx="9" cy="8" r="3"/><path d="M3 20v-3a6 6 0 0 1 12 0v3m2-15a3 3 0 0 1 0 6m1 3a5 5 0 0 1 3 5"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="m16 8-2 6-6 2 2-6 6-2Z"/>',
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
export const number = (n: number) => Math.floor(n).toLocaleString("ru-RU");
export const resourceNames = {
  gold: "Золото",
  wood: "Древесина",
  food: "Еда",
  population: "Жители",
};
export const resourceImage = (key: string) =>
  `<img class="resource-symbol" alt="" src="/icons/${key === "population" ? "people" : key}.svg" />`;
export const amount = (cost: Resources, state?: State) =>
  Object.entries(cost)
    .filter(([, n]) => n > 0)
    .map(
      ([r, n]) =>
        `<span class="cost ${state && state.resources[r as keyof Resources] < n ? "short" : ""}" aria-label="${resourceNames[r as keyof Resources]} ${number(n)}">${resourceImage(r)}${number(n)}</span>`,
    )
    .join("");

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

export function journal(s: State, info: Info) {
  const goal = levelGoal(s, info);
  if (!goal)
    return `<span class="quest-symbol">${icon("crown")}</span><h2>Королевство расцвело</h2><p>Замок построен. В ваших владениях уже ${s.explored} клеток и ${number(info.population)} жителей.</p><div class="completed">${icon("check")} Первая глава завершена</div>`;
  const ready = goalMet(goal);
  const cost = upgradeCost(s);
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
    cost.food > s.resources.food && needFields > info.fields.size
      ? `<p class="field-warning">Для ${cost.food} еды нужно полей — ${needFields}. Сейчас — ${info.fields.size}. Постройте ферму у свободных лугов.</p>`
      : "";
  return `<span class="quest-symbol">${icon(ready ? "check" : "flag")}</span>
    <h2>${title}</h2><p>${description}</p>
    ${meter(goal.label, goal.current, goal.target, "goal-progress")}
    ${alt && !guide ? meter("или " + alt.label, alt.current, alt.target) : ""}
    ${guide ? `<button id="guide" class="secondary">${icon(guide.road ? "road" : "compass")}${guide.road ? "Выбрать дорогу" : "Показать путь"}</button>` : ""}
    ${fieldWarning}
    ${goal.unlock ? `<div class="reward-row"><span>ОТКРОЕТСЯ</span><strong>${goal.unlock}</strong></div>` : ""}
    ${!ready && cost.gold ? `<div class="next-price">Уровень ${s.level + 1} <span>${amount(cost, s)}</span></div>` : ""}
    ${ready ? `<button class="primary" id="upgrade" ${canAfford(s, cost) ? "" : "disabled"}>Уровень ${s.level + 1} ${icon("arrow")}<span>${amount(cost) || "Бесплатно"}</span></button>` : ""}`;
}

export const terrainNames = {
  grass: "Солнечный луг",
  forest: "Старый лес",
  water: "Тихая река",
  hill: "Холм",
  vein: "Золотая жила",
};
const terrainHints = {
  grass: "Здесь можно посадить лес, проложить дорогу или поставить дом.",
  forest:
    "Поставьте лесопилку на соседнем лугу, чтобы добывать древесину без вырубки леса.",
  water:
    "Чтобы проложить мост, выберите «Дорога» и нажмите по очереди на оба берега.",
  hill: "С высоты видны окрестности. Здесь можно поставить дозорную башню.",
  vein: "Золото блестит между камнями. Здесь можно построить шахту.",
};

function productionPanel(s: State, t: Tile, b: "farm" | "lumber", info: Info) {
  const p = productionPreview(s, t, b, info);
  const cells: string[] = [];
  for (let dy = -1; dy <= 1; dy++)
    for (let dx = -1; dx <= 1; dx++) {
      const n = getTile(s, t.x + dx, t.y + dy);
      const center = dx === 0 && dy === 0;
      const validRoad =
        n?.building === "road" &&
        routeLink(t, n) &&
        info.roads.has(key(n.x, n.y));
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
    ? `${production >= 0 ? "+" : ""}${production} ${b === "farm" ? "еды" : "древесины"} / 9 с`
    : "Нужна дорога";
  const shared = p.sources.length - p.fresh.length;
  return `<div class="production-panel"><div class="neighbours" aria-hidden="true">${cells.join("")}</div><div>
    <strong>${output}</strong>
    <span>${b === "farm" ? "Полей" : "Лесных клеток"} — ${p.fresh.length}${shared ? " · общих " + shared : ""}</span>
    <small>${!p.connected ? "Нужна дорога по стороне" : !p.sources.length ? (b === "farm" ? "Нет свободных лугов" : "Рядом нет леса") : b === "lumber" && p.food < 0 ? "Урожай уменьшится на 1" : "Дорога подключена"}</small>
    </div></div>`;
}

export function tilePanel(
  s: State,
  t: Tile,
  tool: Tool,
  info: Info,
  start?: Tile,
) {
  const connected = isConnected(s, t, info.roads);
  let title = "",
    description = "",
    kicker = "",
    tag = "",
    detail = "";
  let label = "",
    error: string | null = null,
    cost: Resources | undefined;
  let action: "tap" | "build" | "reveal" | "replace" | undefined;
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
        "Нажмите на две точки в одном ряду. На открытой реке появится мост. Готовые участки бесплатны.",
      tag: "По прямой",
      kicker: start ? `ТОЧКА А · ${start.x} / ${start.y}` : "СТРОИТЕЛЬСТВО",
      detail: `<div class="build-cost"><span>ЗА УЧАСТОК</span>${amount(COSTS.road)}</div>`,
      actions,
    };
  }
  if (!t.revealed) {
    const { total, done, left, cost: price, remaining } = exploration(s, t);
    const scouted = scoutedTiles(s, info.roads).has(t);
    title = scouted
      ? t.building === "village"
        ? "Деревня"
        : terrainNames[t.terrain]
      : done
        ? "Разведка идёт"
        : "Земля в тумане";
    description =
      "Цена указана за одно нажатие. Сила разведчиков растёт вместе с поместьем.";
    kicker = `РАССТОЯНИЕ ${distance(t)} · СИЛА ${strength(s)}`;
    tag = scouted ? "Видно с башни" : "За краем владений";
    cost = price;
    detail =
      meter("Исследование", done, total, "tile-progress") +
      `<div class="remaining">Осталось нажатий — ${left} <span>Всего ${amount(coins(remaining))}</span></div>`;
    label = done ? "Продолжить" : "Исследовать";
    error = revealError(s, t);
    action = "reveal";
  } else if (t.building && tool === "road" && canReplaceWithRoad(t)) {
    title = BUILDINGS[t.building].name;
    tag = "Участок дороги";
    kicker = "ПЕРЕСТРОЙКА";
    description =
      "Здесь можно провести дорогу. Существующая постройка будет снесена без возврата ресурсов.";
    cost = COSTS.road;
    action = "replace";
    label = "Заменить дорогой";
    error = buildError(s, t, "road", true);
  } else if (t.building) {
    const b = t.building;
    const main = b === "manor";
    title = main ? LEVEL_NAMES[s.level - 1] : BUILDINGS[b].name;
    description = BUILDINGS[b].description;
    tag = main ? "Сердце долины" : "Здесь кипит жизнь";
    kicker = "ПОСТРОЙКА";
    if (main || b === "village")
      kicker = `УРОВЕНЬ ${main ? s.level : (t.rank ?? 1)} · РАССТОЯНИЕ ${distance(t)}`;
    if (b === "farm" || b === "lumber") {
      tag = connected ? "Работает" : "Нужна дорога";
      detail = productionPanel(s, t, b, info);
    } else if (!connected && !(b === "tower" && s.improvements.scouts)) {
      tag = "Ждёт вашу дорогу";
      detail = `<div class="connection">${icon("road")}Нет дороги к поместью</div>`;
    } else if (main || b === "village") {
      if (main) {
        detail = `<div class="manor-benefit">${icon("compass")}Сила исследования ${strength(s)}<br>Открыто земель — ${number(s.explored)}</div>`;
      } else {
        description =
          "Нажимайте на деревню, чтобы собирать золото и повысить её уровень.";
        detail = meter(
          "Развитие деревни",
          t.taps ?? 0,
          villageNeed(s, t),
          "village-progress",
        );
        const blocked = villageError(s, t);
        if ((t.taps ?? 0) >= villageNeed(s, t))
          detail += `<button id="village-upgrade" class="secondary" ${blocked ? "disabled" : ""}>Повысить уровень ${amount(villageCost(t), s)}</button>${blocked ? `<p class="hint">${blocked}</p>` : ""}`;
      }
      action = "tap";
      label = `Собрать золото <span>+${tapGold(s)}${resourceImage("gold")}</span>`;
    } else {
      detail = `<div class="connection connected">${icon("check")}${connected ? "Связано с поместьем" : "Обзор без дороги"}</div>`;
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
    if (info.fields.has(t)) {
      title = "Пшеничное поле";
      description =
        "Эта клетка даёт 1 еду за цикл. Если застроить её, урожай уменьшится.";
    }
    if (tool !== "inspect") {
      action = "build";
      label = tool === "forest" ? "Посадить лес" : "Построить";
      cost = COSTS[tool];
      error = buildError(s, t, tool);
      detail = `<strong class="planned">${BUILDINGS[tool].name}</strong>`;
      if (tool === "farm" || tool === "lumber") {
        title = BUILDINGS[tool].name;
        description = BUILDINGS[tool].description;
        kicker = "ПЛАН ПОСТРОЙКИ · 3×3";
        detail = t.terrain === "grass" ? productionPanel(s, t, tool, info) : "";
      } else if (
        !connected &&
        tool !== "forest" &&
        !(tool === "tower" && s.improvements.scouts)
      )
        detail += '<p class="hint">Для работы понадобится дорога.</p>';
    }
  }
  const actions = action
    ? `
    ${cost ? `<div class="build-cost"><span>${action === "reveal" ? "ЗА НАЖАТИЕ" : "ЦЕНА"}</span><div>${amount(cost, s)}</div></div>` : ""}
    <button id="do-action" class="primary" data-action="${action}" ${error ? "disabled" : ""}>${label}${action !== "tap" ? icon("arrow") : ""}</button>
    ${error ? `<p class="action-hint">${error}</p>` : ""}`
    : "";
  return { title, description, kicker, tag, detail, actions };
}

export const extraTools: Buildable[] = [
  "house",
  "tower",
  "mine",
  "farm",
  "lumber",
];
export function buildingsMenu(s: State, quick: boolean) {
  return `<div class="eyebrow">МАСТЕРСКАЯ</div><h2>Постройки</h2>
  ${s.level >= 4 ? `<label class="quick"><input id="quick" type="checkbox" ${quick ? "checked" : ""}/> Быстрая стройка одним нажатием по земле</label>` : ""}
  <div class="menu-list">${extraTools
    .map(
      (b) => `
    <button class="menu-row" data-build="${b}" ${s.level < UNLOCK[b] ? "disabled" : ""}>
      <img class="building-thumb" data-art="${b}" alt=""/><span><strong>${BUILDINGS[b].name}</strong><small>${BUILDINGS[b].description}</small></span>
      <span>${s.level < UNLOCK[b] ? "Ур. " + UNLOCK[b] : amount(COSTS[b], s)}</span>
    </button>`,
    )
    .join("")}</div>`;
}
export function improvementsMenu(s: State) {
  return `<div class="eyebrow">СОВЕТ МАСТЕРОВ</div><h2>Улучшения</h2>
    <div class="menu-list">${(Object.keys(IMPROVEMENTS) as Improvement[])
      .map((id) => {
        const row = IMPROVEMENTS[id],
          error = improvementError(s, id);
        return `<button class="menu-row" data-improve="${id}" ${error ? "disabled" : ""}>
        <span><strong>${row.name} · ${s.improvements[id]} / ${row.max}</strong><small>${row.detail}</small></span>
        <span>${s.level < row.level || s.improvements[id] === row.max ? error : amount(coins(row.price), s)}</span>
      </button>`;
      })
      .join("")}</div>`;
}
export function resourcePanel(s: State, id: keyof typeof resourceNames) {
  const { income, population, villages, fields, timber } = stats(s);
  const hints = {
    gold: `Нажмите на поместье или присоединённую деревню, чтобы получить ${tapGold(s)} золота. Доход дают поселения, шахты, дома и посаженные леса.`,
    wood: `Поместье даёт ${TEST_BALANCE.baseWood} древесины за 9 секунд. Лесопилки добавляют по ${TEST_BALANCE.woodPerForest} за каждую соседнюю клетку с лесом. Сейчас таких клеток — ${timber.size}.`,
    food: `Сейчас засеяно полей — ${fields.size}. Ферма засевает свободные луга вокруг себя в квадрате 3×3. До сбора теряется 5% запасов с округлением вниз.`,
    population: `Деревень у дороги — ${villages}. Каждая даёт 35 жителей, каждый подключённый дом — ещё 8.`,
  };
  return `<div class="resource-heading">${resourceImage(id)}<div><div class="eyebrow">${resourceNames[id]}</div><h2>${number(id === "population" ? population : s.resources[id])}</h2></div></div>
    ${id === "population" ? "" : `<div class="production"><strong>+${number(income[id])} за 9 секунд</strong> ${id !== "gold" ? `Запас до ${number(capacity(s, id))}` : ""}</div>`}
    <p>${hints[id]}</p>`;
}
