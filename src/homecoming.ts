import type { settleOffline } from "./save";
import { TICK_SECONDS, UNLOCK, type Resource } from "./game";
import { number, resourceImage, resourceNames } from "./goods-ui";

export type Receipt = ReturnType<typeof settleOffline>["receipt"];
export const RETURN_NOTICE_SECONDS = 60;

// Use the actual time away for the first column and the payable part
// for the second. Whole minutes match the limits shown in research.
function duration(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return [h && number(h) + " ч", m && m + " мин"].filter(Boolean).join(" ");
}

function change(receipt: Receipt, resource: Resource) {
  const a = receipt.before[resource];
  const b = receipt.after[resource];
  if (a === b && resource !== "gold") return "";
  // As in the resource bar, first take the spendable part of each
  // balance. Rounding the change alone can disagree by one whole item.
  const units = Math.abs(Math.floor(b) - Math.floor(a));
  const delta = units || a === b ? number(units) : "&lt;1";
  const sign = b < a ? "−" : b > a ? "+" : "";
  return `<li data-gain="${resource}">
    ${resourceImage(resource)}
    <div>${resourceNames[resource]}<small>${number(a)} <span aria-hidden="true">→</span> ${number(b)}</small></div>
    <strong class="${b < a ? "loss" : "gain"}">${sign}${delta}</strong>
  </li>`;
}

export function homecoming(receipt: Receipt) {
  const { level, rate, decay, away, seconds, before, after } = receipt;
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
      </ul>
      ${food && after.food < before.food ? `<p>Урожай не покрыл потери. Каждые ${TICK_SECONDS} сек портится ${decay}% запаса еды.</p>` : ""}
      <button id="return-ok" type="button" class="primary">Продолжить</button>
    </div>
  </section>`;
}
