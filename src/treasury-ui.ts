import {
  GEM_STRENGTH_PRICES,
  stats,
  capacity,
  strength,
  chargePower,
  TICK_SECONDS,
  type State,
} from "./game.ts";
import {
  ACTIVE_GEMS,
  ACTIVE_TAPS,
  ACTIVE_TICKS,
  dailyGems,
  GEM_LEVEL,
  TRADE_LOTS,
  rewardReady,
  tradeLimit,
  type Trade,
} from "./gems.ts";
import {
  chargeIcon,
  storefront,
  type ShopView,
  type ShopDialog,
} from "./store-ui.ts";
import { findsLink } from "./find-cabinet.ts";
import { testSpend } from "./store-catalog.ts";
import { paymentAttrs } from "./goods-ui.ts";
import {
  activeGold,
  CHARGE_LOTS,
  offerFor,
  type Offer,
  type Purchase,
} from "./market.ts";
import {
  icon,
  number,
  rateNumber,
  resourceImage,
  resourceNames,
} from "./ui.ts";

export type TreasuryView = "treasury" | "market" | ShopView;
const names = {
  ...resourceNames,
  stone: "Камень",
  clay: "Глина",
  charges: "Супернажатия",
  gems: "Гемы",
  strength: "Сила клика",
};
const captions: Record<Purchase, string> = {
  strength: "Самоцветная кирка",
  gold: "Кошель золота",
  chest: "Сундук золота",
  convoy: "Караван золота",
  reserve: "Золотой запас",
  energy: "Сила мастера",
  stack: "Сила гильдии",
  wood: "Обоз древесины",
  stone: "Обоз камня",
  clay: "Запас глины",
  food: "Запас провизии",
};
function receipt(
  value: number,
  currency: Offer["gain"] | Offer["cost"],
  prefix = "",
) {
  return `<span class="gem-amount" aria-label="${names[currency]} ${rateNumber(value)}">${currency === "charges" ? chargeIcon : resourceImage(currency)}${prefix}${rateNumber(value)}</span>`;
}

function orderButton(o: Offer) {
  return `<button class="gem-order" data-order="${o.id}" ${paymentAttrs(o.error, { gems: o.price })} aria-label="${captions[o.id]} за ${number(o.price)} гемов">${receipt(o.price, o.cost)}</button>`;
}

function tokenGoods(s: State, now: number) {
  const ranks = GEM_STRENGTH_PRICES.length;
  const w = s.gems;
  const power = offerFor(s, "strength", now);
  const full = w.rank === ranks;
  const daily = rewardReady(s, "daily");
  const active = rewardReady(s, "active");
  const progress = (name: string, n: number, target: number, label: string) =>
    `<div class="gem-progress"><span>${name}</span><b>${label}</b>
      <progress aria-label="${name}" value="${n}" max="${target}"></progress></div>`;
  const min = (ticks: number) => Math.floor((ticks * TICK_SECONDS) / 60);
  return `${chargePanel(s)}<section class="gem-power">
    <div>${resourceImage("strength")}<div><small>РАНГ ${w.rank} / ${ranks}</small>
      <strong>${captions.strength}</strong>
      <p>Сила клика <b>${strength(s)}${full ? "" : " → " + (strength(s) + power.quantity)}</b></p></div>
      ${full ? icon("check") : orderButton(power)}</div>
    <div class="gem-ranks" aria-label="Цены пяти рангов в гемах">${GEM_STRENGTH_PRICES.map((price, i) => `<span class="${i < w.rank ? "owned" : i === w.rank ? "next" : ""}">${i < w.rank ? icon("check") : price}</span>`).join("")}</div>
    <p>${full ? "Все ранги изучены." : s.level < 4 ? "Можно улучшить с 4-го уровня поместья." : `+${power.quantity} к силе навсегда. ${power.error ? "Не хватает гемов — " + (power.price - w.balance) + "." : "Цена разведки не меняется."}`}</p>
  </section>
  <div class="gem-row"><div><strong>Подарок дня</strong><small>${s.level < GEM_LEVEL ? "Откроется с уровня " + GEM_LEVEL : w.dailyTaken ? "Сегодня уже в казне" : "Можно забрать"}</small></div>
    <button class="gem-order reward" data-reward="daily" ${daily ? "" : "disabled"} aria-label="Подарок дня">${receipt(dailyGems(s), "gems", "+")}</button></div>
  <div class="gem-row"><div><strong>Дела королевства</strong><small>${w.activeTaken ? "Сегодня уже в казне" : active ? "+" + rateNumber(activeGold(s)) + " золота за 40 циклов" : "За оба условия ещё и золото за 40 циклов"}</small></div>
    <button class="gem-order reward" data-reward="active" ${active ? "" : "disabled"} aria-label="Награда за активность">${receipt(ACTIVE_GEMS, "gems", "+")}</button></div>
  <div class="gem-tasks">${progress("Время в игре", Math.min(w.ticks, ACTIVE_TICKS), ACTIVE_TICKS, `${min(Math.min(w.ticks, ACTIVE_TICKS))}/${min(ACTIVE_TICKS)} мин`)}
    ${progress("Очки за клики с золотом", Math.min(w.taps, ACTIVE_TAPS), ACTIVE_TAPS, `${Math.min(w.taps, ACTIVE_TAPS)}/${ACTIVE_TAPS}`)}</div>
  <p class="treasury-note">Новый день начинается в 00:00 UTC. Учитываются только клики, принёсшие золото, и время в игре.</p>`;
}

function chargePanel(s: State) {
  if (!s.gems.charges || s.powerTrial) return "";
  return `<div class="charge-panel"><div class="gem-row"><div><strong>Супернажатия · ×${chargePower(s)}</strong><span class="gem-yield">${receipt(s.gems.charges, "charges")}</span></div>
    <button type="button" class="gem-order" data-switch-charges aria-pressed="${!!s.chargeMode}">${s.chargeMode ? "Отключить" : "Включить"}</button></div>
    <p>При нажатии на поселение расходуется до ${chargePower(s)} кликов с золотом. Если запас пуст, заряд сохранится. Стоимость открытия земли прежняя.</p></div>`;
}

function market(s: State, now: number) {
  const rates = stats(s);
  const spend = testSpend(s.gems.shop);
  const resources = (
    ["gold", "chest", "convoy", "reserve", "food", "wood", "stone", "clay"] as Trade[]
  ).filter((id) => {
    const lot = TRADE_LOTS[id];
    return s.level >= lot.level && (!("spend" in lot) || spend >= lot.spend);
  });
  const charges = (["energy", "stack"] as const).filter(
    (id) => s.level >= CHARGE_LOTS[id].level,
  );
  return (
    chargePanel(s) +
    (resources.length
      ? `<p class="treasury-note">Суточные лимиты обновляются при получении подарка дня.</p>`
      : `<p class="treasury-note">Припасы откроются на 6-м уровне замка.${s.level < 4 ? " Супернажатия — на 4-м." : ""}</p>`) +
    resources
      .map((id) => {
        const offer = offerFor(s, id, now, rates);
        const limit =
          id === "food"
            ? "Раз в 3 часа"
            : `Сегодня ${s.gems[id]} / ${tradeLimit(s.level, id)}`;
        const free = capacity(s, "wood", rates) - s.resources.wood;
        const status =
          id === "wood" && offer.error === "Мало места на складе"
            ? `Нужно ещё ${number(Math.ceil(offer.quantity - free))} мест на складе`
            : offer.error && offer.error !== "Мало гемов"
              ? offer.error
              : limit;
        return `<div class="gem-row"><div><strong>${captions[id]}</strong>
        <span class="gem-yield">${receipt(offer.quantity, offer.gain, "+")}${id === "stone" || id === "clay" ? "" : " · ×" + number(TRADE_LOTS[id].multiple)}</span>
        <small>${status}${offer.error === "Мало гемов" ? " · " + offer.error : ""}</small>
        </div>${orderButton(offer)}</div>`;
      })
      .join("") +
    (charges.length
      ? `<div class="charge-offers"><strong>Супернажатия · ×${chargePower(s)}</strong>
    ${charges
      .map((id) => {
        const offer = offerFor(s, id, now, rates);
        return `<div class="gem-row"><div><strong>${captions[id]}</strong><span class="gem-yield">${receipt(offer.quantity, "charges", "+")}</span></div>${orderButton(offer)}</div>`;
      })
      .join("")}
    <p class="treasury-note">Один заряд даёт до ${chargePower(s)} сборов золота за раз или умножает силу расчистки на ${chargePower(s)}.</p></div>`
      : "")
  );
}

function confirm(s: State, offer: Offer) {
  const balance = s.gems.balance - offer.price;
  return `<div class="gem-confirm">
    <h3>${captions[offer.id]}</h3>
    <div class="gem-receipt">${receipt(offer.price, offer.cost)}${icon("arrow")}${receipt(offer.quantity, offer.gain, "+")}</div>
    <p>${offer.id === "strength" ? "Новая сила клика — " + (strength(s) + offer.quantity) + ". Улучшение останется до конца игры." : offer.gain === "charges" ? "Чтобы тратить заряды, включите супернажатия в казне." : offer.gain === "stone" ? "Весь камень поступит в хранилище, даже если свободных мест меньше. Добыча возобновится, когда появится место." : "Ресурсы поступят в хранилище сразу после обмена."}</p>
    <p>В казне после обмена <strong>${receipt(balance, "gems")}</strong></p>
    <div class="clear-buttons"><button class="secondary" id="cancel-order">Отмена</button>
    <button class="primary" id="confirm-order">Подтвердить</button></div></div>`;
}

export function treasuryPanel(
  s: State,
  view: TreasuryView,
  pending: Offer | undefined,
  message: string,
  now: number,
  shop: ShopDialog = { group: "regular", offers: [] },
) {
  const store = view === "shop" || view === "bundles";
  if (store && shop.award)
    return `<section class="treasury shop-dialog">${storefront(s, view, shop, now)}</section>`;
  const tabs = [
    ["treasury", "Казна"],
    ["shop", "Гемы"],
    ["bundles", "Наборы"],
    ["market", "Рынок"],
  ];
  return `<section class="treasury${store ? " shop-dialog" : ""}">
    <div class="resource-heading">${resourceImage("gems")}<div><div class="eyebrow">КОРОЛЕВСКАЯ КАЗНА</div><h2>Гемы <span id="gem-balance">${number(s.gems.balance)}</span></h2></div></div>
    ${
      pending
        ? confirm(s, pending)
        : `
      ${shop.pending ? "" : `<div class="gem-tabs">${tabs.map(([id, label]) => `<button data-treasury="${id}" aria-pressed="${view === id}">${label}</button>`).join("")}</div>`}
      ${!shop.pending && (view==="treasury" || view==="market") ? findsLink(true):""}
      ${message ? `<div role="status" id="gem-result">${message}</div>` : ""}
      ${store ? storefront(s, view, shop, now) : view === "market" ? market(s, now) : tokenGoods(s, now)}`
    }
  </section>`;
}
