import "./type.css";
import "./stone-gallery.css";
import { paintCourtyard } from "./courtyard";
import { STONE_START, STONE_END } from "./stone-town";
import { TOWN_GROUND, TOWN_HEIGHT, TOWN_WIDTH } from "./town-art";
import {
  paintTownMotion,
  TOWN_MOTION_FRAMES,
  TOWN_MOTION_MS,
} from "./town-motion";
import { BANNERS, type Banner } from "./world";

// Each row names what changed since the preceding drawing. Level eleven is
// the original in-game sprite and stays outside the downloadable new set.
const stages = [
  ["Деревянные дворы", "Дом с мансардой и амбар", "Зал со знаменем и звонница"],
  ["Первый камень", "Цоколь и пороги из камня", "Каменные ступени перед залом"],
  ["Печные трубы", "Дымоход над жилым домом", "Дымоход у конька зала"],
  ["Арочные входы", "Каменная арка над дверью", "Свод над входом в зал"],
  [
    "Каменные стены",
    "Светлая кладка на первом этаже",
    "Каменные стены главного зала",
  ],
  ["Второе здание", "Амбар с дубовыми воротами", "Каменное основание звонницы"],
  ["Мощёный двор", "Мостовая и навес для свинки", "Арка над въездом во двор"],
  [
    "Новый двор",
    "Новое крыло с черепичной крышей",
    "Второй этаж и фонтан вместо костра",
  ],
  [
    "Новый этаж",
    "Второй этаж с деревянными балками",
    "Крепостная башня со знаменем",
  ],
  [
    "Жилые покои",
    "Ставни и труба на малом доме",
    "Два этажа флигеля под черепицей",
  ],
  [
    "Каменная ограда",
    "Цветы под окнами и ограда",
    "Балкон, ограда и труба на флигеле",
  ],
  [
    "Сланцевая крыша",
    "Сланец на доме и первые всходы",
    "Сланец на флигеле и герб над балконом",
  ],
  [
    "Деревня и замок",
    "Сланец на малом доме и урожай",
    "Новая клумба справа от фонтана",
  ],
] as const;
const first = STONE_START - 1;
const query = new URLSearchParams(location.search);
const requested = Number(query.get("level"));
let level =
  Number.isInteger(requested) && requested >= first && requested <= STONE_END
    ? requested
    : STONE_START;
const colours = Object.keys(BANNERS) as Banner[];
let banner = colours.find((key) => key === query.get("banner")) ?? "amber";
const kinds = ["Деревня", "Замок"];
const ranks = stages.map((_, i) => first + i);
const $ = <T extends HTMLElement = HTMLElement>(selector: string) =>
  document.querySelector<T>(selector)!;
const media = matchMedia("(prefers-reduced-motion: reduce)");
let motion = !media.matches;

$("#app").innerHTML = `
<header>
<a class="brand" href="/"><img src="/art/crest.svg" alt="" width="34" height="38">Тихая долина</a>
<nav><a href="?gallery=towns">Эскизы</a><a href="/">В игру →</a></nav>
</header>
<main>
<div class="intro">
  <div><p class="eyebrow">Альбом поселений · Уровни 12–23</p><h1>От дерева к камню</h1></div>
  <div class="actions"><button id="copy">Ссылка на уровень</button><button id="zip" class="primary">Скачать 24 PNG ↓</button></div>
</div>
<section class="study" aria-label="Сравнить поселения">
  <nav class="stepper" aria-label="Уровни">
    <button id="prev" aria-label="Предыдущий уровень">←</button>
    <div id="ranks">${ranks.map((n) => `<button data-rank="${n}" aria-label="Уровень ${n}${n === first ? ", для сравнения" : ""}">${n}</button>`).join("")}</div>
    <button id="next" aria-label="Следующий уровень">→</button>
  </nav>
  <h2 id="stage" aria-live="polite"></h2>
  <div id="pair">
    ${kinds
      .map(
        (kind, i) => `<article>
       <button class="zoom" data-zoom="${i}" aria-label="${i ? "Увеличить замок" : "Увеличить деревню"}"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 13v7h7m2-16h7v7M4 20 20 4"/></svg></button>
       <h3>${kind}</h3>
       <p id="change-${i}"></p>
    </article>`,
      )
      .join("")}
  </div>
  <div class="tools">
    <div id="colours" role="group" aria-label="Знамя замка">
      <span>Знамя</span>${colours.map((key) => `<button data-banner="${key}" aria-label="${BANNERS[key][0]}" style="--colour:${BANNERS[key][1]}" title="${BANNERS[key][0]}"></button>`).join("")}
    </div>
    <button id="animate" aria-label="Анимация"></button>
  </div>
</section>
<section class="series"><div class="heading"><h2>Все 12 уровней</h2><a href="/art/courtyard/settlements-1-11.zip" download>Уровни 1–11 ↓</a></div>
<div id="collection"></div>
</section>
</main>
<footer><a href="?gallery=towns">← Альбом эскизов</a><a href="/">В игру →</a></footer>
<dialog aria-labelledby="modal-heading">
  <div class="heading"><h2 id="modal-heading"></h2><button id="close" aria-label="Закрыть">×</button></div>
  <div id="closeup"></div>
  <div class="actions"><button id="other"></button><button id="picture" class="primary">Скачать PNG ↓</button></div>
</dialog>`;

// These small pixel buffers are repeatedly composited and read back for PNG
// downloads. Keep them on the CPU even when the map uses WebGL.
function canvas() {
  const c = document.createElement("canvas");
  c.width = TOWN_WIDTH;
  c.height = TOWN_HEIGHT;
  return c;
}
// There are only thirteen ranks including the original. Neither the banner
// nor animation changes the ground, so retain at most 26 small canvases.
const grounds = new Map<number, HTMLCanvasElement>();
function yard(capital: boolean, rank: number) {
  const key = 2 * rank + Number(capital);
  const cached = grounds.get(key);
  if (cached) return cached;
  const c = canvas(),
    ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.translate(TOWN_WIDTH / 2, TOWN_GROUND);
  paintCourtyard(ctx, capital, rank);
  grounds.set(key, c);
  return c;
}
function render(
  c: HTMLCanvasElement,
  ground: HTMLCanvasElement,
  capital: boolean,
  rank: number,
  flag: Banner,
  frame = 0,
) {
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.clearRect(0, 0, c.width, c.height);
  ctx.drawImage(ground, 0, 0);
  ctx.save();
  ctx.translate(TOWN_WIDTH / 2, TOWN_GROUND);
  paintTownMotion(ctx, capital, rank, BANNERS[flag][1], frame);
  ctx.restore();
}
function illustration(capital: boolean, rank: number, flag: Banner) {
  const c = canvas();
  render(c, yard(capital, rank), capital, rank, flag);
  return c;
}

const pair = kinds.map((_, i) => {
  const c = canvas();
  $(`[data-zoom="${i}"]`).append(c);
  return c;
});
const extras = ranks.slice(1).map((n) => {
  const a = document.createElement("a");
  a.dataset.level = String(n);
  a.innerHTML = `<span><b>${n}</b>${stages[n - first][0]}</span><div></div>`;
  a.onclick = (event) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)
      return;
    event.preventDefault();
    choose(n);
    $(".study").scrollIntoView({ block: "start" });
    $(`[data-rank="${level}"]`).focus({ preventScroll: true });
  };
  $("#collection").append(a);
  return a;
});
const href = (n: number) =>
  `?gallery=stone&level=${n}${banner === "amber" ? "" : "&banner=" + banner}`;
function collection() {
  extras.forEach((card, i) => {
    const rank = i + STONE_START;
    card.href = href(rank);
    const row = card.querySelector("div")!;
    if (!row.firstChild)
      row.append(illustration(false, rank, banner), canvas());
    render(
      row.lastElementChild as HTMLCanvasElement,
      yard(true, rank),
      true,
      rank,
      banner,
    );
  });
}
const dialog = $<HTMLDialogElement>("dialog");
let zoom = 0;
function enlarge(i: number) {
  zoom = i;
  $("#modal-heading").textContent = `${kinds[i]} · ${level}`;
  $("#other").textContent = kinds[1 - i];
  $("#closeup").replaceChildren(illustration(!!i, level, banner));
  if (!dialog.open) dialog.showModal();
  clearInterval(timer);
  draw(0);
}
$("#other").onclick = () => enlarge(1 - zoom);
$("#close").onclick = () => dialog.close();
pair.forEach((_, i) => ($(`[data-zoom="${i}"]`).onclick = () => enlarge(i)));

let frame = 0,
  timer: number | undefined;
function draw(f: number) {
  frame = f;
  pair.forEach((c, i) =>
    render(c, yard(!!i, level), !!i, level, banner, frame),
  );
}
function animate() {
  clearInterval(timer);
  $("#animate").textContent = motion ? "Пауза" : "Оживить";
  $("#animate").setAttribute("aria-pressed", String(motion));
  if (!motion) {
    draw(0);
    return;
  }
  if (!document.hidden && !dialog.open)
    timer = window.setInterval(
      () => draw((frame + 1) % TOWN_MOTION_FRAMES),
      TOWN_MOTION_MS,
    );
}
dialog.addEventListener("close", animate);
document.addEventListener("visibilitychange", animate);
media.addEventListener("change", () => {
  motion = !media.matches;
  animate();
});
$("#animate").onclick = () => {
  motion = !motion;
  animate();
};

function centreRank() {
  const selected = $(`[data-rank="${level}"]`),
    nav = $("#ranks");
  nav.scrollLeft =
    selected.offsetLeft - (nav.clientWidth - selected.offsetWidth) / 2;
}
window.addEventListener("resize", centreRank);

function choose(next: number) {
  if (next < first || next > STONE_END) return;
  level = next;
  const [title, village, castle] = stages[level - first];
  document.title = `Уровень ${level} · ${title} · Тихая долина`;
  $("#stage").textContent = `Уровень ${level} · ${title}`;
  $("#change-0").textContent = village;
  $("#change-1").textContent = castle;
  $("#copy").textContent = "Ссылка на уровень";
  $<HTMLButtonElement>("#prev").disabled = next === first;
  $<HTMLButtonElement>("#next").disabled = next === STONE_END;
  ranks.forEach((n) =>
    $(`[data-rank="${n}"]`).setAttribute("aria-pressed", String(level === n)),
  );
  colours.forEach((k) =>
    $(`[data-banner="${k}"]`).setAttribute(
      "aria-pressed",
      String(banner === k),
    ),
  );
  extras.forEach((card) =>
    card.setAttribute(
      "aria-current",
      String(Number(card.dataset.level) === level),
    ),
  );
  centreRank();
  draw(0);
  history.replaceState(null, "", href(level));
}
$("#prev").onclick = () => choose(level - 1);
$("#next").onclick = () => choose(level + 1);
ranks.forEach((n) => ($(`[data-rank="${n}"]`).onclick = () => choose(n)));
colours.forEach(
  (key) =>
    ($(`[data-banner="${key}"]`).onclick = () => {
      if (key === banner) return;
      banner = key;
      choose(level);
      collection();
    }),
);
document.addEventListener("keydown", (event) => {
  if (
    dialog.open ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    event.shiftKey
  )
    return;
  if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
    event.preventDefault();
    choose(level + (event.key === "ArrowRight" ? 1 : -1));
    $(`[data-rank="${level}"]`).focus({ preventScroll: true });
  }
});

$("#copy").onclick = async () => {
  try {
    await navigator.clipboard.writeText(location.href);
    $("#copy").textContent = "Скопировано";
  } catch {
    window.prompt("Ссылка на этот уровень", location.href);
  }
};

function download(blob: Blob, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 20000);
}
function png(c: HTMLCanvasElement) {
  return new Promise<Blob>((resolve, reject) =>
    c.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("PNG")))),
  );
}
const filename = (capital: boolean, n: number) =>
  `${capital ? "castle" : "village"}-${n}.png`;
$("#picture").onclick = async () => {
  const rank = level,
    capital = !!zoom;
  download(await png($("#closeup canvas")), filename(capital, rank));
};
$("#zip").onclick = async () => {
  const button = $<HTMLButtonElement>("#zip"),
    flag = banner;
  button.disabled = true;
  try {
    // Snapshot the existing static thumbnails before the first await. The
    // player can still change flags while PNGs encode without mixing colours.
    const pictures = extras.flatMap((card, i) =>
      Array.from(card.querySelectorAll("canvas"), async (image, j) => {
        const data = await png(image);
        const name = filename(j === 1, i + STONE_START);
        return [name, new Uint8Array(await data.arrayBuffer())] as const;
      }),
    );
    const [{ zipSync }, entries] = await Promise.all([
      import("fflate"),
      Promise.all(pictures),
    ]);
    const files = Object.fromEntries(entries);
    const archive = zipSync(files, { level: 0 });
    download(
      new Blob([new Uint8Array(archive)], { type: "application/zip" }),
      `quiet-valley-12-23-${flag}.zip`,
    );
    button.textContent = "Скачать 24 PNG ↓";
  } catch {
    button.textContent = "Скачать ещё раз";
  } finally {
    button.disabled = false;
  }
};

choose(level);
collection();
animate();
