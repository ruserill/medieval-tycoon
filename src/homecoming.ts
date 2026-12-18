import type { settleOffline } from "./save";
import { UNLOCK, type Resource } from "./game";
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

function change(receipt: Receipt, resource: Resource | "stone") {
  const a = resource === "stone" ? receipt.stone?.before : receipt.before[resource];
  const b = resource === "stone" ? receipt.stone?.after : receipt.after[resource];
  if (a === undefined || b === undefined) return "";
  if (
    a === b &&
    resource !== "gold" &&
    !(resource === "food" && receipt.harvests)
  )
    return "";
  // As in the resource bar, first take the spendable part of each
  // balance. Rounding the change alone can disagree by one whole item.
  const units = Math.abs(Math.floor(b) - Math.floor(a));
  const delta = units || a === b ? number(units) : "&lt;1";
  const sign = b > a ? "+" : "";
  return `<li data-gain="${resource}">
    ${resourceImage(resource)}
    <div>${resource === "stone" ? "Камень" : resourceNames[resource]}<small>${number(a)} <span aria-hidden="true">→</span> ${number(b)}</small></div>
    <strong class="${b < a ? "loss" : "gain"}">${sign}${b < a ? "0" : delta}</strong>
  </li>`;
}

export function homecoming(receipt: Receipt, bonus = false) {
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
        ${change(receipt, "stone")}
      </ul>
      ${food && receipt.harvests ? `<p>Сборов урожая · ${receipt.harvests}. ${after.food < before.food ? `Порча (${decay === 1 ? "1" : "4,5–5,5"}% запаса еды) превысила урожай.` : "Каждый сбор даёт полный урожай."}</p>` : ""}
      <div class="return-buttons">
        ${bonus ? '<button data-watch="16" type="button" class="secondary"><i class="play-mark" aria-hidden="true"></i>+50% к награде</button>' : ""}
        <button id="return-ok" type="button" class="primary">Продолжить</button>
      </div>
    </div>
  </section>`;
}
