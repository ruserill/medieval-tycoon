// Buildings 53 and 54. Keep the council's description and the actual bill in sync.
export const RIFT_FILL_COST = {
  smallRift: { gold: 200000, clay: 25, wood: 0, food: 0 },
  largeRift: { gold: 1200000, clay: 150, wood: 0, food: 0 },
} as const;
const fillPrice = ({ gold, clay }: { gold: number; clay: number }) =>
  `${gold.toLocaleString("ru-RU", { notation: "compact" })} золота и ${clay} глины`;

// Verified ordinary research menu, chapter_2_upgrade_ranks.csv (42454ae).
// Gold and gem columns refer to the same rank. No random sale prices.
export const CHAPTER_STUDIES = {
  stoneStorage: {
    ref: 39, name: "Каменные закрома",
    detail: "Каждая работающая каменоломня хранит на 400 камня больше, каждая крановая башня на 5 000 больше за уровень",
    level: 12, max: 5, requiredRanks: 3, prerequisite: null,
    goldFrom: 12, gold: [50000, 75000, 113000, 169000, 253000], gems: [],
  },
  stoneTools: {
    ref: 22, name: "Стальные клинья",
    detail: "+1 камня за 9 секунд с каждой каменоломни до усиления башней",
    level: 13, max: 5, requiredRanks: 10, prerequisite: null,
    goldFrom: 13, gold: [80000, 240000, 720000, 2200000, 6500000], gems: [],
  },
  spoilGold: {
    ref: 32, name: "Корм для скота",
    detail: "До 1 золота за каждые 5 единиц испорченной еды, не больше 15% дохода",
    level: 13, max: 1, requiredRanks: 25, prerequisite: null,
    goldFrom: null, gold: [], gems: [1900],
  },
  ultraClicks: {
    ref: 20, name: "Удар мастера",
    detail: "Супернажатия дают ×10 вместо ×5 при разведке и сборе золота в поселениях",
    level: 14, max: 1, requiredRanks: 10, prerequisite: null,
    goldFrom: null, gold: [], gems: [2500],
  },
  timberStorage: {
    ref: 24, name: "Складные стеллажи",
    detail: "+250 мест на каждом складе древесины за уровень",
    level: 14, max: 10, requiredRanks: 10, prerequisite: null,
    goldFrom: 24, gold: [1000000, 1100000, 1200000, 1300000, 1500000, 1600000, 1800000, 1900000, 2100000, 2400000], gems: [100, 120, 140, 170, 200, 200, 200, 200, 200, 200],
  },
  autoTap: {
    ref: 48, name: "Быстрая рука",
    detail: "При удержании нажатия повторяются в 4 раза быстрее",
    level: 14, max: 1, requiredRanks: 25, prerequisite: null,
    goldFrom: null, gold: [], gems: [2500],
  },
  fishingNets: {
    ref: 26, name: "Улучшенные сети",
    detail: "Лодки ловят рыбу в квадрате 5×5 вместо 3×3",
    level: 15, max: 1, requiredRanks: 15, prerequisite: null,
    goldFrom: 50, gold: [65000000], gems: [800],
  },
  chestLimit: {
    ref: 7, name: "Чутьё кладоискателя",
    detail: "+1 к пределу неоткрытых сундуков за уровень",
    level: 16, max: 4, requiredRanks: 20, prerequisite: null,
    goldFrom: 16, gold: [50000, 250000, 1300000, 6300000], gems: [],
  },
  shipSlots: {
    ref: 29, name: "Второй причал",
    detail: "+1 место для лодки на каждой подключённой малой верфи",
    level: 16, max: 1, requiredRanks: 15, prerequisite: null,
    goldFrom: 26, gold: [45000000], gems: [850],
  },
  uniformTax: {
    ref: 42, name: "Единая подать",
    detail: "Деревни приносят за нажатие столько же золота, сколько замок",
    level: 16, max: 1, requiredRanks: 3, prerequisite: null,
    goldFrom: null, gold: [], gems: [4500],
  },
  chestGold: {
    ref: 35, name: "Тайное дно",
    detail: "+10% золота из сундуков",
    level: 17, max: 1, requiredRanks: 25, prerequisite: null,
    goldFrom: null, gold: [], gems: [150],
  },
  townSupplies: {
    ref: 47, name: "Смета мастера",
    detail: "На повышение уровня столицы и деревень расходуется на 15% меньше каждого ресурса",
    level: 17, max: 1, requiredRanks: 25, prerequisite: null,
    goldFrom: 60, gold: [700000000], gems: [1300],
  },
  adGems: {
    ref: 136, name: "Щедрый купец",
    detail: "+5 гемов за просмотр рекламы на гемы у купца",
    level: 17, max: 1, requiredRanks: 3, prerequisite: null,
    goldFrom: 17, gold: [13000000], gems: [],
  },
  doubleStrength: {
    ref: 19, name: "Двойная смена",
    detail: "Удваивает общую силу нажатия при разведке",
    level: 18, max: 1, requiredRanks: 8, prerequisite: null,
    goldFrom: null, gold: [], gems: [2000],
  },
  riftFill: {
    ref: 34, name: "Засыпка разломов",
    detail: `Малый разлом · ${fillPrice(RIFT_FILL_COST.smallRift)}. Большой · ${fillPrice(RIFT_FILL_COST.largeRift)}`,
    level: 18, max: 1, requiredRanks: 25, prerequisite: null,
    goldFrom: 38, gold: [55000000], gems: [1200],
  },
  offlineHours: {
    ref: 30, name: "Ночная стража",
    detail: "+1 час дохода за время отсутствия за уровень",
    level: 19, max: 2, requiredRanks: 15, prerequisite: null,
    goldFrom: null, gold: [], gems: [2200, 2640],
  },
  fieldYield: {
    ref: 45, name: "Севооборот",
    detail: "+1 еды с каждого пшеничного поля до удвоения острыми серпами",
    level: 19, max: 1, requiredRanks: 3, prerequisite: null,
    goldFrom: 19, gold: [300000], gems: [],
  },
  premiumStrength: {
    ref: 61, name: "Алмазные свёрла",
    detail: "+10 к силе нажатия при разведке за уровень",
    level: 19, max: 3, requiredRanks: 1, prerequisite: null,
    goldFrom: null, gold: [], gems: [600, 720, 860],
  },
  expertStrength: {
    ref: 43, name: "Мастера разведки",
    detail: "+3 к силе нажатия при разведке за уровень",
    level: 20, max: 10, requiredRanks: 3, prerequisite: "masterStrength",
    goldFrom: 28, gold: [2200000, 3500000, 5600000, 9000000, 14000000, 23000000, 37000000, 59000000, 94000000, 150000000], gems: [300, 320, 330, 350, 370, 380, 400, 420, 440, 470],
  },
  founding: {
    ref: 21, name: "Вольная грамота",
    detail: "Новые деревни начинают с 5-го уровня. Уже открытые деревни ниже 5-го уровня сразу вырастут до него",
    level: 22, max: 1, requiredRanks: 10, prerequisite: null,
    goldFrom: 42, gold: [200000000], gems: [750],
  },
  gardening: {
    ref: 59, name: "Садовники",
    detail: "Перед посадкой леса работники сами расчищают подходящие участки за обычную плату",
    level: 23, max: 1, requiredRanks: 3, prerequisite: null,
    goldFrom: 23, gold: [120000000], gems: [350],
  },
} as const;
export type ChapterStudy = keyof typeof CHAPTER_STUDIES;
