import { returnChange, type Receipt } from "./return-report";
import { UNLOCK, type Resource } from "./game";
import { number, resourceImage, resourceNames } from "./goods-ui";

export const RETURN_NOTICE_SECONDS = 60;

// Use the actual time away for the first column and the payable part
// for the second. Whole minutes match the limits shown in research.
function duration(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return [h && number(h) + " ч", m && m + " мин"].filter(Boolean).join(" ");
}

function change(receipt: Receipt, resource: Resource | "stone") {
  const { before, after, gain } = returnChange(receipt, resource);
  if (!gain && resource !== "gold" && !(resource === "food" && receipt.harvests))
    return "";
  // For a single interval the spendable balances are the same as in the HUD.
  const single = before !== undefined && after !== undefined;
  const units = single
    ? Math.abs(Math.floor(after) - Math.floor(before))
    : Math.floor(Math.abs(gain));
  const delta = units || !gain ? number(units) : "&lt;1";
  const detail = single
    ? `<small>${number(before)} <span aria-hidden="true">→</span> ${number(after)}</small>`
    : resource === "gold" && "periods" in receipt
      ? `<small>Перерывов в игре · ${number(receipt.periods)}</small>`
      : "";
  return `<li data-gain="${resource}">
    ${resourceImage(resource)}
    <div>${resource === "stone" ? "Камень" : resourceNames[resource]}${detail}</div>
    <strong class="${gain < 0 ? "loss" : "gain"}">${gain > 0 ? "+" : ""}${gain < 0 ? "0" : delta}</strong>
  </li>`;
}

export function homecoming(receipt: Receipt, bonus = false) {
  const { level, rate, decay, away, seconds } = receipt;
  const food = level >= UNLOCK.farm;
  return `<section class="homecoming">
    <div class="return-picture"><h2 id="return-title">С возвращением!</h2></div>
    <div class="return-body">
      <dl>
        <div><dt>Вне игры</dt><dd>${duration(away)}</dd></div>
        <div><dt>Учтено</dt><dd>${duration(seconds)}</dd></div>
        <div><dt>Доля дохода</dt><dd>${rate}%</dd></div>
      </dl>
      <ul class="offline-reward" aria-label="Изменения запасов">
        ${change(receipt, "gold")}
        ${food ? change(receipt, "food") : ""}
        ${level >= UNLOCK.lumber ? change(receipt, "wood") : ""}
        ${change(receipt, "stone")}
      </ul>
      ${food && receipt.harvests ? `<p>Сборов урожая · ${receipt.harvests}. ${returnChange(receipt, "food").gain < 0 ? `Порча (${decay === 1 ? "1" : "4,5–5,5"}% запаса еды) превысила урожай.` : "Каждый сбор даёт полный урожай."}</p>` : ""}
      <div class="return-buttons">
        ${bonus ? '<button data-watch="16" type="button" class="secondary"><i class="play-mark" aria-hidden="true"></i>+50% к награде</button>' : ""}
        <button id="return-ok" type="button" class="primary">Продолжить</button>
      </div>
    </div>
  </section>`;
}
