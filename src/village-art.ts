import { type Ctx, type Point, ellipse, line, poly } from "./drawing";
import { type Specialty } from "./world";
import {
  type Roof,
  arch,
  bellTower,
  chimney,
  cottage,
  flag,
  fruitTree,
  grain,
  lantern,
  logs,
  mill,
  pineTree,
  shifted,
  stall,
  turret,
  villageWell,
  wheel,
} from "./town-parts";

interface Design {
  name: string;
  detail: string;
  roof: Roof;
  side: Roof;
  soil: string;
  edge: string;
  // Centres of the great hall and the principal industry, in screen space.
  hall: number;
  works: number;
}
export const DESIGNS: Design[] = [
  {
    name: "Луговая усадьба",
    detail: "Тёплая черепица, розы и усадебная башня",
    roof: "clay",
    side: "green",
    soil: "#d7c18b",
    edge: "#83a551",
    hall: -16,
    works: 32,
  },
  {
    name: "Сосновая слобода",
    detail: "Высокие ели, лесной двор и тёмные кровли",
    roof: "green",
    side: "straw",
    soil: "#ab995e",
    edge: "#4f8052",
    hall: 16,
    works: -32,
  },
  {
    name: "Речной посад",
    detail: "Бирюзовые крыши, заводь и водяное колесо",
    roof: "copper",
    side: "blue",
    soil: "#d2ba84",
    edge: "#829c6e",
    hall: 16,
    works: -26,
  },
  {
    name: "Золотые нивы",
    detail: "Пшеничные снопы, амбары и ветряк",
    roof: "straw",
    side: "clay",
    soil: "#edca70",
    edge: "#c48a38",
    hall: -18,
    works: 27,
  },
  {
    name: "Каменная гряда",
    detail: "Сланец, тесаные башни и зубчатые стены",
    roof: "slate",
    side: "berry",
    soil: "#c6b6a1",
    edge: "#8b836f",
    hall: 19,
    works: -29,
  },
  {
    name: "Яблоневый край",
    detail: "Розовые кроны, ульи и яблоневые сады",
    roof: "berry",
    side: "straw",
    soil: "#b6c66d",
    edge: "#69904a",
    hall: -7,
    works: 38,
  },
  {
    name: "Купеческий двор",
    detail: "Полосатые навесы, лавки и гильдейский дом",
    roof: "berry",
    side: "copper",
    soil: "#e5bd89",
    edge: "#b98858",
    hall: 10,
    works: -39,
  },
  {
    name: "Звонкая долина",
    detail: "Каменная часовня и высокая колокольня",
    roof: "violet",
    side: "slate",
    soil: "#ccc4a6",
    edge: "#8e9571",
    hall: -22,
    works: 20,
  },
  {
    name: "Рудные холмы",
    detail: "Меха, горн, медная крыша и кузница",
    roof: "copper",
    side: "slate",
    soil: "#c08c5f",
    edge: "#916b4c",
    hall: 19,
    works: -25,
  },
  {
    name: "Княжий двор",
    detail: "Синие шпили, парадные ворота и знамёна",
    roof: "blue",
    side: "blue",
    soil: "#d5c9ab",
    edge: "#9b9973",
    hall: 0,
    works: 37,
  },
];
export const STAGES = [
  "Руины",
  "Первый дом",
  "Второй двор",
  "Ремесло",
  "Большой дом",
  "Знамя",
  "Новая улица",
  "Ворота",
  "Башня",
  "Расцвет",
] as const;

// A rank describes the skyline. A second, slower clock adds resource props
// without asking for 100 separate redrawn versions of every house.
export const RESOURCE_STAGES = [10, 20, 40, 60, 80, 100] as const;
export function villageStage(level: number) {
  return {
    rank: Math.min(9, Math.max(0, level)),
    milestones: RESOURCE_STAGES.filter((n) => level >= n).length,
  };
}

function paving(c: Ctx, d: Design, level: number) {
  const ruin = level === 0;
  const a = ruin ? "#514e59" : d.edge,
    b = ruin ? "#76686a" : d.soil;
  poly(
    c,
    [
      [0, -46],
      [92, 0],
      [0, 46],
      [-92, 0],
    ],
    a,
    "#5a5841",
  );
  poly(
    c,
    [
      [0, -42],
      [84, 0],
      [0, 42],
      [-84, 0],
    ],
    b,
    "#f4d99483",
  );
  if (!ruin)
    for (const sign of [-1, 1]) {
      line(
        c,
        [
          [-46, sign * 23],
          [46, -sign * 23],
        ],
        level >= 7 ? "#e0cba5" : "#e1c396",
        11,
      );
      line(
        c,
        [
          [-46, sign * 23],
          [46, -sign * 23],
        ],
        "#fce7bc4d",
        6,
      );
    }
  for (let i = 0; i < 120; i++) {
    const x = ((i * 41) % 167) - 83,
      y = ((i * 53) % 83) - 41;
    if (Math.abs(x) + Math.abs(y) * 2 > 81) continue;
    ellipse(
      c,
      x,
      y,
      1 + (i % 3) * 0.45,
      0.8,
      i % 2 ? "#5e3f2a40" : "#fff7ce56",
    );
  }
  if (d === DESIGNS[2]) {
    poly(
      c,
      [
        [-87, 0],
        [-66, -10],
        [-33, 3],
        [-12, 8],
        [9, 27],
        [0, 39],
        [-34, 21],
      ],
      ruin ? "#4d6876" : "#418893",
      "#546052",
    );
    for (let i = 0; i < 8; i++) {
      const x = -68 + i * 9,
        y = 1 + i * 3.65;
      line(
        c,
        [
          [x, y],
          [x + 5, y + 1],
        ],
        ruin ? "#8b9394" : "#97d8d0",
        1.3,
      );
    }
    for (let i = -3; i <= 3; i++)
      line(
        c,
        [
          [-38 + i * 2, 16 + i],
          [-17 + i * 2, 5 + i],
        ],
        i % 2 ? "#996039" : "#e5af62",
        2.5,
      );
  }
}

function hedge(c: Ctx, x: number, y: number, colour: string) {
  for (let i = 0; i < 6; i++) {
    const a = x + i * 3.4,
      b = y + i * 1.7;
    ellipse(c, a, b, 4, 2.1, "#495f37");
    ellipse(c, a - 1, b - 2, 3.8, 2, "#779a46");
    ellipse(c, a - 1.6, b - 3.1, 1.4, 1.4, i % 2 ? colour : "#fff6c1");
  }
}
function blossom(c: Ctx, x: number, y: number, k: number) {
  fruitTree(c, x, y, k, false);
  shifted(c, x, y, k, () => {
    for (const [a, b, r] of [
      [-5, -16, 6],
      [4, -17, 7],
      [0, -23, 7],
      [1, -12, 5],
    ]) {
      ellipse(c, a, b, r, r, "#dd7e80");
      ellipse(c, a - 1, b - 2, r - 0.8, r - 0.9, "#f4a8a0");
      ellipse(c, a - 2, b - 3, r * 0.6, r * 0.5, "#ffd1b6");
    }
  });
}
function keep(c: Ctx, x: number, y: number, k: number, banner?: string) {
  shifted(c, x, y, k, () => {
    ellipse(c, 3, -4, 23, 9, "#47352567");
    poly(
      c,
      [
        [-18, -9],
        [0, 0],
        [18, -9],
        [18, -59],
        [0, -50],
        [-18, -59],
      ],
      "#e1d3bb",
      "#675d58",
    );
    poly(
      c,
      [
        [0, 0],
        [18, -9],
        [18, -59],
        [0, -50],
      ],
      "#a99987",
    );
    for (let i = 0; i < 7; i++) {
      const y = -4 - i * 7;
      line(
        c,
        [
          [-18, y - 9],
          [0, y],
          [18, y - 9],
        ],
        "#876b5b73",
        1.1,
      );
      for (const a of [-13, -5, 4, 12]) {
        const u = a + (i % 2) * 3;
        line(
          c,
          [
            [u, y - Math.abs(u) / 2],
            [u, y - Math.abs(u) / 2 - 5],
          ],
          "#937d6e66",
          0.9,
        );
      }
    }
    for (const a of [-10, 9])
      for (const h of [20, 37])
        line(
          c,
          [
            [a, -h],
            [a, -h - 9],
          ],
          "#524a45",
          3.9,
        );
    poly(
      c,
      [
        [-21, -60],
        [0, -70],
        [21, -60],
        [0, -50],
      ],
      "#7b7264",
      "#4f413d",
    );
    for (const sign of [-1, 1])
      for (let i = 0; i < 4; i++) {
        const u = i * 6 * sign;
        line(
          c,
          [
            [u, -50 - i * 3],
            [u, -57 - i * 3],
          ],
          sign === 1 ? "#c3ab8d" : "#fff5d5",
          5,
        );
      }
    if (banner) flag(c, 0, -61, banner, 1.16);
  });
}

function ruinedYard(c: Ctx, index: number, d: Design) {
  // Remnants sit on the same foundations as the later houses.
  const x = d.hall;
  for (const [a, b, k] of [
    [x, -9, 1],
    [d.works, 5, 0.65],
    [-Math.sign(d.works) * 42, 9, 0.6],
  ]) {
    shifted(c, a, b, k, () => {
      ellipse(c, 0, -3, 26, 10, "#362b367a");
      poly(
        c,
        [
          [-20, -9],
          [-20, -28],
          [-12, -31],
          [-9, -20],
          [-4, -23],
          [0, -16],
          [7, -20],
          [10, -28],
          [19, -33],
          [19, -9],
          [0, 0],
        ],
        "#b79470",
        "#614846",
      );
      poly(
        c,
        [
          [0, 0],
          [0, -16],
          [7, -20],
          [10, -28],
          [19, -33],
          [19, -9],
        ],
        "#76605c",
      );
      line(
        c,
        [
          [-17, -25],
          [-20, -39],
        ],
        "#58403a",
        3.4,
      );
      poly(
        c,
        [
          [-12, -6],
          [-12, -16],
          [-6, -13],
          [-6, -3],
        ],
        "#422f39",
      );
      line(
        c,
        [
          [-18, -29],
          [1, -17],
        ],
        "#dfb47d",
        1.9,
      );
      line(
        c,
        [
          [9, -25],
          [17, -32],
        ],
        "#d2a779",
        1.7,
      );
      for (let i = 0; i < 6; i++) {
        const n = -18 + i * 6;
        ellipse(
          c,
          n,
          5 - Math.abs(n) / 3,
          3 + (i % 2),
          1.9,
          i % 2 ? "#b48c68" : "#604c4c",
        );
      }
    });
  }
  const pos = d.works;
  if (index === 3 || index === 2) wheel(c, pos, -14, 0.6);
  if (index === 1 || index === 5)
    for (const a of [-54, 52]) {
      line(
        c,
        [
          [a, 0],
          [a - 4, -28],
          [a + 2, -40],
        ],
        "#4c3633",
        4,
      );
      line(
        c,
        [
          [a - 4, -28],
          [a - 13, -34],
        ],
        "#674b3c",
        2.5,
      );
    }
  if (index === 4 || index === 7 || index === 8 || index === 9)
    chimney(c, pos, -8, index === 8 ? 1.13 : 0.76, false);
  const roof: Record<Roof, string> = {
    clay: "#9e5442",
    green: "#466552",
    straw: "#a57c47",
    blue: "#495772",
    berry: "#8e484b",
    violet: "#726182",
    slate: "#5d5e66",
    copper: "#437367",
  };
  poly(
    c,
    [
      [x - 24, -13],
      [x - 11, -38],
      [x + 3, -35],
      [x + 7, -18],
      [x - 4, -21],
      [x - 10, -9],
    ],
    roof[d.roof],
    "#4f3a38",
  );
  line(
    c,
    [
      [x - 23, -13],
      [x - 11, -38],
      [x + 4, -34],
    ],
    "#c69664",
    2,
  );
  if (index === 6) stall(c, -22, 19, 0.78, "#955045");
  for (let i = 0; i < 11; i++) {
    const a = -55 + i * 10,
      b = 32 - Math.abs(a) * 0.5;
    line(
      c,
      [
        [a, b],
        [a + 6, b + 3],
      ],
      i % 3 ? "#654742" : "#c89e69",
      2,
    );
  }
}

function yardWall(c: Ctx, level: number, stone: boolean, side: number) {
  const pt = (d: number, h: number): Point => [d * side, 42 - d / 2 - h];
  for (const [a, b] of [
    [4, 15],
    [34, 65],
  ]) {
    if (level < 2) continue;
    if (stone) {
      poly(
        c,
        [pt(a, 0), pt(b, 0), pt(b, 10), pt(a, 10)],
        side === 1 ? "#b8a183" : "#ecd4a7",
        "#927555",
      );
      line(c, [pt(a, 6), pt(b, 6)], "#9a8265", 1);
      for (let d = a; d < b; d += 5.5)
        line(
          c,
          [pt(d, 10), pt(d, 13)],
          side === 1 ? "#dac4a5" : "#ffe6c0",
          4.3,
        );
    } else {
      line(c, [pt(a, 3), pt(b, 3)], "#a96532", 2);
      line(c, [pt(a, 6), pt(b, 6)], "#f4c783", 1.5);
      for (let d = a; d <= b; d += 5)
        line(c, [pt(d, 0), pt(d, 8)], "#895334", 2);
    }
  }
}

function feature(c: Ctx, index: number, d: Design, r: number, colour: string) {
  const x = d.works;
  const scale = 0.59 + 0.05 * r;
  const flagAt = r >= 8 ? colour : undefined;
  switch (index) {
    case 0:
      if (r >= 8) turret(c, x, 1, scale * 0.91, "clay", flagAt);
      else if (r >= 3) cottage(c, x, 1, scale * 0.87, "green", r >= 6);
      else fruitTree(c, x, 0, 1.25);
      if (r >= 5) hedge(c, 21, 6, "#d44948");
      break;
    case 1:
      pineTree(c, x - 23, -7, 1.31);
      pineTree(c, x - 6, -10, 1.77);
      if (r >= 3) cottage(c, x, 2, scale * 0.9, "straw", r >= 7);
      logs(c, x + 3, 10, 0.85);
      break;
    case 2:
      if (r >= 3) cottage(c, x, -3, scale, "copper", r >= 6);
      wheel(c, x - 9, -5, scale * 0.97);
      if (r >= 5)
        for (let i = 0; i < 4; i++)
          line(
            c,
            [
              [-68 + i * 4, -3 + i * 2],
              [-68 + i * 4, -10 + i * 2],
            ],
            "#7e4f30",
            2.5,
          );
      break;
    case 3:
      if (r >= 3) mill(c, x, 0, scale);
      else grain(c, x, 0, 1.26);
      grain(c, x + 16, 6, 0.63);
      break;
    case 4:
      if (r >= 3) keep(c, x, 0, scale, flagAt);
      for (let i = 0; i < 4; i++) {
        const a = x - 13 + i * 5,
          y = 6 - i * 2;
        poly(
          c,
          [
            [a - 7, y],
            [a - 4, y - 8 - i],
            [a + 3, y - 9],
            [a + 7, y - 3],
            [a, y + 1],
          ],
          i % 2 ? "#9a967f" : "#b3aea2",
          "#747064",
        );
      }
      break;
    case 5:
      blossom(c, x + 8, -10, 1.4);
      if (r >= 3) blossom(c, x - 9, 1, 1.63);
      for (let i = 0; i < 3; i++) {
        const a = x + 4 - i * 5,
          y = 4 + i * 3;
        ellipse(c, a, y, 4.2, 2.1, "#905231");
        for (let j = 1; j <= 4; j++)
          ellipse(
            c,
            a,
            y - j * 2,
            4.7 - j * 0.6,
            2.2,
            j % 2 ? "#dfa446" : "#ffdc75",
          );
        ellipse(c, a, y - 3, 1, 1, "#835622");
      }
      break;
    case 6:
      if (r >= 3) cottage(c, x + 5, -6, scale * 0.88, "copper", r >= 5);
      stall(c, x + 3, 8, 1.02, "#bb3843");
      if (r >= 5) stall(c, -8, 17, 0.83, "#287564");
      break;
    case 7:
      if (r >= 3) bellTower(c, x, -2, scale);
      else fruitTree(c, x, 0, 1.25, false);
      if (r >= 6) cottage(c, x + 20, 7, 0.6, "violet");
      break;
    case 8:
      if (r >= 3) chimney(c, x - 2, -12, scale * 1.1);
      if (r >= 5) chimney(c, x - 15, -7, scale * 0.83);
      cottage(c, x, 5, scale * 0.85, "slate");
      poly(
        c,
        [
          [x - 11, 1],
          [x - 11, -9],
          [x - 5, -6],
          [x - 5, 4],
        ],
        "#ff9a38",
        "#503125",
      );
      ellipse(c, x - 8, -2, 1.8, 3.8, "#ffdf67");
      wheel(c, x - 17, 1, 0.43);
      break;
    case 9:
      if (r >= 3) turret(c, x, 4, scale, "blue", flagAt);
      else villageWell(c, x, -3, 0.82);
      break;
  }
}
function resourceYard(c: Ctx, role: Specialty, count: number, colour: string) {
  const cargo =
    role === "wood"
      ? logs
      : role === "food"
        ? grain
        : (c: Ctx, x: number, y: number, k: number) =>
            stall(c, x, y, k, "#ca6e28");
  cargo(c, 15, 28, 0.62);
  if (count >= 1) cargo(c, -20, 24, 0.82);
  if (count >= 2) flag(c, 61, 1, colour, 1.3);
  if (count >= 3) arch(c, 28, 21, 0.78, true);
  if (count >= 4) lantern(c, -45, 10, 0.87);
  if (count >= 5) turret(c, -56, 2, 0.75, "green", colour);
  if (count >= 6) turret(c, 55, 2, 0.86, "blue", colour);
}

export function villageArt(
  c: Ctx,
  index: number,
  level: number,
  colour: string,
  role?: Specialty,
) {
  const d = DESIGNS[index],
    { rank: r, milestones } = villageStage(level);
  const x = d.hall;
  const side = Math.sign(d.works);
  const stone = index === 4 || index === 9 || r >= 8;
  paving(c, d, r);
  if (!r) return ruinedYard(c, index, d);
  if (index === 3) {
    for (let i = 0; i < 4; i++) grain(c, -38 + i * 9, -13 - i * 3, 0.68);
  }
  if (index === 5) {
    blossom(c, -48, -8, 1.22);
    blossom(c, -2, -21, 1.31);
  }
  if (index === 1 || index === 7)
    for (let i = 0; i < 3; i++)
      pineTree(c, side * (49 + i * 8), -12 + i * 4, 0.95 + i * 0.12);
  if (r >= 5) {
    const k = r === 9 ? 1.09 : r === 8 ? 0.98 : 0.78;
    if (index === 4) keep(c, -5, -22, k, colour);
    else if (index === 5) bellTower(c, -10, -15, k);
    else if (index === 1) pineTree(c, 1, -17, k * 2.32);
    else if (index === 3) mill(c, -4, -27, k * 1.17);
    else if (index === 8) chimney(c, 7, -24, k * 1.2);
    else
      turret(
        c,
        index === 9 ? -5 : 2,
        -18,
        k,
        d.roof,
        r === 9 ? undefined : colour,
      );
  }
  if (r >= 8) {
    if (index === 1) keep(c, 27, -10, 0.97, colour);
    else if (index === 8) turret(c, 35, -8, 0.89, "copper", colour);
    else if (index === 3) mill(c, -41, -11, 0.86);
    else if (index === 7) bellTower(c, -34, -10, 0.92);
    else if (index === 4) keep(c, 42, -7, 0.93, colour);
    else if (index === 6) cottage(c, 37, -10, 0.78, "berry", true);
    else turret(c, -side * 43, -6, 0.94, d.side, colour);
  }
  // Alternate which side is in front to give the ten silhouettes distinct profiles.
  const greatHall = () =>
    cottage(
      c,
      x,
      -4,
      r < 4 ? 0.76 + 0.045 * r : r < 7 ? 0.94 : 1.04,
      d.roof,
      r >= 4,
    );
  if (side === 1) greatHall();
  feature(c, index, d, r, colour);
  if (side === -1) greatHall();
  const garden =
    index === 5 ? blossom : index === 1 || index === 7 ? pineTree : fruitTree;
  if (r >= 2)
    cottage(
      c,
      -side * (Math.abs(x) > 14 ? 48 : 41),
      6,
      0.57 + r * 0.022,
      d.side,
      r >= 7,
    );
  else garden(c, -side * 44, 1, 1.19);
  if (r === 1 || r === 2) {
    if (index === 6) stall(c, 21, 16, 0.7, "#40806b");
    else if (index === 7) bellTower(c, -3, 7, 0.48);
    else if (index === 9) turret(c, -34, 3, 0.52, "blue");
    else villageWell(c, -side * 13, 18, 0.74);
  }
  if (r >= 3 && r < 7) {
    if (index === 6) stall(c, 30, 12, 0.73, "#c58a39");
    else villageWell(c, 10, 19, 0.78);
  }
  if (r >= 5) flag(c, x - 8, -52, colour, 0.86);
  if (r >= 6)
    cottage(
      c,
      index === 6 ? 17 : -side * 19,
      20,
      r === 9 ? 0.82 : 0.61,
      d.roof,
      r === 9,
    );
  if (r >= 7 && index !== 6)
    stall(c, side * 33, 16, 0.65, index === 5 ? "#b84664" : colour);
  if (r >= 9) {
    const from: Point = [-54, -37],
      to: Point = [49, -36];
    line(c, [from, [-21, -30], [20, -30], to], "#805439", 1);
    for (let i = -4; i <= 4; i++) {
      const a = i * 11,
        h = -30 - Math.max(0, Math.abs(a) - 20) * 0.2;
      poly(
        c,
        [
          [a - 3, h],
          [a + 3, h],
          [a + 0.3, h + 7],
        ],
        i % 2 ? "#fff1c6" : colour,
        "#855934",
      );
    }
    for (const a of [-54, 49]) {
      line(
        c,
        [
          [a, 1],
          [a, -37],
        ],
        "#654228",
        1.3,
      );
      flag(c, a, -33, colour, 0.68);
    }
  }
  for (const sign of [-1, 1]) {
    if (index === 2 && sign === -1) continue;
    if (r >= 7 && stone) keep(c, sign * 63, 3, 0.36);
    else garden(c, sign * 64, 2, index === 5 ? 0.78 : 0.8);
    yardWall(c, r, r >= 7 && stone, sign);
    if (r >= 6 && r < 8) lantern(c, sign * 45, 15, 0.52);
  }
  if (r >= 7) arch(c, 0, 35, 0.76, stone);
  if (index === 0 || index === 5)
    hedge(c, -58, 11, index === 5 ? "#e889a3" : "#f2ca52");
  if (role || milestones) resourceYard(c, role ?? "gold", milestones, colour);
}
