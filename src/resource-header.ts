import { boostedIncome } from "./reward-data.ts";
import {
  MATERIAL_NAME,
  MATERIALS,
  CRAFT_KEYS,
  CRAFTS,
  type Material,
} from "./levels";
import {
  capacity,
  foodReserve,
  RELEASE_LEVEL,
  SMOKE_LEVEL,
  SMOKE_LIMIT,
  INITIAL_SMOKE,
  stoneCapacity,
  CLAY_PER_HILL,
  FLATTEN_GOLD,
  IMPROVEMENTS,
  type State,
  type stats,
  strength,
  TICK_SECONDS,
  UNLOCK,
  WORLD_CELLS,
} from "./game";
import { rewardReady } from "./gems";
import {
  resourceNames,
  resourceHeading,
  resourceImage,
  abbreviated,
  number,
  rateNumber,
} from "./goods-ui";

type ResourcePanel =
  | keyof typeof resourceNames
  | Material
  | "lands"
  | "gems"
  | "strength"
  | "clay"
  | "heat"
  | "smoke";
const supplies = ["food", "wood", ...MATERIALS] as const;
const names = { ...resourceNames, ...MATERIAL_NAME };

export function resourceHeader() {
  const rows = supplies
    .map((id) => {
      const limited = id === "food" || id === "wood" || id === "stone";
      return `<button class="resource ${id}" data-resource="${id}" aria-haspopup="dialog" hidden>
     <span class="goods-name">${names[id]}</span>
     <span class="goods-value">
       <span><strong id="${id}"></strong>${limited ? `<span class="limit"> / <span id="${id}-limit"></span></span>` : ""}</span>
       <small id="${id}-rate"></small>
     </span>
     ${resourceImage(id, "", true)}
   </button>`;
    })
    .join("");
  return `<div class="resources" aria-label="Ресурсы королевства">
   <button id="gems-card" data-resource="gems" aria-haspopup="dialog" hidden>
      ${resourceImage("gems")}
      <span><strong id="gems"></strong><small id="gem-note">Казна</small></span>
      <b id="gift-ready" aria-hidden="true" hidden></b>
   </button>
   <button id="gold-card" class="resource gold" data-resource="gold" aria-haspopup="dialog">${resourceImage("gold")}
    <span><strong id="gold"></strong><small id="gold-rate"></small></span>
   </button>
   <button id="quick-strength" aria-haspopup="dialog">
      ${resourceImage("strength")}<strong id="hud-strength"></strong>
   </button>
   <div class="resources-picker">
     <button id="resources-toggle" aria-expanded="false" aria-controls="resources-list">
       <img alt="" src="/icons/supplies.svg"/><span>Ресурсы</span>
       <i aria-hidden="true"></i><b id="climate-warning" aria-hidden="true" hidden>!</b>
     </button>
     <div id="resources-list" role="region" aria-label="Ресурсы и жители" hidden>
      <div class="supply-heading" id="supply-heading" hidden><span>Запасы</span><span id="supply-heading-label">В наличии / Лимит</span></div>
      ${rows}
      <button data-resource="clay" aria-haspopup="dialog" hidden><span class="goods-name">Глина</span>
        <strong id="clay"></strong>${resourceImage("clay", "", true)}</button>
      <div id="climate-summary" hidden>
        <div class="supply-heading"><span>Долина</span><span id="climate-effect"></span></div>
        <button data-resource="smoke" aria-haspopup="dialog">
          <span class="goods-name">Дым</span><span class="goods-value">
            <strong id="smoke"></strong><small id="smoke-status"></small></span><b aria-hidden="true">›</b>
        </button>
        <button data-resource="heat" aria-haspopup="dialog">
          <span class="goods-name">Тепло</span><span class="goods-value">
            <strong id="heat"></strong><small id="heat-status"></small></span><b aria-hidden="true">›</b>
        </button>
      </div>
      <div class="supply-heading"><span>Королевство</span></div>
      <button class="resource population" data-resource="population" aria-haspopup="dialog"><span class="goods-name">Жители</span>
        <strong id="population"></strong>${resourceImage("population", "", true)}</button>
      <button id="strength-card" data-resource="strength" aria-haspopup="dialog"><span class="goods-name">Сила клика</span>
        <strong id="strength"></strong>${resourceImage("strength")}</button>
      <button id="land-count" type="button" data-resource="lands" aria-pressed="false" aria-controls="game" title="Обзор земель"><span class="goods-name">Земли</span>
        <strong><span id="land-value"></span><span class="limit"> / ${number(WORLD_CELLS)}</span></strong>
        <img alt="" src="/icons/tools/inspect.svg"></button>
     </div>
   </div>
 </div>`;
}

const signed = (n: number) => (n > 0 ? "+" : "") + number(n);
export function climatePanel(s: State, info: ReturnType<typeof stats>, primary: "heat" | "smoke") {
  const c = info.climate;
  const row = (label: string, value: string) =>
    `<div class="book-row"><span>${label}</span><b>${value}</b></div>`;
  const source = (label: string, value: number) => value ? row(label, signed(value)) : "";
  const smoke = `<div class="resource-paper">
    <div class="book-pair"><strong>Дым</strong><b>${number(c.smoke)}</b></div>
    ${row("Базовый уровень", number(INITIAL_SMOKE))}
    ${source("Каменоломни", c.sources.quarries)}
    ${source("Малые верфи", c.sources.ports)}
    ${source("Угольные дворы", c.sources.yards)}
    ${source("Поселения", c.sources.towns)}
    ${source("Леса", c.sources.forests)}
    ${source("Кувшинки", c.sources.lilies)}
    ${row("Норма", number(SMOKE_LIMIT))}
    <p>${c.smoke > SMOKE_LIMIT ? `Сверх нормы · ${number(c.smoke - SMOKE_LIMIT)}. ` : ""}Каждый уровень леса убирает 1 ед. дыма. С 22-го уровня речные кувшинки убирают по 8.</p>
  </div>`;
  const heat = `<div class="resource-paper">
    <div class="book-pair"><strong>Тепло</strong><b>${c.free < 0 ? "Дефицит" : "Свободно"} · ${number(Math.abs(c.free))}</b></div>
    ${row("Подключено дворов", number(c.activeYards) + " / " + number(c.yards))}
    ${row("Выработка", number(c.heat))}
    ${row("Расход поселений", number(c.demand))}
    <p>${c.activeYards < c.yards ? "Верните дорогу к угольному двору. " : ""}С 20-го уровня угольный двор у воды даёт 150 тепла с дорогой и добавляет 80 дыма даже без неё.</p>
    <p>Поселению на 21-м уровне нужно 60 тепла, на 22-м — 90, на 23-м — 120. Тепло не копится.</p>
  </div>`;
  const diff = info.income.gold - Math.round(info.baseIncome.gold);
  return `<section class="resource-dialog" data-book="${primary}">
    ${resourceHeading("crown", "Золото за 9 сек", c.effect ? signed(c.effect) + "%" : "Без штрафа")}
    <div class="resource-body">
      <div class="production"><strong>Дым и тепло</strong><span>${diff ? signed(diff) + " золота" : "Доход сохранён"}</span></div>
      ${primary === "heat" ? heat + smoke : smoke + heat}
      <p>На доход каждые 9 секунд действует больший из двух штрафов. Золото за нажатия и добыча ресурсов сохраняются.</p>
    </div></section>`;
}

export function clayPanel(state: State) {
  const hired = state.improvements.earthworks;
  return `<section class="resource-dialog" data-book="clay">
    ${resourceHeading("clay", "Глина", number(state.clay))}
    <div class="resource-body">
      <div class="production"><strong>+${CLAY_PER_HILL} за холм</strong><span>При расчистке</span></div>
      <div class="resource-paper">
        <strong>Как добыть глину</strong>
        <div class="book-row">${resourceImage("population")}<span>Наём землекопов</span><b>${hired ? "Наняты" : number(IMPROVEMENTS.earthworks.price) + " золота"}</b></div>
        <div class="book-row">${resourceImage("tools/clear")}<span>Расчистка холма</span><b>${number(FLATTEN_GOLD)} золота</b></div>
        <p>${hired ? "" : "Наём оплачивается один раз. "}При прокладке дороги через холм глина тоже поступает в запас.${state.improvements.grading ? " Под дорогу холм расчистят бесплатно." : ""}</p>
      </div>
      <p>Глина нужна для осушения болот. На обычное болото уйдёт 5 глины, на каменистое — 4 глины и 55 000 золота.</p>
    </div></section>`;
}

const rate = (n: number) =>
  "+" +
  (n >= 10000 ? abbreviated(n) : rateNumber(n)) +
  " / " +
  TICK_SECONDS +
  " сек";

export function bindResourceHeader(choose: (id: ResourcePanel) => void) {
  const resources = document.querySelector<HTMLElement>(".resources")!;
  const picker = resources.querySelector<HTMLElement>(".resources-picker")!;
  const toggle = picker.querySelector<HTMLButtonElement>("#resources-toggle")!;
  const list = picker.querySelector<HTMLElement>("#resources-list")!;
  const setOpen = (open: boolean) => {
    if (open === !list.hidden) return;
    list.hidden = !open;
    toggle.setAttribute("aria-expanded", String(open));
    if (open) list.scrollTop = 0;
  };
  toggle.addEventListener("click", () => setOpen(list.hidden));
  resources.querySelector("#quick-strength")!.addEventListener("click", () => {
    setOpen(false);
    choose("strength");
  });
  resources.addEventListener("click", (e) => {
    const button = (e.target as Element).closest<HTMLButtonElement>(
      "button[data-resource]",
    );
    if (!button || button.hidden) return;
    if (!list.hidden) {
      setOpen(false);
      if (list.contains(button)) toggle.focus({ preventScroll: true });
    }
    choose(button.dataset.resource as ResourcePanel);
  });
  const outside = (e: Event) => {
    if (!list.hidden && !picker.contains(e.target as Node)) setOpen(false);
  };
  document.addEventListener("pointerdown", outside, true);
  document.addEventListener("focusin", outside);
  document.addEventListener(
    "keydown",
    (e) => {
      if (list.hidden || e.key !== "Escape") return;
      e.preventDefault();
      setOpen(false);
      toggle.focus({ preventScroll: true });
    },
    true,
  );
  picker.addEventListener("keydown", (e) => {
    if (!["ArrowUp", "ArrowDown", "Home", "End"].includes(e.key)) return;
    e.preventDefault();
    setOpen(true);
    const options = Array.from(
      list.querySelectorAll<HTMLButtonElement>("button:not(:disabled)"),
    ).filter(button => !button.closest("[hidden]"));
    if (!options.length) return;
    const index = options.indexOf(document.activeElement as HTMLButtonElement);
    const last = options.length - 1;
    const next =
      e.key === "Home"
        ? 0
        : e.key === "End"
          ? last
          : e.key === "ArrowUp"
            ? index <= 0
              ? last
              : index - 1
            : (index + 1) % options.length;
    options[next].focus();
  });

  // Six digits fit in portrait too. Keep precision stable through rotation
  // without measuring layout or waiting for the next game tick.
  const compact = (n: number) => n < 1_000_000 ? number(n) : abbreviated(n);
  const elements = new Map(
    Array.from(
      resources.querySelectorAll<HTMLElement>("[id]"),
      (element) => [element.id, element] as const,
    ),
  );
  const el = (id: string) => elements.get(id)!;
  const label = (button: HTMLElement, value: string) => {
    if (button.title !== value) button.title = value;
    if (button.getAttribute("aria-label") !== value)
      button.setAttribute("aria-label", value);
  };
  const text = (element: HTMLElement, value: string) => {
    if (element.textContent !== value) element.textContent = value;
  };
  return (state: State, info: ReturnType<typeof stats>) => {
    const climate = info.climate;
    const show = state.level >= SMOKE_LEVEL;
    const penalty = show && climate.effect < 0;
    label(toggle, penalty ? "Ресурсы · Доход " + climate.effect + "%" : "Ресурсы");
    el("climate-summary").hidden = !show;
    el("climate-warning").hidden = !penalty;
    const summary = document.getElementById("climate-overview");
    if (summary) summary.hidden = !show;
    if (show) {
      const excess = climate.smoke - SMOKE_LIMIT;
      const deficit = climate.free < 0;
      const smokeStatus = excess > 0 ? "Сверх нормы · " + number(excess) : "В пределах нормы";
      const heatStatus = state.level < UNLOCK.charcoalYard ? "Двор с уровня 20"
        : (deficit ? "Не хватает · " : "Свободно · ") + number(Math.abs(climate.free));
      text(el("smoke"), number(climate.smoke));
      text(el("smoke-status"), smokeStatus);
      text(el("heat"), number(climate.demand) + " / " + number(climate.heat));
      text(el("heat-status"), heatStatus);
      text(el("climate-effect"), climate.effect ? "Золото " + signed(climate.effect) + "%" : "Без штрафа");
      el("smoke").closest("button")!.classList.toggle("shortage", excess > 0);
      el("heat").closest("button")!.classList.toggle("shortage", deficit);
      el("climate-effect").classList.toggle("shortage", penalty);
      if (summary) {
        const smoke = summary.querySelector<HTMLElement>("[data-climate=smoke]")!;
        const heat = summary.querySelector<HTMLElement>("[data-climate=heat]")!;
        text(smoke.querySelector("b")!, number(climate.smoke));
        text(heat.querySelector("b")!, number(climate.free));
        label(smoke, "Дым · " + number(climate.smoke) + " · " + smokeStatus);
        label(heat, "Свободное тепло · " + number(climate.free));
        smoke.classList.toggle("shortage", excess > 0);
        heat.classList.toggle("shortage", deficit);
      }
    }
    const gems = el("gems-card");
    gems.hidden = !!state.powerTrial;
    const ready = rewardReady(state, "daily") || rewardReady(state, "active");
    gems.classList.toggle("reward-ready", ready);
    text(el("gems"), compact(state.gems.balance));
    el("gift-ready").hidden = !ready;
    text(el("gem-note"), ready ? "Награда" : "Казна");
    label(
      gems,
      "Гемы · " +
        number(state.gems.balance) +
        (ready ? " · Забрать награду" : " · Королевская казна"),
    );
    text(el("land-value"), number(state.explored));
    const power = strength(state);
    text(el("strength"), String(power));
    text(el("hud-strength"), String(power));
    label(el("strength-card"), "Сила клика " + power);
    label(el("quick-strength"), "Сила клика " + power);
    const hasClay = state.improvements.earthworks > 0 || state.clay > 0;
    el("supply-heading").hidden = state.level < UNLOCK.farm && !hasClay;
    text(
      el("supply-heading-label"),
      state.level >= UNLOCK.farm ? "В наличии / Предел" : "В наличии",
    );
    el("clay").closest("button")!.hidden = !hasClay;
    text(el("clay"), abbreviated(state.clay));
    label(el("clay").closest("button")!, "Глина · " + number(state.clay));
    text(el("population"), abbreviated(info.population));
    label(
      el("population").closest("button")!,
      "Жители · " + number(info.population),
    );
    for (const id of ["gold", "food", "wood"] as const) {
      const n = state.resources[id];
      const gain = rate(boostedIncome(state, info.income[id]));
      const button = el(id).closest("button")!;
      button.hidden =
        (id === "food" && state.level < UNLOCK.farm) ||
        (id === "wood" && state.level < UNLOCK.lumber);
      if (button.hidden) continue;
      text(el(id), id === "gold" ? compact(n) : abbreviated(n));
      text(el(id + "-rate"), gain);
      let limit = "";
      if (id === "food" && state.level <= RELEASE_LEVEL) {
        const reserve = foodReserve(state, info.income.food);
        const estimate = el("food-limit");
        text(estimate, "≈" + abbreviated(reserve));
        estimate.parentElement!.hidden = !reserve;
        limit = reserve
          ? " · При таком урожае около " + number(reserve)
          : " · Нет урожая";
      } else if (id !== "gold") {
        const cap = capacity(state, id, info);
        text(el(id + "-limit"), abbreviated(cap));
        button.classList.toggle("stock-full", n > 0 && n >= cap);
        limit = " из " + number(cap);
      }
      label(
        button,
        names[id] +
          " · " +
          number(n) +
          limit +
          " · " +
          gain,
      );
    }
    for (const key of CRAFT_KEYS) {
      const c = CRAFTS[key],
        id = c.material;
      const button = el(id).closest("button")!;
      button.hidden = state.level < c.unlock;
      if (button.hidden) continue;
      const value = state.materials[id],
        gain = boostedIncome(state, info.materialIncome[id]);
      text(el(id), abbreviated(value));
      text(el(id + "-rate"), rate(gain));
      if (id === "stone") {
        const cap = stoneCapacity(state, info);
        text(el("stone-limit"), abbreviated(cap));
        button.classList.toggle("stock-full", value > 0 && value >= cap);
      }
      label(
        button,
        names[id] +
          " · " +
          number(value) +
          (id === "stone" ? " из " + number(stoneCapacity(state, info)) : "") +
          " · +" +
          rateNumber(gain) +
          " / " +
          TICK_SECONDS +
          " сек · " +
          c.name,
      );
    }
  };
}
