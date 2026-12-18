import { FOREST_CAPTIONS, forestTexture } from "./forest-textures.ts";
import {
  CRAFT_KEYS,
  CRAFTS,
  UNLOCK,
  LEVEL_CAP,
  MATERIAL_NAME,
  MATERIALS,
  RESOURCE_KEYS,
  PAYMENT_ERROR,
  isGemShortage,
  forestKind,
  forestOffer,
  productivity,
  canAfford,
  craftYield,
  capacity,
  stoneCapacity,
  quarrySize,
  craneSize,
  residents,
  townGold,
  townPayout,
  specialtyRadius,
  tapGold,
  foodDecay,
  timberYield,
  upgradeCost,
  stats,
  fieldsForStock,
  harvestsToStock,
  type State,
  type Specialty,
  type Tile,
  type Resource,
  type Material,
  type Price,
  goalMet,
  heatError,
  type Goal,
  type Craft,
} from "./game.ts";
const wholeRate = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 0 });
// Match the save's precision when quoting the net gain of a paid upgrade.
export const detailedRate = new Intl.NumberFormat("ru-RU", {
  maximumFractionDigits: 4,
}).format;
export const number = (n: number) => wholeRate.format(Math.floor(n));
export function minutesSeconds(ms: number) {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}
// Tiny changes (e.g. a house lowering income) must not read as zero.
export const rateNumber = (n: number) =>
  n && Math.abs(n) < 0.5 ? (n < 0 ? "−<1" : "<1") : wholeRate.format(n);
export const resourceNames = {
  gold: "Золото",
  wood: "Древесина",
  food: "Еда",
  population: "Жители",
};
const names = { ...resourceNames, ...MATERIAL_NAME, clay: "Глина" };
export const resourceImage = (key: string, alt = "", lazy = false) =>
  `<img class="resource-symbol" alt="${alt}"${lazy ? ' loading="lazy"' : ""} src="/icons/${key === "population" ? "people" : key}.svg" />`;
// Shared illuminated masthead for the resource book and its workshop pages.
export function resourceHeading(symbol: string, label: string, value: string) {
  const size = value.length > 13 ? "long" : value.length > 9 ? "medium" : "";
  return `<header class="resource-heading">
    ${resourceImage(symbol)}
    <div><div class="eyebrow">${label}</div><h2 class="resource-total ${size}">${value}</h2></div>
  </header>`;
}
export function abbreviated(n: number, compact = false) {
  const suffixes = ["", "к", "М", "млрд", "трлн", "квдр"];
  if (n < 10000) return number(n);
  let scale = Math.min(suffixes.length - 1, Math.floor(Math.log10(n) / 3));
  // Keep the smaller unit for amounts such as 1 500к. Never round a
  // spendable balance up to the price of an unaffordable purchase.
  const unit = 1000 ** scale;
  // The HUD has room for seven glyphs per balance. Use «1,2трлн»
  // instead of «1 234млрд». Truncate here too, never round up.
  if (compact && scale >= 4 && n >= unit && n < 10 * unit)
    return String(Math.floor(n / (unit / 10)) / 10).replace(".", ",") + suffixes[scale];
  if (n < 10 * unit && n % unit) scale--;
  return number(n / 1000 ** scale) + suffixes[scale];
}
type Good = Resource | Material | "clay";
const priceLines = (cost: Price) =>
  ([...RESOURCE_KEYS, ...MATERIALS, "clay"] as Good[]).filter(
    (r) => (cost[r] ?? 0) > 0,
  );
const onHand = (s: State, r: Good) =>
  r === "gold" || r === "wood" || r === "food"
    ? s.resources[r]
    : r === "clay" ? s.clay : s.materials[r];
const units = {
  gold: "золота",
  food: "еды",
  wood: "древесины",
  stone: "камня",
  iron: "железа",
  brick: "кирпича",
  resin: "смолы",
  copper: "меди",
  sand: "кварцевого песка",
  glass: "стекла",
  gems: "гемов",
  clay: "глины",
} satisfies Record<keyof Price, string>;

// Stocks may contain a fraction of a unit. Show the smallest whole amount
// the player can add to cover the actual price of this action.
export function missingResources(s: State, price: Partial<Price>) {
  const keys = [...RESOURCE_KEYS, ...MATERIALS, "clay", "gems"] as const;
  return keys.flatMap((resource) => {
    const held = resource === "gems" ? s.gems.balance : onHand(s, resource);
    const missing = Math.ceil((price[resource] ?? 0) - held);
    if (missing <= 0) return [];
    const unit =
      resource === "gems" && missing % 10 === 1 && missing % 100 !== 11
        ? "гема"
        : units[resource];
    return [{ resource, missing, text: `${number(missing)} ${unit}` }];
  });
}
const fundingErrors: ReadonlySet<string> = new Set(
  Object.values(PAYMENT_ERROR),
);
// Store the quote, not the current deficit. Income may arrive while a
// dialog is open. Actions blocked for other reasons stay simply disabled.
export function paymentAttrs(
  error: boolean | string | null | undefined,
  price?: Partial<Price>,
) {
  if (!error) return "";
  if (!price || (typeof error === "string" && !fundingErrors.has(error)))
    return "disabled";
  // Gem shortfalls are a navigable action, including for keyboard users.
  const shop = price.gems && (isGemShortage(error) || error === true);
  const attrs = shop
    ? 'aria-haspopup="dialog" aria-description="Открыть магазин гемов" title="Открыть магазин гемов"'
    : "disabled";
  return `${attrs} data-shortfall='${JSON.stringify(price)}'`;
}
export function amount(cost: Price, state?: State, exact = false) {
  const gems = cost.gems
    ? `<span class="cost gem-price ${state && state.gems.balance < cost.gems ? "short" : ""}" aria-label="Гемы ${number(cost.gems)}" title="Гемы">${resourceImage("gems")}${number(cost.gems)}</span>`
    : "";
  return (
    gems +
    priceLines(cost)
      .map((r) => {
        const n = cost[r]!;
        const label = names[r] + " " + number(n);
        return `<span class="cost ${state && onHand(state, r) < n ? "short" : ""}" aria-label="${label}" title="${label}">${resourceImage(r)}${exact || n < 1e6 ? number(n) : abbreviated(n)}</span>`;
      })
      .join("")
  );
}
export const stockLink = (s: State) =>
  s.level < UNLOCK.quarry
    ? ""
    : `<button class="secondary stock-link" data-stock>${resourceImage("stone")}Склад и мастерские</button>`;
export function rateLine(
  rank: number,
  capital: boolean,
  specialty?: Specialty,
) {
  const { bonus, total } = townPayout(rank, capital, specialty);
  return `<div class="town-base" title="Доход поселения за 9 секунд с учётом занятия">
    <span class="town-income">${resourceImage("gold")}+${rateNumber(total)} / 9 сек</span>
    <span>${resourceImage("population")}${number(residents(rank))}</span>
    ${bonus ? `<small class="merchant-bonus">Из них +${rateNumber(bonus)} от торговцев (+25%)</small>` : ""}
  </div>`;
}
function progressLines(s: State, price: Price) {
  return priceLines(price)
    .map((r) => {
      const value = onHand(s, r),
        target = price[r]!,
        enough = value >= target;
      const full = `${names[r]} · ${number(value)} из ${number(target)}`;
      return `<div class="supply-good ${enough ? "met" : ""}" title="${full}" aria-label="${full}">
   ${resourceImage(r)}<strong>${names[r]}</strong>
   <span>${enough ? "" : abbreviated(value) + " / "}${abbreviated(target)}</span>
   <i style="--have:${Math.min(100, (100 * value) / target)}%"></i>
  </div>`;
    })
    .join("");
}
export function supplyList(s: State, price: Price) {
  return `<div class="level-lines">${progressLines(s, price)}</div>`;
}
type Info = ReturnType<typeof stats>;
// A positive rate cannot fill a store past its ceiling. Do not direct
// the player to wait for materials that require additional storage.
export function storageWarning(s: State, price: Price, info: Info) {
  const hints: string[] = [];
  for (const resource of ["wood", "stone"] as const) {
    const target = price[resource] ?? 0;
    if (target <= onHand(s, resource)) continue;
    const limit = resource === "wood" ? capacity(s, "wood", info) : stoneCapacity(s, info);
    if (limit >= target) continue;
    const advice = resource === "stone" ? "Подключите каменоломню."
      : s.level >= UNLOCK.woodStore ? "Подключите лесопилку или склад."
      : "Подключите ещё одну лесопилку.";
    hints.push(`<p class="storage-warning">${resourceImage(resource)} Нужно ${number(target)} мест, есть ${number(limit)}. ${advice}</p>`);
  }
  return hints.join("");
}
export function laterJournal(s: State, info: Info, goal: Goal, task = "") {
  const next = s.level + 1,
    cost = upgradeCost(s),
    done = goal.suppliesOnly || goalMet(goal),
    ready = canAfford(s, cost);
  const cold = heatError(s.level, info.climate.free);
  return `<div class="later-level">
 <div class="chapter-head"><h2>${goal.title}</h2></div>
 ${task}
 ${supplyList(s, cost)}
 ${storageWarning(s, cost, info)}
 <button class="secondary supply-details" data-ledger="manor">Показать расчёт</button>
 ${!ready && info.income.food < fieldsForStock(cost.food, foodDecay(s)) && s.resources.food < cost.food ? `<p class="field-warning">Нужен урожай от ${abbreviated(fieldsForStock(cost.food, foodDecay(s)))} за 9 сек.</p>` : ""}
 <div class="level-bonus">${resourceImage("gold")}+${number(townGold(next, true) - townGold(s.level, true))} / 9 сек ${resourceImage("population")}+${number(residents(next) - residents(s.level))}</div>
 ${goal.unlock ? `<div class="reward-row"><span>ОТКРОЕТСЯ</span><strong>${goal.unlock}</strong></div>` : ""}
 ${done ? `<button class="primary" id="upgrade" ${paymentAttrs(cold || !ready, cost)}>Повысить до ур. ${next}</button>` : ""}
 ${stockLink(s)}</div>`;
}
export function ledgerPanel(
  s: State,
  price: Price,
  rank: number,
  capital: boolean,
  specialty?: Specialty,
) {
  const info = stats(s);
  const n = rank + 1;
  const rates = { ...info.income, ...info.materialIncome };
  const merchants = specialty === "gold" && !capital && !!specialtyRadius(rank);
  const income = (level: number) =>
    rateNumber(townPayout(level, capital, specialty).total);
  const heading = `${capital ? "Замок" : "Деревня"} · ${rank} → ${n}`;
  return `<section class="resource-dialog growth-ledger">
  ${resourceHeading("supplies", heading, "Запасы для роста")}
  <div class="resource-body">
  ${storageWarning(s, price, info)}
  <div class="ledger-lines">${priceLines(price)
    .map((r) => {
      const v = onHand(s, r),
        need = price[r]!,
        missing = Math.max(0, Math.ceil(need - v));
      const b = CRAFT_KEYS.find((key) => CRAFTS[key].material === r);
      const origin = b
        ? CRAFTS[b].name
        : (
            {
              food: "Ферма",
              wood: "Лесопилка",
              gold: "Поселения и шахты",
            } as Partial<Record<Good, string>>
          )[r];
      const eta =
        r === "food"
          ? harvestsToStock(v, rates.food, need, foodDecay(s), s)
          : null;
      const hint =
        r === "food" && missing && eta === null
          ? `Нужен урожай от ${number(fieldsForStock(need, foodDecay(s)))} за 9 сек`
          : r === "clay" ? "Расчистка холмов" : `${origin} · +${rateNumber(rates[r])} / 9 сек`;
      return `<div class="ledger-line ${missing ? "" : "enough"}">${resourceImage(r)}<div><b>${names[r]}</b><span>${number(v)} / ${number(need)}</span><small>${hint}</small></div><strong>${missing ? "Ещё " + number(missing) : "Готово"}</strong></div>`;
    })
    .join("")}</div>
  <div class="ledger-footer resource-paper">
    <strong>После повышения</strong>
    <div class="book-row">${resourceImage("gold")}<span>${merchants ? "С торговцами (+25%)" : specialty === "gold" && !capital && specialtyRadius(n) ? "Вернутся торговцы (+25%)" : "Базовый доход"}</span><b>${income(rank)} → ${income(n)}</b></div>
    <div class="book-row">${resourceImage("population")}<span>Жители</span><b>${number(residents(rank))} → ${number(residents(n))}</b></div>
    <div class="book-row">${resourceImage("strength")}<span>За нажатие</span><b>${tapGold(s, rank, capital)} → ${tapGold(s, n, capital)}</b></div>
    <p>Доход за 9 секунд.</p>
    ${price.food && canAfford(s, price) ? `<p>После оплаты останется ${number(s.resources.food - price.food)} еды.</p>` : ""}
  </div>${stockLink(s)}</div></section>`;
}
export function craftDescription(level: number, b: Craft) {
  const c = CRAFTS[b];
  const site = b === "quarry"
    ? "Холм или гора. Группе каменоломен достаточно одной дороги или крановой башни по стороне."
    : "Свободный луг у дороги.";
  return `${site} ${MATERIAL_NAME[c.material]} · +${rateNumber(craftYield(level, b))} за 9 секунд.`;
}
export function stockPanel(s: State, focus?: Material) {
  const info = stats(s);
  const goal = upgradeCost(s);
  const rows = CRAFT_KEYS.filter(
    (b) =>
      CRAFTS[b].unlock <= s.level && (!focus || CRAFTS[b].material === focus),
  ).map((b) => {
    const c = CRAFTS[b],
      m = c.material,
      need = goal[m] ?? 0;
    const producers = s.tiles.filter((t) => t.revealed && t.building === b);
    const active = producers.filter((t) => !info.isolated.has(t));
    const link = producers.find((t) => info.isolated.has(t)) ?? active[0];
    return `<article class="stock-row">
    <div class="stock-name">${resourceImage(m)}<b>${MATERIAL_NAME[m]}</b>
     <span title="На складе ${number(s.materials[m])}">${number(s.materials[m])}${m === "stone" ? " / " + number(stoneCapacity(s, info)) : ""}</span></div>
    <div class="stock-production"><span>+${rateNumber(info.materialIncome[m])} / 9 сек</span><small>${need ? "На рост " + number(need) : "Работают " + active.length + " из " + producers.length}</small></div>
    <button class="stock-building" data-build="${b}"><img data-art="${b}" alt=""/><span><b>${c.name}</b><small>${b === "quarry" ? "Холм или гора · общий подъезд" : "Луг у дороги"} · база +${abbreviated(craftYield(s.level, b) + (b === "quarry" ? s.improvements.stoneTools : 0))} / 9 сек</small><span class="stock-price">${amount(c.price, s)}</span></span></button>
    ${link ? `<button class="stock-locate" data-workplace="${b}">${active.length < producers.length ? "Без дороги · показать" : "Показать на карте"} <svg viewBox="0 0 16 16" aria-hidden="true" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 13 13 3M5 3h8v8"/></svg></button>` : ""}
   </article>`;
  });
  if (focus && !rows.length) return stockPanel(s);
  if (focus) {
    const required = goal[focus] ?? 0;
    const missing = Math.max(0, Math.ceil(required - s.materials[focus]));
    const workshop = CRAFT_KEYS.find((key) => CRAFTS[key].material === focus)!;
    const use = required
      ? `Для уровня ${s.level + 1} нужно ${number(required)}. ${missing ? "Осталось собрать " + number(missing) + "." : "Запаса хватает."}`
      : focus === "stone" && s.level < 14 && LEVEL_CAP >= 14
        ? "Первые 3 000 камня понадобятся для перехода с 13-го на 14-й уровень."
        : "Для ближайшего повышения столицы этот материал не требуется.";
    return `<section class="resource-dialog">
  ${resourceHeading(focus, "Склад", MATERIAL_NAME[focus])}
  <div class="resource-body">
    <div class="material-card">${rows.join("")}</div>
    <div class="resource-paper"><strong>${use}</strong>
      <p>${focus === "stone" ? `Каменоломня даёт ${number(craftYield(s.level,"quarry") + s.improvements.stoneTools)} камня за 9 сек и ${number(quarrySize(s))} мест. Крановая башня вмещает ещё ${number(craneSize(s))}. При отключении запас сохраняется.` : craftDescription(s.level, workshop)}</p>
    </div>${stockLink(s)}
  </div></section>`;
  }
  return `<section class="resource-dialog stock-book">
    ${resourceHeading("supplies", `Ремёсла · ур. ${s.level}`, "Королевский склад")}
    <div class="resource-body">
      <p class="stock-intro">Выберите мастерскую, затем клетку у дороги.</p>
      <div class="stock-list">${rows.join("")}</div>
    </div></section>`;
}

export function forestPanel(s: State, t: Tile) {
  const next = forestOffer(s, t);
  if (!next) return "";
  const kind = forestKind(t);
  const stage = (level: typeof next.level, name: string) =>
    `<figure><img data-art="${forestTexture(t, level)}" alt="${name}"/><figcaption>${FOREST_CAPTIONS[level]}</figcaption></figure>`;
  return `<div class="eyebrow">ЛЕСНИЧЕСТВО · ${t.x} / ${t.y}</div><h2>${next.name}</h2>
 <div class="forest-stages">${stage(t.forestLevel ?? 1, kind.name)}<span aria-hidden="true">→</span>${stage(next.level, next.name)}</div>
 <div class="forest-rates"><span>${resourceImage("gold")}Золото с клетки <b>+${kind.income} → +${next.income}</b></span><span>${resourceImage("wood")}У лесопилки <b>+${number(timberYield(s))} за клетку</b></span></div>
 <p>Базовый доход за 9 секунд. Золото поступает и без дороги. Для древесины нужна соседняя работающая лесопилка.</p>
 <div class="clear-buttons"><button id="forest-cancel" class="secondary">Отмена</button>
 <button id="forest-confirm" class="primary" ${paymentAttrs(next.error, { gold: next.gold, gems: next.gems })}>Вырастить ${resourceImage(next.gems ? "gems" : "gold")}${number(next.gems || next.gold)}</button></div>${next.error ? `<p class="hint">${next.error}</p>` : ""}`;
}
