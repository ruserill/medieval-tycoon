import {
  BUILDINGS,
  FORESTS,
  GEM_STRENGTH_PRICES,
  HOUSE,
  IMPROVEMENTS,
  LEVEL_NAMES,
  TICK_SECONDS,
  UNLOCK,
  connectedVillages,
  goldMineBase,
  improvementIds,
  researchLock,
  residents,
  tapGold,
  townGold,
  towerRadius,
  type Buildable,
  type Improvement,
  type State,
} from "./game";
import { GEM_LEVEL, GEM_STRENGTH_LEVEL, GEM_STRENGTH_STEP } from "./gems";
import { number } from "./goods-ui";

type Entry = { key: string; name: string; detail: string; texture?: string };

const studyIcons: Partial<Record<Improvement, string>> = {
  purse: "gold",
  collector: "crown",
  discount: "tools/inspect",
  scouts: "compass",
  earthworks: "tools/clear",
  strength: "strength",
  farmRadius: "food",
  harvest: "food",
  ledger: "gold",
  lodging: "house",
  racks: "wood",
  townDiscount: "tools/build",
  saw: "wood",
  mining: "gold",
  guild: "tools/build",
  masterStrength: "strength",
  steward: "gold",
  cellar: "food",
  gift: "gems",
  cartography: "tools/inspect",
  logging: "tools/forest",
  training: "tools/build",
  homesteads: "tools/road",
  grading: "tools/clear",
};

// The unlock notice describes what became available. It doesn't purchase a rank.
function studies(s: State) {
  const entries: Entry[] = [];
  for (const id of improvementIds) {
    const row = IMPROVEMENTS[id];
    if (
      row.level !== s.level ||
      id === "dailySkips" ||
      s.improvements[id] >= row.max
    )
      continue;
    const lock = researchLock(s, id);
    entries.push({
      key: studyIcons[id] ?? "tools/improve",
      name: row.name,
      texture: id === "lodging" ? "house" : undefined,
      detail: lock ? `${row.detail}. ${lock}.` : row.detail,
    });
  }
  if (
    s.level === GEM_STRENGTH_LEVEL &&
    !s.powerTrial &&
    s.gems.rank < GEM_STRENGTH_PRICES.length
  )
    entries.push({
      key: "gems",
      name: "Самоцветная кирка",
      detail: `+${GEM_STRENGTH_STEP} к силе клика. Доступна в казне.`,
    });
  return entries;
}

function buildings(s: State) {
  const short: Partial<Record<Buildable, string>> = {
    road: "Соединяет постройки. На одной клетке воды появится мост.",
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
      texture: id === "road" ? undefined : id,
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
        `<li><span class="art">${picture(r.key, r.texture)}</span><div><strong>${r.name}</strong><small>${r.detail}</small></div></li>`,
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
  if (level === GEM_LEVEL && !s.powerTrial)
    additions.push({
      key: "gems",
      name: "Подарок дня",
      detail: "Забирайте ежедневный подарок в казне.",
    });
  for (const [rank, forest] of Object.entries(FORESTS)) {
    if (rank === "1" || forest.unlock !== level) continue;
    additions.push({
      key: "forest",
      texture: `forest${rank}`,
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
