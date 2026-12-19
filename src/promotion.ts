import {
  BUILDINGS,
  FORESTS,
  GEM_STRENGTH_PRICES,
  HOUSE,
  IMPROVEMENTS,
  LEVEL_NAMES,
  TICK_SECONDS,
  IRRIGATION_LEVEL,
  PAVING,
  SHIPYARD,
  SMOKE_LEVEL,
  SMOKE_LIMIT,
  STONE_WORKSHOP_LEVEL,
  STONE_WORKSHOP_GEMS,
  heatForLevel,
  townHeat,
  UNLOCK,
  connectedVillages,
  goldMineBase,
  improvementIds,
  researchLock,
  residents,
  studyVisible,
  tapGold,
  townGold,
  towerRadius,
  type Buildable,
  type State,
} from "./game";
import { GEM_LEVEL, GEM_STRENGTH_LEVEL, GEM_STRENGTH_STEP } from "./gems";
import { number } from "./goods-ui";
import { forestPreview } from "./forest-textures";
import { studyIcon, type StudyIcon } from "./study-icons";

type Entry = { name: string; detail: string } & (
  | { key: string; texture?: string }
  | { study: StudyIcon }
);

// The unlock notice describes what became available. It doesn't purchase a rank.
function studies(s: State) {
  const entries: Entry[] = [];
  for (const id of improvementIds) {
    const row = IMPROVEMENTS[id];
    if (
      row.level !== s.level ||
      !studyVisible(s, id) ||
      s.improvements[id] >= row.max
    )
      continue;
    const lock = researchLock(s, id);
    entries.push({
      study: id,
      name: row.name,
      detail: lock ? `${row.detail}. ${lock}.` : row.detail,
    });
  }
  if (
    s.level === GEM_STRENGTH_LEVEL &&
    !s.powerTrial &&
    s.gems.rank < GEM_STRENGTH_PRICES.length
  )
    entries.push({
      study: "gemStrength",
      name: "Самоцветная кирка",
      detail: `+${GEM_STRENGTH_STEP} к силе клика за ранг. Откройте «Улучшения».`,
    });
  return entries;
}

function buildings(s: State) {
  const short: Partial<Record<Buildable, string>> = {
    road: "Соединяет постройки. Через одну клетку реки можно провести мост.",
    forest: `Каждая клетка даёт ${FORESTS[1].income} золото за ${TICK_SECONDS} сек.`,
    house: `+${HOUSE.residents} жителя и от ${HOUSE.gold} золота за ${TICK_SECONDS} сек.`,
    tower: `Открывает обзор в радиусе ${towerRadius(s)} клеток.`,
    well: "Деревянный колодец для украшения луга.",
    garden: "Розы с живой изгородью для украшения луга.",
    lantern: "Украшает луг рядом с домом или дорогой.",
    mine: `${goldMineBase(s, "mine")} золота за ${TICK_SECONDS} сек. Нужны жила и дорога.`,
    royalMine: `${goldMineBase(s, "royalMine")} золота за ${TICK_SECONDS} сек. Работает без дороги.`,
    farm: "Засевает свободные луга вокруг фермы и даёт еду.",
    lumber: "Даёт древесину за каждую клетку леса рядом.",
  };
  const entries: Entry[] = [];
  for (const id of Object.keys(UNLOCK) as Buildable[]) {
    if (UNLOCK[id] !== s.level) continue;
    const b = BUILDINGS[id];
    entries.push({
      key: id === "road" ? "tools/road" : id,
      texture: id === "road" ? undefined
        : id === "shipyard" ? "shipyard-" + s.banner
        : id === "forest" ? forestPreview() : id,
      name: id === "road" ? "Дороги и мосты" : b.name,
      detail: short[id] ?? b.description,
    });
  }
  return entries;
}

function picture(key: string, texture?: string, cls = "") {
  const source = texture ? `data-art="${texture}"` : `src="/icons/${key}.svg"`;
  return `<img alt="" class="${cls}" data-key="${key}" ${source}>`;
}

function section(kind: string, label: string, rows: Entry[]) {
  if (!rows.length) return "";
  return `<section class="level-${kind}"><h3><span>${label}</span></h3><ul>${rows
    .map(
      (r) =>
        `<li><span class="art">${"study" in r ? studyIcon(r.study) : picture(r.key, r.texture)}</span><div><strong>${r.name}</strong><small>${r.detail}</small></div></li>`,
    )
    .join("")}</ul></section>`;
}

export function levelUpPanel(s: State, townArt: string) {
  const level = s.level;
  const previous = { ...s, level: level - 1 };
  const villages = connectedVillages(s);
  const changes = [
    [
      "gold",
      "За нажатие",
      tapGold(previous, previous.level, true, villages),
      tapGold(s, level, true, villages),
    ],
    [
      "gold",
      `База за ${TICK_SECONDS} сек`,
      townGold(previous.level, true),
      townGold(level, true),
    ],
    ["people", "Жители", residents(previous.level), residents(level)],
  ] as const;
  const additions: Entry[] = [];
  if (level === IRRIGATION_LEVEL)
    additions.push({
      key: "sand", name: "Орошение",
      detail: "Уберите песок и оросите пустыню. На новом лугу можно строить и сеять.",
    });
  if (level === SMOKE_LEVEL)
    additions.push({
      key: "gold", name: "Дым и тепло",
      detail: `Свыше ${number(SMOKE_LIMIT)} дыма доход золота падает. Лес очищает воздух. Подробности в ресурсах.`,
    });
  if (level === PAVING.level)
    additions.push({
      key: "stone", name: "Каменные дороги и мосты",
      detail: `Выберите камень в режиме дороги или замостите готовый участок. Каждый приносит +${PAVING.income} золота за ${TICK_SECONDS} сек.`,
    });
  if (level === STONE_WORKSHOP_LEVEL)
    additions.push({
      key: "farm", texture: "farm-II", name: "Конный амбар",
      detail: `На 50% больше еды с полей этой фермы. Цена улучшения — ${STONE_WORKSHOP_GEMS.farm} гемов.`,
    }, {
      key: "lumber", texture: "lumber-II", name: "Каменная лесопилка",
      detail: `На 50% больше древесины у этой лесопилки. Цена улучшения — ${STONE_WORKSHOP_GEMS.lumber} гемов.`,
    });
  if (level === SHIPYARD.boatLevel)
    additions.push({
      key: "boat", texture: "seiner", name: "Рыбалка",
      detail: "Отправьте лодку на открытую воду возле рыбы. Для улова нужны верфь и связь с замком.",
    });
  if (townHeat(level) > 0)
    additions.push({
      key: "crown", name: "Отопление столицы",
      detail: `Столице нужно ${townHeat(level)} тепла. На этом уровне расход вырос на ${heatForLevel(level - 1)}.`,
    });
  if (level === GEM_LEVEL && !s.powerTrial)
    additions.push({
      key: "gems",
      name: "Магазин и подарок дня",
      detail: "Забирайте подарок внизу вкладки «Гемы».",
    });
  for (const [rank, forest] of Object.entries(FORESTS)) {
    if (rank === "1" || forest.unlock !== level) continue;
    additions.push({
      key: "forest",
      texture: forestPreview(Number(rank)),
      name: forest.name,
      detail: `Улучшайте лес. Доход с клетки вырастет до ${forest.income} золота за ${TICK_SECONDS} сек.`,
    });
  }
  return `<section class="level-up">
    <header class="level-banner">
      <div class="banner">${picture("crown", undefined, "crown")}Новый уровень</div>
      <div class="hero">${picture("capital", townArt, "city")}<div class="sparkles" aria-hidden="true"></div></div>
      <div class="rank"><small>Уровень ${level}</small><h2 id="level-title">${LEVEL_NAMES[level - 1]}</h2></div>
    </header>
    <div class="level-scroll" tabindex="0" role="region" aria-label="Изменения на уровне ${level}">
      <div class="level-stats">${changes
        .map(
          ([key, label, before, after]) =>
            `<div><span>${picture(key)}${label}</span><strong>${number(before)} <i>→</i> <b>${number(after)}</b></strong></div>`,
        )
        .join("")}</div>
      ${section("buildings", "Новые постройки", buildings(s))}
      ${section("features", "Новые возможности", additions)}
      ${section("studies", "Можно исследовать", studies(s))}
    </div>
    <footer><button type="button" id="level-ok">ОК</button></footer>
  </section>`;
}
