import type { State, Tile } from "./world.ts";
import { coins } from "./game.ts";
import { number, resourceImage, paymentAttrs, amount } from "./goods-ui.ts";
import {
  type Loot,
  type Find,
  SALVAGE,
  chestLoot,
  findName,
  isChest,
  isSalvage,
  MONUMENT_GOLD,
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
export function lootItems(loot: Loot) {
  return (Object.keys(loot) as (keyof Loot)[])
    .filter((k) => loot[k])
    .map((k) => {
      const art =
        k === "fish" ? "" : resourceImage(k === "charges" ? "strength" : k);
      return `<span>${art}+${number(loot[k]!)} ${labels[k]}</span>`;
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

export function previewFind(s: State, t: Tile, income: number) {
  const id = t.find!;
  let caption = "",
    loot: Loot = {};
  if (isChest(id)) {
    caption = "Откроется после разведки. Объём работы утроен.";
    loot = chestLoot(s, t, id, income);
  } else if (isSalvage(id)) {
    const spec = SALVAGE[id];
    caption = `Разведайте клетку. Разбор${spec.level > s.level ? ` с уровня ${spec.level}` : ""} стоит ${number(spec.price)} золота.`;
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

export function salvageCard(s: State, t: Tile, income: number) {
  const offer = salvageOffer(s, t, income);
  if (!offer) return;
  const { id, level, price, loot, next, error, missing } = offer;
  const title = findName(id);
  const items = lootItems(loot);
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
    ? error
    : missing
      ? `Не хватает ${number(missing)} золота`
      : "";
  return {
    title,
    tag: lock ? `С уровня ${level}` : "Можно разобрать",
    description,
    kicker: "НАХОДКА",
    yieldPanel: `<div class="find-yield">${items || "<span>Без награды</span>"}</div>`,
    detail: `<p class="find-note">${note}${!items && id === "wreck-cart" ? " · Камень с ур. 12" : ""}</p>`,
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

export function findNotice(r: FindReceipt | { spawned: 1 }) {
  const notice = r.spawned ? "На карте появился сундук" : "";
  if (!("id" in r)) return `${findArt("chest")}<b>${notice}</b>`;
  const loot = lootItems(r.loot);
  const title = isChest(r.id)
    ? "Сундук открыт"
    : r.price
      ? r.next
        ? "Дальше · " + findName(r.next)
        : "Участок свободен"
      : "";
  if (!title && !loot && !notice) return "";
  return `${findArt(isChest(r.id) ? "chest-open" : r.id)}<div><b>${title}</b><div class="find-loot">${loot}</div>${notice}</div>`;
}
