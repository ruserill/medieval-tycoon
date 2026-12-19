import { industryArt, industryPreview } from "./industry/player";
import { lilyArt, isLilyArt } from "./heat/player";
import { pavingCard } from "./paving/art";
import { pavedGates } from "./paving/gates";
import { largeFish, sendBoat, recallBoat } from "./game.ts";
import { mountainTexture, quarryTexture, soilTexture } from "./biome-art";
import { BIOME_NAME, gemYield } from "./realms";
import { forestTexture, forestTile, forestFamily } from "./forest-textures";
import { stockPanel, ledgerPanel, forestPanel } from "./goods-ui";
import Phaser from "phaser";
import { singleManorTexture } from "./art";
import { setTownLook, townTexture, courtyardStyle } from "./town-art";
import { courtyardTexture } from "./courtyard";
import { nearbyTask } from "./town-scope";
import { courtyardRoads } from "./pixel-terrain";

import "./type.css";
import "./style.css";
import "./treasury.css";
import { startLevelOffer, claimPack, shopOffers } from "./store";
import {
  animateAward,
  SHOP_LOCKED,
  shopTimers,
  type ShopDialog,
} from "./store-ui";
import { isPack, nextOffer, SHOP_LEVEL } from "./store-catalog";
import "./goods.css";
import "./kingdom.css";
import "./resource-header.css";
import "./valley-hud.css";
import "./valley-type.css";
import { flagTexture } from "./heraldry";
import "./sites.css";
import "./chapter.css";
import "./level-up.css";
import "./homecoming.css";
import "./finds.css";
import "./find-cabinet.css";
import {
  findCabinet,
  incomeDialog,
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
  buyIncome,
  incomeOffer,
  buySkips,
  declineMerchant,
  mergeReturns,
  returnBonus,
  slotName,
} from "./rewards";
import { INCOME_GEMS, isReward, SKIP_PACKS, merchantPower } from "./reward-data";
import { findSprite, isChest, isSalvage } from "./find-data";
import findFrames from "./find-frames.json";
import { salvage, type DiscoveryReceipt } from "./finds";
import { findArt, findGain } from "./find-ui";
import { homecoming, RETURN_NOTICE_SECONDS } from "./homecoming";
import type { Receipt, ReturnInterval } from "./return-report";
import "./study-icons.css";
import "./map-panels.css";
import { STOCK_ART } from "./harbor/placement";
import { levelUpPanel } from "./promotion";
import {
  resourceHeader,
  bindResourceHeader,
  climatePanel,
  clayPanel,
} from "./resource-header";
import { startGemDay, gemDay, DAY_MS } from "./gems";
import {
  CHARGE_LOTS,
  purchase,
  claimGems,
  isPurchase,
  offerFor,
  type Offer,
} from "./market";
import { treasuryPanel, type TreasuryMessage, type TreasuryView } from "./treasury-ui";
import { ValleyScene } from "./scene";
import { ValleyGame } from "./valley-game";
import "./motion.css";
import "./store.css";
import "./toolbar.css";
import "./plot-list.css";
import "./system-windows.css";
import "./settlement-card.css";
import "./harbor/card.css";
import "./plot-card.css";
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
  isGemShortage,
  type Price,
  towerDiscovery,
  BUILDINGS,
  lostSite,
  build,
  buildError,
  buildCost,
  reclaimGround,
  groundPlan,
  PAVING,
  pavingCost,
  pave,
  soilAt,
  SOIL_NAME,
  isDecoration,
  isSettlement,
  DECORATIONS,
  COSTS,
  coins,
  buyImprovement,
  canReveal,
  isOpenWater,
  WATER_ACCESS_HINT,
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
  tapSettlement,
  TEST_BALANCE,
  TICK_SECONDS,
  MINE_INCOME,
  ROYAL_MINE_INCOME,
  WINDMILL_RADIUS,
  UNLOCK,
  upgrade,
  upgradeVillage,
  skipTask,
  skipOffer,
  RELEASE_LEVEL,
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
  chargePower,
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
import { demolish, demolitionPlan, demolitionPrice, resumeFarming } from "./demolition";
import {
  bridgePlans,
  buildRoad,
  planRoad,
  roadPrice,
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
  plantingMenu,
  demolitionLabel,
  demolitionPanel,
  roadPanel,
  firstRoute,
  foodPresets,
  icon,
  improvementsMenu,
  gemStudyOffer,
  studyConfirmation,
  journal,
  number,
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
let treasury: TreasuryView = "shop";
let pendingOrder: Offer | undefined;
let pendingStudy:
  | { id: Improvement | "gemStrength"; price: number; rank: number; scroll: number }
  | undefined;
let treasuryMessage: TreasuryMessage = "";
let panel:
  | "stats"
  | "finds"
  | "rewards"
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
  | "heat"
  | "smoke"
  | "gems"
  | keyof typeof resourceNames
  | undefined;

$("#app").innerHTML = `
  <header class="topbar">
    <a class="brand" href="#" aria-label="Тихая долина, в центр карты"><img class="crest" src="/art/crest.svg" alt=""/><span>Тихая долина<small>МОЁ КОРОЛЕВСТВО</small></span></a>
    ${resourceHeader()}
    <div class="income-meter" role="progressbar" aria-label="До следующего дохода" aria-valuemin="0" aria-valuemax="9"><i></i></div>
    <div class="header-actions">
      <div id="climate-overview" hidden>
        <button data-climate="smoke" aria-haspopup="dialog">Дым <b></b></button>
        <button data-climate="heat" aria-haspopup="dialog">Тепло <b></b></button>
      </div>
    </div>
  </header>
  <main data-mode="inspect" class="game-layout ${demo ? "demo" : ""} ${artTrial ? "art-trial" : ""}${demo?.name === "finds" ? " demo-finds" : ""}${demo?.name === "rifts" ? " demo-rifts" : ""}">
    <aside class="journal"${demo ? "" : " hidden"}>
      <div class="chronicle-art"><img alt="" loading="lazy" src="/art/chronicle.png"/><span id="level-name">Поместье</span></div>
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
        <div class="map-controls" role="group" aria-label="Масштаб карты" hidden><button id="zoom-out" class="icon-button" aria-label="Отдалить карту">${icon("minus")}</button><span id="zoom">80%</span><button id="zoom-in" class="icon-button" aria-label="Приблизить карту">${icon("plus")}</button><i></i><button id="center" class="icon-button" aria-label="Вернуться к поместью">${icon("focus")}</button></div>
        <button type="button" id="overview" hidden>${icon("compass")} <span>К поместью</span></button></div>
      <div id="route-guide"><button id="road-surface" class="secondary" hidden aria-pressed="false">Грунт</button><span id="route-info" aria-live="polite"></span><button id="road-remove" class="icon-button" aria-label="Убрать дорогу" title="Убрать дорогу" hidden>${icon("remove")}</button><button id="cancel-road" class="icon-button" aria-label="Отменить дорогу">${icon("close")}</button></div>
      <div id="game" tabindex="0" role="application" aria-keyshortcuts="Space Enter Escape + - 0" aria-label="Карта. Стрелки выбирают клетку, Enter выполняет действие. Пробел собирает золото в выбранном поселении или делает один шаг разведки закрытой клетки. Плюс и минус меняют масштаб. Ноль возвращает к поместью. Escape отменяет строительство или снимает выделение."></div>
      <div class="overview-help">
        <div class="atlas-tools"><span id="chart-size"></span>
          <button type="button" id="atlas-scale" aria-pressed="false"></button></div>
        <span id="atlas-hint"></span>
      </div><div class="map-instructions">Нажимайте на поселения для сбора золота</div>
    </section>
    <div class="plot-dock">
    <button class="tool" id="clear-tool" type="button" data-tool="clear" aria-pressed="false" title="Расчистка в один клик">
      <span class="tool-pic"><img src="/icons/tools/clear.svg" alt="" /></span>
      <strong>Снос</strong>
    </button>
    <aside class="inspector" id="plot-card" aria-label="Выбранная клетка">
      <button type="button" id="deselect" class="icon-button" aria-label="Снять выделение клетки" title="Снять выделение клетки (Esc)">${icon("close")}</button>
      <button id="tile-expand" class="icon-button" aria-label="Подробности клетки" aria-expanded="false" aria-controls="plot-meta tile-description tile-detail">${icon("info")}</button>
      <button id="collapse-inspector" aria-label="Свернуть описание клетки">${icon("minus")}</button>
      <div class="tile-heading">
        <div class="tile-art"><img id="tile-image" alt=""/></div>
        <div class="plot-title">
          <h2 id="tile-title">Ваше поместье</h2><span id="town-rank" hidden></span>
          <span id="compact-coordinates"><span id="coordinates">X 0 · Y 0</span></span>
        </div>
      </div>
      <div class="inspector-body">
        <div id="plot-meta"><b id="tile-kicker"></b><span id="region"></span><span id="tile-tag"></span></div>
        <div id="tile-yield"></div><p id="tile-description"></p>
        <div id="tile-detail"></div><div id="tile-action"></div>
        <div id="tap-hint" aria-live="polite" hidden></div>
      </div>
    </aside>
    </div>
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
const shortfall = bindShortfall(() => state, openGemShop);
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
      $(".inspector-body").scrollTop = 0;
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
      if (t.paved || t.building === "quarryCrane" || demolitionPrice(t) || (t.tier && (t.building === "farm" || t.building === "lumber")))
        return showMenu("demolish");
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
  artTrial || townLook === "current",
);
scene.onHarborReady = () => fillArt();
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
// Reserve the actual height of the bottom card, including a change in
// orientation, without polling layout on every frame or production tick.
const plotCard = $("#plot-card");
function keepSelectionVisible() {
  if (scene.hasSelection && !plotCard.hidden && tool === "inspect")
    scene.keepPlotVisible(plotCard.getBoundingClientRect());
}
const navigation = $(".bottom-bar");
const plotLayout = new ResizeObserver(() => {
  const layout = $(".game-layout");
  // Both the plot card and the resources list need the actual footer height.
  $("#app").style.setProperty("--nav-height", navigation.offsetHeight + "px");
  layout.style.setProperty("--plot-height", plotCard.offsetHeight + "px");
  keepSelectionVisible();
});
plotLayout.observe($("#game"));
plotLayout.observe(plotCard);
plotLayout.observe(navigation);
game.events.once("destroy", () => plotLayout.disconnect());
function applyMotion() {
  document.documentElement.classList.toggle("no-motion", !!state.animationsOff);
  document.documentElement.classList.toggle("save-power", !!state.savePower);
}
applyMotion();
scene.outsideAtlas = () =>
  toast("Этот край ещё скрыт. Продвигайтесь к границе своих земель.");
const zoomPanel = $(".map-controls");
let zoomTimer: number | undefined;
let hoveringZoom = false;
function hideZoom() {
  window.clearTimeout(zoomTimer);
  hoveringZoom = false;
  const restoreFocus = zoomPanel.contains(document.activeElement);
  zoomPanel.hidden = true;
  if (restoreFocus) $("#game").focus({ preventScroll: true });
}
// Keep the controls under the pointer while crossing from + to −. Touch
// leaves pointer capture on lift, so a pinch still fades after one second.
function scheduleZoomHide() {
  window.clearTimeout(zoomTimer);
  if (zoomPanel.hidden) return;
  zoomTimer = window.setTimeout(() => {
    if (zoomPanel.querySelector(":focus-visible")) return;
    hideZoom();
  }, 1000);
}
zoomPanel.addEventListener("pointerenter", (e) => {
  if (e.pointerType !== "mouse") return;
  hoveringZoom = true;
  window.clearTimeout(zoomTimer);
});
zoomPanel.addEventListener("pointerleave", (e) => {
  if (e.pointerType !== "mouse") return;
  hoveringZoom = false;
  scheduleZoomHide();
});
zoomPanel.addEventListener("focusout", () => {
  if (!hoveringZoom) scheduleZoomHide();
});
// Only direct zoom input should summon the controls. Starting the game,
// rotating the device and automatically framing a quest must not do so.
scene.userZoomed = () => {
  zoomPanel.hidden = false;
  if (!hoveringZoom) scheduleZoomHide();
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
let dismissFindGain: (() => void) | undefined;
function positionNotice() {
  const card = $(".inspector").getBoundingClientRect();
  const atlas = $(".overview-help").getBoundingClientRect();
  const clear = $("#clear-tool").getBoundingClientRect();
  let edge = $(".bottom-bar").getBoundingClientRect().top;
  const left = 0;
  const right = clear.width ? clear.left : innerWidth;
  if (atlas.height) edge = atlas.top;
  else if (card.height) edge = card.top;
  notice.style.maxWidth = Math.min(right - left - 20, 420) + "px";
  const margin = notice.offsetWidth / 2 + 10;
  notice.style.left = Math.max(left + margin, Math.min(innerWidth / 2, right - margin)) + "px";
  notice.style.bottom = Math.ceil(innerHeight - edge + 10) + "px";
}
function hideToast() {
  dismissFindGain?.();
  clearTimeout(toastTimer);
  notice.classList.remove("visible");
  noticeObserver.disconnect();
}
function showNotice(duration: number) {
  clearTimeout(toastTimer);
  for (const selector of [".inspector", "#clear-tool", ".overview-help", ".bottom-bar"])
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
  if (isGemShortage(message) && !cost) return openGemShop();
  if (!cost || !shortfall(cost, scene.tileAnchor(selected))) toast(message);
  render();
  renderArt();
}
function announceFind(report: DiscoveryReceipt, t: Tile) {
  const gain = "id" in report ? findGain(report) : "";
  if (gain) {
    hideToast();
    dismissFindGain = showTileGain(t, "find-gain", gain);
  }
  if (!report.spawned) return;
  notice.innerHTML = report.inFog
    ? "<b>Сундук в тумане. Ищите двойную волну</b>"
    : `${findArt("chest")}<b>На карте появился сундук</b>`;
  notice.classList.add("find-notice");
  showNotice(2600);
}
function explore(t: Tile) {
  tick();
  const before = state.tiles.length;
  const active = state.chargeMode || merchantPower(state) > 1;
  let report: DiscoveryReceipt | undefined;
  const error = reveal(state, t, (r) => {
    report = r;
  });
  if (error) {
    if (error === WATER_ACCESS_HINT && !$(".inspector").classList.contains("collapsed"))
      return renderInspector();
    return fail(error, error === PAYMENT_ERROR.reveal ? revealCost(state, t) : undefined);
  }
  if (!t.revealed) {
    scene.restorePulse(t);
    save();
    repaintTap(t, active);
    render();
    renderArt();
    return;
  }
  if (t.building === "village") {
    // Both belong to the same map anchor. Move them as one labelled receipt.
    if (!report || !("id" in report) || report.villageGold === undefined)
      scene.floating(t, "+" + number(DISCOVERY_GOLD));
    const connection = isConnected(state, t)
      ? `+${number(residents(townCentre(state, t).rank ?? 1))} жителей`
      : "Подведите дорогу";
    changed(`Деревня · +${number(DISCOVERY_GOLD)} золота · ${connection}`, t);
  } else changed("", t);
  if (report) announceFind(report, t);
  if (state.tiles.length > before && !(report && "id" in report && isChest(report.id)))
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
let roadBudget = 0, roadStock = 0;
function roadSwitch() {
  const button = $("#road-surface");
  button.hidden = state.level < PAVING.level;
  button.textContent = scene.paved ? "Камень" : "Грунт";
  button.title = scene.paved ? "Перейти на грунтовую дорогу" : "Перейти на каменную дорогу";
  button.setAttribute("aria-pressed", String(scene.paved));
}
function roadPreview(t?: Tile, crossing?: RoadPlan) {
  if (tool !== "road") return;
  roadTarget = t;
  roadBudget = state.resources.gold;
  roadStock = state.materials.stone;
  const from = scene.roadStart;
  const plan = crossing ?? (
    from && t && (from !== t || !t.building)
      ? planRoad(state, from, t, { paved: scene.paved })
      : undefined
  );
  scene.showPlan(plan);
  const el = $("#route-info");
  const tooLittle = !!from && (scene.paved
    ? roadBudget < PAVING.gold || roadStock < PAVING.stone : roadBudget < COSTS.road.gold);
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
    el.textContent = scene.paved ? `Клетка · ${PAVING.gold} золота и ${PAVING.stone} камня` : `На один участок нужно ${COSTS.road.gold} золота.`;
  else if (plan?.earthworks.price)
    el.innerHTML = `Дорога с расчисткой ${amount(roadPrice(plan))}`;
  else if (plan?.earthworks.hills)
    el.innerHTML = `Расчистка бесплатна · Дорога ${amount(roadPrice(plan))}`;
  else if (plan) {
    const roads = plan.sites.length - plan.bridges;
    const sections = [
      roads && `Дорога × ${roads}`,
      plan.bridges && `Мост × ${plan.bridges}`,
    ].filter(Boolean);
    el.innerHTML = `${sections.join(" · ")} ${amount(roadPrice(plan))}`;
  } else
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

// Quick mode never hides a lost harvest or a combined land-preparation charge.
function quickPlacement(t: Tile) {
  return (
    quick &&
    !sitePlan &&
    tool !== "inspect" &&
    tool !== "clear" &&
    !(tool === "forest" && (soilAt(t) || t.find === "rubble")) &&
    (tool !== "house" || !stats(state).plantedFields.has(t))
  );
}

function tapAction(t: Tile): TapAction | undefined {
  if (!t.revealed || tool === "clear") return;
  if (tool === "road") {
    if (scene.roadStart && scene.roadStart !== t) return;
    if (isRoute(t) && !t.paved) return "demolish";
    return;
  }
  if (isRoute(t)) return t.paved ? undefined : "demolish";
  if (tool !== "inspect")
    return !quickPlacement(t) && !buildError(state, t, tool, false, planting)
      ? "build"
      : undefined;
  if (t.ruined) return "restore";
  // Inspecting a resource or producer repeatedly must never remove it.
  if (canClear(t) || isWorkshop(t) || demolitionPrice(t) ||
      t.building === "quarryCrane" || isCraft(t.building) || isDecoration(t))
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
    buildCost(state, tool, planting, t).gems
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
    building === "quarryCrane" ? "Башня на складе. Вернуть её можно бесплатно."
    : building
      ? "Участок освобождён."
      : "Пшеница убрана. Посев можно возобновить в карточке луга.",
  );
}

// Position only on frames the game already draws. The two-second timeout
// still expires on a stationary map with animations switched off.
function showTileGain(t: Tile, kind: "timber-gain" | "find-gain", html: string) {
  const note = document.createElement("div");
  note.className = kind;
  note.setAttribute("role", "status");
  note.innerHTML = html;
  document.body.append(note);
  const map = $("#game");
  const card = $(".inspector");
  const journal = $(".journal");
  const clear = $("#clear-tool");
  let left = 0, right = innerWidth, top = 0, bottom = innerHeight;
  const position = () => {
    const { x, y } = scene.tileAnchor(t);
    note.hidden = x < 0 || y < 0 || x > innerWidth || y > innerHeight;
    note.style.left = Math.max(left, Math.min(right, x)) + "px";
    note.style.top = Math.max(top, Math.min(bottom, y)) + "px";
  };
  // The result may open a taller card. Remeasure only on layout changes.
  const measure = () => {
    const area = map.getBoundingClientRect();
    ({ left, top, right, bottom } = area);
    const box = card.getBoundingClientRect();
    if (box.height) bottom = box.top;
    const axe = clear.getBoundingClientRect();
    if (axe.width) right = Math.min(right, axe.left);
    if (kind === "find-gain") {
      const panel = journal.getBoundingClientRect();
      if (panel.height && panel.width < area.width / 2) left = panel.right;
      else if (panel.height) top = Math.max(top, panel.bottom);

      note.style.maxWidth = `min(154px, ${Math.max(90, right - left - 12)}px)`;
    }
    const margin = note.offsetWidth / 2 + 5;
    left += margin;
    right -= margin;
    top += note.offsetHeight + 35;
    position();
  };
  measure();
  const observer = new ResizeObserver(measure);
  for (const element of [map, card, journal, clear]) observer.observe(element);
  game.events.on(Phaser.Core.Events.POST_RENDER, position);
  const remove = () => {
    window.clearTimeout(timer);
    observer.disconnect();
    game.events.off(Phaser.Core.Events.POST_RENDER, position);
    note.remove();
    if (dismissFindGain === remove) dismissFindGain = undefined;
  };
  const timer = window.setTimeout(remove, 2000);
  return remove;
}

function showTimber(t: Tile, amount: number) {
  const early = state.level < UNLOCK.lumber;
  showTileGain(
    t,
    "timber-gain",
    `${resourceImage("wood")}<span>+${number(amount)} древесины${early ? ` <small>(в запас до ур. ${UNLOCK.lumber})</small>` : ""}</span>`,
  );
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
  if (!from && !t.building && t.terrain === "water") {
    const options = bridgePlans(state, t, scene.paved);
    if (options.length) {
      if (options.length === 1) roadPreview(t, options[0]);
      else roadPreview();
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
    bend: pickedBend, paved: scene.paved,
  });
}

// Losing a hill still needs consent when road grading is free.
function roadNeedsConsent(plan: RoadPlan) {
  if (plan.earthworks.hills || plan.earthworks.forests) return true;
  if (!plan.bridges) return false;
  const fields = stats(state).fields;
  return plan.sites.some((site) => fields.has(site));
}

function requestBridge(axis: Axis, paved: boolean) {
  if (!scene.hasSelection || (tool !== "inspect" && tool !== "road")) return;
  tick();
  const water = selected;
  if (scene.roadStart) return;
  const quote = bridgePlans(state, water, paved).find((p) => p.axis === axis);
  if (!quote) return;
  if (quote.error) return fail(quote.error, roadPrice(quote));
  const finish = () => layRoad(quote, water, true);
  if (!roadNeedsConsent(quote)) return finish();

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
    if (!scene.hasSelection || water !== selected || scene.roadStart) return;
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
    (quote.price > state.resources.gold || quote.stone > state.materials.stone)
  )
    shortfall(roadPrice(quote), scene.tileAnchor(t));
  if (!from && source === "map" && quote.error) return fail(quote.error);
  if (!confirmed && (source === "card" || quote.turn || (quote.price && roadNeedsConsent(quote)))) {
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
        paved: quote.paved,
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
    (plan.stone ? ` · −${number(plan.stone)} камня` : "") +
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
$("#road-surface").addEventListener("click", () => {
  if (tool !== "road" || state.level < PAVING.level) return;
  disarmTap();
  scene.paved = !scene.paved;
  roadSwitch();
  scene.setTool("road", scene.roadStart);
  roadPreview(roadTarget);
  renderInspector();
  renderArt();
});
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
  const price = buildCost(state, building, level, t).gems;
  if (!price) return finishPlacement(t, building, level);
  const error = buildError(state, t, building, false, level);
  if (error)
    return fail(error, isGemShortage(error) ? { gems: price } : undefined);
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
      buildCost(state, building, level, t).gems === price
    )
      finishPlacement(t, building, level);
  };
}
function finishPlacement(t: Tile, building: Buildable, level: ForestLevel) {
  tick();
  const error = build(state, t, building, false, level);
  if (error) return fail(error, error === PAYMENT_ERROR.build || error === PAYMENT_ERROR.forestGold ?
    buildCost(state, building, level, t) : undefined);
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
  renderBoost(state, Date.now(), lastTick);
  refreshFinds(Date.now(), info.villages);
  $(".game-layout").classList.toggle(
    "growth",
    state.level >= 9 && (!demo || demo.name === "levels"),
  );
  const chapter = state.level < CHAPTER_LEVELS;
  const target = chapter ? CHAPTER_LEVELS : RELEASE_LEVEL;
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
  const start = chapter ? 0 : CHAPTER_LEVELS;
  markup(
    "#level-dots",
    LEVEL_NAMES.slice(start, target)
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
  markup("#shop small", state.level < SHOP_LEVEL ? "С уровня " + SHOP_LEVEL : "Гемы и наборы");
  // A nine-second payment can make a longer road affordable while A is selected.
  if (scene.roadStart && (roadBudget !== state.resources.gold || (scene.paved && roadStock !== state.materials.stone))) {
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
      tool === "clear" ? "Снос · Выберите участок" :
      "Выберите место на карте";
    return;
  }
  info ??= stats(state);
  const t = selected;
  // Coordinates describe the selected plot, even when its building
  // shares one level and one price across all four corners.
  const coordinates = `X ${t.x} · Y ${t.y}`;
  $("#coordinates").textContent = coordinates;
  const landscape = REGIONS[regionAt(t)];
  const known = t.revealed || scene.sightAt(t) !== undefined;
  const soil = soilAt(t);
  $("#region").textContent = known
    ? soil ? SOIL_NAME[soil] : t.biome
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
    scene.paved,
    quick,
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
    const task = scene.viewingVillageTask && nearbyTask(village.rank ?? 1, village);
    if (task)
      return task.nature
        ? `Задание · Галочками отмечены лес и вода в радиусе ${task.radius}`
        : "Задание · Откройте земли внутри контура";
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
      : isOpenWater(t) && scene.sightAt(t) !== undefined
        ? "Для расчистки вдали от берега нужен порт"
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
const harborArt = (name: string) => name.startsWith("shipyard-") || name === "seiner" || name.startsWith("shoal-");
function textureURL(name: string): string | undefined {
  const workshop = industryPreview(name);
  if (workshop) return workshop;
  if (name === "charcoalYard" || isLilyArt(name)) return scene.heat.preview(name) ?? textureURL("water");
  if (harborArt(name)) return scene.harbor.preview(name, state.banner) ?? textureURL("water");
  if (!game?.textures) return;
  name = scene.textureKey(flagTexture(name, state.banner));
  if (!game.textures.exists(name)) return;
  if (!artURL.has(name)) {
    const source = (key: string) =>
      game.textures.get(key).getSourceImage() as HTMLCanvasElement;
    const image = forestFamily(name)
      ? forestTile(name, source)
      : game.textures.get(name).getSourceImage();
    artURL.set(name, image instanceof HTMLImageElement
      ? image.src
      : (image as HTMLCanvasElement).toDataURL());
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
  if (!t.revealed) t = townCentre(state, t);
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
  if (t.building === "tower" && state.improvements.scouts) return "tower-scout";
  const workshop = industryArt(state, t);
  if (workshop) return workshop;
  if (t.building === "lilies" || (tool === "lilies" && !t.building && t.terrain === "water"))
    return lilyArt(state, t) ?? "water";
  if (t.building === "shipyard") return "shipyard-" + state.banner;
  if (t.boat) return "seiner";
  if (t.fish && !t.building) return "shoal-" + STOCK_ART[t.fish];
  const ground = soilTexture(t);
  const road = pavingCard(scene, state, t, ground);
  if (road) return road;
  if (t.building === "bridge") return "bridge-" + t.bridgeAxis;
  if (t.building === "quarry") return quarryTexture(t);
  if (t.building) return t.building;
  if (isGemSite(t)) return "gemVein";
  if (t.terrain === "vein" && (tool === "mine" || tool === "royalMine"))
    return tool;
  if (tool === "quarryCrane" && (t.terrain === "grass" || t.terrain === "hill" || isMountain(t)))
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
    tool === "woodStore" ||
    tool === "charcoalYard" ||
    tool === "house" ||
    isCraft(tool) ||
    DECORATIONS.some((d) => d === tool)
  )
    return tool;
  return ground ?? (scene.plantedAt(t) ? "field" : "grass0");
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
        "find-pedestal",
        "river-find",
        "land-pedestal",
      );
    }
    return;
  }
  const name = flagTexture(selectedArt(selected), state.banner);
  const find = findFrames.includes(name) || harborArt(name) || isLilyArt(name);
  // The same chest can appear on land and at sea without changing its sprite.
  $(".tile-art").classList.toggle("river-find", find && selected.terrain === "water");
  let composite: string | undefined;
  if (selected.revealed && name.startsWith("town-")) {
    const { capital, level, alternate, withYard } = courtyardStyle(
      state,
      selected,
    );
    if (withYard) {
      const midpoint = townMidpoint(state, selected);
      const roads = courtyardRoads(state, midpoint);
      composite = courtyardTexture(
        scene,
        capital,
        level,
        alternate,
        name,
        roads,
        pavedGates(state, midpoint, roads),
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
  const terrain = name.startsWith("land-") || name.startsWith("paved-") ||
    ["fog", "water", "grass0", "field", "road", "bridge-x", "bridge-y"].includes(name);
  $(".tile-art").classList.toggle("forest-preview", forest);
  $(".tile-art").classList.toggle("find-pedestal", find);
  $(".tile-art").classList.toggle(
    "land-pedestal",
    (selected.revealed || find) && !forest && !name.startsWith("town-") && !terrain,
  );
  fillArt();
  img.classList.toggle("terrain-art", terrain);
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
  if (action === "send-boat" || action === "return-boat") {
    if (tool !== "inspect" || e.detail > 1) return;
    tick();
    const error = action === "send-boat" ? sendBoat(state, selected) : recallBoat(state, selected);
    if (error) return fail(error);
    return changed(action === "send-boat" ? "Лодка отправлена." : "Лодка вернулась.");
  }
  if (action === "shipyard" && tool === "inspect") {
    const water = selected;
    if (!largeFish(water)) return place(water, "shipyard");
    modal(`<h2>Построить верфь?</h2>
      <p>Косяк на этой клетке исчезнет навсегда.${water.boat ? " Лодка вернётся в порт." : ""}</p>
      <div class="clear-buttons">
        <button id="dock-cancel" class="secondary">Отмена</button>
        <button id="dock-confirm" class="primary">Построить ${amount(buildCost(state, "shipyard"), state)}</button>
      </div>`);
    const dialog = $<HTMLDialogElement>("#modal");
    $("#dock-cancel").focus({ preventScroll: true });
    $("#dock-cancel").onclick = () => dialog.close();
    $("#dock-confirm").onclick = () => {
      if (!dialog.open || selected !== water) return;
      dialog.close();
      place(water, "shipyard");
    };
    return;
  }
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
      stats(state).baseIncome.gold,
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
function planHere(b: Buildable, level?: ForestLevel, paved = false) {
  if (!sitePlans(state, selected).includes(b)) return;
  if (
    b === "royalMine" &&
    selected.building === "mine" &&
    (tool === "inspect" || tool === b)
  )
    return place(selected, b);
  if (tool !== "inspect") return;
  if (b === "road") {
    scene.paved = paved && state.level >= PAVING.level;
    setTool("road");
    pickRoad(selected);
    return;
  }
  if (b === "forest" && level && !plantableForests(state).includes(level))
    return;
  // The chosen plot and blueprint are already known. Go straight to
  // the single gem quote, keeping the tool only for repeat placement.
  if (buildCost(state, b, level, selected).gems) {
    if (quick) setTool(b, undefined, level);
    return place(selected, b, level);
  }
  setTool(b, quick ? undefined : selected, level);
  if (!buildError(state, selected, b, false, planting)) {
    pendingTap = { tile: selected, tool: b, action: "build" };
    renderInspector();
  } else warnPlacement();
}
$("#tile-detail").addEventListener("change", (e) => {
  const input = e.target as HTMLInputElement;
  if (input.id === "plot-quick") {
    quick = input.checked;
    renderInspector();
  }
});
$("#tile-detail").addEventListener("click", (e) => {
  const button = (e.target as Element).closest("button");
  const id = button?.id;
  if (button?.dataset.skipTask === "village") return confirmTaskSkip(selected);
  if (button?.dataset.watch === "31") return startWatch(31);
  if (id === "pave-route" && tool === "inspect" && isRoute(selected)) {
    tick();
    const bridge = selected.building === "bridge";
    const error = pave(state, selected);
    if (error) return fail(error, pavingCost(1, Number(bridge)));
    return changed(`${bridge ? "Каменный мост готов" : "Дорога замощена"} · +${PAVING.income} золота / ${TICK_SECONDS} сек`);
  }
  if (id === "reclaim-ground" && tool === "inspect") {
    tick();
    const job = groundPlan(state, selected);
    const error = reclaimGround(state, selected);
    if (error || !job) return fail(error ?? "Земля уже расчищена.", job?.cost);
    changed(job.soil === "sand" ? "Песок орошён. Остался один шаг до луга." : "Земля готова для стройки и посевов.");
    return;
  }
  if (button?.dataset.bridge === "x" || button?.dataset.bridge === "y")
    return requestBridge(button.dataset.bridge, button.dataset.stone === "true");
  if (button?.dataset.plan)
    return planHere(
      button.dataset.plan as Buildable,
      button.dataset.tree
        ? (Number(button.dataset.tree) as ForestLevel)
        : undefined,
      button.dataset.stone === "true",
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
      width: mobile ? frame.width - 22 : frame.width - journal.right - 42,
      top: mobile && journal.height ? journal.bottom - frame.top + 10 : 55,
      bottom: card.top - frame.top - 10,
    },
    villageTask,
  );
  render();
}
function confirmTaskSkip(tile: Tile) {
  const offer = skipOffer(state, tile);
  if (!offer) return;
  if (offer.error) return fail(offer.error, offer.cost);
  const { hub, goal, cost, rank } = offer;
  const target = hub.building === "manor" ? "Столица" : `Деревня · X ${hub.x} · Y ${hub.y}`;
  modal(`<div class="eyebrow">${target} · ${rank} → ${rank + 1}</div>
    <h2>Пропустить задание?</h2>
    <p>${goal.description}</p>
    <p>${goal.both ? "Оба условия будут выполнены. " : ""}Пропуск действует только здесь. Для повышения по-прежнему нужны припасы${rank >= 20 ? " и тепло" : ""}.</p>
    <div class="clear-buttons">
      <button class="secondary" id="skip-cancel">Отмена</button>
      <button class="primary" id="skip-confirm">Пропустить ${amount(cost)}</button>
    </div>`);
  const dialog = $<HTMLDialogElement>("#modal");
  $("#skip-cancel").onclick = () => dialog.close();
  $("#skip-confirm").onclick = () => {
    if (!dialog.open || skipOffer(state, hub)?.rank !== rank) return;
    dialog.close();
    const error = skipTask(state, hub);
    if (error) return fail(error, cost);
    changed("Задание пропущено");
  };
}
$("#quest-content").addEventListener("click", (e) => {
  if ((e.target as Element).closest("[data-skip-task]"))
    return confirmTaskSkip(getTile(state, 0, 0)!);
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
  if (body.querySelector("#open-finds")) updateFindShortcut();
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
let pendingReturn: ReturnNotice | undefined;
let returnNotice: ReturnNotice | undefined;
function showReturn(receipt: ReturnInterval, blocked: Tile[] = []) {
  // close() takes effect before the asynchronous close event clears the notice.
  const active = $<HTMLDialogElement>("#modal").open && returnNotice;
  const previous = active || pendingReturn;
  const notice = previous
    ? { receipt: mergeReturns(previous.receipt, receipt), blocked: previous.blocked }
    : { receipt, blocked };
  if (active) {
    if (pendingWatch?.id === 16) {
      returnNotice = notice;
      pendingWatch = undefined;
      return startWatch(16);
    }
    return renderReturn(notice);
  }
  pendingReturn = notice;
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
    !pendingReturn ||
    document.hidden ||
    $<HTMLDialogElement>("#modal").open
  )
    return;
  renderReturn(pendingReturn);
  pendingReturn = undefined;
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

function showHelp() {
  modal(`${systemHeading("Как играть", "/art/crest.svg", "help-title")}
  <ol><li><strong>Соберите золото.</strong> Нажмите 40 раз на поместье. В летописи появится кнопка бесплатного повышения уровня. Над поселением появится золотая полоска. У каждого поселения свой запас нажатий с золотом. Каждые ${TICK_SECONDS} сек деревня восстанавливает ${CLICK_REFILL_PERCENT.village}% полного запаса, замок — ${CLICK_REFILL_PERCENT.manor}%. После повышения запас снова полный. Каждый уровень добавляет ${TEST_BALANCE.tapGoldPerLevel} золота за нажатие. В деревне ставка зависит от её собственного уровня. В режиме «Земли» пробел собирает золото с выбранного поселения или делает один шаг разведки на закрытой клетке.</li>
  <li><strong>Восстановите земли.</strong> Обзор от границы — ${sightRange(state)}. В «Улучшениях» изучите картографию, чтобы видеть дальше. Радиус дозорной башни — ${towerRadius(state)}. Дальние клетки можно осмотреть бесплатно. Исследовать можно клетки, соседние с открытыми. Цены на карте можно скрыть в настройках. Чем дальше от поместья, тем больше очков нужно для открытия. Лес и река могут потребовать больше работы, чем луг. За очко вы платите 100 золота, с каждым рангом «Землемеров» на 2 меньше. С 5-го уровня покупайте силу в «Артели мастеров». Удерживайте клетку или кнопку, чтобы повторять действие. Разведка остановится при открытии или нехватке золота. За последний шаг вы платите только по остатку. Откройте «Ресурсы» и выберите «Сила клика», чтобы увидеть расчёт и выбрать, что показывать на карте — цену нажатия или весь остаток.</li>
  <li><strong>Выберите участок.</strong> Нажмите на открытую клетку. Все доступные варианты собраны в нижней карточке. В «Меню» можно заранее выбрать «Дорогу» или «Лес», вернуться в «Земли» и посмотреть «Находки». Прокрутите список, чтобы увидеть остальные. На лугу можно посадить лес и строить дома, на холме — поставить башню. На чертеже видна цена. Для покупки за гемы остаётся один шаг — подтвердить сумму. С 4-го уровня включите «Быструю стройку» в карточке луга или в меню, чтобы строить на нескольких участках.</li>
  <li><strong>Проверяйте запасы.</strong> Нажмите на сундук вверху. Здесь видны сила клика, запасы и поступления за 9 секунд. У еды указан примерный запас при текущем урожае, у древесины и камня — вместимость складов. С 4-го уровня «Доход ×3» усиливает 34 начисления за просмотр. После четвёртого усиления за день можно купить ×5 на 40 начислений за 500 гемов. Вне игры таймер продолжает идти.</li>
  <li><strong>Собирайте гемы.</strong> С ${SHOP_LEVEL}-го уровня замка открывайте магазин кнопкой внизу или нажатием на самоцвет вверху. Подарок дня, награда за активность и награды за просмотр находятся внизу вкладки «Гемы». С 4-го уровня в «Улучшениях» доступна самоцветная кирка. Каждый ранг добавляет 5 к силе клика. Супернажатия включаются кнопкой рядом с золотом.</li>
  <li><strong>Найдите соседей.</strong> На новой карте у поселения четыре клетки с общим уровнем. За восстановление всей деревни вы получите 3 000 золота. Выберите «Дорога», нажмите на поместье и деревню. Для дороги с поворотом выберите один из двух путей. На разорванной дороге выберите «Восстановить связь», чтобы увидеть цену ремонта. Красный знак с разорванной дорогой отмечает здания без связи. Поля остаются на месте, но до ремонта не дают урожая. Поселения пропускают дорогу через себя бесплатно. От деревни можно продолжить путь в любую сторону. Через одно готовое здание дорога проходит бесплатно. Между двумя зданиями оставьте клетку дороги. В режиме «Дорога» начните на суше. На реке между двумя открытыми берегами появятся мост и цена пути до него. Нажмите на мост, чтобы закончить путь на реке, или на дальний берег, чтобы проложить дорогу дальше. Без выбранного начала кнопка «Построить мост» включает оба подъезда. Второе нажатие по той же свободной клетке строит один участок. Крестик на карточке снимает выделение клетки. Esc отменяет инструмент, а в режиме «Земли» снимает выделение. Подключённая деревня даёт 35 жителей и доход.</li>
  <li><strong>Развивайте долину.</strong> Столица и деревни могут вырасти до уровня ${LEVEL_CAP}. Нажатия на подключённую деревню приносят золото. Условия роста зависят от уровня. Проверьте задание и цену в карточке. С самого начала в задания идут только нажатия, которые принесли золото. «Строительные чертежи» утраивают очки развития. Сила клика помогает только при открытии земель. После повышения столицы в грамоте появятся новые показатели, постройки и исследования. Закройте её кнопкой «ОК». С 7-го уровня деревни можно выбрать специализацию. Знак «!» над деревней означает, что жители ещё ждут вашего выбора. Первый выбор бесплатный. Хлебопашцы и лесники помогают хозяйствам в 4 клетках от края деревни, с 10-го уровня — в 5. Торговцы приносят на 25% больше золота этой деревне каждые 9 секунд.</li>
  <li><strong>Пригласите семью.</strong> Столица и каждая подключённая деревня дают по одному месту для дома. У дороги поселятся четыре человека. Семья приносит 18 золота за 9 секунд или 22, если в двух клетках работает хотя бы одна ферма, лесопилка или золотая шахта. На поле всегда нужно подтверждение.</li>
  <li><strong>Собирайте урожай.</strong> Ставьте ферму и лесопилку на лугу у дороги. Дорога должна примыкать по стороне. Ферма засевает соседние луга, лесопилка использует соседние леса. У каждой постройки восемь соседей, включая углы. «Дальние поля» расширяют площадь фермы до 5×5, «Лесные делянки» так же расширяют площадь лесопилки. С «Дальними хуторами» обе постройки работают и без дороги. На речном лугу с цветами урожай вдвое выше. Общий участок приносит доход один раз по лучшей выработке. Из работающих ферм, лесопилок и шахт возчики отвозят груз по кратчайшей дороге в ближайшую подключённую деревню. Длина пути на доход не влияет.</li>
  <li><strong>Осмотрите золотую жилу.</strong> В режиме «Земли» нажмите на открытую жилу. С 5-го уровня можно построить обычную шахту у дороги за ${number(COSTS.mine.gold)} золота. Она даёт ${MINE_INCOME} золота за ${TICK_SECONDS} сек. С 8-го уровня доступна королевская шахта за ${COSTS.royalMine.gems} гемов. Она даёт ${ROYAL_MINE_INCOME} золота за тот же срок и работает без дороги. Обычную шахту можно улучшить до королевской прямо в её карточке за те же ${COSTS.royalMine.gems} гемов. Обе шахты защищены от сноса.</li>
  <li><strong>Расчистите участок.</strong> В карточке клетки кнопка «Вырубить лес» срабатывает сразу. Для платной расчистки холма выберите «Убрать камни» и подтвердите цену. В режиме «Земли» повторные нажатия на лес и холм безопасны. Если через них пройдёт дорога, игра попросит подтвердить маршрут. Вырубка бесплатна и даёт +${WOOD_PER_FOREST} древесины за клетку. Запас виден в меню с уровня ${UNLOCK.lumber}. С 5-го уровня землекопов нанимают один раз за ${number(IMPROVEMENTS.earthworks.price)} золота. Расчистка каждого холма стоит ${number(FLATTEN_GOLD)} золота и приносит 1 глину. «Дорожные мастера» убирают эту плату при строительстве дороги. Горы можно сносить с ${MOUNTAIN_LEVEL}-го уровня. Золотые жилы и шахты защищены от расчистки и сноса.</li>
  <li><strong>Подтвердите действие.</strong> Для стройки или сноса дома нажмите на клетку ещё раз или воспользуйтесь карточкой. Дорогу можно убрать и в режиме «Дорога», даже без связи с поместьем.</li>
  <li><strong>Освободите клетку.</strong> Выберите постройку, дорогу, мост или пшеничное поле в режиме «Земли». В карточке можно посмотреть последствия сноса и подтвердить его. Затраченные ресурсы не возвращаются. Поместье и деревни защищены.</li>
  <li><strong>Расчистите несколько клеток.</strong> Нажмите «Снос» над крестиком карточки. В этом режиме каждое нажатие сразу убирает доступный объект, включая ферму, дорогу и мост. Плата за работы на холме сохраняется. Чтобы выйти, нажмите на топор ещё раз, нажмите Esc или правую кнопку мыши.</li>
  <li><strong>Исследуйте находки.</strong> В «Статистике» нажмите «Находки на карте», чтобы перейти к видимым объектам. Сундук открывается в конце разведки. У руин и обломков есть отдельная кнопка разбора с ценой и наградой. На вкладке «За просмотр» можно проверить награды без рекламы.</li>
  <li><strong>Следите за запасами.</strong> С 6-го уровня откройте «Еда» в меню «Ресурсы». Там видны урожай и порча за следующий цикл. Знак ≈ показывает, сколько еды можно накопить при таком урожае. Запас нужен для повышения уровней поселений. С 8-го уровня там же появится древесина. Каждая лесопилка даёт 500 мест для брёвен.</li>
  <li><strong>Возвращайтесь за доходом.</strong> За первый час без улучшений игра учитывает 40 полных сборов урожая с порчей. Если урожая нет, еда сохраняется. Отчёт появится через минуту отсутствия. С 20 минут можно получить ещё 50% от прироста.</li>
  <li><strong>Украсьте долину.</strong> С 3-го уровня в карточке луга можно купить фонари, цветники и колодцы за гемы. Перед оплатой вы увидите цену и остаток в казне. При сносе гемы не возвращаются.</li>
  <li><strong>Ищите старые постройки.</strong> Дозорная башня отмечает интересное место. После исследования участка восстановите часовню или мельницу. Для дохода нужна дорога. Священник ходит из часовни в ближайшее поселение. Мельница удваивает урожай каждого поля в радиусе ${WINDMILL_RADIUS} клеток, даже если сама ферма находится дальше. Бонус от нескольких мельниц на одном поле учитывается один раз. Эти постройки защищены от сноса даже до восстановления.</li>
  <li><strong>Получайте доход.</strong> Нажмите на ресурс, чтобы увидеть его источники. Выплаты приходят раз в 9 секунд. Пока вас нет, поступает ${Math.round(offlineRate(state) * 100)}% дохода за первые ${offlineCap(state) / 60} мин. Если вас не было хотя бы минуту, при возвращении вы увидите отчёт о запасах.</li></ol>
  <p class="hint">Меняйте масштаб двумя пальцами, колесом мыши или клавишами «+» и «−». На секунду под шапкой появятся кнопки масштаба и возврата к поместью. Клавиша «0» тоже возвращает к поместью. Чтобы перейти к другому участку бесплатно, нажмите «Ресурсы», затем «Земли» и выберите место на карте. Стрелки выбирают клетку, Enter выполняет действие. Правая кнопка мыши или Esc отменяет строительство. Чтобы снять выделение, нажмите крестик в карточке или Esc в режиме «Земли». На клетке без повторного действия можно нажать ещё раз.</p>`);
}
// Single-plot construction starts inside the card. The menu keeps the
// shortcuts for choosing a mode before clicking any plot.
function mapShortcuts() {
  const commands = [
    ["inspect", "Земли", "Исследовать и строить", 1],
    ["road", "Дорога", "Дороги и мосты", UNLOCK.road],
    ["forest", "Лес", "Посадить лес", UNLOCK.forest],
  ] as const;
  const buttons = commands.map(([id, name, tip, level]) => {
    const locked = state.level < level;
    return `<button type="button" class="tool${tool === id ? " active" : ""}" data-tool="${id}" aria-pressed="${tool === id}" ${locked ? "disabled" : ""} title="${tip}">
      <span class="tool-pic"><img src="/icons/tools/${id}.svg" alt="" /></span>
      <strong>${name}</strong>${locked ? `<small>С уровня ${level}</small>` : ""}
    </button>`;
  });
  return `<nav class="map-shortcuts" aria-label="Инструменты карты">${buttons.join("")}
    <button type="button" class="finds-button" id="open-finds" aria-label="Находки и награды" hidden>
      <img alt="" src="/art/finds/chest.png"><b>Находки</b>
    </button>
  </nav>`;
}

$("#settings").addEventListener("click", () => {
  if (tool === "clear") setTool("inspect");
  const preferences = `<div class="system-settings">${mapShortcuts()}
    <button id="help" type="button" class="secondary"><img class="icon" src="/icons/help.svg" alt="">Как играть</button>
    <div class="switch-list"><label class="quick"><input id="show-land-prices" type="checkbox" ${state.hideLandPrices ? "" : "checked"}/> Показывать цены клеток</label>
    <label class="quick"><input id="animations" type="checkbox" ${state.animationsOff ? "" : "checked"}/> Анимации</label>
    <label class="quick"><input id="power-saver" type="checkbox" ${state.savePower ? "checked" : ""}/> Экономия энергии</label>
    <p class="hint energy-info">В режиме экономии через 15 секунд без касаний карта замирает. Доход продолжает поступать.</p>
    ${quickSwitch(state, quick)}
    ${state.improvements.gardening && (state.geography ?? 1) >= 4 ? `<label class="quick"><input id="fill-rifts-planting" type="checkbox" ${state.fillRiftsOnPlanting ? "checked" : ""}/> Засыпать разломы при посадке леса за золото и глину</label>` : ""}
    <label class="quick"><input id="bells" type="checkbox" ${state.bellsMuted ? "" : "checked"}/> Колокола при повышении уровня</label></div>${bannerPicker(state)}</div>`;
  if (demo) {
    modal(
      `${systemHeading("Пробная долина", "/icons/settings.svg")}${preferences}<p>Это отдельная карта. При перезагрузке она вернётся в исходное состояние. Сохранение вашей игры останется прежним.</p><a class="primary" href="/">К моей игре ${icon("arrow")}</a><a class="secondary" href="/art/courtyard/comparison.png">Деревня и столица рядом</a><a class="secondary" href="/art/courtyard/settlements-1-11.zip" download>Скачать 22 спрайта</a><a href="?demo=${demo.name}" class="secondary">Начать проверку заново</a>`,
    );
    return;
  }
  modal(
    `${systemHeading("Настройки", "/icons/settings.svg")}${preferences}<section class="save-files"><h3>Сохранение</h3><p class="map-edition">${getTile(state, 0, 0)?.biome ? "Новая карта · Долина " + state.worldSeed : "Сохранён стартовый участок прежней карты. Чтобы начать в новой долине, выберите «Начать новую историю»."}</p><p>Игра сохраняется каждые 5 секунд и после строительства. Прогресс хранится только в этом браузере. Мир ${WORLD_SIZE}×${WORLD_SIZE}. Открыто земель — ${number(state.explored)}. Когда вы подойдёте к краю участка на ${CHART_MARGIN} клеток, карта расширится.</p><button id="export" class="primary">Скачать сохранение ${icon("arrow")}</button><p class="hint">Копия сохранения пригодится при очистке данных браузера. Импорт доступен ниже.</p>${previousMap ? '<button id="backup-map" class="secondary">Скачать карту до обновления</button>' : ""}<label class="import-label secondary">Загрузить сохранение ${icon("arrow")}<input id="import" type="file" accept=".json,application/json" /></label><a class="secondary" href="?demo=art&level=${Math.min(11, state.level)}">Деревня и столица · уровни 1–11</a><a class="secondary" href="?gallery=stone&amp;level=12">Каменные поселения · уровни 12–23</a><a class="secondary" href="?gallery=towns">Архив эскизов до 20-го уровня</a><hr><a id="reset" class="danger-button" href="?new=1">Начать новую историю</a><p class="hint">После подтверждения игра удалит текущую партию и её резервную копию из этого браузера.</p></section>`,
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
      try {
        await scene.prepareImport(result.state);
      } catch {
        toast("Не удалось загрузить изображения из прошлой версии. Прогресс не изменён.");
        return;
      }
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
  if (tool !== next) $(".inspector-body").scrollTop = 0;
  lastPlotTap = undefined;
  disarmTap();
  planting = level;
  sitePlan = plot;
  if (next !== "road" || state.level < PAVING.level) scene.paved = false;
  if (next === "road") roadSwitch();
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
  $(".game-layout").dataset.mode = tool;
  const clear = $("#clear-tool");
  clear.classList.toggle("active", tool === "clear");
  clear.setAttribute("aria-pressed", String(tool === "clear"));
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
  if (panel === "heat" || panel === "smoke") return climatePanel(state, stats(state), panel);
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
  if (panel === "demolish") return demolitionPanel(state, selected, selectedArt(selected));
  if (panel === "pave") return roadPanel(state, selectedRoadPlan());
  if (panel === "repair") {
    const plan = repairPlan(state, selected);
    return plan ? roadPanel(state, plan, true) : "<p>Нет доступного пути.</p>";
  }
  if (panel === "finds" || panel === "rewards")
    return findCabinet(state, panel === "rewards", Date.now(), findPage, lastTick);
  if (panel === "stats") return realmStats(state);
  if (panel === "improve") return improvementsMenu(state);
  return panel ? resourcePanel(state, panel, demo?.name === "food") : "";
}
let lastMenu = "";
function openGemShop(missing?: string) {
  hideToast();
  showMenu("gems", "shop", missing ? `Не хватает ${missing}` : "");
}
function showMenu(
  menu: NonNullable<typeof panel>,
  view: TreasuryView = "shop",
  message = "",
) {
  if (menu === "improve" && state.level < IMPROVEMENTS.purse.level) return;
  if (menu === "gems" && state.level < SHOP_LEVEL) return toast(SHOP_LOCKED);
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
    treasuryMessage = message;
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
  if (input.id === "fill-rifts-planting" && state.improvements.gardening) {
    if (input.checked) state.fillRiftsOnPlanting = true;
    else delete state.fillRiftsOnPlanting;
    save();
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
  if (input.id === "quick") {
    quick = input.checked;
    renderInspector();
  }
});
function openSupplies(e: Event) {
  const b = (e.target as Element).closest("button");
  if (b?.hasAttribute("data-stock")) return showMenu("stock");
  if (b?.dataset.ledger === "manor") return showMenu("manor-price");
}
$("#quest-content").addEventListener("click", openSupplies);
$("#tile-detail").addEventListener("click", openSupplies);
function refreshFinds(now: number, villages: number) {
  if (state.finds) refreshMerchant(state, now, villages, state.resources.gold < 100);
  updateFindShortcut();
}
function updateFindShortcut() {
  const offer = state.rewards?.offer;
  $("#settings").classList.toggle("has-offer", !!offer);
  const nav = document.getElementById("open-finds");
  if (!nav) return;
  nav.hidden = !state.finds || (
    state.level < 3 && !offer && !state.finds.opened && state.explored <= 4
  );
  nav.classList.toggle("has-offer", !!offer);
  nav.title = offer ? slotName(offer.id) : "Находки и награды";
}
function confirmIncome(origin: "map" | "rewards") {
  tick();
  const offer = incomeOffer(state, lastTick);
  if (offer?.phase !== "paid") {
    render(lastReport);
    return toast("Условия изменились. Проверьте доступные усиления.");
  }
  if (state.gems.balance < INCOME_GEMS) return openGemShop();
  modal(incomeDialog(state, offer));
  const dialog = $<HTMLDialogElement>("#modal");
  dialog.setAttribute("aria-labelledby", "income-title");
  $("#income-cancel").onclick = () => {
    if (origin === "rewards") showMenu("rewards");
    else dialog.close();
  };
  const confirm = $<HTMLButtonElement>("#income-confirm");
  confirm.onclick = () => {
    if (!dialog.open || !confirm.isConnected || confirm.disabled) return;
    confirm.disabled = true;
    tick();
    if (!buyIncome(state, offer, lastTick)) {
      if (state.gems.balance < INCOME_GEMS) return openGemShop();
      dialog.close();
      render(lastReport);
      return toast("Условия изменились. Гемы сохранены.");
    }
    save();
    dialog.close();
    render(lastReport);
    toast("Доход ×5 активирован");
  };
}
function startWatch(id: RewardQuote["id"], origin: "map" | "rewards" = "rewards") {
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
    if (id === 31 || origin === "map") return fail(q.error);
    if (id === 16 && returnNotice) return renderReturn(returnNotice);
    return showMenu("rewards");
  }
  watchBack = id === 16 ? "return" : id === 31 ? "map" : origin;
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
  if (data.buyIncome !== undefined) return confirmIncome("rewards");
  if (button.id === "help") return showHelp();
  if (button.id === "open-finds")
    return showMenu(state.rewards?.offer ? "rewards" : "finds");
  if (data.tool === "inspect" || data.tool === "road" || data.tool === "forest") {
    if (data.tool === "forest" && plantableForests(state).length > 1)
      return showMenu("planting");
    $<HTMLDialogElement>("#modal").close();
    setTool(data.tool === tool ? "inspect" : data.tool);
    return;
  }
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
    const pack = SKIP_PACKS[Number(data.buySkips)];
    if (pack && state.level >= 8 && state.gems.balance < pack.gems)
      return openGemShop();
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
  if (button.dataset.climate === "smoke" || button.dataset.climate === "heat") return showMenu(button.dataset.climate);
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
  if (
    (panel === "stock" || panel === "material") &&
    isCraft(data.build) &&
    state.level >= UNLOCK[data.build]
  ) {
    $<HTMLDialogElement>("#modal").close();
    return setTool(data.build);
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
  if (button.hasAttribute("data-open-pickaxe")) {
    showMenu("improve");
    const pickaxe = document.querySelector<HTMLElement>('[data-study="gemStrength"]');
    pickaxe?.scrollIntoView({ block: "center" });
    pickaxe?.focus({ preventScroll: true });
    return;
  }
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
        const current = gemStudyOffer(state, id);
        const error = price !== current.gemPrice || rank !== current.rank
          ? "Условия изменились. Проверьте сумму ещё раз."
          : id === "gemStrength"
            ? purchase(state, offerFor(state, "strength", lastTick), lastTick)
            : buyImprovement(state, id, "gems");
        if (isGemShortage(error)) return openGemShop();
        if (error) fail(error);
        else changed(current.name + " · уровень " + (rank + 1));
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
    const id = button.dataset.studyGems as Improvement | "gemStrength" | undefined;
    if (id && (id === "gemStrength" || Object.hasOwn(IMPROVEMENTS, id))) {
      tick();
      const { error, rank, gemPrice } = gemStudyOffer(state, id);
      if (isGemShortage(error)) return openGemShop();
      if (error) return updateMenu();
      pendingStudy = { id, rank, price: gemPrice, scroll: $("#modal").scrollTop };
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
      treasuryMessage = {
        reward,
        text: error ??
          `Получено +${state.gems.balance - before} гемов${reward === "active" ? " и +" + rateNumber(state.resources.gold - previousGold) + " золота" : ""}`,
      };
      save();
    } else if (order && order !== "strength" && isPurchase(order)) {
      const offer = offerFor(state, order, now);
      if (isGemShortage(offer.error)) return openGemShop();
      if (offer.error) treasuryMessage = offer.error;
      else pendingOrder = offer;
    } else if (button.id === "cancel-order") pendingOrder = undefined;
    else if (button.id === "confirm-order" && pendingOrder) {
      const error = purchase(state, pendingOrder, now);
      if (isGemShortage(error)) return openGemShop();
      const { gain, quantity } = pendingOrder;
      pendingOrder = undefined;
      treasuryMessage =
        error ??
        (gain === "strength"
          ? "Сила клика выросла до " + strength(state)
          : gain === "charges"
            ? "Супернажатия +" + number(quantity)
            : (gain === "stone" ? "Камень" : gain === "clay" ? "Глина" : resourceNames[gain]) + " +" + rateNumber(quantity));
      if (!error) {
        save();
        scene.redraw();
      }
    } else return;
    render();
    if (pendingOrder) $("#cancel-order").focus({ preventScroll: true });
    if (typeof treasuryMessage !== "string") {
      const feedback = $("#gem-result");
      feedback.focus({ preventScroll: true });
      feedback.scrollIntoView({ block: "nearest" });
    } else if (pendingOrder || treasuryMessage) $("#modal").scrollTop = 0;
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
  if (demo?.name === "food" && panel === "food" && button.dataset.food) {
    const stock = foodPresets.find((n) => n === Number(button.dataset.food));
    if (stock === undefined) return;
    tick();
    state.resources.food = stock;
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

function switchCharges() {
  if (!state.gems.charges && state.rewards?.clicks)
    return toast(
      `Сила ×${merchantPower(state)} · Осталось нажатий ${state.rewards.clicks}`,
    );
  if (state.powerTrial) return;
  if (!state.gems.charges) {
    const level = CHARGE_LOTS.energy.level;
    if (state.level < level)
      return toast(`Супернажатия ×${chargePower(state)} · Зарядов нет. Обмен откроется на ${level}-м уровне.`);
    showMenu("gems", "market", "Супернажатия закончились. Выберите запас зарядов на рынке.");
    document.querySelector(".charge-offers")?.scrollIntoView({ block: "nearest" });
    return;
  }
  if (state.chargeMode) delete state.chargeMode;
  else state.chargeMode = true;
  const message = state.chargeMode
    ? `Супернажатия ×${chargePower(state)} включены. Когда запас у поселения пуст, заряды сохраняются.`
    : "Супернажатия выключены.";
  if ($<HTMLDialogElement>("#modal").open) treasuryMessage = message;
  else toast(message);
  scene.redraw(undefined, true);
  render(lastReport);
}
$("#charge-action").addEventListener("click", switchCharges);
const { renderResources, renderBoost } = bindResourceHeader((id) => {
  if (id === "boost") return startWatch(15, "map");
  if (id === "paid-income") return confirmIncome("map");
  if (id === "lands") {
    scene.toggleOverview();
    $("#game").focus({ preventScroll: true });
    return;
  }
  if (MATERIALS.includes(id as Material)) {
    currentMaterial = id as Material;
    return showMenu("material");
  }
  showMenu(id as keyof typeof resourceNames | "strength" | "gems" | "clay" | "heat" | "smoke");
});
$("#climate-overview").addEventListener("click", e => {
  const id = (e.target as Element).closest<HTMLElement>("[data-climate]")?.dataset.climate;
  if (id === "heat" || id === "smoke") showMenu(id);
});
$("#stats").addEventListener("click", () => showMenu("stats"));
$("#shop").addEventListener("click", () => showMenu("gems", "shop"));
$("#improve").addEventListener("click", () => showMenu("improve"));
$("#clear-tool").addEventListener("click", () => {
  setTool(tool === "clear" ? "inspect" : "clear");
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
    $(id === "quest-toggle" ? "#quest-content" : ".inspector-body").scrollTop = 0;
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
    if (demo.name === "rifts") keepSelectionVisible();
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
    renderBoost(state, now, lastTick);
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
