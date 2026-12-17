import "./type.css";
import { GAME_FONT } from "./type";
import "./gallery.css";
import { hamlet, PLANS, ROLE_LABELS, stageLabel } from "./hamlet";
import { DESIGNS, STAGES, villageArt } from "./village-art";
import { BANNERS, type Specialty } from "./world";

const query = new URLSearchParams(location.search);
const drafts = query.get("drafts") === "1";
const names = drafts ? DESIGNS.map((d) => d.name) : [...PLANS];
const count = drafts ? 10 : 21;
const roles = Object.keys(ROLE_LABELS) as Specialty[];
let role: Specialty = roles.find((r) => r === query.get("role")) ?? "food";
const numberParam = (name: string, max: number, fallback: number) => {
  const n = Number(query.get(name));
  return query.has(name) && Number.isInteger(n) && n >= 0 && n <= max
    ? n
    : fallback;
};
let chosen = numberParam("plan", names.length - 1, 0),
  rank = numberParam("level", count - 1, drafts ? 4 : 9);
const $ = <T extends HTMLElement = HTMLElement>(selector: string) =>
  document.querySelector<T>(selector)!;
function illustration(plan: number, level: number, scale = 2, cargo = role) {
  const canvas = document.createElement("canvas");
  const h = drafts ? 194 : 144;
  canvas.width = 204 * scale;
  canvas.height = h * scale;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.scale(scale, scale);
  ctx.translate(102, h - 52);
  if (drafts) villageArt(ctx, plan, level, BANNERS.amber[1]);
  else hamlet(ctx, level, cargo, PLANS[plan]);
  canvas.setAttribute("aria-label", names[plan] + ", " + caption(level));
  canvas.setAttribute("role", "img");
  return canvas;
}
const num = (n: number) => String(n).padStart(2, "0");
const caption = (n: number) => (n ? "Ур. " + n : "Руины");
const label = (i: number, n: number) =>
  drafts ? STAGES[n] : stageLabel(n, PLANS[i], role);
const title = drafts ? "Первые эскизы" : "Как растёт посёлок";
document.title = title + " · Тихая долина";
$("#app").innerHTML = `
 <header><a class="wordmark" href="/"><img src="/art/crest.svg" alt="" />Тихая долина</a><a href="/">Вернуться в игру <span>→</span></a></header>
 <main>
  <div class="topline">Альбом королевства &nbsp; / &nbsp; Поселения 2 × 2</div>
  <div class="album-title"><div><h1>${title}</h1>
   <p>${drafts ? "Десять ранних направлений. У каждого есть руины и девять уровней. Для игры выбран более скромный сельский двор." : 'Сравните три эскизных пути до 20-го уровня. <a href="?gallery=stone&amp;level=12">Деревня и замок, уровни 12–23 →</a> · <a href="?demo=art&level=9">Сравнить деревню и столицу в игре →</a> · <a href="/art/courtyard/settlements-1-11.zip" download>Скачать 22 игровых спрайта</a>'}</p></div>
   <button id="zip">Скачать ${names.length * count} PNG ↓</button></div>
  <section class="study">
    <article><div id="hero"></div><div class="stepper"><button id="prev" aria-label="Назад">←</button><input id="level" type="range" min="0" max="${count - 1}" aria-label="Уровень поселения"/><button id="next" aria-label="Дальше">→</button></div></article>
    <aside><div class="topline" id="stage"></div><h2 id="detail"></h2><p id="subtitle"></p>
    ${
      drafts
        ? `<select id="style" aria-label="Выбрать облик">${names.map((n, i) => `<option value="${i}">${num(i + 1)} · ${n}</option>`).join("")}</select>`
        : `<div id="cargo" aria-label="Занятие деревни с 10-го уровня">${roles.map((k) => `<button data-cargo="${k}">${ROLE_LABELS[k]}</button>`).join("")}</div><div class="styles"></div>`
    }
    <div class="actions"><button id="picture">Рисунок ↓</button>${drafts ? "" : '<button id="sheet">Лист 1–20 ↓</button>'}<button id="copy">Копировать ссылку</button></div>
    </aside>
  </section>
  <div class="compare"><h2>${drafts ? "Все 100 вариантов" : "От руин до деревни"}</h2><p>Нажмите на рисунок, чтобы рассмотреть детали.</p></div>
  <section class="collection"></section>
  <footer><a href="${drafts ? "?gallery=towns" : "?gallery=towns&drafts=1"}">${drafts ? "← К выбранному стилю" : "Архив первых 100 эскизов →"}</a><a href="/">Открыть игру →</a></footer>
 </main>`;

function panelButton(i: number, j: number, text: string) {
  const b = document.createElement("button");
  b.type = "button";
  b.dataset.plan = String(i);
  b.dataset.rank = String(j);
  b.setAttribute(
    "aria-label",
    names[i] + ", " + caption(j) + " · " + label(i, j),
  );
  b.setAttribute("aria-pressed", String(i === chosen && j === rank));
  b.append(illustration(i, j));
  const tag = document.createElement("span");
  tag.textContent = text;
  b.append(tag);
  return b;
}
function renderCollection() {
  const list = $(".collection");
  list.replaceChildren();
  list.classList.toggle("archive", drafts);
  for (const [i, name] of names.entries()) {
    const row = document.createElement("section");
    row.innerHTML = `<h3><span>${num(i + 1)}</span> ${name}</h3>`;
    const grid = document.createElement("div");
    grid.className = "illustrations";
    for (let j = 0; j < count; j++) {
      const card = panelButton(i, j, caption(j));
      if (j >= 10) card.classList.add("concept");
      if (!drafts) {
        const note = document.createElement("small");
        note.textContent = label(i, j);
        card.append(note);
      }
      grid.append(card);
    }
    row.append(grid);
    list.append(row);
  }
}
function refresh() {
  $("#hero").replaceChildren(illustration(chosen, rank, 4));
  $("#stage").textContent =
    names[chosen] + " · " + caption(rank) + (drafts ? " · Архив" : " · Эскиз");
  $("#detail").textContent = label(chosen, rank);
  $("#subtitle").textContent = drafts
    ? DESIGNS[chosen].detail
    : [
        "Одна семья обустраивает двор. Позже рядом появляются соседи и общее дело.",
        "Второй дом появляется уже на шестом уровне. Жители собираются на площади у колодца.",
        "Рано появляются инструменты и мастерская. К двадцатому уровню во дворе стоят торговые тележки.",
      ][chosen];
  $<HTMLInputElement>("#level").value = String(rank);
  $("#level").setAttribute("aria-valuetext", caption(rank));
  $<HTMLButtonElement>("#prev").disabled = rank === 0;
  $<HTMLButtonElement>("#next").disabled = rank === count - 1;
  if (drafts) $<HTMLSelectElement>("#style").value = String(chosen);
  else {
    $(".styles").replaceChildren(
      ...names.map((name, i) => panelButton(i, rank, name)),
    );
    document
      .querySelectorAll<HTMLButtonElement>("[data-cargo]")
      .forEach((b) =>
        b.setAttribute("aria-pressed", String(b.dataset.cargo === role)),
      );
  }
  document
    .querySelectorAll<HTMLButtonElement>(".collection [data-plan]")
    .forEach((b) =>
      b.setAttribute(
        "aria-pressed",
        String(
          Number(b.dataset.plan) === chosen && Number(b.dataset.rank) === rank,
        ),
      ),
    );
  const params = new URLSearchParams({
    gallery: "towns",
    plan: String(chosen),
    level: String(rank),
  });
  if (drafts) params.set("drafts", "1");
  else params.set("role", role);
  history.replaceState(null, "", "?" + params.toString());
  $("#copy").textContent = "Копировать ссылку";
}
$("#level").addEventListener("input", (e) => {
  rank = +(e.target as HTMLInputElement).value;
  refresh();
});
$("#style")?.addEventListener("change", (e) => {
  chosen = +(e.target as HTMLSelectElement).value;
  refresh();
});
$("#prev").onclick = () => {
  rank--;
  refresh();
};
$("#next").onclick = () => {
  rank++;
  refresh();
};
document.addEventListener("click", (e) => {
  const b = (e.target as Element).closest("button");
  if (b?.dataset.cargo) {
    role = b.dataset.cargo as Specialty;
    if (rank < 10) rank = 10;
    renderCollection();
    refresh();
  }
  if (b?.dataset.plan) {
    chosen = +b.dataset.plan;
    rank = +b.dataset.rank!;
    refresh();
    if (b.closest(".collection"))
      $(".study").scrollIntoView({ block: "start" });
  }
});
$("#copy").onclick = async () => {
  try {
    await navigator.clipboard.writeText(location.href);
    $("#copy").textContent = "Ссылка скопирована";
  } catch {
    $("#copy").textContent = "Ссылка в адресной строке";
  }
};
function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 20000);
}
const png = (c: HTMLCanvasElement) =>
  new Promise<Blob>((resolve, reject) =>
    c.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("PNG")))),
  );
const file = (i: number, j: number, cargo: string) =>
  `${drafts ? "draft" : cargo}-${num(i + 1)}-level-${num(j)}.png`;
$("#picture").onclick = async () =>
  download(await png(illustration(chosen, rank, 4)), file(chosen, rank, role));
// A single shareable plate at print resolution. It uses exactly the same
// vector drawing and captions as the on-screen comparison.
function progressionSheet(plan: number, cargo: Specialty) {
  const page = document.createElement("canvas");
  const width = 1520,
    height = 1232;
  page.width = width * 2;
  page.height = height * 2;
  const c = page.getContext("2d", { willReadFrequently: true })!;
  c.scale(2, 2);
  const ink = "#304f3a",
    gold = "#987036",
    paper = "#faf9ef",
    edge = "#d5dac6";
  function text(
    value: string,
    x: number,
    y: number,
    font: string,
    colour: string,
    align: CanvasTextAlign = "left",
    max = width,
  ) {
    c.fillStyle = colour;
    c.font = `${font} ${GAME_FONT}`;
    c.textAlign = align;
    c.fillText(value, x, y, max);
  }
  c.fillStyle = paper;
  c.fillRect(0, 0, width, height);
  c.fillStyle = ink;
  c.fillRect(0, 0, width, 152);
  text(
    "ТИХАЯ ДОЛИНА      /      ПОСЕЛЕНИЯ  2 × 2",
    54,
    48,
    "bold 17px",
    "#dfc384",
  );
  text(names[plan], 52, 116, "56px", paper);
  text(
    ROLE_LABELS[cargo],
    width - 53,
    72,
    "36px",
    paper,
    "right",
  );
  text(
    "Уровни 1–20   ·   Вариант " + num(plan + 1),
    width - 54,
    113,
    "20px",
    "#d9e3ca",
    "right",
  );
  for (let i = 0; i < 20; i++) {
    const col = i % 5,
      row = Math.floor(i / 5),
      left = 40 + col * 288,
      top = 178 + row * 242;
    if (col > 0) {
      c.fillStyle = edge;
      c.fillRect(left, top + 18, 1, 206);
    }
    if (row > 0) {
      c.fillStyle = edge;
      c.fillRect(left + 12, top, 264, 1);
    }
    text(num(i + 1), left + 16, top + 36, "bold 21px", gold);
    c.save();
    c.translate(left + 144, top + 121);
    c.scale(1.34, 1.34);
    hamlet(c, i + 1, cargo, PLANS[plan]);
    c.restore();
    text(
      stageLabel(i + 1, PLANS[plan], cargo),
      left + 144,
      top + 220,
      "19px",
      ink,
      "center",
      260,
    );
  }
  c.fillStyle = edge;
  c.fillRect(52, height - 65, width - 104, 1);
  text(
    "Эскизы развития деревни. Игровые дворы можно сравнить на пробной карте.",
    54,
    height - 27,
    "17px",
    ink,
  );
  text(
    "Тихая долина",
    width - 53,
    height - 27,
    "22px",
    gold,
    "right",
  );
  return page;
}
if (!drafts)
  $("#sheet").onclick = async () => {
    const plan = chosen,
      cargo = role;
    await document.fonts.load(`bold 17px ${GAME_FONT}`);
    download(
      await png(progressionSheet(plan, cargo)),
      `quiet-valley-${num(plan + 1)}-${cargo}-1-20.png`,
    );
  };
$("#zip").onclick = async () => {
  const button = $<HTMLButtonElement>("#zip"),
    text = button.textContent;
  const cargo = role;
  button.disabled = true;
  try {
    const { zipSync } = await import("fflate");
    const images: Record<string, Uint8Array> = {};
    for (let i = 0; i < names.length; i++)
      for (let j = 0; j < count; j++) {
        button.textContent = `Собираю ${i * count + j + 1} / ${names.length * count}`;
        images[file(i, j, cargo)] = new Uint8Array(
          await (await png(illustration(i, j, 4, cargo))).arrayBuffer(),
        );
      }
    const data = zipSync(images, { level: 0 });
    download(
      new Blob([new Uint8Array(data)], { type: "application/zip" }),
      `quiet-valley-${drafts ? "drafts" : cargo}.zip`,
    );
    button.textContent = text;
  } catch {
    button.textContent = "Повторить скачивание";
  } finally {
    button.disabled = false;
  }
};
renderCollection();
refresh();
