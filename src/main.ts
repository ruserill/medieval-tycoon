import Phaser from "phaser";
import "./style.css";
import { ValleyScene } from "./scene";
import {
  activeQuest,
  advance,
  BUILDINGS,
  build,
  buildError,
  canAfford,
  canReveal,
  capacity,
  claimQuest,
  COSTS,
  getTile,
  isConnected,
  LEVEL_NAMES,
  newGame,
  restore,
  reveal,
  revealCost,
  SAVE_KEY,
  stats,
  upgrade,
  upgradeCost,
  upgradeError,
  type Buildable,
  type Resources,
  type State,
  type Tile,
} from "./game";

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
function icon(name: string, cls = "") {
  return `<svg class="icon ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] ?? paths.leaf}</svg>`;
}
const $ = <T extends HTMLElement = HTMLElement>(selector: string) =>
  document.querySelector<T>(selector)!;
const number = (n: number) => Math.floor(n).toLocaleString("ru-RU");
const amount = (cost: Resources) =>
  Object.entries(cost)
    .filter(([, n]) => n > 0)
    .map(
      ([r, n]) =>
        `<span class="cost ${state.resources[r as keyof Resources] < n ? "short" : ""}">${icon(r === "gold" ? "coin" : r === "food" ? "wheat" : "wood")}${number(n)}</span>`,
    )
    .join("");

let raw: string | null = null,
  storageAvailable = true;
try {
  raw = localStorage.getItem(SAVE_KEY);
} catch {
  storageAvailable = false;
}
const restored = restore(raw);
let state: State = restored.state;
let selected = getTile(state, 0, 0)!;
let tool: "inspect" | Buildable = "inspect";
let lastTick = Date.now();
let lastSave = 0;
let toastTimer: ReturnType<typeof setTimeout>;
let action: (() => void) | null = null;

$("#app").innerHTML = `
  <header class="topbar">
    <a class="brand" href="#" aria-label="Тихая долина, в центр карты"><span class="crest">${icon("crown")}</span><span>Тихая долина<small>ИСТОРИЯ ВАШЕГО КОРОЛЕВСТВА</small></span></a>
    <div class="resources" aria-label="Ресурсы королевства">
      <div class="resource gold"><span class="resource-symbol">${icon("coin")}</span><div><strong id="gold">360</strong><small id="gold-rate">Монеты</small></div></div>
      <div class="resource wood"><span class="resource-symbol">${icon("wood")}</span><div><strong id="wood">95</strong><small id="wood-rate">Древесина</small></div></div>
      <div class="resource food"><span class="resource-symbol">${icon("wheat")}</span><div><strong id="food">45</strong><small id="food-rate">Продовольствие</small></div></div>
      <div class="resource population"><span class="resource-symbol">${icon("people")}</span><div><strong id="population">8</strong><small>Жителей</small></div></div>
    </div>
    <div class="header-actions"><button id="help" class="icon-button" aria-label="Как играть">${icon("help")}</button><button id="settings" class="icon-button" aria-label="Настройки и сохранение">${icon("settings")}</button></div>
  </header>
  <main class="game-layout">
    <aside class="journal">
      <div class="eyebrow">ГЛАВА I · НОВОЕ НАЧАЛО</div>
      <h1>Здесь расцветёт<br>ваше королевство.</h1>
      <p class="intro">Одна дорога. Несколько домов.<br>И целая долина возможностей.</p>
      <section class="quest-card" aria-label="Текущее задание">
        <div class="section-label">${icon("book")} Летопись долины <span id="quest-count">1 / 6</span></div>
        <div id="quest-content"></div>
      </section>
      <div class="kingdom-card"><span class="level-medallion">${icon("crown")}</span><div><strong id="level-name">Маленькое поместье</strong><span id="level-caption">Уровень 1 · Всё только начинается</span></div><div class="level-dots" id="level-dots"></div></div>
      <p class="quiet-note">${icon("leaf")} Большие истории растут<br>из маленьких начинаний.</p>
    </aside>
    <section class="world" aria-label="Карта Тихой долины">
      <div class="world-caption"><span class="status-dot"></span> ТИХАЯ ДОЛИНА <span class="season">${icon("sun")} Начало весны</span></div>
      <div id="game" tabindex="0" role="application" aria-label="Карта. Перетаскивайте для перемещения. Стрелки выбирают клетку, Enter выполняет действие."></div>
      <div class="map-instructions">Перетаскивайте карту <span>·</span> Нажмите на клетку с ценой, чтобы её открыть</div>
      <div class="map-controls"><button id="zoom-out" class="icon-button" aria-label="Отдалить карту">${icon("minus")}</button><span id="zoom">115%</span><button id="zoom-in" class="icon-button" aria-label="Приблизить карту">${icon("plus")}</button><i></i><button id="center" class="icon-button" aria-label="Вернуться к поместью">${icon("focus")}</button></div>
    </section>
    <aside class="inspector" aria-label="Выбранная клетка">
      <button id="collapse-inspector" aria-label="Свернуть описание клетки">${icon("minus")}</button>
      <div class="section-label">ВАШИ ВЛАДЕНИЯ <span id="coordinates">0 : 0</span></div>
      <div class="tile-art"><div class="art-halo"></div><img id="tile-image" alt=""/><span id="tile-tag">Сердце долины</span></div>
      <div class="inspector-body"><div class="eyebrow" id="tile-kicker">УРОВЕНЬ 1</div><h2 id="tile-title">Ваше поместье</h2><p id="tile-description"></p><div id="tile-detail"></div><div id="tile-action"></div></div>
      <div class="inspector-foot">${icon("leaf")} У каждого места — своя история</div>
    </aside>
  </main>
  <footer class="bottom-bar">
    <div class="build-label"><span class="eyebrow">ОБУСТРОЙТЕ ДОЛИНУ</span><strong>С чего начнём?</strong></div>
    <nav class="tools" aria-label="Инструменты строительства">
      ${(
        [
          ["inspect", "compass", "Исследовать", "Новые земли"],
          ["road", "road", "Дорога", "8 монет · 2 дерева"],
          ["farm", "farm", "Ферма", "65 монет · 15 дерева"],
          ["lumber", "axe", "Лесопилка", "80 монет · 25 дерева"],
          ["house", "house", "Дом", "50 монет · 20 дерева"],
        ] as const
      )
        .map(
          ([id, i, title, caption]) =>
            `<button class="tool ${id === "inspect" ? "active" : ""}" data-tool="${id}" aria-pressed="${id === "inspect"}">${icon(i)}<span><strong>${title}</strong><small>${caption}</small></span></button>`,
        )
        .join("")}
    </nav>
    <div class="save-status" id="save-status">${icon("check")} Прогресс сохранён<small>В вашем браузере</small></div>
  </footer>
  <div id="toast" role="status" aria-live="polite"></div>
  <dialog id="modal"><button id="modal-close" class="icon-button" aria-label="Закрыть">${icon("close")}</button><div id="modal-body"></div></dialog>
`;

const scene = new ValleyScene(
  () => state,
  (t, tapped) => {
    selected = t;
    if (tapped && canReveal(state, t)) {
      explore(t);
      return;
    }
    $(".inspector").classList.remove("collapsed");
    renderInspector();
    if (game?.isBooted) renderArt();
  },
);
const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: "game",
  backgroundColor: "#e8eddf",
  antialias: true,
  scale: { mode: Phaser.Scale.RESIZE, width: "100%", height: "100%" },
  scene,
  render: { antialias: true, roundPixels: false },
  fps: { target: 30, forceSetTimeOut: false },
  audio: { noAudio: true },
  input: { activePointers: 2 },
});
scene.zoomChanged = (n) => {
  $("#zoom").textContent = `${Math.round(n * 100)}%`;
};

function toast(message: string) {
  $("#toast").textContent = message;
  $("#toast").classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $("#toast").classList.remove("visible"), 4500);
}
function save() {
  state.lastSaved = Date.now();
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
    storageAvailable = true;
    $("#save-status").innerHTML =
      `${icon("check")} Прогресс сохранён<small>В вашем браузере</small>`;
  } catch {
    if (storageAvailable)
      toast(
        "Браузер не смог сохранить игру. Скачайте сохранение в настройках.",
      );
    storageAvailable = false;
    $("#save-status").innerHTML =
      `${icon("help")} Не удалось сохранить<small>Скачайте копию в настройках</small>`;
  }
  lastSave = Date.now();
}
function tick() {
  const now = Date.now();
  advance(state, (now - lastTick) / 1000);
  lastTick = now;
}
function changed(message: string) {
  save();
  scene.redraw();
  scene.burst(selected);
  renderQuest();
  render();
  renderArt();
  toast(message);
}
function perform(operation: () => string | null, message: string) {
  tick();
  const error = operation();
  if (error) {
    toast(error);
    render();
    renderArt();
  } else changed(message);
}

function explore(t: Tile) {
  perform(
    () => reveal(state, t),
    t.building === "village"
      ? "Найдена деревня! Соедините её дорогой с поместьем."
      : "Ещё один уголок долины стал вашим.",
  );
}

function renderQuest() {
  const q = activeQuest(state);
  $("#quest-count").textContent =
    `${Math.min(state.claimed.length + 1, 6)} / 6`;
  if (!q) {
    $("#quest-content").innerHTML =
      `<span class="quest-symbol">${icon("flag")}</span><h2>Начало положено!</h2><p>Долина оживает благодаря вам. Открывайте новые земли, приглашайте жителей и вырастите настоящий замок.</p><div class="completed">${icon("check")} Первая глава завершена</div>`;
    return;
  }
  const progress = Math.min(q.progress(state), q.goal);
  const ready = progress >= q.goal;
  $("#quest-content").innerHTML =
    `<span class="quest-symbol">${icon(ready ? "check" : "flag")}</span><h2>${q.title}</h2><p>${q.description}</p><div class="progress-label"><span>${ready ? "Пора получить награду" : "Ваш прогресс"}</span><strong>${progress} / ${q.goal}</strong></div><div class="progress-track"><i style="width:${(progress / q.goal) * 100}%"></i></div><div class="reward-row"><span>НАГРАДА</span><div>${amount(q.reward)}</div></div>${ready ? `<button id="claim" class="primary">Забрать награду ${icon("arrow")}</button>` : ""}`;
  $("#claim")?.addEventListener("click", () => {
    tick();
    if (claimQuest(state))
      changed("Новая страница вашей истории. Награда получена!");
  });
}
function render() {
  const { income, population } = stats(state);
  for (const r of ["gold", "wood", "food"] as const) {
    $(`#${r}`).textContent = number(state.resources[r]);
    $(`#${r}-rate`).textContent =
      state.resources[r] >= capacity(state)
        ? "Склад заполнен"
        : `+${Math.round(income[r] * 60)} / мин`;
  }
  $("#population").textContent = number(population);
  $("#level-name").textContent = LEVEL_NAMES[state.level - 1];
  $("#level-caption").textContent =
    `Уровень ${state.level} · ${state.level === 1 ? "Всё только начинается" : "Долина становится краше"}`;
  $("#level-dots").innerHTML = [1, 2, 3, 4]
    .map((n) => `<i class="${n <= state.level ? "filled" : ""}"></i>`)
    .join("");
  renderInspector();
}

let lastActionMarkup = "";
function renderInspector() {
  const t = selected;
  $("#coordinates").textContent = `${t.x} : ${t.y}`;
  let title = "",
    description = "",
    kicker = "",
    tag = "",
    detail = "",
    label = "",
    cost: Resources | undefined,
    error: string | null = null;
  action = null;
  if (!t.revealed) {
    title = "За краем известного";
    description =
      "Что скрывается в тумане? Отправьте разведчиков: здесь могут быть леса, плодородные земли или забытая деревня.";
    kicker = "НЕИЗВЕДАННАЯ ЗЕМЛЯ";
    tag = "Новая история";
    cost = revealCost(t);
    label = "Исследовать";
    error = !canReveal(state, t)
      ? "Выберите клетку рядом с открытой землёй."
      : !canAfford(state, cost)
        ? "Подождите, пока накопятся монеты."
        : null;
    action = () => explore(t);
  } else if (t.building) {
    title =
      t.building === "manor"
        ? LEVEL_NAMES[state.level - 1]
        : BUILDINGS[t.building].name;
    description = BUILDINGS[t.building].description;
    const connected = isConnected(state, t);
    kicker =
      t.building === "manor" ? `УРОВЕНЬ ${state.level} ИЗ 4` : "ПОСТРОЙКА";
    tag = connected ? "Здесь кипит жизнь" : "Ждёт вашу дорогу";
    detail = `<div class="connection ${connected ? "connected" : ""}">${icon(connected ? "check" : "road")}${connected ? "Связано с поместьем" : "Нет дороги к поместью"}</div>`;
    if (t.building === "manor") {
      tag = "Сердце долины";
      detail = `<div class="manor-benefit">${icon("crown")} Больше жителей, дохода<br>и места для запасов</div>`;
      if (state.level < 4) {
        cost = upgradeCost(state);
        label = `Улучшить до ${["", "усадьбы", "крепости", "замка"][state.level]}`;
        error = upgradeError(state);
        action = () =>
          perform(() => upgrade(state), "Ваше владение стало ещё прекраснее!");
        detail += `<div class="requirements"><span>${stats(state).villages >= state.level ? "✓" : "○"} Деревни: ${stats(state).villages} / ${state.level}</span><span>${state.tiles.some((n) => n.building === "farm" && isConnected(state, n)) ? "✓" : "○"} Работающая ферма</span></div>`;
      } else
        detail +=
          '<p class="hint">Замок построен! Развивайте деревни и обустраивайте оставшуюся долину.</p>';
    } else if (!connected)
      detail +=
        '<p class="hint">Дороги соединяются по сторонам клеток. Постройте непрерывный путь от поместья до соседней клетки.</p>';
  } else if (t.terrain === "water") {
    title = "Тихая река";
    kicker = "ПРИРОДА";
    tag = "Отражение неба";
    description =
      "Вода неспешно течёт через долину. Её берега — прекрасное место для будущих деревень. Строительство на воде пока недоступно.";
  } else {
    title = t.terrain === "forest" ? "Старый лес" : "Солнечный луг";
    kicker = "СВОБОДНАЯ ЗЕМЛЯ";
    tag = t.terrain === "forest" ? "Богатство долины" : "Место для мечты";
    description =
      t.terrain === "forest"
        ? "Сосны и дубы хранят прохладу. Здесь можно построить лесопилку или провести дорогу."
        : "Мягкая трава, свежий воздух и простор. Здесь найдётся место для фермы, дома или новой дороги.";
    if (tool !== "inspect") {
      cost = COSTS[tool];
      label = `Построить: ${BUILDINGS[tool].name.toLowerCase()}`;
      error = buildError(state, t, tool);
      const building = tool;
      action = () =>
        perform(
          () => build(state, t, building),
          building === "road"
            ? "Ещё один шаг навстречу соседям."
            : `${BUILDINGS[building].name}: строительство завершено!`,
        );
      if (!isConnected(state, t))
        detail =
          '<p class="hint">После постройки проведите дорогу: без неё производство не работает.</p>';
    } else detail = '<p class="hint">Выберите постройку на панели внизу.</p>';
  }
  $("#tile-title").textContent = title;
  $("#tile-description").textContent = description;
  $("#tile-kicker").textContent = kicker;
  $("#tile-tag").textContent = tag;
  $("#tile-detail").innerHTML = detail;
  const existingAction = $("#tile-action");
  const markup = action
    ? `<div class="build-cost"><span>ПОТРЕБУЕТСЯ</span><div>${amount(cost!)}</div></div><button id="do-action" class="primary" ${error ? "disabled" : ""}>${label}${icon("arrow")}</button>${error ? `<p class="action-hint">${error}</p>` : ""}`
    : "";
  // Keep the focused action button alive while the one-second resource display updates.
  if (lastActionMarkup !== markup) {
    lastActionMarkup = markup;
    const focused = document.activeElement?.id === "do-action";
    existingAction.innerHTML = markup;
    $("#do-action")?.addEventListener("click", () => action?.());
    if (focused) $("#do-action")?.focus();
  }
}
function renderArt() {
  const t = selected;
  const texture = !t.revealed
    ? "fog"
    : t.building === "manor"
      ? `manor${state.level}`
      : t.building && t.building !== "road"
        ? t.building
        : t.terrain === "forest"
          ? "forest"
          : t.terrain === "water"
            ? "water"
            : "grass0";
  if (!game.textures.exists(texture)) return;
  const source = game.textures
    .get(texture)
    .getSourceImage() as HTMLCanvasElement;
  $("#tile-image").setAttribute("src", source.toDataURL());
  $("#tile-image").classList.toggle(
    "terrain-art",
    ["fog", "water", "grass0"].includes(texture),
  );
}

function modal(content: string) {
  $("#modal-body").innerHTML = content;
  $("#modal-close").focus();
  $("#modal").classList.remove("wide");
  ($("#modal") as HTMLDialogElement).showModal();
}
$("#modal-close").addEventListener("click", () =>
  ($("#modal") as HTMLDialogElement).close(),
);
$("#modal").addEventListener("click", (e) => {
  if (e.target === $("#modal")) ($("#modal") as HTMLDialogElement).close();
});
$("#help").addEventListener("click", () =>
  modal(
    `<span class="dialog-emblem">${icon("leaf")}</span><div class="eyebrow">ДОБРО ПОЖАЛОВАТЬ</div><h2>У больших историй<br>маленькое начало.</h2><p>Восстановите уютное королевство в своём темпе. Здесь нет войн и спешки.</p><ol><li><strong>Открывайте землю.</strong> Нажмите на золотистую клетку у границы владений. Она сразу откроется за указанное количество монет.</li><li><strong>Соединяйте дорогами.</strong> Выберите «Дорога», затем свободную клетку и подтвердите постройку. Путь должен идти от поместья к соседней с деревней клетке.</li><li><strong>Создавайте достаток.</strong> Фермы строятся на лугах, лесопилки — в лесу. Для работы им нужна соседняя подключённая дорога.</li><li><strong>Развивайтесь.</strong> Получайте награды летописи и улучшайте поместье. Дома и деревни увеличивают население.</li></ol><p class="hint">Перетаскивание — движение карты, колесо или два пальца — масштаб. С клавиатуры: стрелки выбирают клетку, Enter выполняет действие. Доход сохраняется на 100% до 8 часов отсутствия, в пределах склада. Сохранение — в этом браузере.</p>`,
  ),
);
$("#settings").addEventListener("click", () => {
  modal(
    `<div class="eyebrow">ВАША ИСТОРИЯ</div><h2>Сохранение и настройки</h2><p>Игра сохраняется каждые 5 секунд и после строительства. Прогресс хранится только в этом браузере. Текущий склад: ${number(capacity(state))} каждого ресурса.</p><button id="export" class="primary">Скачать сохранение ${icon("arrow")}</button><p class="hint">Копия сохранения пригодится при очистке данных браузера. Импорт доступен ниже.</p><label class="import-label">Загрузить сохранение<input id="import" type="file" accept=".json,application/json" /></label><hr><button id="reset" class="danger-button">Начать новую историю</button><p class="hint">Потребуется подтверждение. Текущий прогресс будет заменён.</p>`,
  );
  $("#export").addEventListener("click", () => {
    tick();
    save();
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(state, null, 2)], { type: "application/json" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "quiet-valley-save.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  $("#import").addEventListener("change", async (e) => {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (!file) return;
    if (file.size > 200_000) {
      toast("Файл слишком большой для сохранения этой игры.");
      return;
    }
    try {
      const imported = await file.text();
      const result = restore(imported);
      if (!imported.trim() || result.invalid) {
        toast("Не удалось прочитать сохранение. Ваш прогресс не изменён.");
        return;
      }
      if (!confirm("Заменить текущую долину загруженным сохранением?")) return;
      state = result.state;
      lastTick = Date.now();
      selected = getTile(state, 0, 0)!;
      scene.select(selected);
      changed("Ваша история восстановлена.");
      ($("#modal") as HTMLDialogElement).close();
    } catch {
      toast("Не удалось открыть файл сохранения.");
    }
  });
  $("#reset").addEventListener("click", () => {
    if (
      !confirm(
        "Начать заново? Текущее королевство будет потеряно. Сначала можно скачать сохранение.",
      )
    )
      return;
    state = newGame();
    lastTick = Date.now();
    selected = getTile(state, 0, 0)!;
    scene.select(selected);
    scene.center();
    changed("Новая долина ждёт вашу историю.");
    ($("#modal") as HTMLDialogElement).close();
  });
});
document.querySelectorAll<HTMLButtonElement>("[data-tool]").forEach((button) =>
  button.addEventListener("click", () => {
    tool = button.dataset.tool as typeof tool;
    document.querySelectorAll<HTMLButtonElement>("[data-tool]").forEach((b) => {
      b.classList.toggle("active", b === button);
      b.setAttribute("aria-pressed", String(b === button));
    });
    $(".inspector").classList.remove("collapsed");
    renderInspector();
    if (tool !== "inspect" && (selected.building || !selected.revealed))
      toast(
        tool === "lumber"
          ? "Выберите свободную клетку леса на карте."
          : "Выберите свободную клетку на карте.",
      );
  }),
);
$("#zoom-in").addEventListener("click", () => scene.zoomBy(1.15));
$("#zoom-out").addEventListener("click", () => scene.zoomBy(1 / 1.15));
$("#center").addEventListener("click", () => scene.center());
$(".brand").addEventListener("click", (e) => {
  e.preventDefault();
  scene.center();
  scene.select(getTile(state, 0, 0)!);
});
$("#collapse-inspector").addEventListener("click", () =>
  $(".inspector").classList.toggle("collapsed"),
);
$("#game").addEventListener("keydown", (e) => {
  const offsets: Record<string, [number, number]> = {
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
  };
  if (e.key === "Enter") {
    e.preventDefault();
    action?.();
    return;
  }
  const delta = offsets[e.key];
  if (delta) {
    e.preventDefault();
    const t = getTile(state, selected.x + delta[0], selected.y + delta[1]);
    if (t) scene.select(t);
  }
});

renderQuest();
render();
save();
if (restored.invalid)
  toast("Сохранение повреждено или несовместимо. Начата новая история.");
else if (!storageAvailable)
  toast("Сохранение недоступно. Скачивайте копию прогресса через настройки.");
else if (restored.seconds >= 60)
  modal(
    `<span class="dialog-emblem">${icon("sun")}</span><div class="eyebrow">С ВОЗВРАЩЕНИЕМ</div><h2>Долина ждала вас.</h2><p>Пока вас не было, жители продолжали трудиться. Доход за ${Math.floor(restored.seconds / 60)} мин. отсутствия:</p><div class="offline-reward">${amount(restored.offline)}</div><p class="hint">100% дохода до 8 часов. Запасы ограничены вместимостью склада.</p>`,
  );
setInterval(() => {
  if (document.hidden) return;
  tick();
  render();
  if (Date.now() - lastSave >= 5000) save();
}, 1000);
document.addEventListener("visibilitychange", () => {
  tick();
  save();
  if (!document.hidden) render();
});
window.addEventListener("pagehide", () => {
  tick();
  save();
});
