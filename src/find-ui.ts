import type { State, Tile } from "./world.ts";
import { coins } from "./game.ts";
import { number, resourceImage, paymentAttrs, amount } from "./goods-ui.ts";
import {
  type Loot,
  type Find,
  chestLoot,
  findName,
  isChest,
  isSalvage,
  MONUMENT_GOLD,
  receivableLoot,
  salvageRoll,
} from "./find-data.ts";
import { salvageOffer, type FindReceipt } from "./finds.ts";

const labels = {
  gold: "золота",
  gems: "гем.",
  charges: "супернажатий",
  iron: "железа",
  stone: "камня",
  fish: "рыба",
};
export function lootItems(loot: Loot, compact = false) {
  return (Object.keys(loot) as (keyof Loot)[])
    .filter((k) => loot[k])
    .map((k) => {
      const count = loot[k]!;
      const label =
        k === "charges" && count <= 4
          ? count === 1 ? "супернажатие" : "супернажатия"
          : labels[k];
      const art = k === "fish" ? "" : resourceImage(
        k === "charges" ? "strength" : k,
        compact ? label : "",
      );
      return `<span>${art}+${number(count)}${compact && art ? "" : " " + label}</span>`;
    })
    .join("");
}
export function findArt(id: Find | "safe" | "chest-open") {
  const sprite =
    id === "rubble"
      ? "rubble-1"
      : id === "chest-rare"
        ? "chest-royal"
        : id === "chest-rich"
          ? "chest-rare"
          : id;
  return id === "abandoned"
    ? '<img data-art="abandoned" alt="">'
    : `<img src="/art/finds/${sprite}.png" alt="">`;
}

export function previewFind(s: State, t: Tile, income: number, remaining: number) {
  const id = t.find!;
  let caption = "",
    loot: Loot = {};
  if (isChest(id)) {
    caption = t.building === "village"
      ? "Сундук откроется вместе с деревней. Все четыре клетки двора восстанавливаются за один раз."
      : t.coveredFind
        ? `Откроется после разведки. На клетке останется «${findName(t.coveredFind)}».`
        : "Откроется после разведки. Объём работы утроен.";
    loot = receivableLoot(s, chestLoot(s, t, id, income), remaining);
  } else if (isSalvage(id)) {
    const roll = salvageRoll(s, t, id, income);
    return {
      title: findName(id),
      description: `Разбор после разведки${roll.level > s.level ? ` с уровня ${roll.level}` : ""}. Разведка оплачивается отдельно.`,
      yieldPanel: salvageSummary(s, roll, remaining),
    };
  } else if (id === "abandoned") {
    caption = "После разведки здесь можно починить шахту или построить новую.";
  } else {
    caption = "Приносит золото без дороги. Снести нельзя.";
    loot.gold = MONUMENT_GOLD;
  }
  const items = lootItems(loot);
  return {
    title: findName(id),
    description: caption,
    yieldPanel: items
      ? `<div class="find-yield">${isChest(id) ? "<b>Работа ×3</b>" : ""}${items}${id === "monument" ? " / 9 сек" : ""}</div>`
      : "",
  };
}

function signed(value: number) {
  return (value > 0 ? "+" : value < 0 ? "−" : "") + number(Math.abs(value));
}

// Only this operation counts. Exploration and the remaining wreck have
// their own payments. The floating number uses the actual receipt instead.
function salvageSummary(s: State, offer: { price: number; loot: Loot }, remaining = 0) {
  const { price } = offer;
  const { gold = 0, ...goods } = receivableLoot(s, offer.loot, remaining + price);
  const column = (label: string, value: number) => {
    const tone = value > 0 ? "gain" : value < 0 ? "loss" : "even";
    return `<span>${label} <strong class="${tone}">${signed(value)}</strong></span>`;
  };
  const items = lootItems(goods);
  return `<div class="find-yield salvage-summary"><div class="salvage-gold">${resourceImage("gold", "Золото")}
    ${column("Разбор", -price)}
    ${column("Награда", gold)}
    ${column("Итог", gold - price)}
  </div>${items ? `<div class="find-loot">${items}</div>` : ""}</div>`;
}

export function salvageCard(s: State, t: Tile, income: number) {
  const offer = salvageOffer(s, t, income);
  if (!offer) return;
  const { id, level, price, loot, next, error, missing } = offer;
  const title = findName(id);
  const lock = s.level < level;
  const description =
    id === "wreck-cart"
      ? "С уровня 12 в телеге можно найти камень, с уровня 24 ещё и железо."
      : id === "rubble"
        ? "Рабочие освободят землю под дорогу или постройку."
        : next
          ? "Разбор руин оплачивается отдельно от дальнейшей расчистки."
          : "Железо сохранится в запасе до открытия кузницы.";
  const note = next
    ? `Останется ${findName(next).toLowerCase()}`
    : t.terrain === "water"
      ? "После разбора останется вода"
      : "После разбора останется луг";
  const cost = coins(price);
  const status = lock
    ? `Нужен замок ур. ${level}`
    : missing
      ? `Не хватает ${number(missing)} золота`
      : "";
  return {
    title,
    tag: lock ? `С уровня ${level}` : "Можно разобрать",
    description,
    kicker: "НАХОДКА",
    yieldPanel: salvageSummary(s, offer),
    detail: `<p class="find-note">${note}${!loot.stone && id === "wreck-cart" ? " · Камень с ур. 12" : ""}</p>`,
    actions: `<button class="primary" data-action="salvage" data-salvage="${id}" ${paymentAttrs(!!error, lock ? undefined : cost)}>Разобрать ${amount(cost, s)}</button>${status ? `<p class="action-hint">${status}</p>` : ""}`,
  };
}

export function obeliskCard() {
  return {
    title: findName("monument"),
    tag: "Под охраной",
    kicker: "ПАМЯТНИК",
    description: "Приносит золото без дороги. Снести нельзя.",
    yieldPanel: `<div class="find-yield"><span>${resourceImage("gold")}+${number(MONUMENT_GOLD)} золота / 9 сек</span></div>`,
    detail: "",
    actions: "",
  };
}

export function findGain(r: FindReceipt) {
  if (r.price === undefined && !isChest(r.id)) return "";
  const { gold = 0, ...goods } = r.loot;
  const delta = signed(gold - (r.price ?? 0));
  if (r.villageGold !== undefined)
    return `<div class="yard-rewards"><span>Сундук <strong>${delta}</strong></span>
      <span>Деревня <strong>${signed(r.villageGold)}</strong></span></div>${lootItems(goods, true)}`;
  return `<strong aria-label="Золото ${delta}">${delta}</strong>${lootItems(goods, true)}`;
}
