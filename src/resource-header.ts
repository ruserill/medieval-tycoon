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
  CHAPTER_LEVELS,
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
  percentLabel,
} from "./goods-ui";

type ResourcePanel =
  | keyof typeof resourceNames
  | Material
  | "gems"
  | "strength"
  | "clay";
const supplies = ["food", "wood", ...MATERIALS] as const;
const names = { ...resourceNames, ...MATERIAL_NAME };

export function resourceHeader() {
  const rows = supplies
    .map((id) => {
      const limited = id === "food" || id === "wood";
      return `<button class="resource ${id}" data-resource="${id}" aria-haspopup="dialog" hidden>
     <span class="goods-name">${names[id]}${id === "food" ? '<b id="food-effect" hidden></b>' : ""}</span>
     <span class="goods-value">
       <span><strong id="${id}"></strong>${limited ? `<span class="limit"> / <span id="${id}-limit"></span></span>` : ""}</span>
       <small id="${id}-rate"></small>
     </span>
     ${resourceImage(id)}
   </button>`;
    })
    .join("");
  return `<div class="resources" aria-label="Ресурсы королевства">
   <button id="gems-card" data-resource="gems" aria-haspopup="dialog" hidden>
      ${resourceImage("gems")}
      <span><strong id="gems"></strong><small id="gem-note">Казна</small></span>
      <b id="gift-ready" aria-hidden="true" hidden></b>
   </button>
   <button class="resource gold" data-resource="gold" aria-haspopup="dialog">${resourceImage("gold")}
    <span><strong id="gold"></strong><small id="gold-rate"></small></span>
   </button>
   <button id="quick-strength" aria-haspopup="dialog">
      ${resourceImage("strength")}<strong id="hud-strength"></strong>
   </button>
   <div class="resources-picker">
     <button id="resources-toggle" aria-expanded="false" aria-controls="resources-list">
       <img alt="" src="/icons/supplies.svg"/><span>Ресурсы</span>
       <i aria-hidden="true"></i><b id="food-warning" aria-hidden="true" hidden>!</b>
     </button>
     <div id="resources-list" role="region" aria-label="Ресурсы и жители" hidden>
      <div class="supply-heading" id="supply-heading" hidden><span>Запасы</span><span id="supply-heading-label">В наличии / Лимит</span></div>
      ${rows}
      <button data-resource="clay" aria-haspopup="dialog" hidden><span class="goods-name">Глина</span>
        <strong id="clay"></strong>${resourceImage("clay")}</button>
      <div class="supply-heading"><span>Королевство</span></div>
      <button class="resource population" data-resource="population" aria-haspopup="dialog"><span class="goods-name">Жители</span>
        <strong id="population"></strong>${resourceImage("population")}</button>
      <button id="strength-card" data-resource="strength" aria-haspopup="dialog"><span class="goods-name">Сила клика</span>
        <strong id="strength"></strong>${resourceImage("strength")}</button>
      <div id="land-count"><span class="goods-name">Земли</span>
        <strong><span id="land-value"></span><span class="limit"> / ${number(WORLD_CELLS)}</span></strong>
        <img alt="" src="/icons/tools/inspect.svg"></div>
     </div>
   </div>
 </div>`;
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
      <p>Пока глина только накапливается. Камень для строительства добывают в каменоломне.</p>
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
      list.querySelectorAll<HTMLButtonElement>("button:not([hidden])"),
    );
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

  // Reading innerWidth after mutating the HUD can force a synchronous layout
  // for each press. Only change compact formatting at the actual breakpoint.
  const wide = window.matchMedia("(min-width: 951px)");
  let threshold = wide.matches ? 1_000_000 : 100_000;
  wide.addEventListener("change", (event) => {
    threshold = event.matches ? 1_000_000 : 100_000;
  });
  const compact = (n: number) => (n < threshold ? number(n) : abbreviated(n));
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
    const { percent } = info.supply;
    const effect = el("food-effect");
    effect.hidden = !percent;
    text(effect, percentLabel(percent));
    effect.classList.toggle("shortage", percent < 0);
    el("food-warning").hidden = percent >= 0;
    label(toggle, percent < 0 ? "Ресурсы · Не хватает еды" : "Ресурсы");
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
      const gain = rate(info.income[id]);
      const button = el(id).closest("button")!;
      button.hidden =
        (id === "food" && state.level < UNLOCK.farm) ||
        (id === "wood" && state.level < UNLOCK.lumber);
      if (button.hidden) continue;
      text(el(id), id === "gold" ? compact(n) : abbreviated(n));
      text(el(id + "-rate"), gain);
      let limit = "";
      if (id === "food" && state.level <= CHAPTER_LEVELS) {
        const reserve = foodReserve(state, info.income.food);
        const estimate = el("food-limit");
        text(estimate, "≈" + abbreviated(reserve));
        estimate.parentElement!.hidden = !reserve;
        limit = reserve
          ? " · При таком урожае около " + number(reserve)
          : " · Нет урожая";
      } else if (id !== "gold") {
        const cap = capacity(state, id, info.sawmills);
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
          gain +
          (id === "food" && state.level >= UNLOCK.farm
            ? ` · Норма ${info.supply.normal} · Доход ${percentLabel(percent)}`
            : ""),
      );
    }
    for (const key of CRAFT_KEYS) {
      const c = CRAFTS[key],
        id = c.material;
      const button = el(id).closest("button")!;
      button.hidden = state.level < c.unlock;
      if (button.hidden) continue;
      const value = state.materials[id],
        gain = info.materialIncome[id];
      text(el(id), abbreviated(value));
      text(el(id + "-rate"), rate(gain));
      label(
        button,
        names[id] +
          " · " +
          number(value) +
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
