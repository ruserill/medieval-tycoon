import { chargePower, type State } from "./game.ts";
import { number, rateNumber, resourceImage } from "./goods-ui.ts";
import {
  PACKS,
  isBasic,
  nextOffer,
  type PackId,
  type ShopGroup,
  FIRST_PACK_LEVEL,
  SHOP_LEVEL,
  OFFER_WINDOW,
  testSpend,
} from "./store-catalog.ts";
import { shopOffers, type Award, type Quote } from "./store.ts";

export type ShopView = "shop" | "bundles";
export const SHOP_LOCKED = `Магазин откроется на ${SHOP_LEVEL}-м уровне замка.`;
export type ShopDialog = {
  group: ShopGroup;
  offers: Quote[];
  pending?: Quote;
  award?: Award;
};
export const chargeIcon =
  '<img class="resource-symbol charge-icon" alt="" src="/icons/shop/charge.png">';
const model = (id: PackId) =>
  `<img class="pack-model" src="/icons/shop/${id}.png" width="64" height="64" alt="">`;
export const euros = (cents: number) =>
  `${Math.floor(cents / 100)},${String(cents % 100).padStart(2, "0")} €`;
const simulated =
  '<p class="shop-note">Тестовый магазин · Деньги не списываются</p>';
const timer = (due: number) =>
  `<time data-until="${due}" aria-label="Осталось времени"></time>`;

function contents(q: Quote, plus = false) {
  const symbol = plus ? "+" : "";
  const line = (n: number, unit: string, image: string) =>
    n
      ? `<span class="pack-quantity" aria-label="${rateNumber(n)} ${unit}">${image}${symbol}${rateNumber(n)}</span>`
      : "";
  return (
    line(q.gems, "гемов", resourceImage("gems")) +
    line(q.gold, "золота", resourceImage("gold")) +
    line(q.charges, "супернажатий", chargeIcon)
  );
}

function caption(id: PackId) {
  if (id === "first" || id === "founder") return "Первый заказ";
  if (id === "level10") return "За 10-й уровень";
  if (nextOffer(id)) return "Особый набор";
  return "Для мастера";
}
function card(q: Quote) {
  const pack = PACKS[q.id];
  const basic = isBasic(q.id);
  const title = pack.title;
  const detail =
    basic && q.doubled
      ? `<small>Включая бонус +${number(pack.gems)}</small>`
      : pack.multiple
        ? `<small>Золото за ${number(pack.multiple)} циклов</small>`
        : "";
  return `<button type="button" class="pack-card ${basic ? "jewels" : "bundle"}" data-pack="${q.id}">
    ${basic ? "" : `<span class="pack-strip"><span>${caption(q.id)}</span>${q.expires ? timer(q.expires) : ""}</span>`}
    <span class="pack-stage">${model(q.id)}</span>
    <span class="pack-data"><span class="pack-name">${title}</span>
      <span class="pack-contents">${contents(q)}</span>${detail}</span>
    <span class="pack-price">${euros(q.cents)}</span>
  </button>`;
}

function checkout(q: Quote, s: State) {
  const item = PACKS[q.id];
  return `<div class="checkout">
    <div class="pack-hero">${model(q.id)}</div>
    <h3>${item.title}</h3>
    <div class="pack-contents">${contents(q, true)}</div>
    ${q.doubled ? `<p>В сумму входит бонус +${number(item.gems)} гемов.</p>` : ""}
    ${q.gold ? `<p>Золото за ${number(item.multiple)} циклов по базовому доходу.</p>` : ""}
    ${q.charges ? `<p>Включите супернажатия ×${chargePower(s)} в верхней панели рядом с золотом.</p>` : ""}
    <p class="test-price">Цена в игре <b>${euros(q.cents)}</b>${q.expires ? " · " + timer(q.expires) : ""}</p>
    ${simulated}
    <div class="checkout-actions"><button type="button" id="cancel-pack" class="secondary">Отмена</button>
    <button type="button" id="confirm-pack" class="primary">Получить бесплатно</button></div>
  </div>`;
}

function thanks(award: Award) {
  const q = award.pack;
  const symbol = q.gems ? "gems" : "gold";
  const total = q.gems ? award.balance : award.gold;
  const incoming = q.gems || q.gold;
  return `<section class="shop-thanks" aria-labelledby="award-title">
    <h2 id="award-title">Спасибо!</h2>
    <p>${PACKS[q.id].title}</p>
    <div class="award-flight">
      <div class="pack-hero">${model(q.id)}</div>
      ${[-64, 25, 48, -32, 7, -46, 56].map((x, i) => `<i aria-hidden="true" style="--dx:${x}px;--delay:${55 * i}ms">${resourceImage(symbol)}</i>`).join("")}
      <div class="award-purse">${resourceImage(symbol)}<strong ${q.gems ? 'id="gem-balance"' : ""} data-to="${total}" data-from="${total - incoming}">${rateNumber(total)}</strong></div>
    </div>
    <div class="pack-contents" role="status">${contents(q, true)}</div>
    <p>Награда получена. Деньги не списаны.</p>
    <button class="primary" type="button" id="award-continue">В магазин</button>
    <button class="secondary" type="button" id="award-done">К игре</button>
  </section>`;
}

// Animate only the presentation. Closing or reloading never controls the grant.
export function animateAward(dialog: HTMLDialogElement, still: boolean) {
  const counter = dialog.querySelector<HTMLElement>(".award-purse [data-to]");
  if (!counter || still) return;
  const from = Number(counter.dataset.from),
    to = Number(counter.dataset.to);
  const start = performance.now();
  let last = -1;
  function show(time: number) {
    if (!counter?.isConnected || !dialog.open) return;
    const t = Math.max(0, Math.min(1, (time - start - 250) / 770));
    const step = Math.floor(24 * t);
    if (step !== last) {
      last = step;
      counter.textContent = rateNumber(
        from + (to - from) * (1 - (1 - step / 24) ** 2),
      );
    }
    if (t < 1) requestAnimationFrame(show);
  }
  show(start);
}

export function storefront(
  s: State,
  view: ShopView,
  shop: ShopDialog,
  now: number,
) {
  if (shop.award) return thanks(shop.award);
  if (shop.pending) return checkout(shop.pending, s);
  const base = view === "shop";
  const offers = shopOffers(s, now, shop.group);
  shop.offers = offers.filter((q) => isBasic(q.id) === base);
  const sorted = shop.offers
    .slice()
    .sort((a, b) => (a.expires ?? Infinity) - (b.expires ?? Infinity));
  let content = "";
  if (!sorted.length) {
    const next = s.level < SHOP_LEVEL
      ? SHOP_LOCKED
      : s.level < FIRST_PACK_LEVEL && !testSpend(s.gems.shop)
        ? `Первый набор появится на ${FIRST_PACK_LEVEL}-м уровне замка.`
        : "Сейчас нет доступных наборов.";
    content = `<div class="shop-empty">${model(base ? "pouch" : "first")}<p>${next}</p></div>`;
  } else {
    if (base && sorted[0].doubled) {
      const day = Math.floor((now - s.gems.shop.joined) / OFFER_WINDOW);
      content = `<div class="shop-deal"><b>Вдвое больше гемов</b>${timer(s.gems.shop.joined + (day + 1) * OFFER_WINDOW)}</div>`;
    }
    content += `<div class="pack-grid ${base ? "basics" : "bundles"}">${sorted.map(card).join("")}</div>`;
    if (!base && sorted.some((q) => q.charges))
      content +=
        `<p class="treasury-note">Супернажатие даёт до ${chargePower(s)} сборов золота за раз или умножает силу расчистки на ${chargePower(s)}. Цена земли остаётся прежней.</p>`;
  }
  return `<div class="storefront">${simulated}${content}</div>`;
}

// Never rebuild the shop or move focus just to change a time label.
export function shopTimers(dialog: HTMLElement, now: number) {
  let expired = false;
  for (const time of Array.from(dialog.querySelectorAll("time[data-until]"))) {
    const left = Math.max(
      0,
      Math.ceil((Number(time.getAttribute("data-until")) - now) / 1000),
    );
    const label = [
      Math.floor(left / 3600),
      Math.floor(left / 60) % 60,
      left % 60,
    ]
      .map((v) => String(v).padStart(2, "0"))
      .join(":");
    if (time.textContent !== label) time.textContent = label;
    if (!left) expired = true;
  }
  return expired;
}
