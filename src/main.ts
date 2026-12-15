import Phaser from "phaser";
import "./style.css";
import { ValleyScene } from "./scene";
import {
  advance,
  BUILDINGS,
  build,
  buildError,
  buyImprovement,
  canReveal,
  DISCOVERY_GOLD,
  getTile,
  isConnected,
  LEVEL_NAMES,
  MAP_SIZE,
  manorArt,
  newGame,
  RESOURCE_KEYS,
  reveal,
  stats,
  strength,
  tapGold,
  tapSettlement,
  TICK_SECONDS,
  UNLOCK,
  upgrade,
  upgradeVillage,
  VILLAGE_POPULATION,
  type Improvement,
  type Buildable,
  type State,
  type Tile,
} from "./game";
import { restore, SAVE_KEY, serialize } from "./save";
import {
  amount,
  buildingsMenu,
  extraTools,
  firstRoute,
  icon,
  improvementsMenu,
  journal,
  number,
  resourceImage,
  resourceNames,
  resourcePanel,
  tilePanel,
  type Tool,
} from "./ui";

const $ = <T extends HTMLElement = HTMLElement>(selector: string) =>
  document.querySelector<T>(selector)!;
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
let tool: Tool = "inspect";
let quick = false;
let lastTick = Date.now();
let lastSave = 0;
let hiddenSince = document.hidden ? lastTick : null;
let toastTimer: ReturnType<typeof setTimeout>;
let panel: "build" | "improve" | keyof typeof resourceNames | undefined;

$("#app").innerHTML = `
  <header class="topbar">
    <a class="brand" href="#" aria-label="Тихая долина, в центр карты"><span class="crest">${icon("crown")}</span><span>Тихая долина<small>ИСТОРИЯ ВАШЕГО КОРОЛЕВСТВА</small></span></a>
    <div class="resources" aria-label="Ресурсы королевства">
      ${Object.entries(resourceNames)
        .map(
          ([id, name]) =>
            `<button class="resource ${id}" data-resource="${id}" title="${name}">${resourceImage(id)}
        <span><strong id="${id}"></strong><small id="${id}-rate">${name}</small></span></button>`,
        )
        .join("")}
    </div>
    <div class="income-meter" role="progressbar" aria-label="До следующего дохода" aria-valuemin="0" aria-valuemax="9"><i></i></div>
    <div class="header-actions"><button id="help" class="icon-button" aria-label="Как играть">${icon("help")}</button><button id="settings" class="icon-button" aria-label="Настройки и сохранение">${icon("settings")}</button></div>
  </header>
  <main class="game-layout">
    <aside class="journal">
      <div class="eyebrow">ГЛАВА I · НОВОЕ НАЧАЛО</div>
      <h1>Здесь расцветёт<br>ваше королевство.</h1>
      <p class="intro">За туманом ждут соседи.<br>Соедините их дорогами.</p>
      <section class="quest-card" aria-label="Текущее задание">
        <div class="section-label">${icon("book")} Летопись долины <span id="quest-count">1 / 8</span></div>
        <div id="quest-content"></div>
      </section>
      <div class="kingdom-card"><span class="level-medallion">${icon("crown")}</span><div><strong id="level-name">Маленькое поместье</strong><span id="level-caption">Уровень 1 · Всё только начинается</span></div><div class="level-dots" id="level-dots"></div></div>
      <p class="quiet-note">${icon("leaf")} Большие истории растут<br>из маленьких начинаний.</p>
    </aside>
    <section class="world" aria-label="Карта Тихой долины">
      <div class="world-caption"><span id="map-info"></span> <button id="overview" aria-pressed="false" aria-label="Вся карта">${icon("compass")} <span>Вся карта</span> · ${MAP_SIZE}×${MAP_SIZE}</button></div>
      <div id="game" tabindex="0" role="application" aria-label="Карта. Перетаскивайте для перемещения. Стрелки выбирают клетку, Enter выполняет действие."></div>
      <div class="overview-help">Нажмите на участок, чтобы приблизить его</div><div class="map-instructions">Нажимайте на поселения для сбора золота</div>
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
          ["road", "road", "Дорога", "С уровня 2"],
          ["forest", "leaf", "Лес", "С уровня 2"],
          ["build", "house", "Постройки", "Мастерская"],
          ["improve", "crown", "Улучшения", "Совет мастеров"],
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
    if (tapped && canReveal(state, t)) return explore(t);
    if (
      tapped &&
      t.revealed &&
      (t.building === "manor" || t.building === "village") &&
      isConnected(state, t)
    )
      return gather(t);
    if (
      tapped &&
      t.revealed &&
      !t.building &&
      tool !== "inspect" &&
      (tool === "road" || quick) &&
      !buildError(state, t, tool)
    )
      return place(t, tool);
    $(".inspector").classList.remove("collapsed");
    renderInspector();
    renderArt();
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
scene.zoomChanged = (n, overview) => {
  $(".game-layout").classList.toggle("overview", overview);
  $("#overview").setAttribute("aria-pressed", String(overview));
  $("#overview span").textContent = overview ? "К поместью" : "Вся карта";
  $("#overview").setAttribute("aria-label", $("#overview span").textContent!);
  $("#zoom").textContent = `${Math.round(n * 100)}%`;
};

function toast(message: string) {
  $("#toast").textContent = message;
  $("#toast").classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $("#toast").classList.remove("visible"), 4500);
}
function save() {
  state.lastSaved = hiddenSince ?? lastTick;
  try {
    localStorage.setItem(SAVE_KEY, serialize(state));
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
  const elapsed = (now - lastTick) / 1000;
  if (hiddenSince === null) advance(state, elapsed);
  lastTick = now;
}
function changed(message = "") {
  save();
  scene.redraw();
  scene.burst(selected);
  render();
  renderArt();
  if (message) toast(message);
}
function fail(message: string) {
  toast(message);
  render();
  renderArt();
}
function explore(t: Tile) {
  tick();
  const error = reveal(state, t);
  if (error) return fail(error);
  if (!t.revealed) {
    save();
    scene.updateMeter(t);
    render();
    renderArt();
    return;
  }
  if (t.building === "village") {
    scene.floating(t, "+" + number(DISCOVERY_GOLD));
    changed("Найдена деревня! +3 000 золота. Проведите к ней дорогу.");
  } else changed();
}
function gather(t: Tile) {
  tick();
  const error = tapSettlement(state, t);
  if (error) return fail(error);
  save();
  scene.updateMeter(t);
  scene.floating(t, "+" + tapGold(state));
  render();
  renderArt();
}
function place(t: Tile, building: Buildable, replace = false) {
  tick();
  const before = stats(state).villages;
  const error = build(state, t, building, replace);
  if (error) return fail(error);
  const added = stats(state).villages - before;
  if (added) {
    scene.floating(t, "+" + VILLAGE_POPULATION * added);
    setTool("inspect");
    changed(
      `Дорога готова! Жителей в долине стало больше на ${VILLAGE_POPULATION * added}.`,
    );
  } else {
    changed(
      building === "road"
        ? ""
        : `${BUILDINGS[building].name}. Работы завершены!`,
    );
  }
}
function doUpgrade() {
  tick();
  const error = upgrade(state);
  if (error) return fail(error);
  selected = getTile(state, 0, 0)!;
  setTool("inspect");
  scene.focusOn(selected);
  changed(
    `${LEVEL_NAMES[state.level - 1]} · Уровень ${state.level}. Сила исследования выросла до ${strength(state)}.`,
  );
}

const lastMarkup = new Map<string, string>();
function markup(selector: string, value: string) {
  if (lastMarkup.get(selector) === value) return;
  const target = $(selector);
  const focused = document.activeElement;
  const focusId = focused && target.contains(focused) ? focused.id : "";
  target.innerHTML = value;
  lastMarkup.set(selector, value);
  if (focusId) document.getElementById(focusId)?.focus({ preventScroll: true });
}
function compact(n: number) {
  if (n < 10000 || (window.innerWidth > 950 && n < 1000000)) return number(n);
  return n >= 1e6
    ? (Math.floor(n / 100000) / 10).toLocaleString("ru-RU") + "М"
    : (Math.floor(n / 100) / 10).toLocaleString("ru-RU") + "к";
}
function render() {
  const info = stats(state);
  for (const id of [...RESOURCE_KEYS, "population"] as const) {
    const n = id === "population" ? info.population : state.resources[id];
    $("#" + id).textContent = compact(n);
    const rate =
      id === "population"
        ? "Жители"
        : "+" + compact(info.income[id]) + " / 9 с";
    $("#" + id + "-rate").textContent = rate;
    const label =
      resourceNames[id] +
      " · " +
      number(n) +
      (id === "population" ? "" : " · " + rate);
    const button = $("button.resource." + id);
    button.title = label;
    button.setAttribute("aria-label", label);
  }
  $("#quest-count").textContent =
    `${Math.min(state.level, LEVEL_NAMES.length - 1)} / ${LEVEL_NAMES.length - 1}`;
  markup("#quest-content", journal(state, info));
  $("#level-name").textContent = LEVEL_NAMES[state.level - 1];
  $("#level-caption").textContent =
    `Уровень ${state.level} · Сила ${strength(state)}`;
  markup(
    "#level-dots",
    LEVEL_NAMES.map(
      (_, n) => `<i class="${n < state.level ? "filled" : ""}"></i>`,
    ).join(""),
  );
  $("#map-info").textContent =
    `Земли  ${number(state.explored)} / ${number(MAP_SIZE ** 2)}`;
  for (const id of ["road", "forest"] as const) {
    const button = $<HTMLButtonElement>(`[data-tool="${id}"]`);
    button.disabled = state.level < UNLOCK[id];
    button.querySelector("small")!.textContent = button.disabled
      ? "С уровня " + UNLOCK[id]
      : (id === "road" ? "8" : "700") + " золота";
  }
  renderInspector(info);
  updateMenu();
}
function renderInspector(info = stats(state)) {
  const t = selected;
  $("#coordinates").textContent = t.x + " : " + t.y;
  const view = tilePanel(state, t, tool, info);
  $("#tile-title").textContent = view.title;
  $("#tile-description").textContent = view.description;
  $("#tile-kicker").textContent = view.kicker;
  $("#tile-tag").textContent = view.tag;
  markup("#tile-detail", view.detail);
  markup("#tile-action", view.actions);
  $(".map-instructions").textContent =
    tool === "road"
      ? "Нажимайте на землю между поселениями, чтобы провести дорогу"
      : !t.revealed
        ? "Цена указана за одно нажатие · Перетаскивайте карту"
        : state.level === 1
          ? "Нажимайте на поместье для сбора золота"
          : "Перетаскивайте карту · Нажимайте на клетки с ценой для исследования";
}
let lastTexture = "";
function renderArt() {
  const t = selected;
  const texture = !t.revealed
    ? "fog"
    : t.building === "manor"
      ? manorArt(state)
      : t.building && t.building !== "road"
        ? t.building
        : t.terrain === "grass"
          ? "grass0"
          : t.terrain;
  if (texture === lastTexture || !game?.textures?.exists(texture)) return;
  lastTexture = texture;
  const source = game.textures
    .get(texture)
    .getSourceImage() as HTMLCanvasElement;
  $("#tile-image").setAttribute("src", source.toDataURL());
  $("#tile-image").classList.toggle(
    "terrain-art",
    ["fog", "water", "grass0"].includes(texture),
  );
}
$("#tile-action").addEventListener("click", (e) => {
  const button = (e.target as Element).closest("button");
  if (!button || button.disabled) return;
  const action = button.dataset.action;
  if (action === "tap") gather(selected);
  if (action === "reveal") explore(selected);
  if (action === "build" && tool !== "inspect") place(selected, tool);
  if (
    action === "replace" &&
    tool === "road" &&
    confirm(
      "Снести постройку и провести дорогу за 8 золота? Вернуть постройку не получится.",
    )
  )
    place(selected, tool, true);
});
$("#tile-detail").addEventListener("click", (e) => {
  if (!(e.target as Element).closest("#village-upgrade")) return;
  tick();
  const error = upgradeVillage(state, selected);
  if (error) fail(error);
  else changed("Деревня выросла до уровня " + selected.rank + ".");
});
$("#quest-content").addEventListener("click", (e) => {
  const id = (e.target as Element).closest("button")?.id;
  if (id === "upgrade") doUpgrade();
  if (id === "guide") {
    const guide = firstRoute(state, stats(state));
    if (!guide) return;
    setTool(guide.road ? "road" : "inspect");
    scene.focusOn(guide.tile);
  }
});

function modal(content: string) {
  panel = undefined;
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
  modal(`<span class="dialog-emblem">${icon("leaf")}</span><div class="eyebrow">ТИХАЯ ДОЛИНА</div><h2>Как играть</h2>
  <ol><li><strong>Соберите золото.</strong> Нажмите 40 раз на поместье. В летописи появится кнопка бесплатного повышения уровня.</li>
  <li><strong>Раскройте туман.</strong> Нажимайте на клетки с ценой. Золото расходуется за каждое нажатие. Полоска показывает, сколько земли уже исследовано. Сила растёт с уровнем и улучшениями.</li>
  <li><strong>Найдите соседей.</strong> За деревню вы получите 3 000 золота. Выберите «Дорога» и нажимайте на земли между поселениями. Дороги соединяются по сторонам. Деревня у дороги даёт 35 жителей и доход.</li>
  <li><strong>Развивайте долину.</strong> Нажимайте на подключённые деревни, чтобы повышать их уровень. В летописи указаны условия роста поместья.</li>
  <li><strong>Следите за запасами.</strong> Каждый ресурс вверху можно нажать. Доход приходит раз в 9 секунд. В отсутствие игрока зачисляется 10% дохода за первый час.</li></ol>
  <p class="hint">Перетаскивайте карту. Два пальца или колесо меняют масштаб. Кнопка «Вся карта» позволяет переместиться без расходов. Стрелки выбирают клетку, Enter выполняет действие.</p>`),
);
$("#settings").addEventListener("click", () => {
  modal(
    `<div class="eyebrow">ВАША ИСТОРИЯ</div><h2>Сохранение и настройки</h2><p>Игра сохраняется каждые 5 секунд и после строительства. Прогресс хранится только в этом браузере. Карта ${MAP_SIZE}×${MAP_SIZE}. Открыто земель — ${state.explored}.</p><button id="export" class="primary">Скачать сохранение ${icon("arrow")}</button><p class="hint">Копия сохранения пригодится при очистке данных браузера. Импорт доступен ниже.</p><label class="import-label">Загрузить сохранение<input id="import" type="file" accept=".json,application/json" /></label><hr><button id="reset" class="danger-button">Начать новую историю</button><p class="hint">Потребуется подтверждение. Текущий прогресс будет заменён.</p>`,
  );
  $("#export").addEventListener("click", () => {
    tick();
    save();
    const url = URL.createObjectURL(
      new Blob([serialize(state)], { type: "application/json" }),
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
    if (file.size > 1_000_000) {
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
      resetTools();
      lastTick = Date.now();
      selected = getTile(state, 0, 0)!;
      scene.focusOn(selected);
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
    resetTools();
    lastTick = Date.now();
    selected = getTile(state, 0, 0)!;
    scene.select(selected);
    scene.center();
    changed("Новая долина ждёт вашу историю.");
    ($("#modal") as HTMLDialogElement).close();
  });
});
function setTool(next: Tool) {
  tool = next;
  document.querySelectorAll<HTMLButtonElement>("[data-tool]").forEach((b) => {
    const active =
      b.dataset.tool ===
      (extraTools.includes(tool as Buildable) ? "build" : tool);
    b.classList.toggle("active", active);
    b.setAttribute("aria-pressed", String(active));
  });
  const button = $('[data-tool="build"] strong');
  button.textContent =
    tool !== "inspect" && extraTools.includes(tool)
      ? BUILDINGS[tool].name.split(" ").at(-1)!
      : "Постройки";
  $(".inspector").classList.remove("collapsed");
  renderInspector();
}
function resetTools() {
  quick = false;
  setTool("inspect");
}
function menuContent() {
  if (panel === "build") return buildingsMenu(state, quick);
  if (panel === "improve") return improvementsMenu(state);
  return panel ? resourcePanel(state, panel) : "";
}
let lastMenu = "";
function showMenu(menu: NonNullable<typeof panel>) {
  modal("");
  panel = menu;
  lastMenu = "";
  updateMenu();
}
function updateMenu() {
  if (!panel || !$<HTMLDialogElement>("#modal").open) return;
  const html = menuContent();
  if (html !== lastMenu) {
    lastMenu = html;
    const old = document.activeElement?.getAttribute("data-improve");
    $("#modal-body").innerHTML = html;
    if (old)
      $<HTMLButtonElement>(`[data-improve="${old}"]`)?.focus({
        preventScroll: true,
      });
  }
}
$("#modal").addEventListener("close", () => (panel = undefined));
$("#modal-body").addEventListener("change", (e) => {
  if ((e.target as Element).id === "quick")
    quick = (e.target as HTMLInputElement).checked;
});
$("#modal-body").addEventListener("click", (e) => {
  const button = (e.target as Element).closest("button");
  if (!button || button.disabled) return;
  if (button.dataset.build) {
    $<HTMLDialogElement>("#modal").close();
    setTool(button.dataset.build as Buildable);
  } else if (button.dataset.improve) {
    tick();
    const id = button.dataset.improve as Improvement;
    const error = buyImprovement(state, id);
    if (error) fail(error);
    else changed();
  }
});
$(".resources").addEventListener("click", (e) => {
  const id = (e.target as Element).closest("button")?.dataset.resource;
  if (id) showMenu(id as keyof typeof resourceNames);
});
$(".tools").addEventListener("click", (e) => {
  const id = (e.target as Element).closest("button")?.dataset.tool;
  if (id === "build" || id === "improve") showMenu(id);
  else if (id) setTool(id as Tool);
});
$("#overview").addEventListener("click", () => scene.toggleOverview());
$("#zoom-in").addEventListener("click", () => scene.zoomBy(1.15));
$("#zoom-out").addEventListener("click", () => scene.zoomBy(1 / 1.15));
$("#center").addEventListener("click", () =>
  scene.focusOn(getTile(state, 0, 0)!),
);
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
    if (!e.repeat) $("#do-action")?.click();
    return;
  }
  const delta = offsets[e.key];
  if (delta) {
    e.preventDefault();
    const t = getTile(state, selected.x + delta[0], selected.y + delta[1]);
    if (t) scene.focusOn(t);
  }
});

render();
save();
if (restored.invalid)
  toast("Не удалось прочитать сохранение. Начата новая история.");
else if (!storageAvailable)
  toast("Сохранение недоступно. Скачивайте копию прогресса через настройки.");
else if (restored.seconds >= 60)
  modal(`<span class="dialog-emblem">${icon("sun")}</span><div class="eyebrow">С ВОЗВРАЩЕНИЕМ</div>
  <h2>Долина ждала вас.</h2><p>Доход за ${Math.floor(restored.seconds / 60)} мин. отсутствия</p>
  <div class="offline-reward">${amount(restored.offline)}</div>
  <p class="hint">В отсутствие игрока зачисляется 10% дохода за первый час. Еда портится на 5% за цикл.</p>`);
const meter = $(".income-meter");
const bar = $(".income-meter i");
function updateTime() {
  if (hiddenSince !== null) return;
  const elapsed = state.tickMs + Math.max(0, Date.now() - lastTick);
  if (elapsed >= 1000 * TICK_SECONDS) {
    tick();
    render();
  }
  const progress = (elapsed % (1000 * TICK_SECONDS)) / (1000 * TICK_SECONDS);
  bar.style.transform = "scaleX(" + progress + ")";
  meter.setAttribute(
    "aria-valuenow",
    String(Math.floor(progress * TICK_SECONDS)),
  );
  meter.setAttribute(
    "aria-valuetext",
    `Через ${Math.ceil((1 - progress) * TICK_SECONDS)} с`,
  );
  if (Date.now() - lastSave >= 5000) {
    tick();
    save();
  }
}
updateTime();
setInterval(updateTime, 100);
document.addEventListener("visibilitychange", () => {
  if (document.hidden && hiddenSince === null) {
    tick();
    hiddenSince = lastTick;
    save();
  } else if (!document.hidden && hiddenSince !== null) {
    lastTick = Date.now();
    advance(state, (lastTick - hiddenSince) / 1000, true);
    hiddenSince = null;
    render();
    save();
  }
});
window.addEventListener("pagehide", () => {
  tick();
  save();
});
