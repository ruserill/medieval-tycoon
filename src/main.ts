import { mountainTexture, quarryTexture } from "./biome-art";
import { BIOME_NAME, gemYield } from "./realms";
import { forestTexture, forestTile, forestFamily } from "./forest-textures";
import { stockPanel, ledgerPanel, forestPanel } from "./goods-ui";
import Phaser from "phaser";
import { singleManorTexture } from "./art";
import { setTownLook, townTexture, courtyardStyle } from "./town-art";
import { courtyardTexture } from "./courtyard";
import { courtyardRoads } from "./pixel-terrain";

import "./type.css";
import "./style.css";
import "./treasury.css";
import { startLevelOffer, claimPack, shopOffers } from "./store";
import {
  animateAward,
  chargeIcon,
  shopTimers,
  type ShopDialog,
} from "./store-ui";
import { isPack, nextOffer } from "./store-catalog";
import "./goods.css";
import "./kingdom.css";
import "./resource-header.css";
import "./valley-hud.css";
import "./valley-type.css";
import { flagTexture } from "./heraldry";
import "./sites.css";
import "./level-up.css";
import "./homecoming.css";
import "./finds.css";
import "./find-cabinet.css";
import {
  findCabinet,
  showTimers,
  skipDialog,
  watchDialog,
  watchResult,
} from "./find-cabinet";
import {
  type RewardQuote,
  refreshMerchant,
  rewardQuote,
  finishReward,
  buySkips,
  declineMerchant,
  returnBonus,
  slotName,
} from "./rewards";
import { isReward, SKIP_PACKS, merchantPower } from "./reward-data";
import { findSprite, isSalvage } from "./find-data";
import { salvage, type FindReceipt } from "./finds";
import { findNotice } from "./find-ui";
import { homecoming, RETURN_NOTICE_SECONDS, type Receipt } from "./homecoming";
import "./study-icons.css";
import "./map-panels.css";
import { levelUpPanel } from "./promotion";
import {
  resourceHeader,
  bindResourceHeader,
  clayPanel,
} from "./resource-header";
import { startGemDay, gemDay, DAY_MS } from "./gems";
import {
  purchase,
  claimGems,
  isPurchase,
  offerFor,
  type Offer,
} from "./market";
import { treasuryPanel, type TreasuryView } from "./treasury-ui";
import { ValleyScene } from "./scene";
import { ValleyGame } from "./valley-game";
import "./motion.css";
import "./store.css";
import "./toolbar.css";
import "./plot-list.css";
import "./system-windows.css";
import "./settlement-card.css";
import { bindShortfall } from "./shortfall";
import { ruinTexture } from "./ruins";
import { demoFor, setArtLevel } from "./demo";
import {
  advance,
  type Specialty,
  type Banner,
  BANNERS,
  REGIONS,
  regionAt,
  SPECIALTIES,
  HEART_LEVEL,
  radiusLabel,
  specialtyRadius,
  improveWorkshop,
  specialize,
  restoreLandmark,
  isLandmark,
  restorationCost,
  revealCost,
  PAYMENT_ERROR,
  type Price,
  towerDiscovery,
  BUILDINGS,
  lostSite,
  build,
  buildError,
  buildCost,
  isDecoration,
  isSettlement,
  DECORATIONS,
  COSTS,
  coins,
  buyImprovement,
  canReveal,
  isPassage,
  canClear,
  canDemolish,
  isRoute,
  isWorkshop,
  clearTerrain,
  DISCOVERY_GOLD,
  IMPROVEMENTS,
  getTile,
  townCentre,
  townMidpoint,
  townCells,
  isConnected,
  LEVEL_CAP,
  LEVEL_NAMES,
  WORLD_SIZE,
  CHUNKS,
  CHART_MARGIN,
  chartBounds,
  MATERIALS,
  type Material,
  towerRadius,
  reveal,
  stats,
  strength,
  settlementTapGold,
  CLICK_REFILL_PERCENT,
  offlineRate,
  offlineCap,
  improvementOffer,
  improvementError,
  tapSettlement,
  TEST_BALANCE,
  TICK_SECONDS,
  MINE_INCOME,
  ROYAL_MINE_INCOME,
  WINDMILL_RADIUS,
  UNLOCK,
  upgrade,
  upgradeVillage,
  residents,
  isGemSite,
  sitePlans,
  isMountain,
  FLATTEN_GOLD,
  WOOD_PER_FOREST,
  earthworksPlan,
  MOUNTAIN_LEVEL,
  collectMine,
  isCraft,
  growForest,
  forestKind,
  FORESTS,
  type ForestLevel,
  plantableForests,
  upgradeCost,
  CHAPTER_LEVELS,
  type Improvement,
  type Buildable,
  type State,
  type Tile,
} from "./game";
import {
  ACTIVE_RUN,
  BACKUP_KEY,
  activeSaveKey,
  restore,
  settleReturn,
  serialize,
  campaignWriter,
} from "./save";
import { demolish, demolitionPlan, resumeFarming } from "./demolition";
import {
  bridgePlans,
  buildRoad,
  planRoad,
  type RoadPlan,
  endpointError,
  type Axis,
  repairPlan,
  repairRoad,
} from "./roads";
import {
  amount,
  specialtyPanel,
  workshopPanel,
  realmStats,
  bannerPicker,
  quickSwitch,
  clearancePanel,
  clearanceReward,
  gemBuildingConfirmation,
  siteMenu,
  plantingMenu,
  demolitionLabel,
  demolitionPanel,
  roadPanel,
  firstRoute,
  foodPresets,
  icon,
  improvementsMenu,
  studyConfirmation,
  journal,
  number,
  presetStock,
  rateNumber,
  resourceImage,
  resourceNames,
  resourcePanel,
  sightRange,
  strengthPanel,
  tilePanel,
  type Tool,
} from "./ui";

const $ = <T extends HTMLElement = HTMLElement>(selector: string) =>
  document.querySelector<T>(selector)!;
const query = new URLSearchParams(location.search);
const demo = demoFor(query.get("demo"), Number(query.get("level")));
const artTrial = demo?.name === "art";
let townLook = setTownLook(query.get("look"));
let saveKey: string | undefined;
let lastSnapshot: string | null = null,
  storageAvailable = true;
try {
  if (!demo) {
    saveKey = activeSaveKey(localStorage);
    lastSnapshot = localStorage.getItem(saveKey);
  }
} catch {
  storageAvailable = false;
}
// A demo already owns a complete map. Don't generate a second, discarded
// campaign or run offline recovery in the background.
const restored = demo ? undefined : restore(lastSnapshot);
let state: State = demo?.state ?? restored!.state;
const testStore = demo?.name === "shop";
const shopGroup = testStore ? query.get("group") : null;
const shop: ShopDialog = {
  group: shopGroup === "us" || shopGroup === "tier1" ? shopGroup : "regular",
  offers: [],
};
if (testStore) {
  const age = Math.floor(Number(query.get("day")));
  if (age > 0 && age <= 365) state.gems.shop.joined = Date.now() - age * DAY_MS;
}
startLevelOffer(state, Date.now());
// Back up partially upgraded maps too. Do not overwrite an older backup.
let previousMap: string | null = null;
if (!demo && storageAvailable) {
  try {
    previousMap = localStorage.getItem(BACKUP_KEY);
    if (lastSnapshot && restored?.needsBackup && !previousMap) {
      localStorage.setItem(BACKUP_KEY, lastSnapshot);
      previousMap = lastSnapshot;
    }
  } catch {
    /* The current game can still be exported if local storage is full. */
  }
}
// Keep the last coordinates for arrow-key navigation when no plot is active.
// The scene owns the selection and all map and inspector actions respect it.
let selected = getTile(state, 0, 0)!;
let tool: Tool = "inspect";
let planting: ForestLevel = 1;
let sitePlan: Tile | undefined;
let quick = false;
type TapAction = "restore" | "build" | "sow" | "demolish";
let lastPlotTap: Tile | undefined;
let pendingTap: { tile: Tile; tool: Tool; action: TapAction } | undefined;
let lastTick = Date.now();
let lastSave = 0;
let hiddenSince = document.hidden ? lastTick : null;
let toastTimer: ReturnType<typeof setTimeout>;
let currentMaterial: Material = "stone";
let findPage = 0;
let pendingWatch: RewardQuote | undefined;
let watchBack: "rewards" | "return" | "map" = "map";
let findSecond = -1;
let treasury: TreasuryView = "treasury";
let pendingOrder: Offer | undefined;
let pendingStudy:
  | { id: Improvement; price: number; rank: number; scroll: number }
  | undefined;
let treasuryMessage = "";
let panel:
  | "stats"
  | "finds"
  | "rewards"
  | "site"
  | "improve"
  | "clear"
  | "demolish"
  | "pave"
  | "repair"
  | "specialty"
  | "workshop"
  | "grove"
  | "planting"
  | "stock"
  | "material"
  | "manor-price"
  | "strength"
  | "clay"
  | "gems"
  | keyof typeof resourceNames
  | undefined;

$("#app").innerHTML = `
  <header class="topbar">
    <a class="brand" href="#" aria-label="Тихая долина, в центр карты"><img class="crest" src="/art/crest.svg" alt=""/><span>Тихая долина<small>МОЁ КОРОЛЕВСТВО</small></span></a>
    ${resourceHeader()}
    <div class="income-meter" role="progressbar" aria-label="До следующего дохода" aria-valuemin="0" aria-valuemax="9"><i></i></div>
    <div class="header-actions">
      <button id="help" class="icon-button" aria-label="Как играть"><img class="icon" src="/icons/help.svg" alt="" /></button>
    </div>
  </header>
  <main class="game-layout ${demo ? "demo" : ""} ${artTrial ? "art-trial" : ""}${demo?.name === "finds" ? " demo-finds" : ""}">
    <aside class="journal"${demo ? "" : " hidden"}>
      <div class="chronicle-art"><img alt="" src="/art/chronicle.png"/><span id="level-name">Поместье</span></div>
      <div class="kingdom-card"><span id="level-caption"></span><div class="level-dots" id="level-dots"></div></div>
      ${demo ? `<h1>${demo.title}</h1><p class="intro">${demo.intro}</p>` : ""}
      <section class="quest-card" aria-label="Текущее задание">
        <button id="quest-toggle" aria-expanded="false" aria-controls="quest-content">${icon("book")}<span></span></button>
        <div class="section-label">${icon("book")} Летопись долины <span id="quest-count"></span></div>
        <div id="quest-content"></div>
        ${
          artTrial
            ? `<div class="art-picker">
           <div class="art-level"><button class="secondary" id="art-back" aria-label="Предыдущий уровень">−</button>
             <output id="art-level"></output>
             <button class="secondary" id="art-next" aria-label="Следующий уровень">+</button></div>
           <div class="art-switch" role="group" aria-label="Рисунок поселений">
              <button class="secondary" id="art-current">Первый</button><button class="secondary" id="art-iso">Без двора</button><button class="secondary" id="art-yard">С двором</button>
           </div>
        </div>`
            : ""
        }
        ${demo ? `<nav class="demo-nav" aria-label="Перейти к участку">${demo.sites.map((site, index) => `<button data-spot="${index}" class="secondary">${icon(site.icon)}${site.title}</button>`).join("")}</nav>` : ""}
      </section>
    </aside>
    <section class="world" aria-label="Карта Тихой долины">
      <div class="world-caption">${demo ? `<a id="exit-demo" href="/">Выйти из демо ${icon("arrow")}</a>` : ""}
        <button type="button" id="charge-action" aria-pressed="false" hidden>${chargeIcon}<span>×5</span><strong></strong></button>
        <div class="map-controls" role="group" aria-label="Масштаб карты" hidden><button id="zoom-out" class="icon-button" aria-label="Отдалить карту">${icon("minus")}</button><span id="zoom">80%</span><button id="zoom-in" class="icon-button" aria-label="Приблизить карту">${icon("plus")}</button><i></i><button id="center" class="icon-button" aria-label="Вернуться к поместью">${icon("focus")}</button></div>
        <button type="button" id="overview" hidden>${icon("compass")} <span>К поместью</span></button></div>
      <nav class="map-tools" aria-label="Инструменты карты">
        ${(
          [
            ["inspect", "Земли", "Исследовать и строить"],
            ["road", "Дорога", "Дороги и мосты"],
            ["forest", "Лес", "Посадить лес"],
            ["clear", "Снос", "Расчистка в один клик"],
          ] as const
        )
          .map(
            ([
              id,
              name,
              tip,
            ]) => `<button class="tool ${id === "inspect" ? "active" : ""}" data-tool="${id}" aria-label="${tip}" title="${tip}" aria-pressed="${id === "inspect"}">
          <span class="tool-pic"><img src="/icons/tools/${id}.svg" alt="" /></span>
          <strong>${name}</strong><small>${tip}</small></button>`,
          )
          .join("")}
        <button type="button" class="finds-button" id="open-finds" aria-label="Находки и награды" hidden>
          <img alt="" src="/art/finds/chest.png"><b>Находки</b>
        </button>
      </nav>
      <div id="route-guide"><span id="route-info" aria-live="polite"></span><button id="road-remove" class="icon-button" aria-label="Убрать дорогу" title="Убрать дорогу" hidden>${icon("remove")}</button><button id="cancel-road" class="icon-button" aria-label="Отменить дорогу">${icon("close")}</button></div>
      <div id="game" tabindex="0" role="application" aria-keyshortcuts="Space Enter Escape + - 0" aria-label="Карта. Стрелки выбирают клетку, Enter выполняет действие. Пробел собирает золото в выбранном поселении или делает один шаг разведки закрытой клетки. Плюс и минус меняют масштаб. Ноль возвращает к поместью. Escape отменяет строительство или снимает выделение."></div>
      <div class="overview-help">
        <div class="atlas-tools"><span id="chart-size"></span>
          <button type="button" id="atlas-scale" aria-pressed="false"></button></div>
        <span id="atlas-hint"></span>
      </div><div class="map-instructions">Нажимайте на поселения для сбора золота</div>
    </section>
    <aside class="inspector" aria-label="Выбранная клетка">
      <button type="button" id="deselect" class="icon-button" aria-label="Снять выделение клетки" title="Снять выделение клетки (Esc)">${icon("close")}</button>
      <button id="tile-expand" class="icon-button" aria-label="Подробности клетки" aria-expanded="false" aria-controls="tile-description tile-detail">${icon("info")}</button>
      <button id="collapse-inspector" aria-label="Свернуть описание клетки">${icon("minus")}</button>
      <div class="section-label"><b id="region">ВАШИ ВЛАДЕНИЯ</b> <span id="coordinates">X 0 · Y 0</span></div>
      <div class="tile-art"><div class="art-halo"></div><img id="tile-image" alt=""/><span id="tile-tag">Сердце долины</span></div>
      <div class="inspector-body"><div class="eyebrow" id="tile-kicker">УРОВЕНЬ 1</div><div class="tile-heading"><h2 id="tile-title">Ваше поместье</h2><span id="town-rank" hidden></span><span id="compact-coordinates"></span></div><div id="tile-yield"></div><p id="tile-description"></p><div id="tile-detail"></div><div id="tile-action"></div><div id="tap-hint" aria-live="polite" hidden></div></div>
      <div class="inspector-foot" aria-hidden="true"><i></i>${icon("leaf")}<i></i></div>
    </aside>
  </main>
  <footer class="bottom-bar">
    <div class="build-label"><img src="/icons/crown.svg" alt=""/><strong>Владения</strong></div>
    <nav class="tools" aria-label="Королевство">
      ${(
        [
          ["stats", "Статистика", "Владения", "tools/stats.svg"],
          ["improve", "Улучшения", "Исследования", "tools/improve.svg"],
          ["shop", "Магазин", "Гемы и наборы", "shop/chest.png"],
          ["settings", "Меню", "Настройки", "settings.svg"],
        ] as const
      )
        .map(
          ([id, title, caption, image]) => `
        <button id="${id}" class="tool" aria-haspopup="dialog" ${id === "improve" ? 'data-tool="improve"' : ""}>
          <span class="tool-pic"><img src="/icons/${image}" alt=""/></span>
          <span><strong>${title}</strong><small>${caption}</small></span>
        </button>`,
        )
        .join("")}
    </nav>
    <div class="save-status" id="save-status">${icon("check")} Прогресс сохранён<small>В вашем браузере</small></div>
  </footer>
  <div id="toast" role="status" aria-live="polite"></div>
  <dialog id="modal"><button id="modal-close" class="icon-button" aria-label="Закрыть">${icon("close")}</button><div id="modal-body"></div></dialog>
`;

// Selecting the home plot at launch (or centring the camera) is not
// a request to open the quest panel. Demo navigation is a separate control.
function showJournal(open: boolean) {
  if (demo) {
    if (demo.name === "levels")
      $(".quest-card").classList.toggle("navigation-only", !open);
    return;
  }
  const panel = $(".journal");
  if (panel.hidden === !open) return;
  panel.hidden = !open;
  $("#quest-toggle").setAttribute("aria-expanded", "false");
  panel.scrollTop = 0;
}
showJournal(false);
const shortfall = bindShortfall(() => state);
let previewPromotion = demo?.name === "promotion";
const scene = new ValleyScene(
  () => state,
  (t, tapped, same) => {
    const card = $(".inspector");
    const repeat = same && lastPlotTap === t;
    lastPlotTap = undefined;
    card.hidden = false;
    if (!same) {
      $("#tile-expand").setAttribute("aria-expanded", "false");
      $(".inspector").scrollTop = 0;
      hideToast();
    }
    selected = t;
    if (t.building !== "manor" || !t.revealed) showJournal(false);
    if (sitePlan && sitePlan !== t) setTool("inspect");
    if (tool === "clear") {
      if (!tapped) {
        renderInspector();
        renderArt();
        return;
      }
      if (!t.revealed) return fail("Здесь земля ещё не открыта.");
      if (canClear(t)) return confirmClearance();
      return performTap("demolish");
    }
    const previous = pendingTap;
    disarmTap();
    const action = tapped ? tapAction(t) : undefined;
    if (
      action &&
      previous?.tile === t &&
      previous.tool === tool &&
      previous.action === action
    )
      return performTap(action);
    if (action) pendingTap = { tile: t, tool, action };
    if (tool === "road") {
      if (tapped) pickRoad(t);
      else {
        roadPreview(t);
        renderInspector();
        renderArt();
      }
      return;
    }
    if (tapped && canReveal(state, t)) return explore(t);
    if (
      tapped &&
      t.revealed &&
      (t.building === "manor" || t.building === "village") &&
      isConnected(state, t)
    ) {
      foldInspector(false);
      return gather(t);
    }
    // Only a passive second tap closes the card. Exploration, collection
    // and explicitly armed actions must keep using their original gesture.
    if (
      tapped &&
      t.revealed &&
      !t.building &&
      tool === "inspect" &&
      !action
    ) {
      if (repeat && !card.classList.contains("collapsed")) return deselectPlot();
      lastPlotTap = t;
    }
    if (
      tapped &&
      t.revealed &&
      !t.building &&
      tool !== "inspect" &&
      quickPlacement(t) &&
      !buildError(state, t, tool, false, planting)
    )
      return place(t, tool);
    foldInspector(false);
    renderInspector();
    renderArt();
    if (tapped && tool !== "inspect") warnPlacement();
    if (previewPromotion) {
      previewPromotion = false;
      showPromotion();
    }
  },
  demo?.view,
);
const game = new ValleyGame({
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
game.connect(scene, $<HTMLDialogElement>("#modal"));
function applyMotion() {
  document.documentElement.classList.toggle("no-motion", !!state.animationsOff);
  document.documentElement.classList.toggle("save-power", !!state.savePower);
}
applyMotion();
scene.outsideAtlas = () =>
  toast("Этот край ещё скрыт. Продвигайтесь к границе своих земель.");
const zoomPanel = $(".map-controls");
let zoomTimer: number | undefined;
function hideZoom() {
  window.clearTimeout(zoomTimer);
  if (zoomPanel.contains(document.activeElement))
    $("#game").focus({ preventScroll: true });
  zoomPanel.hidden = true;
}
// Only direct zoom input should summon the controls. Starting the game,
// rotating the device and automatically framing a quest must not do so.
scene.userZoomed = () => {
  zoomPanel.hidden = false;
  window.clearTimeout(zoomTimer);
  zoomTimer = window.setTimeout(hideZoom, 1000);
};
scene.zoomChanged = (n, overview, global = false) => {
  if (overview) {
    hideZoom();
    showJournal(false);
    // When the atlas is opened right after discovering a chart, the
    // updated dimensions replace the short announcement over its controls.
    hideToast();
    const { left, right, top, bottom } = chartBounds(state);
    $("#chart-size").textContent = global
      ? `Участки · ${Object.keys(state.chunks).length} из ${CHUNKS.length}`
      : `На карте · ${right - left + 1}×${bottom - top + 1}`;
    $("#atlas-scale").textContent = global ? "К своим землям" : "Весь мир";
    $("#atlas-scale").setAttribute("aria-pressed", String(global));
    $("#atlas-hint").textContent = global
      ? Object.keys(state.chunks).length === CHUNKS.length
        ? "Карта достигла границ мира"
        : `Откройте клетку в ${CHART_MARGIN} шагах от края, и карта расширится во все стороны`
      : "Нажмите на участок, чтобы приблизить его";
  }
  $(".game-layout").classList.toggle("overview", overview);
  $("#overview").hidden = !overview;
  $("#land-count").setAttribute("aria-pressed", String(overview));
  $("#zoom").textContent = `${Math.round(n * 100)}%`;
};

// The card can change height after a reward, e.g. switching from a boat to
// a chest. Follow its actual bounds only while a notice is on screen.
const notice = $("#toast");
const noticeObserver = new ResizeObserver(positionNotice);
function positionNotice() {
  const card = $(".inspector").getBoundingClientRect();
  const atlas = $(".overview-help").getBoundingClientRect();
  const tools = $(".map-tools").getBoundingClientRect();
  let edge = $(".bottom-bar").getBoundingClientRect().top;
  let left = 0, right = innerWidth;
  if (atlas.height) edge = atlas.top;
  else if (card.height) {
    if (card.left < innerWidth / 2) edge = card.top;
    else right = card.left;
  }
  if (tools.height && tools.bottom > edge - 84) {
    if (right - tools.right >= 224 || tools.height > tools.width)
      left = tools.right;
    else edge = Math.min(edge, tools.top);
  }
  notice.style.maxWidth = Math.min(right - left - 20, 420) + "px";
  const margin = notice.offsetWidth / 2 + 10;
  notice.style.left = Math.max(left + margin, Math.min(innerWidth / 2, right - margin)) + "px";
  notice.style.bottom = Math.ceil(innerHeight - edge + 10) + "px";
}
function hideToast() {
  clearTimeout(toastTimer);
  notice.classList.remove("visible");
  noticeObserver.disconnect();
}
function showNotice(duration: number) {
  clearTimeout(toastTimer);
  for (const selector of [".inspector", ".map-tools", ".overview-help", ".bottom-bar"])
    noticeObserver.observe($(selector));
  notice.classList.add("visible");
  positionNotice();
  toastTimer = setTimeout(hideToast, duration);
}
function toast(message: string) {
  notice.classList.remove("find-notice");
  notice.textContent = message;
  showNotice(4500);
}
const writeCampaign = campaignWriter();
// Another document can advance the very same campaign while this one
// is suspended. Compare the full snapshot, since two saves can share a
// timestamp (e.g. the return and a confirmed bonus in the same tick).
function campaignChanged() {
  return (
    saveKey !== undefined &&
    (activeSaveKey(localStorage) !== saveKey ||
      localStorage.getItem(saveKey) !== lastSnapshot)
  );
}
function save(changes: "map" | "balances" = "map") {
  lastSave = Date.now();
  state.lastSaved = Math.max(state.lastSaved, hiddenSince ?? lastTick);
  if (demo) return;
  try {
    if (!saveKey) throw new Error("Could not read the active game.");
    const snapshot = writeCampaign(state, changes);
    if (campaignChanged()) {
      if (hiddenSince === null && document.hasFocus()) location.reload();
      return;
    }
    localStorage.setItem(saveKey, snapshot);
    lastSnapshot = snapshot;
    storageAvailable = true;
    markup(
      "#save-status",
      `${icon("check")} Прогресс сохранён<small>В вашем браузере</small>`,
    );
  } catch {
    if (storageAvailable)
      toast(
        "Браузер не смог сохранить игру. Скачайте сохранение в настройках.",
      );
    storageAvailable = false;
    markup(
      "#save-status",
      `${icon("help")} Не удалось сохранить<small>Скачайте копию в настройках</small>`,
    );
  }
}
function tick() {
  const now = Date.now();
  const cycle = state.tickMs + now - lastTick >= TICK_SECONDS * 1000;
  // Split a visible interval at midnight. An unclaimed reward belongs
  // to its day, and the passive offline catch-up never adds active ticks.
  if (gemDay(now) > state.gems.day) {
    const midnight = gemDay(now) * DAY_MS;
    if (hiddenSince === null && lastTick < midnight)
      advance(state, (midnight - lastTick) / 1000);
    startGemDay(state, now);
    lastTick = Math.max(lastTick, midnight);
    treasuryMessage = "";
  }
  if (hiddenSince === null) {
    advance(state, (now - lastTick) / 1000);
    if (cycle && scene.rechargeMeters()) game.refreshStill();
  }
  lastTick = now;
}
function changed(message = "", restoredTile?: Tile) {
  disarmTap();
  save();
  scene.redraw(restoredTile);
  if (restoredTile) scene.restorePulse(restoredTile);
  else if (scene.hasSelection) scene.burst(selected);
  render();
  renderArt();
  if (message) toast(message);
}
function warnPlacement() {
  const button = document.querySelector<HTMLButtonElement>(
    "#do-action[data-shortfall]",
  );
  if (button?.dataset.shortfall)
    shortfall(JSON.parse(button.dataset.shortfall), scene.tileAnchor(selected));
}
function fail(message: string, cost?: Partial<Price>) {
  if (!cost || !shortfall(cost, scene.tileAnchor(selected))) toast(message);
  render();
  renderArt();
}
function announceFind(report: FindReceipt | { spawned: 1 }, t: Tile) {
  const html = findNotice(report);
  if (!html) return;
  if ("id" in report && report.loot.gold)
    scene.floating(t, "+" + number(report.loot.gold));
  notice.innerHTML = html;
  fillArt(notice);
  notice.classList.add("find-notice");
  showNotice(2600);
}
function explore(t: Tile) {
  tick();
  const before = state.tiles.length;
  const active = state.chargeMode || merchantPower(state) > 1;
  let report: FindReceipt | { spawned: 1 } | undefined;
  const error = reveal(state, t, (r) => {
    report = r;
  });
  if (error)
    return fail(
      error,
      error === PAYMENT_ERROR.reveal ? revealCost(state, t) : undefined,
    );
  if (!t.revealed) {
    scene.restorePulse(t);
    save();
    repaintTap(t, active);
    render();
    renderArt();
    return;
  }
  if (t.building === "village") {
    scene.floating(t, "+" + number(DISCOVERY_GOLD));
    const connection = isConnected(state, t)
      ? `+${number(residents(townCentre(state, t).rank ?? 1))} жителей`
      : "Подведите дорогу";
    changed(`Деревня · +${number(DISCOVERY_GOLD)} золота · ${connection}`, t);
  } else changed("", t);
  if (report) announceFind(report, t);
  if (state.tiles.length > before)
    toast("Карта расширилась во все стороны. Новые земли под туманом.");
}
// Repeats from a hold and accessible button activation may have no fresh
// pointer event to wake a map with motion disabled.
function repaintTap(t: Tile, wasActive: boolean | undefined) {
  if (wasActive && !state.chargeMode && merchantPower(state) === 1)
    scene.redraw(undefined, true);
  else scene.updateMeter(t);
  game.requestFrame(0);
}
function gather(t: Tile) {
  disarmTap();
  tick();
  const active = state.chargeMode || merchantPower(state) > 1;
  const amount = settlementTapGold(state, t, lastReport?.villages);
  const error = tapSettlement(state, t, lastReport);
  if (error) return fail(error);
  if (scene.hasSelection && selected.building === "manor" && tool === "inspect")
    showJournal(true);
  if (amount) {
    save("balances");
    repaintTap(t, active);
    scene.floating(t, "+" + number(amount));
  } else scene.floating(t, "Запас пуст");
  render(lastReport);
  renderArt();
}
let roadTarget: Tile | undefined;
let roadBudget = 0;
function roadPreview(t?: Tile) {
  if (tool !== "road") return;
  roadTarget = t;
  roadBudget = state.resources.gold;
  const from = scene.roadStart;
  const plan =
    from && t && (from !== t || !t.building)
      ? planRoad(state, from, t)
      : undefined;
  scene.showPlan(plan);
  const el = $("#route-info");
  const tooLittle = !!from && roadBudget < COSTS.road.gold;
  el.classList.toggle("error", !!plan?.error || tooLittle);
  if (
    pendingTap &&
    (!t || t === pendingTap.tile) &&
    pendingTap.action === "demolish"
  ) {
    el.classList.remove("error");
    el.textContent = tapHint(pendingTap.tile, "demolish");
  } else if (plan?.error) el.textContent = plan.error;
  else if (tooLittle)
    el.textContent = `На один участок нужно ${COSTS.road.gold} золота.`;
  else if (plan?.earthworks.price)
    el.innerHTML = `Дорога с расчисткой ${amount(coins(plan.price))}`;
  else if (plan?.earthworks.hills)
    el.innerHTML = `Расчистка бесплатна · Дорога ${amount(coins(plan.price))}`;
  else if (plan)
    el.innerHTML = `Дорога × ${plan.sites.length - plan.bridges} ${plan.bridges ? " · Мост × " + plan.bridges : ""} ${amount(coins(plan.price))}`;
  else
    el.textContent = !from
      ? "Выберите начало дороги или первый берег"
      : isSettlement(from)
        ? "Выберите конец дороги · Проезд через поселение бесплатный"
        : isPassage(from)
          ? "Выберите конец дороги · Проезд через здание бесплатный"
          : from.building
            ? "Выберите конец дороги · Цены за весь путь"
            : "Выберите конец дороги или снова А для одного участка";
}
scene.gestureStarted = () => {
  lastPlotTap = undefined;
  scene.stopHold();
  disarmTap();
};
scene.hovered = (t) => {
  if (t !== roadTarget) roadPreview(t);
};

// A map tap can confirm only the action offered by the preceding tap.
// Focus, keyboard navigation and hovering over an endpoint never arm it.
function disarmTap() {
  if (!pendingTap) return;
  pendingTap = undefined;
  $("#tap-hint").hidden = true;
  if (tool === "road") roadPreview();
}

// Even in quick mode, show the lost harvest before replacing wheat with a home.
function quickPlacement(t: Tile) {
  return (
    quick &&
    !sitePlan &&
    tool !== "inspect" &&
    tool !== "clear" &&
    (tool !== "house" || !stats(state).plantedFields.has(t))
  );
}

function tapAction(t: Tile): TapAction | undefined {
  if (!t.revealed || tool === "clear") return;
  if (tool === "road") {
    if (scene.roadStart && scene.roadStart !== t) return;
    if (isRoute(t)) return "demolish";
    return;
  }
  if (isRoute(t)) return "demolish";
  if (tool !== "inspect")
    return !quickPlacement(t) && !buildError(state, t, tool, false, planting)
      ? "build"
      : undefined;
  if (t.ruined) return "restore";
  // Inspecting a resource or producer repeatedly must never remove it.
  if (canClear(t) || isWorkshop(t) || isCraft(t.building) || isDecoration(t))
    return;
  if (canDemolish(t)) return "demolish";
  if (t.fallow) return "sow";
  if (!t.building && stats(state).plantedFields.has(t)) return "demolish";
}

function tapHint(t: Tile, action: TapAction) {
  const again = "Ещё раз по клетке — ";
  if (action === "restore")
    return again + "восстановить постройку за указанную цену";
  if (
    action === "build" &&
    tool !== "inspect" &&
    tool !== "clear" &&
    buildCost(state, tool, planting).gems
  )
    return again + "подтвердить покупку за гемы";
  if (action === "build")
    return again + (tool === "forest" ? "посадить лес" : "построить");
  if (action === "sow") return again + "возобновить посев";
  const plan = demolitionPlan(state, t);
  let warning = "";
  if (plan?.bridges && t.building !== "bridge") warning += " и разобрать мост";
  if (plan?.disconnected)
    warning +=
      plan.disconnected === 1
        ? " · Деревня потеряет связь"
        : " · Деревень без связи — " + plan.disconnected;
  if (plan && plan.population < 0)
    warning += " · Жители −" + number(-plan.population);
  const other =
    tool === "road" && t.building === "road" ? "Выберите конец пути. " : "";
  return other + again + demolitionLabel(t).toLowerCase() + warning;
}

function performTap(action: TapAction) {
  disarmTap();
  if (action === "build") {
    if (tool !== "inspect" && tool !== "road" && tool !== "clear")
      place(selected, tool);
    return;
  }
  tick();
  if (action === "restore") {
    const e = restoreLandmark(state, selected);
    if (e)
      return fail(
        e,
        e === PAYMENT_ERROR.restoration && isLandmark(selected)
          ? restorationCost(state, selected.building)
          : undefined,
      );
    return changed(
      isConnected(state, selected)
        ? "Постройка восстановлена."
        : "Постройка восстановлена. Подведите дорогу.",
    );
  }
  if (action === "sow") {
    const error = resumeFarming(state, selected);
    if (error) return fail(error);
    return changed(
      stats(state).fields.has(selected)
        ? "Поле снова засеяно."
        : "Ферма сможет засеять этот луг.",
    );
  }
  const building = selected.building;
  const error = demolish(state, selected);
  if (error) return fail(error);
  if (tool === "road") setTool("road");
  changed(
    building
      ? "Участок освобождён."
      : "Пшеница убрана. Посев можно возобновить в карточке луга.",
  );
}

// Position only on frames the game already draws. The two-second timeout
// still expires on a stationary map with animations switched off.
function showTimber(t: Tile, amount: number) {
  const note = document.createElement("div");
  note.className = "timber-gain";
  note.setAttribute("role", "status");
  const early = state.level < UNLOCK.lumber;
  note.innerHTML = `${resourceImage("wood")}<span>+${number(amount)} древесины${early ? ` <small>(в запас до ур. ${UNLOCK.lumber})</small>` : ""}</span>`;
  document.body.append(note);
  const margin = note.offsetWidth / 2 + 5;
  const height = note.offsetHeight + 35;
  const position = () => {
    const { x, y } = scene.tileAnchor(t);
    note.hidden = x < 0 || y < 0 || x > innerWidth || y > innerHeight;
    note.style.left = Math.max(margin, Math.min(innerWidth - margin, x)) + "px";
    note.style.top =
      Math.max($("#game").getBoundingClientRect().top + height, y) + "px";
  };
  position();
  game.events.on(Phaser.Core.Events.POST_RENDER, position);
  window.setTimeout(() => {
    game.events.off(Phaser.Core.Events.POST_RENDER, position);
    note.remove();
  }, 2000);
}

function confirmClearance() {
  tick();
  const gain = earthworksPlan(state, [selected], true);
  const error = clearTerrain(state, selected, true);
  if (error) return fail(error, gain.locked ? undefined : gain.cost);
  if (gain.wood) {
    hideToast();
    changed();
    return showTimber(selected, gain.wood);
  }
  const reward = clearanceReward(state, gain);
  changed(
    reward
      ? `${reward} · В запасе — ${number(state.clay)}`
      : "Земля расчищена.",
  );
}

function pickRoad(t: Tile) {
  const from = scene.roadStart;
  if (!t.building && t.terrain === "water") {
    const options = bridgePlans(state, t, from);
    if (options.length) {
      roadPreview();
      if (options.length === 1) scene.showPlan(options[0]);
      $("#route-info").classList.remove("error");
      $("#route-info").textContent = options.length > 1
        ? "Выберите направление моста"
        : "Выберите мост в карточке или нажмите на дальний берег";
      foldInspector(false);
      renderInspector();
      renderArt();
      return;
    }
  }
  if (!from || (from === t && !!t.building)) {
    if (!from && t.building === "bridge") {
      roadPreview();
      renderInspector();
      renderArt();
      return;
    }
    const error = endpointError(state, t);
    // A drag or a dismissed dialog cancels a pending removal. A new
    // map tap on A must still let the player continue towards B.
    if (!error) scene.setTool("road", from && !pendingTap ? undefined : t);
    roadPreview(
      !from && !error && !t.building && t.terrain === "hill" ? t : undefined,
    );
    if (error) {
      $("#route-info").textContent = error;
      $("#route-info").classList.add("error");
    }
    renderInspector();
    renderArt();
    return;
  }
  requestRoad();
}

let pickedBend: Axis | undefined;
function selectedRoadPlan() {
  const from = scene.roadStart;
  return planRoad(state, from ?? selected, selected, {
    bend: pickedBend,
  });
}

// Losing a hill still needs consent when road grading is free.
function roadClearsLand(plan: RoadPlan) {
  return plan.earthworks.hills > 0 || plan.earthworks.forests > 0;
}

function requestBridge(axis: Axis) {
  if (!scene.hasSelection || (tool !== "inspect" && tool !== "road")) return;
  tick();
  const water = selected;
  const start = scene.roadStart;
  const quote = bridgePlans(state, water, start).find((p) => p.axis === axis);
  if (!quote) return;
  if (quote.error) return fail(quote.error, { gold: quote.price });
  const fields = stats(state).fields;
  const finish = () => layRoad(quote, water, true);
  if (!roadClearsLand(quote) && !quote.sites.some((t) => fields.has(t)))
    return finish();

  // Only a change to the banks needs an extra decision. Closing the
  // dialog keeps the selected river and any active starting point.
  modal(roadPanel(state, quote));
  const dialog = $<HTMLDialogElement>("#modal");
  const cancel = $("#road-cancel");
  cancel.focus({ preventScroll: true });
  cancel.onclick = () => dialog.close();
  $("#road-confirm").onclick = () => {
    if (!dialog.open) return;
    dialog.close();
    if (!scene.hasSelection || water !== selected || start !== scene.roadStart) return;
    tick();
    finish();
  };
}

function requestRoad(source: "map" | "card" | "confirm" = "map") {
  if (tool !== "road") return;
  tick();
  const from = scene.roadStart;
  const t = selected;
  const confirmed = source === "confirm";
  if (!confirmed) pickedBend = undefined;
  const quote = selectedRoadPlan();
  if (
    source === "map" &&
    !quote.earthworks.locked &&
    quote.price > state.resources.gold
  )
    shortfall({ gold: quote.price }, scene.tileAnchor(t));
  if (!from && source === "map" && quote.error) return fail(quote.error);
  if (
    !confirmed &&
    (source === "card" || quote.turn || (quote.price && roadClearsLand(quote)))
  ) {
    roadPreview(t);
    renderInspector();
    renderArt();
    showMenu("pave");
    return;
  }
  layRoad(quote, t, confirmed);
}

function layRoad(quote: RoadPlan, t: Tile, confirmed: boolean) {
  const before = stats(state).villagePopulation;
  // An invalid plan can stop at the edge of a chart. Never commit that
  // partial path as if the player had selected a shorter route.
  const plan = quote.error
    ? quote
    : buildRoad(state, quote.path[0], quote.path.at(-1)!, {
        hire: confirmed,
        bend: quote.turn ? quote.axis : undefined,
      });
  if (plan.error) {
    roadPreview(t);
    render();
    renderArt();
    return;
  }
  const added = stats(state).villagePopulation - before;
  const reward = clearanceReward(state, plan.earthworks);
  const message =
    (plan.bridges === 1 && plan.sites.length === 1 ? "Мост готов" :
      plan.bridges ? "Дорога и мост готовы" : "Дорога готова") +
    " · −" +
    number(plan.price) +
    " золота" +
    (reward ? ` · ${reward}` : "");
  setTool(added || tool === "inspect" ? "inspect" : "road");
  scene.floating(t, added ? "+" + number(added) : "−" + plan.price);
  changed(message + (added ? ` · +${number(added)} жителей` : ""));
}
function deselectPlot() {
  lastPlotTap = undefined;
  releaseHold();
  disarmTap();
  scene.deselect();
  showJournal(false);
  if (tool !== "inspect") setTool("inspect");
  const card = $(".inspector");
  card.hidden = true;
  foldInspector(false);
  $("#tile-expand").setAttribute("aria-expanded", "false");
  hideToast();
  // Empty these as well as hiding the card. Layout rules and shortcuts
  // must not see the previous actions or their production/road overlays.
  for (const id of ["#tile-action", "#tile-detail", "#tile-yield"]) markup(id, "");
  renderInspector();
  $("#game").focus({ preventScroll: true });
}
$("#deselect").addEventListener("click", deselectPlot);
function cancelConstruction() {
  scene.stopHold();
  disarmTap();
  if (tool === "inspect") return;
  setTool("inspect");
  $("#game").focus({ preventScroll: true });
}
$("#cancel-road").addEventListener("click", cancelConstruction);
$("#road-remove").addEventListener("click", () => {
  if (tool === "road" && isRoute(selected)) showMenu("demolish");
});
$("#game").addEventListener("contextmenu", (e) => {
  if (tool === "inspect" && !pendingTap) {
    if (e.pointerType === "touch") e.preventDefault();
    return;
  }
  e.preventDefault();
  cancelConstruction();
});
document.addEventListener("keydown", (e) => {
  if ($<HTMLDialogElement>("#modal").open || e.defaultPrevented) return;
  if (e.key === "Escape") {
    if (e.repeat) return;
    return tool === "inspect" ? deselectPlot() : cancelConstruction();
  }
  if (
    !e.ctrlKey &&
    !e.altKey &&
    !e.metaKey &&
    !(e.target as Element).closest?.(
      "input,textarea,select,[contenteditable]",
    ) &&
    ["+", "=", "-", "0"].includes(e.key)
  ) {
    e.preventDefault();
    if (e.key === "0") scene.focusOn(getTile(state, 0, 0)!);
    else scene.zoomBy(e.key === "-" ? 1 / 1.15 : 1.15);
    return;
  }
  if (
    (e.code !== "Space" && e.key !== " ") ||
    e.ctrlKey ||
    e.altKey ||
    e.metaKey ||
    e.shiftKey
  )
    return;
  // Keep the native Space action on focused controls and never repeat a tap
  // while a key is held. Panning away from home doesn't change the selection.
  if (
    (e.target as Element).closest?.(
      "button,a,input,textarea,select,[contenteditable]",
    )
  )
    return;
  e.preventDefault();
  if (
    e.repeat ||
    tool !== "inspect" ||
    !scene.hasSelection ||
    $(".game-layout").classList.contains("overview")
  ) return;
  // Closed villages are exploration targets, even when their other
  // quarters already touch the road. Never pay from a different town.
  if (!selected.revealed) return explore(selected);
  if (selected.building === "manor" || selected.building === "village")
    gather(selected);
});
function place(t: Tile, building: Buildable, level = planting) {
  const price = buildCost(state, building, level).gems;
  if (!price) return finishPlacement(t, building, level);
  const error = buildError(state, t, building, false, level);
  if (error) return fail(error, { gems: price });
  const oldBuilding = t.building;
  const sourceTool = tool;
  const sourceLevel = planting;
  modal(gemBuildingConfirmation(state, t, building, price, level));
  const dialog = $<HTMLDialogElement>("#modal");
  const cancel = $("#decoration-cancel");
  cancel.focus({ preventScroll: true });
  cancel.onclick = () => dialog.close();
  $("#decoration-confirm").onclick = () => {
    if (!dialog.open) return;
    dialog.close();
    if (
      t === selected &&
      tool === sourceTool &&
      t.building === oldBuilding &&
      planting === sourceLevel &&
      buildCost(state, building, level).gems === price
    )
      finishPlacement(t, building, level);
  };
}
function finishPlacement(t: Tile, building: Buildable, level: ForestLevel) {
  tick();
  const error = build(state, t, building, false, level);
  if (error) return fail(error);
  if (sitePlan === t) setTool("inspect");
  changed(
    `${building === "forest" ? forestKind(t).name : BUILDINGS[building].name}. Работы завершены!`,
  );
}
function doUpgrade() {
  tick();
  const error = upgrade(state, lastTick);
  if (error) return fail(error);
  selected = getTile(state, 0, 0)!;
  setTool("inspect");
  scene.focusOn(selected);
  changed();
  scene.festival(selected);
  showPromotion();
}

function showPromotion() {
  const art = $("#tile-image").dataset.composite ?? selectedArt(selected);
  modal(levelUpPanel(state, art));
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
let lastReport: ReturnType<typeof stats> | undefined;
function render(previous?: ReturnType<typeof stats>) {
  if (artTrial) {
    $("#art-level").textContent = "Ур. " + state.level + " / 11";
    $<HTMLButtonElement>("#art-back").disabled = state.level <= 1;
    $<HTMLButtonElement>("#art-next").disabled = state.level >= 11;
    for (const id of ["current", "iso", "yard"])
      $("#art-" + id).setAttribute("aria-pressed", String(townLook === id));
  }
  $(".game-layout").classList.toggle("first-steps", !demo && state.level === 1);
  const info = (lastReport = stats(state, previous));
  renderResources(state, info);
  displayCharges();
  refreshFinds(Date.now(), info.villages);
  $(".game-layout").classList.toggle(
    "growth",
    state.level >= 9 && (!demo || demo.name === "levels"),
  );
  const chapter = state.level <= CHAPTER_LEVELS;
  const target = chapter ? CHAPTER_LEVELS : LEVEL_CAP;
  $("#quest-count").textContent =
    state.level > LEVEL_CAP
      ? `Ур. ${state.level}`
      : `${state.level} / ${target}`;
  if (!demo || demo.name === "levels") {
    markup("#quest-content", journal(state, info));
    const quest = $("#quest-content");
    const summary = $("#quest-toggle span");
    const title =
      state.level === 1 && !quest.querySelector("#upgrade")
        ? "Нажмите на поместье"
        : (quest.querySelector("h2")?.textContent ?? "Летопись долины");
    if (summary.textContent !== title) {
      summary.textContent = title;
      $("#quest-toggle").setAttribute("aria-expanded", "false");
    }
  }
  $("#level-name").textContent = LEVEL_NAMES[state.level - 1];
  $("#level-caption").textContent =
    `Уровень ${state.level} · Сила ${strength(state)}`;
  const start = chapter ? 0 : Math.floor((state.level - 1) / 10) * 10;
  markup(
    "#level-dots",
    LEVEL_NAMES.slice(start, chapter ? CHAPTER_LEVELS : start + 10)
      .map(
        (_, n) => `<i class="${start + n < state.level ? "filled" : ""}"></i>`,
      )
      .join(""),
  );
  const research = $<HTMLButtonElement>('[data-tool="improve"]');
  research.disabled = state.level < IMPROVEMENTS.purse.level;
  research.querySelector("small")!.textContent = research.disabled
    ? "С уровня " + IMPROVEMENTS.purse.level
    : "Исследования";
  for (const id of ["road", "forest"] as const) {
    const button = $<HTMLButtonElement>(`[data-tool="${id}"]`);
    button.disabled = state.level < UNLOCK[id];
    button.querySelector("small")!.textContent = button.disabled
      ? "С уровня " + UNLOCK[id]
      : id === "road"
        ? "И мосты · " + COSTS.road.gold
        : plantableForests(state).length > 1
          ? "Выбрать лес"
          : COSTS.forest.gold + " золота";
  }
  // A nine-second payment can make a longer road affordable while A is selected.
  if (scene.roadStart && roadBudget !== state.resources.gold) {
    scene.redraw();
    roadPreview(roadTarget);
  }
  renderInspector(info);
  updateMenu();
}
function renderInspector(info?: ReturnType<typeof stats>) {
  if (!scene.hasSelection) {
    $("#road-remove").hidden = true;
    $(".map-instructions").textContent =
      tool === "inspect" ? "Нажмите на клетку, чтобы выбрать её" :
      tool === "road" ? "Выберите начало дороги или первый берег" :
      tool === "clear" ? "Снос без подтверждений · Выберите участок" :
      "Выберите место на карте";
    return;
  }
  info ??= stats(state);
  const t = selected;
  // Coordinates describe the selected plot, even when its building
  // shares one level and one price across all four corners.
  const coordinates = `X ${t.x} · Y ${t.y}`;
  $("#coordinates").textContent = coordinates;
  $("#compact-coordinates").textContent = coordinates;
  const landscape = REGIONS[regionAt(t)];
  const known = t.revealed || scene.sightAt(t) !== undefined;
  $("#region").textContent = known
    ? t.biome
      ? BIOME_NAME[t.biome]
      : landscape.name
    : "За туманом";
  $("#region").title = known ? landscape.hint : "";
  const view = tilePanel(
    state,
    t,
    tool,
    info,
    scene.roadStart,
    scene.sightAt(t),
    planting,
  );
  $("#tile-title").textContent = view.title;
  const rank = $("#town-rank");
  const town = t.revealed && tool === "inspect" ? townCentre(state, t) : undefined;
  const level = town?.building === "manor" ? state.level :
    town?.building === "village" ? (town.rank ?? 1) : 0;
  rank.hidden = !level;
  if (level) {
    rank.textContent = String(level);
    rank.setAttribute("aria-label", `Уровень ${level}`);
  }
  $("#tile-description").textContent = view.description;
  $("#tile-kicker").textContent = view.kicker;
  $("#tile-tag").textContent = view.tag;
  markup("#tile-yield", view.yieldPanel ?? "");
  markup("#tile-detail", view.detail);
  markup(
    "#tile-action",
    view.actions +
      (sitePlan
        ? '<button id="back-to-site" class="secondary">К вариантам</button>'
        : ""),
  );
  fillArt($("#tile-detail"));
  $(".map-instructions").textContent = mapHint(t, info.roads, info.villages);
  const remove = $("#road-remove");
  remove.hidden =
    tool !== "road" ||
    !isRoute(t) ||
    (!!scene.roadStart && scene.roadStart !== t);
  if (!remove.hidden) {
    remove.title = demolitionLabel(t);
    remove.setAttribute("aria-label", remove.title);
  }
  if (
    pendingTap?.action === "build" &&
    document.querySelector<HTMLButtonElement>("#do-action")?.disabled
  )
    disarmTap();
  const hint = $("#tap-hint");
  hint.hidden = !pendingTap || tool === "road";
  if (pendingTap && !hint.hidden)
    hint.textContent = tapHint(t, pendingTap.action);
}

function mapHint(t: Tile, roads: Set<string>, villages: number) {
  if (tool === "clear")
    return "Снос без подтверждений · Для выхода нажмите на топор ещё раз";
  const mouse = window.matchMedia("(pointer:fine)").matches;
  if (
    (t.revealed && t.building === "manor" && tool === "inspect") ||
    tool === "forest"
  ) {
    if (state.level === 4) return "Галочки · клетки леса по всей карте";
    if (state.level === 10)
      return "Галочки · лес и вода в пределах 5 клеток от столицы";
  }
  if (
    t.revealed &&
    t.building === "village" &&
    tool === "inspect" &&
    isConnected(state, t, roads)
  ) {
    const village = townCentre(state, t);
    const radius = specialtyRadius(village.rank);
    if (!radius)
      return `Специализация откроется на ${HEART_LEVEL}-м уровне деревни`;
    if (scene.viewingVillageTask)
      return village.rank === 7
        ? "Задание · Откройте земли внутри контура"
        : "Задание · Галочками отмечены лес и вода в радиусе 5";
    const role = village.specialty;
    if (role === "gold")
      return "Торговцы · +25% золота этой деревне каждые 9 сек";
    return role
      ? `Галочки · хозяйства с бонусом в радиусе ${radius} клеток`
      : `Зона помощи · ${radiusLabel(radius)} от края деревни`;
  }
  if (mouse && tool !== "inspect")
    return "Правая кнопка мыши или Esc отменяет строительство";
  if (tool === "road")
    return "Выберите две точки · Для поворота сравните два маршрута";
  if (!t.revealed)
    return canReveal(state, t)
      ? state.hideLandPrices
        ? "Цена указана в карточке · Удерживайте клетку для разведки"
        : state.showLandTotal
          ? "На карте показан остаток до открытия клетки"
          : "Цена за следующий клик · Удерживайте для разведки"
      : "Открывайте соседние земли, чтобы подойти ближе";
  if (
    mouse &&
    (t.building === "manor" || t.building === "village") &&
    isConnected(state, t, roads)
  )
    return townCentre(state, t).goldClicks === 0
      ? "Запас пуст · Подождите до следующей выплаты"
      : `Клик по поселению или пробел · +${settlementTapGold(state, t, villages)} золота`;
  return state.level === 1
    ? "Нажимайте на поместье для сбора золота"
    : "Перетаскивайте карту · Нажимайте на клетки у границы владений";
}
const artURL = new Map<string, string>();
function textureURL(name: string) {
  name = flagTexture(name, state.banner);
  if (!game?.textures?.exists(name)) return;
  if (!artURL.has(name)) {
    const source = (key: string) =>
      game.textures.get(key).getSourceImage() as HTMLCanvasElement;
    const canvas = forestFamily(name) ? forestTile(name, source) : source(name);
    artURL.set(name, canvas.toDataURL());
  }
  return artURL.get(name);
}
function fillArt(root: ParentNode = document) {
  root.querySelectorAll<HTMLImageElement>("img[data-art]").forEach((img) => {
    const url = textureURL(img.dataset.composite ?? img.dataset.art!);
    if (url && img.getAttribute("src") !== url) img.src = url;
  });
}
function selectedArt(t: Tile) {
  if (t.find && (t.revealed || scene.sightAt(t) !== undefined))
    return findSprite(t)!;
  if (!t.revealed) {
    if (scene.sightAt(t) === undefined) return "fog";
    if (t.building === "village" && townCells(state, t).length === 4)
      return townTexture(scene, state, t);
    const site = lostSite(state, t);
    return site ? "ruined-" + site : ruinTexture(t);
  }
  if (
    (t.building === "manor" || t.building === "village") &&
    townCells(state, t).length === 4 &&
    scene.textures
  )
    return townTexture(scene, state, t);
  if (t.building === "manor") return singleManorTexture(scene, state);
  if (t.ruined) return "ruined-" + t.building;
  if (
    t.building === "tower" &&
    state.improvements.scouts &&
    scene.textures?.exists("tower-scout")
  )
    return "tower-scout";
  if (t.building === "bridge") return "bridge-" + t.bridgeAxis;
  if (t.building === "quarry") return quarryTexture(t);
  if (t.building) return t.building;
  if (isGemSite(t)) return "gemVein";
  if (t.terrain === "vein" && (tool === "mine" || tool === "royalMine"))
    return tool;
  if (tool === "quarry" && (t.terrain === "hill" || isMountain(t)))
    return quarryTexture(t);
  if (tool === "tower" && t.terrain === "hill" && !isMountain(t)) return tool;
  if (isMountain(t)) return mountainTexture(t);
  if (t.terrain === "forest" && !t.building) return forestTexture(t);
  if (t.terrain !== "grass") return t.terrain;
  if (tool === "forest") return forestTexture(t, planting);
  if (
    tool === "farm" ||
    tool === "lumber" ||
    tool === "house" ||
    DECORATIONS.some((d) => d === tool)
  )
    return tool;
  return stats(state).plantedFields.has(t) ? "field" : "grass0";
}
function renderArt() {
  if (!scene.hasSelection) return;
  const img = $<HTMLImageElement>("#tile-image");
  if (tool === "clear") {
    if (img.dataset.art !== "clear") {
      img.dataset.art = "clear";
      delete img.dataset.composite;
      img.src = "/icons/tools/clear.svg";
      img.classList.remove("terrain-art");
      $(".tile-art").classList.remove(
        "has-courtyard",
        "town-pedestal",
        "forest-preview",
        "land-pedestal",
      );
    }
    return;
  }
  const name = flagTexture(selectedArt(selected), state.banner);
  let composite: string | undefined;
  if (selected.revealed && name.startsWith("town-")) {
    const { capital, level, alternate, withYard } = courtyardStyle(
      state,
      selected,
    );
    if (withYard) {
      const roads = courtyardRoads(state, townMidpoint(state, selected));
      composite = courtyardTexture(
        scene,
        capital,
        level,
        alternate,
        name,
        roads,
      );
    }
  }
  if (
    img.dataset.art === name &&
    img.dataset.composite === composite &&
    img.hasAttribute("src")
  )
    return;
  img.dataset.art = name;
  if (composite) img.dataset.composite = composite;
  else delete img.dataset.composite;
  $(".tile-art").classList.toggle("has-courtyard", !!img.dataset.composite);
  $(".tile-art").classList.toggle("town-pedestal", name.startsWith("town-"));
  const forest = !!forestFamily(name);
  $(".tile-art").classList.toggle("forest-preview", forest);
  $(".tile-art").classList.toggle(
    "river-find",
    name === "wreck-boat" || name === "wreck-ship",
  );
  $(".tile-art").classList.toggle(
    "land-pedestal",
    selected.revealed &&
      !forest &&
      !name.startsWith("town-") &&
      !["water", "grass0", "field", "road", "bridge-x", "bridge-y"].includes(
        name,
      ),
  );
  fillArt();
  img.classList.toggle(
    "terrain-art",
    [
      "fog",
      "water",
      "grass0",
      "field",
      "road",
      "bridge-x",
      "bridge-y",
    ].includes(name),
  );
}
// The action can replace its own DOM while pressed. Listen for release
// outside the button as well and suppress the extra click after a hold.
let actionPress: { x: number; y: number } | undefined;
let heldAction = false;
function releaseHold() {
  scene.stopHold();
  actionPress = undefined;
}
window.addEventListener("pointerup", releaseHold, true);
window.addEventListener("pointercancel", releaseHold, true);
window.addEventListener("blur", releaseHold);
window.addEventListener(
  "pointermove",
  (e) => {
    if (
      actionPress &&
      Math.hypot(e.clientX - actionPress.x, e.clientY - actionPress.y) > 7
    ) {
      heldAction = true;
      releaseHold();
    }
  },
  true,
);
$("#tile-action").addEventListener("pointerdown", (e) => {
  releaseHold();
  heldAction = false;
  const button = (e.target as Element).closest("button");
  if (
    e.button !== 0 ||
    !e.isPrimary ||
    !button ||
    button.disabled ||
    !["tap", "reveal"].includes(button.dataset.action ?? "")
  )
    return;
  actionPress = { x: e.clientX, y: e.clientY };
  scene.startHold(selected, () => {
    heldAction = true;
  });
});
$("#tile-action").addEventListener("contextmenu", (e) => {
  if (actionPress) e.preventDefault();
});
$("#tile-action").addEventListener("click", (e) => {
  if (heldAction && e.detail > 0) {
    heldAction = false;
    return;
  }
  const button = (e.target as Element).closest("button");
  if (!button || button.disabled) return;
  if (button.id === "back-to-site" || button.id === "end-clear")
    return setTool("inspect");
  const action = button.dataset.action;
  if (action === "route") {
    disarmTap();
    pickRoad(selected);
  }
  if (action === "salvage" && isSalvage(button.dataset.salvage)) {
    if (e.detail > 1 || tool !== "inspect") return;
    tick();
    const receipt = salvage(
      state,
      selected,
      button.dataset.salvage,
      stats(state).income.gold,
    );
    if (!receipt) return renderInspector();
    changed();
    return announceFind(receipt, selected);
  }
  if (action === "tap") gather(selected);
  if (action === "reveal") explore(selected);
  if (action === "clear" && selected.terrain === "forest")
    return confirmClearance();
  if (action === "clear" || action === "demolish") showMenu(action);
  if (action === "sow" || action === "build" || action === "restore")
    performTap(action);
});
function planHere(b: Buildable, level?: ForestLevel) {
  if (!sitePlans(state, selected).includes(b)) return;
  if (
    b === "royalMine" &&
    selected.building === "mine" &&
    (tool === "inspect" || tool === b)
  )
    return place(selected, b);
  if (tool !== "inspect") return;
  if (b === "road") {
    setTool("road");
    pickRoad(selected);
    return;
  }
  if (b === "forest" && level && !plantableForests(state).includes(level))
    return;
  // The chosen plot and blueprint are already known. Go straight to
  // the single gem quote, keeping the tool only for repeat placement.
  if (buildCost(state, b, level).gems) {
    if (quick) setTool(b, undefined, level);
    return place(selected, b, level);
  }
  setTool(b, quick ? undefined : selected, level);
  if (!buildError(state, selected, b, false, planting)) {
    pendingTap = { tile: selected, tool: b, action: "build" };
    renderInspector();
  } else warnPlacement();
}
$("#tile-detail").addEventListener("click", (e) => {
  const button = (e.target as Element).closest("button");
  const id = button?.id;
  if (button?.dataset.watch === "31") return startWatch(31);
  if (id === "site-menu") return showMenu("site");
  if (button?.dataset.bridge === "x" || button?.dataset.bridge === "y")
    return requestBridge(button.dataset.bridge);
  if (button?.dataset.plan)
    return planHere(
      button.dataset.plan as Buildable,
      button.dataset.tree
        ? (Number(button.dataset.tree) as ForestLevel)
        : undefined,
    );
  if (id === "collect-gems") {
    tick();
    const error = collectMine(state, selected);
    if (error) return fail(error);
    scene.floating(selected, "+" + gemYield(selected));
    changed("Самоцветная шахта · +" + gemYield(selected) + " гем.");
    return;
  }
  if (id === "show-village-area") return focusArea(selected);
  if (id === "show-village-task") return focusArea(selected, true);
  if (id === "grow-forest") return showMenu("grove");
  if (id === "specialty" || id === "workshop") return showMenu(id);
  if (id === "tower-finding") {
    const to = towerDiscovery(state, selected);
    if (to) {
      setTool("inspect");
      scene.focusOn(to);
    }
    return;
  }
  if (id === "repair-link") return showMenu("repair");
  if (!(e.target as Element).closest("#village-upgrade")) return;
  tick();
  const error = upgradeVillage(state, selected);
  if (error) fail(error);
  else {
    const town = townCentre(state, selected);
    scene.viewingVillageTask = false;
    const stageName = [
      "Хижина и яблоня",
      "Ставни с цветами",
      "Крыльцо и тропинка",
      "Цветы у дома",
      "Поросёнок во дворе",
      "Кормушка с сеном",
      "Колодец и выбор занятия",
      "Поленница",
      "Амбар и изгородь",
      "Новая кровля",
      "Ель у дома",
    ][town.rank! - 1];
    const stage =
      stageName && townCells(state, town).length === 4 ? " · " + stageName : "";
    changed("Деревня · Уровень " + town.rank + stage);
    scene.festival(selected);
  }
});
function focusArea(target: Tile, villageTask = false) {
  setTool("inspect");
  scene.focusOn(target);
  const mobile = window.matchMedia("(max-width: 760px)").matches;
  if (mobile) foldInspector(true);
  const frame = $("#game").getBoundingClientRect();
  const journal = $(".quest-card").getBoundingClientRect();
  const card = $(".inspector").getBoundingClientRect();
  // These panels float above the canvas. Only use the unobstructed space.
  scene.frameArea(
    target,
    {
      width: mobile ? frame.width - 22 : card.left - journal.right - 42,
      top: mobile && journal.height ? journal.bottom - frame.top + 10 : 55,
      bottom: mobile ? card.top - frame.top - 10 : frame.height - 55,
    },
    villageTask,
  );
  render();
}
$("#quest-content").addEventListener("click", (e) => {
  const id = (e.target as Element).closest("button")?.id;
  if (id === "upgrade") doUpgrade();
  if (id === "show-goal-area") return focusArea(getTile(state, 0, 0)!);
  if (id === "guide") {
    const guide = firstRoute(state, stats(state));
    if (!guide) return;
    setTool(guide.road ? "road" : "inspect");
    scene.focusOn(guide.road ? getTile(state, 0, 2)! : guide.tile);
  }
});

function modal(content: string) {
  lastPlotTap = undefined;
  hideZoom();
  releaseHold();
  disarmTap();
  pendingStudy = undefined;
  panel = undefined;
  const body = $("#modal-body");
  body.innerHTML = content;
  fillArt(body);
  const dialog = $<HTMLDialogElement>("#modal");
  const ok = body.querySelector<HTMLButtonElement>("#level-ok, #return-ok");
  if (ok) {
    dialog.setAttribute(
      "aria-labelledby",
      ok.id === "return-ok" ? "return-title" : "level-title",
    );
    ok.onclick = () => dialog.close();
  } else dialog.removeAttribute("aria-labelledby");
  dialog.classList.remove("wide");
  dialog.showModal();
  dialog.scrollTop = 0;
  (ok ?? $("#modal-close")).focus({ preventScroll: true });
}
// A background interval may end during a purchase or another unfinished
// action. Credit it immediately, then wait for the existing dialog to close.
type ReturnNotice = { receipt: Receipt; blocked: Tile[] };
const pendingReturns: ReturnNotice[] = [];
let returnNotice: ReturnNotice | undefined;
function showReturn(receipt: Receipt, blocked: Tile[] = []) {
  pendingReturns.push({ receipt, blocked });
  presentReturn();
}
function renderReturn(notice: ReturnNotice) {
  returnNotice = notice;
  const { receipt, blocked } = notice;
  modal(
    homecoming(receipt, !!returnBonus(state, receipt)) + townNotice(blocked),
  );
}
function presentReturn() {
  if (
    !pendingReturns.length ||
    document.hidden ||
    $<HTMLDialogElement>("#modal").open
  )
    return;
  renderReturn(pendingReturns.shift()!);
}
function townNotice(blocked: Tile[]) {
  if (!blocked.length) return "";
  const first = blocked[0];
  return `<h2>Тесная застройка</h2>
    <p>На старой карте есть поселения без места для двора 2×2. Первое находится в точке (${first.x}, ${first.y}). Постройки и угодья сохранены.</p>
    <p>Можно продолжить эту игру. Если освободить место рядом, при следующей загрузке двор расширится. В новой долине у всех поселений сразу будет по четыре клетки.</p>
    <a class="secondary" href="?new=1">Начать с нуля</a>`;
}
$("#modal-close").addEventListener("click", () =>
  ($("#modal") as HTMLDialogElement).close(),
);
$("#modal").addEventListener("click", (e) => {
  if (e.target === $("#modal")) ($("#modal") as HTMLDialogElement).close();
});
function systemHeading(title: string, picture: string, extra = "") {
  return `<header class="system-title ${extra}"><img src="${picture}" alt=""><h2>${title}</h2></header>`;
}

$("#help").addEventListener("click", () =>
  modal(`${systemHeading("Как играть", "/art/crest.svg", "help-title")}
  <ol><li><strong>Соберите золото.</strong> Нажмите 40 раз на поместье. В летописи появится кнопка бесплатного повышения уровня. Над поселением появится золотая полоска. У каждого поселения свой запас нажатий с золотом. Каждые ${TICK_SECONDS} сек деревня восстанавливает ${CLICK_REFILL_PERCENT.village}% полного запаса, замок — ${CLICK_REFILL_PERCENT.manor}%. После повышения запас снова полный. Каждый уровень добавляет ${TEST_BALANCE.tapGoldPerLevel} золота за нажатие. В деревне ставка зависит от её собственного уровня. В режиме «Земли» пробел собирает золото с выбранного поселения или делает один шаг разведки на закрытой клетке.</li>
  <li><strong>Восстановите земли.</strong> Обзор от границы — ${sightRange(state)}. В «Улучшениях» изучите картографию, чтобы видеть дальше. Радиус дозорной башни — ${towerRadius(state)}. Дальние клетки можно осмотреть бесплатно. Исследовать можно клетки, соседние с открытыми. Цены на карте можно скрыть в настройках. Чем дальше от поместья, тем больше очков нужно для открытия. Лес и река могут потребовать больше работы, чем луг. За очко вы платите 100 золота, с каждым рангом «Землемеров» на 2 меньше. С 5-го уровня покупайте силу в «Артели мастеров». Удерживайте клетку или кнопку, чтобы повторять действие. Разведка остановится при открытии или нехватке золота. За последний шаг вы платите только по остатку. Откройте «Ресурсы» и выберите «Сила клика», чтобы увидеть расчёт и выбрать, что показывать на карте — цену нажатия или весь остаток.</li>
  <li><strong>Выберите участок.</strong> Нажмите «Земли», затем открытую клетку. Прокрутите список в карточке или откройте «Построить здесь». На лугу можно посадить лес и строить дома, на холме — поставить башню. На чертеже видна цена. Для покупки за гемы остаётся один шаг — подтвердить сумму. С уровня 4 в меню есть режим быстрой стройки для нескольких участков.</li>
  <li><strong>Проверяйте запасы.</strong> Нажмите на сундук вверху. Справа от количества еды и древесины указан лимит хранения, ниже — поступление за 9 секунд. Нажмите на строку, чтобы узнать подробности.</li>
  <li><strong>Собирайте гемы.</strong> Нажмите на самоцвет вверху, чтобы открыть казну. Гемы и наборы доступны в «Магазине». Ежедневный подарок доступен с 3-го уровня. С 4-го уровня каждый ранг самоцветной кирки добавляет 5 к силе клика.</li>
  <li><strong>Найдите соседей.</strong> На новой карте у поселения четыре клетки с общим уровнем. За восстановление всей деревни вы получите 3 000 золота. Выберите «Дорога», нажмите на поместье и деревню. Для дороги с поворотом выберите один из двух путей. На разорванной дороге выберите «Восстановить связь», чтобы увидеть цену ремонта. Красный знак с разорванной дорогой отмечает здания без связи. Поля остаются на месте, но до ремонта не дают урожая. Поселения пропускают дорогу через себя бесплатно. От деревни можно продолжить путь в любую сторону. Через одно готовое здание дорога проходит бесплатно. Между двумя зданиями оставьте клетку дороги. Выберите одну клетку воды между двумя открытыми берегами и нажмите «Построить мост». Цена включает недостающие подъезды. Для длинного пути можно сразу соединить берега инструментом «Дорога». Второе нажатие по той же свободной клетке строит один участок. Крестик на карточке снимает выделение клетки. Esc отменяет инструмент, а в режиме «Земли» снимает выделение. Подключённая деревня даёт 35 жителей и доход.</li>
  <li><strong>Развивайте долину.</strong> Столица и деревни могут вырасти до уровня ${LEVEL_CAP}. Нажатия на подключённую деревню приносят золото. Условия роста зависят от уровня. Проверьте задание и цену в карточке. С самого начала в задания идут только нажатия, которые принесли золото. «Строительные чертежи» утраивают очки развития. Сила клика помогает только при открытии земель. После повышения столицы в грамоте появятся новые показатели, постройки и исследования. Закройте её кнопкой «ОК». С 7-го уровня деревни можно выбрать специализацию. Знак «!» над деревней означает, что жители ещё ждут вашего выбора. Первый выбор бесплатный. Хлебопашцы и лесники помогают хозяйствам в 4 клетках от края деревни, с 10-го уровня — в 5. Торговцы приносят на 25% больше золота этой деревне каждые 9 секунд.</li>
  <li><strong>Пригласите семью.</strong> Столица и каждая подключённая деревня дают по одному месту для дома. У дороги поселятся четыре человека. Семья приносит 18 золота за 9 секунд или 22, если в двух клетках работает хотя бы одна ферма, лесопилка или золотая шахта. Если из-за нехватки еды общий доход золота снизится, игра не даст построить дом. На поле всегда нужно подтверждение.</li>
  <li><strong>Собирайте урожай.</strong> Ставьте ферму и лесопилку на лугу у дороги. Дорога должна примыкать по стороне. Ферма засевает соседние луга, лесопилка использует соседние леса. У каждой постройки восемь соседей, включая углы. «Дальние поля» расширяют площадь фермы до 5×5, «Лесные делянки» так же расширяют площадь лесопилки. С «Дальними хуторами» обе постройки работают и без дороги. На речном лугу с цветами урожай вдвое выше. Общий участок приносит доход один раз по лучшей выработке. Из работающих ферм, лесопилок и шахт возчики отвозят груз по кратчайшей дороге в ближайшую подключённую деревню. Длина пути на доход не влияет.</li>
  <li><strong>Осмотрите золотую жилу.</strong> В режиме «Земли» нажмите на открытую жилу. С 5-го уровня можно построить обычную шахту у дороги за ${number(COSTS.mine.gold)} золота. Она даёт ${MINE_INCOME} золота за ${TICK_SECONDS} сек. С 8-го уровня доступна королевская шахта за ${COSTS.royalMine.gems} гемов. Она даёт ${ROYAL_MINE_INCOME} золота за тот же срок и работает без дороги. Обычную шахту можно улучшить до королевской прямо в её карточке за те же ${COSTS.royalMine.gems} гемов. Обе шахты защищены от сноса.</li>
  <li><strong>Расчистите участок.</strong> В карточке клетки кнопка «Вырубить лес» срабатывает сразу. Для платной расчистки холма выберите «Убрать камни» и подтвердите цену. В режиме «Земли» повторные нажатия на лес и холм безопасны. Если через них пройдёт дорога, игра попросит подтвердить маршрут. Вырубка бесплатна и даёт +${WOOD_PER_FOREST} древесины за клетку. Запас виден в меню с уровня ${UNLOCK.lumber}. С 5-го уровня землекопов нанимают один раз за ${number(IMPROVEMENTS.earthworks.price)} золота. Расчистка каждого холма стоит ${number(FLATTEN_GOLD)} золота и приносит 1 глину. «Дорожные мастера» убирают эту плату при строительстве дороги. Горы можно сносить с ${MOUNTAIN_LEVEL}-го уровня. Золотые жилы и шахты защищены от расчистки и сноса.</li>
  <li><strong>Подтвердите действие.</strong> Для стройки или сноса дома нажмите на клетку ещё раз или воспользуйтесь карточкой. Дорогу можно убрать и в режиме «Дорога», даже без связи с поместьем.</li>
  <li><strong>Освободите клетку.</strong> Выберите постройку, дорогу, мост или пшеничное поле в режиме «Земли». В карточке можно посмотреть последствия сноса и подтвердить его. Затраченные ресурсы не возвращаются. Поместье и деревни защищены.</li>
  <li><strong>Расчистите несколько клеток.</strong> Выберите топор «Снос» на карте. В этом режиме каждое нажатие сразу убирает доступный объект, включая ферму, дорогу и мост. Плата за работы на холме сохраняется. Чтобы выйти, нажмите на топор ещё раз, нажмите Esc или правую кнопку мыши.</li>
  <li><strong>Исследуйте находки.</strong> В «Статистике» нажмите «Находки на карте», чтобы перейти к видимым объектам. Сундук открывается в конце разведки. У руин и обломков есть отдельная кнопка разбора с ценой и наградой. На вкладке «За просмотр» можно проверить награды без рекламы.</li>
  <li><strong>Следите за запасами.</strong> С 6-го уровня выберите «Еда» в меню «Ресурсы», чтобы увидеть норму для ваших жителей. Знак ≈ в списке показывает, сколько еды можно накопить с текущим урожаем. С 8-го уровня там же появится древесина. Каждая лесопилка даёт 500 мест для брёвен. Большой запас даёт до +10% к доходу золота и древесины. С 7-го уровня нехватка еды снижает этот доход максимум на ${TEST_BALANCE.shortagePenalty}%. Урожай и золото за клик сохраняются.</li>
  <li><strong>Возвращайтесь за доходом.</strong> За первый час без улучшений игра учитывает 40 полных сборов урожая с порчей. Если урожая нет, еда сохраняется. Отчёт появится через минуту отсутствия. С 20 минут можно получить ещё 50% от прироста.</li>
  <li><strong>Украсьте долину.</strong> С 3-го уровня в карточке луга можно купить фонари, цветники и колодцы за гемы. Перед оплатой вы увидите цену и остаток в казне. При сносе гемы не возвращаются.</li>
  <li><strong>Ищите старые постройки.</strong> Дозорная башня отмечает интересное место. После исследования участка восстановите часовню или мельницу. Для дохода нужна дорога. Священник ходит из часовни в ближайшее поселение. Мельница удваивает урожай каждого поля в радиусе ${WINDMILL_RADIUS} клеток, даже если сама ферма находится дальше. Бонус от нескольких мельниц на одном поле учитывается один раз. Эти постройки защищены от сноса даже до восстановления.</li>
  <li><strong>Получайте доход.</strong> Нажмите на ресурс, чтобы увидеть его источники. Выплаты приходят раз в 9 секунд. Пока вас нет, поступает ${Math.round(offlineRate(state) * 100)}% дохода за первые ${offlineCap(state) / 60} мин. Если вас не было хотя бы минуту, при возвращении вы увидите отчёт о запасах.</li></ol>
  <p class="hint">Меняйте масштаб двумя пальцами, колесом мыши или клавишами «+» и «−». На секунду под шапкой появятся кнопки масштаба и возврата к поместью. Клавиша «0» тоже возвращает к поместью. Чтобы перейти к другому участку бесплатно, нажмите «Ресурсы», затем «Земли» и выберите место на карте. Стрелки выбирают клетку, Enter выполняет действие. Правая кнопка мыши или Esc отменяет строительство. Чтобы снять выделение, нажмите крестик в карточке или Esc в режиме «Земли». На клетке без повторного действия можно нажать ещё раз.</p>`),
);
$("#settings").addEventListener("click", () => {
  if (tool === "clear") setTool("inspect");
  const preferences = `<div class="system-settings"><div class="switch-list"><label class="quick"><input id="show-land-prices" type="checkbox" ${state.hideLandPrices ? "" : "checked"}/> Показывать цены клеток</label>
    <label class="quick"><input id="animations" type="checkbox" ${state.animationsOff ? "" : "checked"}/> Анимации</label>
    <label class="quick"><input id="power-saver" type="checkbox" ${state.savePower ? "checked" : ""}/> Экономия энергии</label>
    <p class="hint energy-info">В режиме экономии через 15 секунд без касаний карта замирает. Доход продолжает поступать.</p>
    ${quickSwitch(state, quick)}
    <label class="quick"><input id="bells" type="checkbox" ${state.bellsMuted ? "" : "checked"}/> Колокола при повышении уровня</label></div>${bannerPicker(state)}</div>`;
  if (demo) {
    modal(
      `${systemHeading("Пробная долина", "/icons/settings.svg")}${preferences}<p>Это отдельная карта. При перезагрузке она вернётся в исходное состояние. Сохранение вашей игры останется прежним.</p><a class="primary" href="/">К моей игре ${icon("arrow")}</a><a class="secondary" href="/art/courtyard/comparison.png">Деревня и столица рядом</a><a class="secondary" href="/art/courtyard/settlements-1-11.zip" download>Скачать 22 спрайта</a><a href="?demo=${demo.name}" class="secondary">Начать проверку заново</a>`,
    );
    return;
  }
  modal(
    `${systemHeading("Настройки", "/icons/settings.svg")}${preferences}<section class="save-files"><h3>Сохранение</h3><p class="map-edition">${getTile(state, 0, 0)?.biome ? "Новая карта · Долина " + state.worldSeed : "Сохранён стартовый участок прежней карты. Чтобы начать в новой долине, выберите «Начать новую историю»."}</p><p>Игра сохраняется каждые 5 секунд и после строительства. Прогресс хранится только в этом браузере. Мир ${WORLD_SIZE}×${WORLD_SIZE}. Открыто земель — ${number(state.explored)}. Когда вы подойдёте к краю участка на ${CHART_MARGIN} клеток, карта расширится.</p><button id="export" class="primary">Скачать сохранение ${icon("arrow")}</button><p class="hint">Копия сохранения пригодится при очистке данных браузера. Импорт доступен ниже.</p>${previousMap ? '<button id="backup-map" class="secondary">Скачать карту до обновления 2×2</button>' : ""}<label class="import-label secondary">Загрузить сохранение ${icon("arrow")}<input id="import" type="file" accept=".json,application/json" /></label><a class="secondary" href="?demo=art&level=${Math.min(11, state.level)}">Деревня и столица · уровни 1–11</a><a class="secondary" href="?gallery=stone&amp;level=12">Каменные поселения · уровни 12–23</a><a class="secondary" href="?gallery=towns">Архив эскизов до 20-го уровня</a><hr><a id="reset" class="danger-button" href="?new=1">Начать новую историю</a><p class="hint">После подтверждения игра удалит текущую партию и её резервную копию из этого браузера.</p></section>`,
  );
  function download(data: string, filename: string) {
    const url = URL.createObjectURL(
      new Blob([data], { type: "application/json" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  $("#export").addEventListener("click", () => {
    tick();
    save();
    download(serialize(state), "quiet-valley-save.json");
  });
  if (previousMap)
    $("#backup-map").addEventListener("click", () =>
      download(previousMap!, "quiet-valley-before-towns.json"),
    );
  $("#import").addEventListener("change", async (e) => {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (!file) return;
    if (file.size > 5_000_000) {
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
      startLevelOffer(state, Date.now());
      showJournal(false);
      applyMotion();
      resetTools();
      lastTick = Date.now();
      selected = getTile(state, 0, 0)!;
      scene.focusOn(selected);
      changed("Ваша история восстановлена.");
      ($("#modal") as HTMLDialogElement).close();
      if (result.blocked.length) modal(townNotice(result.blocked));
    } catch {
      toast("Не удалось открыть файл сохранения.");
    }
  });
});
function setTool(next: Tool, plot?: Tile, level: ForestLevel = 1) {
  lastPlotTap = undefined;
  disarmTap();
  planting = level;
  const forestTool = $('[data-tool="forest"]');
  forestTool.querySelector("strong")!.textContent =
    next === "forest" && level !== 1
      ? FORESTS[level].name.split(" ")[0]
      : "Лес";
  forestTool.title = next === "forest" ? FORESTS[level].name : "Посадить лес";
  sitePlan = plot;
  tool = next;
  if (tool !== "inspect") showJournal(false);
  scene.setTool(tool);
  $(".game-layout").classList.toggle("routing", tool === "road");
  $(".game-layout").classList.toggle("clearing", tool === "clear");
  $(".game-layout").classList.toggle(
    "constructing",
    tool !== "inspect" && tool !== "road" && tool !== "clear",
  );
  if (tool === "road") roadPreview();
  renderArt();
  document
    .querySelectorAll<HTMLButtonElement>(".map-tools [data-tool]")
    .forEach((b) => {
      const active = b.dataset.tool === tool;
      b.classList.toggle("active", active);
      b.setAttribute("aria-pressed", String(active));
    });
  foldInspector(false);
  renderInspector();
}
function resetTools() {
  quick = false;
  setTool("inspect");
}
function menuContent() {
  if (pendingStudy)
    return studyConfirmation(
      state,
      pendingStudy.id,
      pendingStudy.rank,
      pendingStudy.price,
    );
  if (panel === "clay") return clayPanel(state);
  if (panel === "planting") return plantingMenu(state, selected);
  if (panel === "grove") return forestPanel(state, selected);
  if (panel === "stock") return stockPanel(state);
  if (panel === "material") return stockPanel(state, currentMaterial);
  if (panel === "manor-price")
    return ledgerPanel(state, upgradeCost(state), state.level, true);
  if (panel === "gems")
    return treasuryPanel(
      state,
      treasury,
      pendingOrder,
      treasuryMessage,
      Date.now(),
      shop,
    );
  if (panel === "specialty") return specialtyPanel(state, selected);
  if (panel === "workshop") return workshopPanel(state, selected);
  if (panel === "strength") return strengthPanel(state, selected);
  if (panel === "clear") return clearancePanel(state, selected);
  if (panel === "demolish") return demolitionPanel(state, selected);
  if (panel === "pave") return roadPanel(state, selectedRoadPlan());
  if (panel === "repair") {
    const plan = repairPlan(state, selected);
    return plan ? roadPanel(state, plan, true) : "<p>Нет доступного пути.</p>";
  }
  if (panel === "site") return siteMenu(state, selected, quick);
  if (panel === "finds" || panel === "rewards")
    return findCabinet(state, panel === "rewards", Date.now(), findPage);
  if (panel === "stats") return realmStats(state);
  if (panel === "improve") return improvementsMenu(state);
  return panel ? resourcePanel(state, panel, demo?.name === "food") : "";
}
let lastMenu = "";
function showMenu(
  menu: NonNullable<typeof panel>,
  view: TreasuryView = "treasury",
) {
  if (menu === "improve" && state.level < IMPROVEMENTS.purse.level) return;
  if (
    tool === "clear" &&
    (menu === "improve" ||
      menu === "gems" ||
      menu === "stats" ||
      menu === "planting")
  )
    setTool("inspect");
  if (menu === "finds" || menu === "rewards") {
    if (tool === "clear") setTool("inspect");
    tick();
    findPage = 0;
    refreshFinds(lastTick, (lastReport ?? stats(state)).villages);
  }
  if (menu === "gems") {
    tick();
    treasury = view;
    shop.pending = shop.award = undefined;
    shop.offers = [];
    pendingOrder = undefined;
    treasuryMessage = "";
  }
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
    const focused = document.activeElement as HTMLElement | null;
    const gemFocus =
      panel === "gems"
        ? ["data-treasury", "data-order", "data-reward", "data-pack"].find(
            (a) => focused?.hasAttribute(a),
          )
        : undefined;
    const studyFocus = ["data-improve", "data-study-gems", "data-study"].find(
      (a) => focused?.hasAttribute(a),
    );
    const preset = document.activeElement?.getAttribute("data-food");
    const trial = document.activeElement?.getAttribute("data-trial");
    $("#modal-body").innerHTML = html;
    if (panel === "rewards") showTimers($("#modal-body"), Date.now());
    if (panel === "gems") shopTimers($("#modal-body"), Date.now());
    fillArt();
    if (gemFocus)
      $(`[${gemFocus}="${focused?.getAttribute(gemFocus)}"]`)?.focus({
        preventScroll: true,
      });
    if (focused?.id === "study-filter")
      $("#study-filter")?.focus({ preventScroll: true });
    if (studyFocus) {
      const target = $<HTMLButtonElement>(
        `[${studyFocus}="${focused?.getAttribute(studyFocus)}"]`,
      );
      (target ?? $("#study-filter"))?.focus({ preventScroll: true });
    }
    if (preset) $(`[data-food="${preset}"]`)?.focus({ preventScroll: true });
    if (trial) $(`[data-trial="${trial}"]`)?.focus({ preventScroll: true });
  }
}
$("#modal").addEventListener("close", () => {
  // A dialog can reopen before the previous asynchronous close event fires.
  // That event must not clear the action belonging to the new dialog.
  if (!$<HTMLDialogElement>("#modal").open) {
    pendingStudy = undefined;
    if (panel === "pave") pickedBend = undefined;
    if (panel === "site") $("#modal-body").replaceChildren();
    panel = undefined;
    pendingWatch = undefined;
    returnNotice = undefined;
    presentReturn();
  }
});
$("#modal-body").addEventListener("change", (e) => {
  const input = e.target as HTMLInputElement;
  const trial = state.powerTrial;
  if (trial && input.dataset.trial) {
    const field = input.dataset.trial;
    if (field === "gems") trial.gems = Number(input.value);
    else if (field === "burst") trial.burst = Number(input.value) as 1 | 5 | 10;
    else if (
      field === "pass" ||
      field === "double" ||
      field === "rapid" ||
      field === "river" ||
      field === "mountain"
    )
      trial[field] = input.checked;
    changed();
    return;
  }
  if (input.id === "land-total") {
    if (input.checked) state.showLandTotal = true;
    else delete state.showLandTotal;
    save();
    scene.redraw();
    renderInspector();
  }
  if (input.id === "show-land-prices") {
    if (input.checked) delete state.hideLandPrices;
    else state.hideLandPrices = true;
    save();
    scene.redraw();
    renderInspector();
  }
  if (input.id === "animations" || input.id === "power-saver") {
    const off = input.id === "animations" ? !input.checked : input.checked;
    const key = input.id === "animations" ? "animationsOff" : "savePower";
    if (off) state[key] = true;
    else delete state[key];
    applyMotion();
    save();
    scene.redraw(undefined, true);
    game.requestFrame();
  }
  if (input.id === "bells") {
    if (input.checked) delete state.bellsMuted;
    else state.bellsMuted = true;
    save();
  }
  if (input.id === "quick") quick = input.checked;
});
function openSupplies(e: Event) {
  const b = (e.target as Element).closest("button");
  if (b?.hasAttribute("data-stock")) return showMenu("stock");
  if (b?.dataset.ledger === "manor") return showMenu("manor-price");
}
$("#quest-content").addEventListener("click", openSupplies);
$("#tile-detail").addEventListener("click", openSupplies);
function refreshFinds(now: number, villages: number) {
  const nav = $<HTMLButtonElement>("#open-finds");
  if (!state.finds) {
    nav.hidden = true;
    return;
  }
  const offer = refreshMerchant(
    state,
    now,
    villages,
    state.resources.gold < 100,
  );
  nav.hidden =
    state.level < 3 &&
    !offer &&
    !state.finds.opened &&
    state.finds.progress < 1;
  nav.classList.toggle("has-offer", !!offer);
  const title = offer ? slotName(offer.id) : "Находки и награды";
  if (nav.title !== title) nav.title = title;
}
$("#open-finds").addEventListener("click", () =>
  showMenu(state.rewards?.offer ? "rewards" : "finds"),
);
function startWatch(id: RewardQuote["id"]) {
  tick();
  const q = rewardQuote(
    state,
    id,
    lastTick,
    id === 16
      ? { receipt: returnNotice?.receipt }
      : id === 31
        ? { tile: selected }
        : {},
  );
  if (q.error) {
    if (id === 31) return fail(q.error);
    if (id === 16 && returnNotice) return renderReturn(returnNotice);
    return showMenu("rewards");
  }
  watchBack = id === 16 ? "return" : id === 31 ? "map" : "rewards";
  pendingWatch = q;
  modal(watchDialog(state, q));
}
function cancelWatch() {
  pendingWatch = undefined;
  if (watchBack === "return" && returnNotice) return renderReturn(returnNotice);
  if (watchBack === "rewards") return showMenu("rewards");
  $<HTMLDialogElement>("#modal").close();
}
$("#modal-body").addEventListener("click", (e) => {
  const button = (e.target as Element).closest("button");
  if (!button || button.disabled) return;
  const data = button.dataset;
  if (data.cabinet === "finds" || data.cabinet === "rewards")
    return showMenu(data.cabinet);
  if (panel === "finds" && data.findPage !== undefined) {
    findPage = Math.max(0, Number(data.findPage));
    updateMenu();
    $("#modal").scrollTop = 0;
    return;
  }
  if (panel === "finds" && data.locate) {
    const [x, y] = data.locate.split(",").map(Number);
    const t = getTile(state, x, y);
    if (!t?.find || (!t.revealed && scene.sightAt(t) === undefined)) return;
    $<HTMLDialogElement>("#modal").close();
    setTool("inspect");
    scene.focusOn(t);
    return;
  }
  if (panel === "rewards" && data.decline !== undefined) {
    tick();
    if (declineMerchant(state, lastTick)) save();
    render(lastReport);
    return;
  }
  if (panel === "rewards" && data.skips && SKIP_PACKS[Number(data.skips)]) {
    return modal(skipDialog(Number(data.skips)));
  }
  if (data.buySkips) {
    tick();
    if (buySkips(state, Number(data.buySkips))) {
      save();
      render(lastReport);
    }
    return showMenu("rewards");
  }
  const slot = Number(data.watch);
  if (isReward(slot)) return startWatch(slot);
  if (data.cancelWatch !== undefined || data.again !== undefined)
    return cancelWatch();
  if (data.finishOk !== undefined) {
    $<HTMLDialogElement>("#modal").close();
    return;
  }
  if (data.finish && pendingWatch) {
    const q = pendingWatch;
    pendingWatch = undefined;
    tick();
    const result = finishReward(state, q, lastTick, data.finish === "skip");
    if (result) {
      if (result.id === 16) returnNotice = undefined;
      changed();
    }
    modal(watchResult(result));
    return;
  }
  if (panel === "planting" && button.dataset.plant) {
    const level = Number(button.dataset.plant) as ForestLevel;
    if (!plantableForests(state).includes(level)) return;
    $<HTMLDialogElement>("#modal").close();
    return setTool("forest", undefined, level);
  }
  if (panel === "site" && button.dataset.plan) {
    $<HTMLDialogElement>("#modal").close();
    return planHere(
      button.dataset.plan as Buildable,
      button.dataset.tree
        ? (Number(button.dataset.tree) as ForestLevel)
        : undefined,
    );
  }
  if (button.hasAttribute("data-stock")) return showMenu("stock");
  if (panel === "grove") {
    if (button.id === "forest-confirm") {
      tick();
      const error = growForest(state, selected);
      if (error) return fail(error);
      $<HTMLDialogElement>("#modal").close();
      setTool("inspect");
      changed(
        forestKind(selected).name +
          " · +" +
          forestKind(selected).income +
          " золота за 9 сек",
      );
    } else $<HTMLDialogElement>("#modal").close();
    return;
  }
  if ((panel === "stock" || panel === "material") && button.dataset.workplace) {
    const buildings = state.tiles.filter(
      (t) => t.revealed && t.building === button.dataset.workplace,
    );
    const roads = stats(state).roads;
    const site =
      buildings.find((t) => !isConnected(state, t, roads)) ?? buildings[0];
    if (site) {
      $<HTMLDialogElement>("#modal").close();
      setTool("inspect");
      scene.focusOn(site);
    }
    return;
  }
  if (button.hasAttribute("data-open-gems")) return showMenu("gems");
  if (panel === "improve" || panel === "strength") {
    if (button.id === "study-filter") {
      if (state.hideCompletedStudies) delete state.hideCompletedStudies;
      else state.hideCompletedStudies = true;
      save();
      updateMenu();
      return;
    }
    if (pendingStudy) {
      const { id, price, rank, scroll } = pendingStudy;
      pendingStudy = undefined;
      if (button.id === "study-confirm") {
        tick();
        const error =
          price !== improvementOffer(state, id).gemPrice ||
          state.improvements[id] !== rank
            ? "Условия изменились. Проверьте сумму ещё раз."
            : buyImprovement(state, id, "gems");
        if (error) fail(error);
        else
          changed(
            IMPROVEMENTS[id].name + " · уровень " + state.improvements[id],
          );
      }
      updateMenu();
      $("#modal").scrollTop = scroll;
      (
        $<HTMLButtonElement>(`[data-study-gems="${id}"]`) ?? $("#study-filter")
      )?.focus({
        preventScroll: true,
      });
      return;
    }
    const id = button.dataset.studyGems as Improvement | undefined;
    if (id && Object.hasOwn(IMPROVEMENTS, id)) {
      tick();
      if (improvementError(state, id, "gems")) return updateMenu();
      pendingStudy = {
        id,
        rank: state.improvements[id],
        price: improvementOffer(state, id).gemPrice,
        scroll: $("#modal").scrollTop,
      };
      updateMenu();
      $("#modal").scrollTop = 0;
      $("#study-cancel").focus({ preventScroll: true });
      return;
    }
  }
  if (panel === "gems") {
    tick();
    const now = lastTick;
    const { treasury: tab, order, reward } = button.dataset;
    treasuryMessage = "";
    const id = button.dataset.pack;
    if (button.hasAttribute("data-switch-charges")) return switchCharges();
    if (shop.award) {
      if (button.id === "award-done")
        return $<HTMLDialogElement>("#modal").close();
      if (button.id !== "award-continue") return;
      const previous = shop.award.pack.id;
      if (
        shopOffers(state, now, shop.group).some(
          (q) => nextOffer(q.id)?.requires === previous,
        )
      )
        treasury = "bundles";
      shop.award = undefined;
      updateMenu();
      $("#modal").scrollTop = 0;
      $<HTMLButtonElement>(`[data-treasury="${treasury}"]`)?.focus({
        preventScroll: true,
      });
      return;
    }
    if (shop.pending) {
      const shown = shop.pending;
      if (button.id === "cancel-pack") {
        shop.pending = undefined;
        updateMenu();
        $<HTMLButtonElement>(`[data-pack="${shown.id}"]`)?.focus();
        return;
      }
      if (button.id !== "confirm-pack") return;
      shop.pending = undefined;
      const result = claimPack(state, shown, now, shop.group);
      if (typeof result === "string") treasuryMessage = result;
      else {
        shop.award = result;
        save("balances");
      }
      render();
      $("#modal").scrollTop = 0;
      if (shop.award) {
        $("#award-continue").focus({ preventScroll: true });
        animateAward($<HTMLDialogElement>("#modal"), scene.still);
      }
      return;
    }
    if (id && isPack(id) && (treasury === "shop" || treasury === "bundles")) {
      shop.pending = shop.offers.find((q) => q.id === id);
      if (!shop.pending) return;
      updateMenu();
      $("#modal").scrollTop = 0;
      $("#cancel-pack").focus({ preventScroll: true });
      return;
    }
    if (
      tab === "treasury" ||
      tab === "market" ||
      tab === "shop" ||
      tab === "bundles"
    ) {
      treasury = tab;
      pendingOrder = undefined;
      $("#modal").scrollTop = 0;
    } else if (reward === "daily" || reward === "active") {
      const before = state.gems.balance;
      const previousGold = state.resources.gold;
      const error = claimGems(state, reward, now);
      treasuryMessage =
        error ??
        `В казне +${state.gems.balance - before} гемов${reward === "active" ? " и +" + rateNumber(state.resources.gold - previousGold) + " золота" : ""}`;
      save();
    } else if (order && isPurchase(order)) {
      const offer = offerFor(state, order, now);
      if (offer.error) treasuryMessage = offer.error;
      else pendingOrder = offer;
    } else if (button.id === "cancel-order") pendingOrder = undefined;
    else if (button.id === "confirm-order" && pendingOrder) {
      const error = purchase(state, pendingOrder, now);
      const { gain, quantity } = pendingOrder;
      pendingOrder = undefined;
      treasuryMessage =
        error ??
        (gain === "strength"
          ? "Сила клика выросла до " + strength(state)
          : gain === "charges"
            ? "Супернажатия +" + number(quantity)
            : resourceNames[gain] + " +" + rateNumber(quantity));
      if (!error) {
        save();
        scene.redraw();
      }
    } else return;
    render();
    if (pendingOrder) $("#cancel-order").focus({ preventScroll: true });
    if (pendingOrder || treasuryMessage) $("#modal").scrollTop = 0;
    return;
  }
  if (button.id === "finish-trial")
    return $<HTMLDialogElement>("#modal").close();
  if (button.dataset.banner && Object.hasOwn(BANNERS, button.dataset.banner)) {
    state.banner = button.dataset.banner as Banner;
    $<HTMLDialogElement>("#modal").close();
    changed("Знамя королевства · " + BANNERS[state.banner][0]);
    return;
  }
  if (panel === "specialty" && button.dataset.specialty) {
    tick();
    const id = button.dataset.specialty as Specialty;
    const err = specialize(state, selected, id);
    if (err) return fail(err);
    $<HTMLDialogElement>("#modal").close();
    changed("Занятие деревни · " + SPECIALTIES[id].name);
    return;
  }
  if (panel === "workshop") {
    if (button.id === "workshop-confirm") {
      tick();
      const err = improveWorkshop(state, selected);
      if (err) return fail(err);
      changed("Производство улучшено до уровня " + selected.tier + ".");
    }
    $<HTMLDialogElement>("#modal").close();
    return;
  }
  if (button.hasAttribute("data-granary")) {
    panel = "food";
    updateMenu();
    $("#modal-close").focus();
    return;
  }
  if (demo?.name === "food" && panel === "food" && button.dataset.food) {
    const ratio = foodPresets.find((n) => n === Number(button.dataset.food));
    if (ratio === undefined) return;
    tick();
    state.resources.food = presetStock(stats(state).supply.normal, ratio);
    render();
    return;
  }
  if (panel === "repair") {
    $<HTMLDialogElement>("#modal").close();
    if (button.id === "road-confirm") {
      tick();
      const p = repairRoad(state, selected);
      if (!p || p.error) return fail(p?.error ?? "Путь недоступен.");
      const reward = clearanceReward(state, p.earthworks);
      changed(
        `Связь восстановлена · −${number(p.price)} золота` +
          (reward ? ` · ${reward}` : ""),
      );
    }
    return;
  }
  if (panel === "pave") {
    if (button.dataset.bend) {
      pickedBend = button.dataset.bend === "x" ? "x" : "y";
      scene.showPlan(selectedRoadPlan());
      updateMenu();
      $<HTMLButtonElement>(`[data-bend="${pickedBend}"]`).focus({
        preventScroll: true,
      });
      return;
    }
    $<HTMLDialogElement>("#modal").close();
    if (button.id === "road-confirm") requestRoad("confirm");
    return;
  }
  if (panel === "demolish" || panel === "clear") {
    const action = panel;
    $<HTMLDialogElement>("#modal").close();
    if (action === "clear" && button.id === "clear-confirm") confirmClearance();
    if (action === "demolish" && button.id === "demolish-confirm")
      performTap("demolish");
    return;
  }
  if (button.dataset.improve) {
    tick();
    const id = button.dataset.improve as Improvement;
    const error = buyImprovement(state, id);
    if (error) fail(error);
    else if (id === "cartography")
      changed("Обзор от границы — " + sightRange(state));
    else changed();
  }
});
function displayCharges() {
  const b = $<HTMLButtonElement>("#charge-action");
  const enhanced = state.rewards?.clicks && !state.chargeMode;
  b.hidden = !(state.gems.charges || enhanced) || !!state.powerTrial;
  if (b.hidden) return;
  b.setAttribute("aria-pressed", String(!!state.chargeMode || !!enhanced));
  $("#charge-action span").textContent = enhanced
    ? "×" + merchantPower(state)
    : "×5";
  b.title = enhanced
    ? `Усиленных нажатий осталось ${state.rewards!.clicks}`
    : `${state.chargeMode ? "Выключить" : "Включить"} супернажатия ×5 · Осталось ${number(state.gems.charges)}`;
  b.setAttribute("aria-label", b.title);
  $("#charge-action strong").textContent = number(
    enhanced ? state.rewards!.clicks : state.gems.charges,
  );
}

function switchCharges() {
  if (!state.gems.charges && state.rewards?.clicks)
    return toast(
      `Сила ×${merchantPower(state)} · Осталось нажатий ${state.rewards.clicks}`,
    );
  if (!state.gems.charges || state.powerTrial) return;
  if (state.chargeMode) delete state.chargeMode;
  else state.chargeMode = true;
  const message = state.chargeMode
    ? "Супернажатия ×5 включены. Когда запас у поселения пуст, заряды сохраняются."
    : "Супернажатия выключены.";
  if ($<HTMLDialogElement>("#modal").open) treasuryMessage = message;
  else toast(message);
  scene.redraw(undefined, true);
  render(lastReport);
}
$("#charge-action").addEventListener("click", switchCharges);
const renderResources = bindResourceHeader((id) => {
  if (id === "lands") {
    scene.toggleOverview();
    $("#game").focus({ preventScroll: true });
    return;
  }
  if (MATERIALS.includes(id as Material)) {
    currentMaterial = id as Material;
    return showMenu("material");
  }
  showMenu(id as keyof typeof resourceNames | "strength" | "gems" | "clay");
});
$("#stats").addEventListener("click", () => showMenu("stats"));
$("#shop").addEventListener("click", () => showMenu("gems", "shop"));
$("#improve").addEventListener("click", () => showMenu("improve"));
$(".map-tools").addEventListener("click", (e) => {
  const id = (e.target as Element).closest("button")?.dataset.tool;
  if (id === "forest" && plantableForests(state).length > 1) {
    showMenu("planting");
  } else if (id)
    setTool(
      (id === "road" || id === "clear") && tool === id
        ? "inspect"
        : (id as Tool),
    );
});
$("#overview").addEventListener("click", () => scene.toggleOverview());
$("#atlas-scale").addEventListener("click", () => scene.toggleAtlasScale());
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
function foldInspector(fold: boolean) {
  if (fold) disarmTap();
  const button = $("#collapse-inspector");
  $(".inspector").classList.toggle("collapsed", fold);
  button.setAttribute(
    "aria-label",
    fold ? "Развернуть описание клетки" : "Свернуть описание клетки",
  );
  button.setAttribute("aria-expanded", String(!fold));
  button.innerHTML = icon(fold ? "plus" : "minus");
}
for (const id of ["quest-toggle", "tile-expand"]) {
  const button = $("#" + id);
  button.addEventListener("click", () => {
    const open = button.getAttribute("aria-expanded") !== "true";
    button.setAttribute("aria-expanded", String(open));
    button.closest("aside")!.scrollTop = 0;
  });
}
$("#collapse-inspector").addEventListener("click", () =>
  foldInspector(!$(".inspector").classList.contains("collapsed")),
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
    if (!e.repeat && scene.hasSelection) $("#do-action")?.click();
    return;
  }
  const delta = offsets[e.key];
  if (delta) {
    e.preventDefault();
    const t = getTile(state, selected.x + delta[0], selected.y + delta[1]);
    if (t) scene.focusOn(t);
  }
});

if (artTrial) {
  const changeDrawing = (level: number, look: typeof townLook) => {
    if (level < 1 || level > 11) return;
    townLook = setTownLook(look);
    setArtLevel(state, level);
    query.set("level", String(level));
    query.set("look", townLook);
    history.replaceState(null, "", "?" + query);
    disarmTap();
    scene.redraw();
    render();
    renderArt();
  };
  $("#art-back").onclick = () => changeDrawing(state.level - 1, townLook);
  $("#art-next").onclick = () => changeDrawing(state.level + 1, townLook);
  for (const id of ["current", "iso", "yard"] as const)
    $("#art-" + id).onclick = () => changeDrawing(state.level, id);
}
if (demo) {
  $("#save-status").innerHTML = "Пробная долина<small>Без сохранения</small>";
  $(".demo-nav").addEventListener("click", (e) => {
    const index = (e.target as Element).closest("button")?.dataset.spot;
    if (index === undefined) return;
    const site = demo.sites[Number(index)];
    setTool("inspect");
    scene.focusOn(getTile(state, site.x, site.y)!);
  });
}
render();
save();
if (testStore)
  showMenu("gems", query.get("tab") === "bundles" ? "bundles" : "shop");
else if (demo?.name === "gems") showMenu("gems");
else if (demo?.name === "food") showMenu("food");
else if (restored?.invalid)
  toast("Не удалось прочитать сохранение. Начата новая история.");
else if (!storageAvailable)
  toast("Сохранение недоступно. Скачивайте копию прогресса через настройки.");
else if (restored && restored.receipt.away >= RETURN_NOTICE_SECONDS)
  showReturn(restored.receipt, restored.blocked);
else if (restored?.blocked.length) modal(townNotice(restored.blocked));
const meter = $(".income-meter");
const bar = $(".income-meter i");
let lastSecond = -1;
let shopSecond = -1;
const narrowScreen = matchMedia("(pointer: coarse), (max-width: 760px)");
function updateTime() {
  if (hiddenSince !== null) return;
  const now = Date.now();
  if (findSecond !== Math.floor(now / 1000)) {
    findSecond = Math.floor(now / 1000);
    if (lastReport && gemDay(now) === state.gems.day) {
      const old = state.rewards?.offer;
      refreshFinds(now, lastReport.villages);
      if (
        panel === "rewards" &&
        (old !== state.rewards?.offer || showTimers($("#modal-body"), now))
      )
        updateMenu();
    }
  }
  if (
    panel === "gems" &&
    $<HTMLDialogElement>("#modal").open &&
    !shop.award &&
    shopSecond !== Math.floor(Date.now() / 1000)
  ) {
    shopSecond = Math.floor(Date.now() / 1000);
    if (shopTimers($("#modal-body"), Date.now())) {
      if (shop.pending) {
        shop.pending = undefined;
        treasuryMessage = "Время предложения истекло.";
      }
      updateMenu();
    }
  }
  const elapsed = state.tickMs + Math.max(0, Date.now() - lastTick);
  if (
    elapsed >= 1000 * TICK_SECONDS ||
    gemDay(Date.now()) > state.gems.day ||
    (state.rewards?.incomeMs && Date.now() - lastTick >= state.rewards.incomeMs)
  ) {
    tick();
    render(lastReport);
  }
  const progress = (elapsed % (1000 * TICK_SECONDS)) / (1000 * TICK_SECONDS);
  const second = Math.floor(progress * TICK_SECONDS);
  if (
    !$("#modal").hasAttribute("open") &&
    (lastSecond !== second || !(state.savePower || scene.still))
  ) {
    bar.style.transform = "scaleX(" + progress + ")";
    if (lastSecond !== second) {
      lastSecond = second;
      const countdown = document.getElementById("refill-left");
      if (countdown) countdown.textContent = String(TICK_SECONDS - second);
      meter.setAttribute("aria-valuenow", String(second));
      meter.setAttribute(
        "aria-valuetext",
        `Через ${TICK_SECONDS - second} сек`,
      );
    }
  }
  if (Date.now() - lastSave >= 5000) {
    tick();
    save("balances");
  }
}
updateTime();
setInterval(updateTime, narrowScreen.matches ? 250 : 100);
function suspendPlay() {
  if (hiddenSince !== null) {
    // A failed visibilitychange write can still succeed on pagehide.
    if (!storageAvailable && saveKey) save();
    return;
  }
  releaseHold();
  hideZoom();
  disarmTap();
  tick();
  hiddenSince = lastTick;
  save();
}
function resumeCurrentRun() {
  try {
    if (campaignChanged()) {
      location.reload();
      return false;
    }
  } catch {
    // Continue in memory. The save handler reports unavailable storage.
  }
  return true;
}
function resumePlay() {
  if (document.hidden || !resumeCurrentRun()) return;
  if (hiddenSince !== null) {
    lastTick = Date.now();
    hiddenSince = null;
    if (startGemDay(state, lastTick)) treasuryMessage = "";
    const { receipt } = settleReturn(state, lastTick);
    save();
    scene.rechargeMeters();
    render();
    if (!demo && receipt.away >= RETURN_NOTICE_SECONDS) showReturn(receipt);
  }
  presentReturn();
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden) suspendPlay();
  else resumePlay();
});
if (!demo && saveKey) {
  // Two visible windows can trade focus without a visibilitychange.
  window.addEventListener("focus", resumeCurrentRun);
  window.addEventListener("storage", (e) => {
    if (e.key === ACTIVE_RUN) resumeCurrentRun();
  });
}
// Mobile browsers can deliver both this pair and visibilitychange.
// hiddenSince ensures the same absence is never paid or announced twice.
window.addEventListener("pagehide", suspendPlay);
window.addEventListener("pageshow", resumePlay);
