import {
  stats,
  type State,
  type Tile,
  canReveal,
  isOpenWater,
  visibleRuins,
  distance,
} from "./game.ts";
import {
  findName,
  findSprite,
  isChest,
  chestInterval,
  newJournal,
} from "./find-data.ts";
import { chestLimit } from "./finds.ts";
import { findArt, lootItems } from "./find-ui.ts";
import {
  AD_SLOTS,
  INCOME_GEMS,
  INCOME_TICKS,
  SKIP_PACKS,
  SIDE_LIMIT,
  isMerchant,
  isLimited,
  type RewardId,
} from "./reward-data.ts";
import { incomeOffer, rewardQuote, type IncomePurchase, type RewardQuote, type Granted } from "./rewards.ts";
import {
  resourceImage,
  minutesSeconds,
  number,
  rateNumber,
  resourceNames,
  paymentAttrs,
} from "./goods-ui.ts";

export function findsLink(rewards = false) {
  return `<button type="button" class="find-link secondary" data-cabinet="${rewards ? "rewards" : "finds"}">
    ${findArt(rewards ? "chest-rare" : "chest")}<span>${rewards ? "Награды за просмотр" : "Находки на карте"}</span><b aria-hidden="true">›</b>
  </button>`;
}

const timer = (until: number) => `<time data-rotation="${until}"></time>`;
export function showTimers(root: HTMLElement, now: number) {
  let expired = false;
  root.querySelectorAll<HTMLTimeElement>("[data-rotation]").forEach((el) => {
    const remaining = Number(el.dataset.rotation) - now;
    if (remaining <= 0) expired = true;
    const label = minutesSeconds(remaining);
    if (el.textContent !== label) el.textContent = label;
  });
  return expired;
}
const glyph = (id: RewardId) => {
  if (id === 17) return findArt("chest-rare");
  if (id === 7) return findArt("chest");
  if (id === 14) return findArt("safe");
  if (id === 31) return '<img data-art="mine" alt="">';
  if (id === 4) return '<img src="/icons/shop/charge.png" alt="">';
  return resourceImage(
    id === 3 ? "gems" : id === 1 || id === 2 || id === 5 ? "strength" : "gold",
  );
};
function bonusItems(q: RewardQuote | Granted) {
  if (q.bonus) {
    const bonus = q.bonus;
    return (["gold", "wood", "food", "stone"] as const)
      .map((k) =>
        bonus[k]
          ? `<span>${resourceImage(k)}+${rateNumber(bonus[k]!)} ${k === "stone" ? "камень" : resourceNames[k].toLowerCase()}</span>`
          : "",
      )
      .join("");
  }
  return lootItems(q.loot);
}
function rewardLine(s: State, q: RewardQuote) {
  const { id, error, until } = q;
  const items = bonusItems(q);
  const status = isMerchant(id)
    ? `Осталось ${timer(until)}`
    : error
      ? error + (until ? " · " + timer(until) : "")
      : isLimited(id)
        ? `Сегодня ещё ${AD_SLOTS[id].limit - (s.rewards?.counters[id] ?? 0)} из ${AD_SLOTS[id].limit}`
        : "";
  return `<article class="offer-line">
    <div class="find-symbol">${glyph(id)}</div>
    <div><strong>${q.title}</strong>
      <div class="offer-loot">${items || (id === 15 ? `×3 на ${INCOME_TICKS[3]} начисления` : id === 7 ? "Исследуйте, чтобы открыть" : q.detail.split(".")[0])}</div>
      <small>${status}</small>
    </div>
    <button class="primary" data-watch="${id}" aria-label="Просмотр · ${q.title}" ${error ? "disabled" : ""}><i class="play-mark" aria-hidden="true"></i><span>Смотреть</span></button>
  </article>`;
}

// A purchase is a separate action. Never label it as a view or allow
// an ad skip to pay for it.
function incomeLine(s: State, now: number, lastTick: number) {
  const offer = incomeOffer(s, now, lastTick);
  if (!offer || offer.phase === "ready" || offer.phase === "blocked") return;
  const active = offer.phase === "active";
  const factor = active ? offer.factor : 5;
  const status = active ? "Действует · " + timer(offer.until)
    : offer.phase === "paid" ? "Покупок осталось · " + offer.left : "На сегодня всё";
  return `<article class="offer-line">
    <div class="find-symbol">${glyph(15)}</div>
    <div><strong>Доход ×${factor}</strong>
      <div class="offer-loot">${factor === 5 ? INCOME_TICKS[5] + " начислений" : INCOME_TICKS[3] + " начисления"}</div>
      <small>${status}</small>
    </div>
    ${offer.phase === "paid" ? `<button class="primary" data-buy-income aria-label="Доход ×5 за ${INCOME_GEMS} гемов">${resourceImage("gems")}${INCOME_GEMS}</button>` : ""}
  </article>`;
}

export function incomeDialog(s: State, offer: IncomePurchase) {
  const after = number(s.gems.balance - INCOME_GEMS);
  const balance = s.gems.balance < 100_000_000
    ? number(s.gems.balance) + " → " + after
    : "Остаток · " + after;
  return `<section class="income-purchase">
    <h2 id="income-title">Доход ×5</h2>
    <strong>${INCOME_TICKS[5]} начислений · около 6 минут</strong>
    <p>В пять раз больше золота, еды, древесины и камня. Вне игры таймер идёт, доход обычный.</p>
    <div class="income-balance">${resourceImage("gems", "Гемы")} ${balance}</div>
    <small>Покупок осталось сегодня · ${offer.left}</small>
    <div class="watch-actions">
      <button class="primary" id="income-confirm">Купить за ${INCOME_GEMS} гемов</button>
      <button class="secondary" id="income-cancel">Отмена</button>
    </div>
  </section>`;
}

export function rewardList(s: State, now: number, lastTick = now) {
  const info = stats(s),
    r = s.rewards;
  let side = "";
  if (info.villages >= 2 && r?.offer) {
    side = `<section class="merchant">
        <header><span>Странствующий купец</span>
        <button data-decline>Отказаться</button></header>
        ${rewardLine(s, rewardQuote(s, r.offer.id, now, {}, info))}
      </section>`;
  } else if (info.villages >= 2 && r) {
    side = `<p class="find-note">Купец · ${
      r.nextOffer > now && r.merchant < SIDE_LIMIT
        ? "вернётся через " + timer(r.nextOffer)
        : "сегодня " + r.merchant + " из " + SIDE_LIMIT
    }</p>`;
  }
  return `${side}<div class="reward-list">${([14, 17, 15, 23] as const).map((id) =>
    (id === 15 ? incomeLine(s, now, lastTick) : undefined) ??
    rewardLine(s, rewardQuote(s, id, now, {}, info))).join("")}</div>
    <p class="find-note">Просмотры тестовые. Лимиты обновляются в полночь по UTC.</p>
    ${
      s.level >= 8
        ? `<section class="skip-shop"><strong>Пропуски · ${number(s.gems.skips)}</strong>
      <small>Один пропуск заменяет один просмотр.</small>
      <div>${SKIP_PACKS.map(
        (
          p,
          i,
        ) => `<button data-skips="${i}" class="secondary" ${paymentAttrs(s.gems.balance < p.gems, { gems: p.gems })}>
        +${p.count} <span>${resourceImage("gems")}${number(p.gems)}</span></button>`,
      ).join("")}</div></section>`
        : ""
    }`;
}

function siteList(s: State, page: number) {
  const sight = visibleRuins(s);
  const sites = s.tiles.filter((t) => t.find && (t.revealed || sight.has(t)));
  const priority = (t: Tile) =>
    isChest(t.find) ? 0 : t.find === "abandoned" ? 1 : 2;
  sites.sort(
    (a, b) =>
      priority(a) - priority(b) ||
      distance(a) - distance(b) ||
      a.x - b.x ||
      a.y - b.y,
  );
  const j = s.finds ?? newJournal();
  const last = Math.max(0, Math.ceil(sites.length / 10) - 1);
  const i = Math.min(page, last);
  const active = s.rewards?.clicks;
  return `<div class="find-tallies">
    <span>Сундуков открыто<b>${number(j.opened)}</b></span>
    <span>Руин разобрано<b>${number(j.ruins)}</b></span>
  </div>
  <p class="find-note">Новый сундук каждые ${chestInterval(s.level)} клеток, пока на карте меньше ${chestLimit(s)}. Прогресс · ${j.progress} / ${chestInterval(s.level)}. Группы до пяти богатых сундуков можно найти и в море.</p>
  ${j.fish ? `<p class="find-note">Найдено косяков рыбы · ${number(j.fish)}</p>` : ""}
  ${active ? `<p class="find-note">Нажатия ×${s.rewards!.power} · осталось ${active}</p>` : ""}
  <h3>Видно на карте · ${sites.length}</h3>
  ${
    sites.length
      ? sites
          .slice(10 * i, 10 * (i + 1))
          .map((t) => {
            const art =
              t.find === "abandoned"
                ? findArt(t.find)
                : `<img src="/art/finds/${findSprite(t)}.png" alt="">`;
            const status = t.revealed
              ? "На вашей земле"
              : canReveal(s, t)
                ? "Можно исследовать"
                : isOpenWater(t)
                  ? "Нужен порт или открытый берег"
                  : "За границей";
            return `<button type="button" class="find-go" data-locate="${t.x},${t.y}"><div class="find-symbol">${art}</div>
      <span><strong>${findName(t.find!)}</strong><small>${status}</small></span><b>X ${t.x} · Y ${t.y}</b></button>`;
          })
          .join("")
      : '<p class="find-note">Расширяйте границу, чтобы увидеть новые находки.</p>'
  }
  ${last ? `<div class="find-nav"><button class="secondary" data-find-page="${i - 1}" ${i ? "" : "disabled"}>Назад</button>${i + 1} / ${last + 1}<button class="secondary" data-find-page="${i + 1}" ${i === last ? "disabled" : ""}>Далее</button></div>` : ""}`;
}
export function findCabinet(
  s: State,
  rewards: boolean,
  now: number,
  page: number,
  lastTick = now,
) {
  return `<section class="find-cabinet">
    <header>${findArt("chest-open")}<div><div class="eyebrow">ДНЕВНИК РАЗВЕДКИ</div><h2>Находки</h2></div></header>
    <nav><button data-cabinet="finds" aria-pressed="${!rewards}">На карте</button>
    <button data-cabinet="rewards" aria-pressed="${rewards}">За просмотр</button></nav>
    ${rewards ? rewardList(s, now, lastTick) : siteList(s, page)}
  </section>`;
}

export function watchDialog(s: State, q: RewardQuote) {
  const items = bonusItems(q);
  return `<section class="watch-dialog">
    <div class="eyebrow">ПРОБНЫЙ ПРОСМОТР</div>
    <div class="reward-picture">${glyph(q.id)}</div>
    <h2>${q.title}</h2>
    ${items ? `<div class="offer-loot">${items}</div>` : ""}
    ${q.detail ? `<p>${q.detail}</p>` : ""}
    <small>Тестовый режим. Ролика не будет.</small>
    <div class="watch-actions">
    <button class="primary" data-finish="view">Засчитать просмотр</button>
    ${s.gems.skips ? `<button class="secondary" data-finish="skip">Использовать пропуск · ${number(s.gems.skips)}</button>` : ""}
    <button class="secondary" data-cancel-watch>Отмена</button>
    </div>
  </section>`;
}
export function skipDialog(index: number) {
  const pack = SKIP_PACKS[index];
  return `<section class="watch-dialog">
    <div class="eyebrow">КОРОЛЕВСКАЯ КАЗНА</div>
    <h2>Купить пропуски · ${pack.count}</h2>
    <p>Один пропуск заменяет один просмотр. Дневной лимит сохраняется.</p>
    <div class="watch-actions">
    <button class="primary" data-buy-skips="${index}">Потратить ${number(pack.gems)} гемов</button>
    <button class="secondary" data-cabinet="rewards">Отмена</button>
    </div>
  </section>`;
}
export function watchResult(grant?: Granted) {
  if (!grant)
    return `<section class="watch-dialog"><h2>Условия изменились</h2><p>Проверьте сумму ещё раз. Пропуски сохранены.</p>
    <button class="primary" data-again>Проверить</button></section>`;
  const items = bonusItems(grant);
  return `<section class="watch-dialog" role="status">
    <div class="eyebrow">НАГРАДА ПОЛУЧЕНА</div>
    <div class="reward-picture">${grant.id === 17 ? findArt("chest-open") : glyph(grant.id)}</div>
    <h2>${grant.id === 31 ? "Шахта восстановлена" : grant.title}</h2>
    ${items ? `<div class="offer-loot">${items}</div>` : `<p>${grant.id === 31 ? "Подключите дорогу для добычи золота." : grant.id === 7 ? "Исследуйте отмеченные клетки. Сундуки откроются после разведки." : grant.detail}</p>`}
    <div class="watch-actions">
    ${grant.sites ? '<button class="primary" data-cabinet="finds">Показать находки</button>' : ""}
    <button class="secondary" data-finish-ok>Готово</button>
    </div>
  </section>`;
}
