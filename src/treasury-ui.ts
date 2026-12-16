import {
  GEM_STRENGTH_PRICES,
  stats,
  strength,
  TICK_SECONDS,
  type State,
} from "./game.ts";
import {
  ACTIVE_GEMS,
  ACTIVE_TAPS,
  ACTIVE_TICKS,
  DAILY_GEMS,
  GEM_LEVEL,
  GEM_STRENGTH_STEP,
  TRADE_LOTS,
  rewardReady,
  tradeLimit,
  type Trade,
} from "./gems.ts";
import { activeGold, offerFor, type Offer, type Purchase } from "./market.ts";
import {
  icon,
  number,
  rateNumber,
  resourceImage,
  resourceNames,
} from "./ui.ts";

export type TreasuryView = "treasury" | "market";
const names = { ...resourceNames, gems: "Гемы", strength: "Сила клика" };
const captions: Record<Purchase, string> = {
  strength: "Самоцветная кирка",
  exchange: "Купеческий обмен",
  gold: "Кошель золота",
  chest: "Сундук золота",
  wood: "Обоз древесины",
  food: "Запас провизии",
};
function receipt(value: number, currency: Offer["gain"], prefix = "") {
  return `<span class="gem-amount" aria-label="${names[currency]} ${rateNumber(value)}">${resourceImage(currency)}${prefix}${rateNumber(value)}</span>`;
}

function orderButton(o: Offer) {
  return `<button class="gem-order" data-order="${o.id}" ${o.error ? "disabled" : ""} aria-label="${captions[o.id]} за ${number(o.price)} ${o.cost === "gold" ? "золота" : "гемов"}">${receipt(o.price, o.cost)}</button>`;
}

function tokenGoods(s: State, now: number) {
  const ranks = GEM_STRENGTH_PRICES.length;
  const w = s.gems;
  const power = offerFor(s, "strength", now);
  const gold = offerFor(s, "exchange", now);
  const full = w.rank === ranks;
  const daily = rewardReady(s, "daily");
  const active = rewardReady(s, "active");
  const progress = (name: string, n: number, target: number, label: string) =>
    `<div class="gem-progress"><span>${name}</span><b>${label}</b>
      <progress aria-label="${name}" value="${n}" max="${target}"></progress></div>`;
  const min = (ticks: number) => Math.floor((ticks * TICK_SECONDS) / 60);
  return `<section class="gem-power">
    <div>${resourceImage("strength")}<div><small>РАНГ ${w.rank} / ${ranks}</small>
      <strong>${captions.strength}</strong>
      <p>Сила клика <b>${strength(s)}${full ? "" : " → " + (strength(s) + GEM_STRENGTH_STEP)}</b></p></div>
      ${full ? icon("check") : orderButton(power)}</div>
    <div class="gem-ranks" aria-label="Цены пяти рангов в гемах">${GEM_STRENGTH_PRICES.map((price, i) => `<span class="${i < w.rank ? "owned" : i === w.rank ? "next" : ""}">${i < w.rank ? icon("check") : price}</span>`).join("")}</div>
    <p>${full ? "Все ранги изучены." : s.level < 4 ? "Можно улучшить с 4-го уровня поместья." : `+5 к силе навсегда. ${power.error ? "Не хватает гемов — " + (power.price - w.balance) + "." : "Цена разведки не меняется."}`}</p>
  </section>
  <div class="gem-row"><div><strong>Подарок дня</strong><small>${s.level < GEM_LEVEL ? "Откроется с уровня " + GEM_LEVEL : w.dailyTaken ? "Сегодня уже в казне" : "Можно забрать"}</small></div>
    <button class="gem-order reward" data-reward="daily" ${daily ? "" : "disabled"} aria-label="Подарок дня">${receipt(DAILY_GEMS, "gems", "+")}</button></div>
  <div class="gem-row"><div><strong>Дела королевства</strong><small>${w.activeTaken ? "Сегодня уже в казне" : active ? "+" + rateNumber(activeGold(s)) + " золота за 40 циклов" : "За оба условия ещё и золото за 40 циклов"}</small></div>
    <button class="gem-order reward" data-reward="active" ${active ? "" : "disabled"} aria-label="Награда за активность">${receipt(ACTIVE_GEMS, "gems", "+")}</button></div>
  <div class="gem-tasks">${progress("Время в игре", w.ticks, ACTIVE_TICKS, `${min(w.ticks)}/${min(ACTIVE_TICKS)} мин`)}
    ${progress("Нажатия на поселения", w.taps, ACTIVE_TAPS, `${w.taps}/${ACTIVE_TAPS}`)}</div>
  <div class="gem-row"><div><strong>${captions.exchange} ${receipt(gold.quantity, "gems", "+")}</strong><small>${w.exchanged ? "Разовый обмен выполнен" : (gold.error ?? "Один раз за игру")}</small></div>
    ${w.exchanged ? icon("check") : orderButton(gold)}</div>
  <p class="treasury-note">Новый день начинается в 00:00 UTC. Время вне игры не засчитывается.</p>`;
}

function market(s: State, now: number) {
  const rates = stats(s).income;
  return (
    `<p>Обменивайте гемы на припасы. Количество зависит от дохода за 9 секунд с учётом запасов еды.</p>` +
    (["gold", "chest", "food", "wood"] as Trade[])
      .map((id) => {
        const offer = offerFor(s, id, now, rates);
        const limit =
          id === "food"
            ? "Раз в 3 часа"
            : `Сегодня ${s.gems[id]} / ${tradeLimit(s.level, id)}`;
        const status =
          offer.error && offer.error !== "Мало гемов" ? offer.error : limit;
        return `<div class="gem-row"><div><strong>${captions[id]}</strong>
        <span class="gem-yield">${receipt(offer.quantity, offer.gain, "+")} · ×${number(TRADE_LOTS[id].multiple)}</span>
        <small>${status}${offer.error === "Мало гемов" ? " · " + offer.error : ""}</small>
        </div>${orderButton(offer)}</div>`;
      })
      .join("") +
    `<p class="treasury-note">Припасы поступят сразу. Если в хранилище не хватает места, обмен недоступен.</p>`
  );
}

function confirm(s: State, offer: Offer) {
  const balance =
    s.gems.balance + (offer.gain === "gems" ? offer.quantity : -offer.price);
  return `<div class="gem-confirm">
    <h3>${captions[offer.id]}</h3>
    <div class="gem-receipt">${receipt(offer.price, offer.cost)}${icon("arrow")}${receipt(offer.quantity, offer.gain, "+")}</div>
    <p>${offer.id === "strength" ? "Новая сила клика — " + (strength(s) + offer.quantity) + ". Улучшение останется до конца игры." : offer.id === "exchange" ? "Повторить этот обмен в текущей игре нельзя." : "Ресурсы поступят в хранилище сразу после обмена."}</p>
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
) {
  return `<section class="treasury">
    <div class="resource-heading">${resourceImage("gems")}<div><div class="eyebrow">КОРОЛЕВСКАЯ КАЗНА</div><h2>Гемы <span id="gem-balance">${number(s.gems.balance)}</span></h2></div></div>
    ${
      pending
        ? confirm(s, pending)
        : `
      <div class="gem-tabs"><button data-treasury="treasury" aria-pressed="${view === "treasury"}">Сила и награды</button>
      <button data-treasury="market" aria-pressed="${view === "market"}">Рынок</button></div>
      ${message ? `<div role="status" id="gem-result">${message}</div>` : ""}
      ${view === "market" ? market(s, now) : tokenGoods(s, now)}`
    }
  </section>`;
}
