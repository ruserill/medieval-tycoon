import { type Ctx, type Point, ellipse, line, poly } from "./drawing";
import { type Specialty } from "./world";
import {
  cottage,
  fruitTree,
  grain,
  lantern,
  logs,
  mill,
  shifted,
  stall,
  villageWell,
  wheel,
} from "./town-parts";

export const PLANS = [
  "Живой двор",
  "Деревня соседей",
  "Деревня мастеров",
] as const;
export type Plan = (typeof PLANS)[number];
export const ROLE_LABELS = {
  food: "Хлебопашцы",
  wood: "Лесники",
  gold: "Торговцы",
} as const;
const progress = [
  "Заброшенный двор",
  "Соломенный дом",
  "Свежая кровля и ставни",
  "Крыльцо и тропинка",
  "Изгородь и калитка",
  "Огород",
  "Свинья в загоне",
  "Колодец с ведром",
  "Навес для припасов",
  "Деревянный амбар",
  "Запасы у амбара",
  "Жилая пристройка",
  "Второй дом",
  "Деревенская улица",
  "Тележка",
  "Рабочий двор",
  "Каменный цоколь",
  "Черепичная крыша",
  "Указатель и фонарь",
  "Площадь у колодца",
  "Дело всей деревни",
];
export function stageLabel(level: number, plan: Plan, role: Specialty) {
  if (plan === PLANS[1]) {
    if (level === 6) return "Второй дом";
    if (level === 8) return "Бельё между домами";
    if (level === 9) return "Жилой чердак";
    if (level === 15) return "Общая лавка";
    if (level === 12) return "Третий дом";
    if (level === 20) return "Площадь для соседей";
  }
  if (plan === PLANS[2]) {
    if (level === 5) return "Первые инструменты";
    if (level === 10) return "Навес мастеров";
    if (level === 15) return "Мастерская";
    if (level === 20) return "Торговые тележки";
  }
  if (level === 10)
    return {
      food: "Снопы у крыльца",
      wood: "Штабель дров",
      gold: "Тюки товаров",
    }[role];
  if (level === 20)
    return {
      food: "Ветряная мельница",
      wood: "Лесной двор",
      gold: "Торговая лавка",
    }[role];
  return progress[level];
}

const beam = "#78472c",
  dark = "#56371f",
  shade = "#61432351";
function pig(c: Ctx, x: number, y: number, k = 1) {
  shifted(c, x, y, k, () => {
    ellipse(c, 2, 0, 10, 3.8, shade);
    for (const i of [-5, -1, 4, 8])
      line(
        c,
        [
          [i, -6],
          [i - 0.5, -1],
        ],
        "#a75b48",
        2.4,
      );
    line(
      c,
      [
        [7, -8],
        [11, -11],
        [13, -9],
        [11, -8],
      ],
      "#b86c51",
      1.4,
    );
    ellipse(c, 2, -7, 8.5, 5.6, "#ad614f");
    ellipse(c, 1.8, -7.8, 8.1, 5.1, "#e68c79");
    ellipse(c, 2, -10, 5.9, 2.4, "#ffb49a");
    ellipse(c, -5.5, -7.3, 5.8, 5.2, "#f8a18e");
    for (const i of [-10, -4])
      poly(
        c,
        [
          [i, -9],
          [i - 2, -14],
          [i + 3, -11],
        ],
        "#df836f",
        "#955141",
      );
    ellipse(c, -8, -8, 1, 1, dark);
    ellipse(c, -10, -5.6, 3.5, 2.4, "#f37f7d");
    for (const i of [-11.6, -9.6]) ellipse(c, i, -5.4, 0.55, 0.88, "#9c4741");
  });
}

function fence(c: Ctx, from: Point, to: Point, gate = false) {
  const n = Math.max(2, Math.round(Math.abs(to[0] - from[0]) / 6.4));
  const pt = (i: number, h: number): Point => [
    from[0] + ((to[0] - from[0]) * i) / n,
    from[1] + ((to[1] - from[1]) * i) / n - h,
  ];
  for (const h of [3, 6]) {
    line(c, [pt(0, h), pt(n, h)], "#7e5030", 2.3);
    line(c, [pt(0, h + 0.5), pt(n, h + 0.5)], "#d29a56", 1);
  }
  for (let i = 0; i <= n; i++) {
    line(c, [pt(i, 1), pt(i, 9)], beam, 2.4);
    line(c, [pt(i, 7), pt(i, 9)], "#edbd78", 1.8);
  }
  if (gate) line(c, [pt(0, 2), pt(n, 8)], beam, 1.7);
}

function abandonedYard(c: Ctx) {
  // Fallen roof and broken fence still follow the footprint of the first home.
  for (const a of [-54, 52]) {
    line(
      c,
      [
        [a, 3],
        [a + 3, -15],
        [a - 2, -30],
      ],
      "#4c3633",
      4,
    );
    line(
      c,
      [
        [a + 3, -14],
        [a + 13, -25],
        [a + 14, -31],
      ],
      "#644435",
      2.5,
    );
    line(
      c,
      [
        [a + 1, -19],
        [a - 10, -24],
        [a - 11, -29],
      ],
      "#503736",
      1.9,
    );
    for (const i of [-8, -1, 7])
      ellipse(c, a + i, -25 + i / 3, 1.8, 2, "#b87842");
  }
  ellipse(c, 4, -13, 36, 13, "#342c3660");
  shifted(c, -4, -9, 0.96, () => {
    poly(
      c,
      [
        [-25, -12],
        [-25, -35],
        [-13, -49],
        [-4, -33],
        [0, -26],
        [0, 0],
      ],
      "#d4aa7b",
      "#57372d",
    );
    poly(
      c,
      [
        [0, 0],
        [0, -26],
        [8, -35],
        [11, -19],
        [17, -24],
        [25, -23],
        [25, -12],
      ],
      "#95745e",
      "#56372a",
    );
    line(
      c,
      [
        [-25, -12],
        [0, 0],
        [25, -12],
      ],
      "#58372b",
      3,
    );
    for (const x of [-24, 0, 24])
      line(
        c,
        [
          [x, -Math.abs(x) / 2],
          [x, -Math.abs(x) / 2 - 19],
        ],
        "#614233",
        2,
      );
    poly(
      c,
      [
        [-18, -9],
        [-18, -25],
        [-9, -20],
        [-9, -4],
      ],
      "#40343b",
      beam,
    );
    line(
      c,
      [
        [-19, -19],
        [-7, -9],
      ],
      "#a36b40",
      3.4,
    );
    poly(
      c,
      [
        [4, -10],
        [4, -17],
        [9, -19],
        [9, -12],
      ],
      "#433336",
    );
    poly(
      c,
      [
        [14, -18],
        [14, -39],
        [19, -42],
        [22, -40],
        [21, -21],
      ],
      "#9c6450",
      "#533a36",
    );
    line(
      c,
      [
        [13, -39],
        [18, -37],
        [22, -40],
      ],
      "#dab079",
      2,
    );
    poly(
      c,
      [
        [-13, -51],
        [7, -61],
        [12, -53],
        [5, -49],
        [9, -41],
        [4, -43],
        [7, -33],
        [2, -22],
        [-7, -35],
      ],
      "#bd7736",
      "#66372a",
    );
    for (let i = 0; i < 5; i++) {
      const a = i * 3;
      line(
        c,
        [
          [-12 + a, -50 - a / 2],
          [-1 + a * 0.27, -25 - a],
        ],
        i % 2 ? "#efb550" : "#a05a2a",
        1.8,
      );
    }
    line(
      c,
      [
        [-28, -34],
        [-13, -51],
        [6, -61],
      ],
      "#dba464",
      3,
    );
    line(
      c,
      [
        [-12, -50],
        [1, -23],
      ],
      "#683c29",
      3,
    );
    line(
      c,
      [
        [16, -33],
        [31, -14],
      ],
      "#553328",
      3,
    );
    line(
      c,
      [
        [16, -34],
        [30, -16],
      ],
      "#bf7d43",
      1.5,
    );
    ellipse(c, -13, -34, 3, 4, "#543528");
  });
  for (const [x, y] of [
    [-54, 9],
    [-44, 14],
    [34, 20],
    [52, 10],
  ]) {
    line(
      c,
      [
        [x, y],
        [x + 2, y - 9],
      ],
      "#402b28",
      3.5,
    );
    line(
      c,
      [
        [x - 3, y - 3],
        [x + 8, y - 7],
      ],
      "#ab7646",
      2,
    );
  }
  for (let i = 0; i < 17; i++) {
    const x = -43 + i * 5,
      y = 17 - Math.abs(x) * 0.39 + (i % 3) * 3;
    poly(
      c,
      [
        [x - 3, y],
        [x, y - 4],
        [x + 5, y - 2],
        [x + 3, y + 1],
      ],
      ["#514553", "#ca925e", "#897d7b"][i % 3],
      "#483338",
    );
  }
}

function thatchedHouse(c: Ctx, level: number) {
  const fresh = level >= 2;
  const tile = level >= 17;
  const plaster = fresh ? "#fae0aa" : "#c89b68";
  ellipse(c, 6, -6, 32, 12, shade);
  poly(
    c,
    [
      [-24, -12],
      [-24, -33],
      [-12, -50],
      [0, -21],
      [27, -34],
      [27, -13],
      [0, 0],
    ],
    plaster,
    beam,
  );
  poly(
    c,
    [
      [0, 0],
      [27, -13],
      [27, -38],
      [0, -24],
    ],
    fresh ? "#d4ad76" : "#946443",
    beam,
  );
  if (!fresh)
    for (let i = 0; i < 5; i++)
      line(
        c,
        [
          [-24, -13 - 4 * i],
          [0, -1 - 4 * i],
          [27, -14 - 4 * i],
        ],
        "#875332",
        1.4,
      );
  for (const a of [-23, 0, 26])
    line(
      c,
      [
        [a, -Math.abs(a) / 2],
        [a, -25 - Math.abs(a) / 2],
      ],
      beam,
      2.3,
    );
  line(
    c,
    [
      [-23, -12],
      [0, -0.5],
      [26, -13],
    ],
    level >= 16 ? "#928b75" : beam,
    level >= 16 ? 5 : 2.6,
  );
  if (level >= 16)
    for (let i = -22; i < 25; i += 7)
      line(
        c,
        [
          [i, -Math.abs(i) * 0.5],
          [i + 4, -Math.abs(i + 4) * 0.5],
        ],
        "#cfccb2",
        3,
      );
  line(
    c,
    [
      [-23, -32],
      [0, -20],
      [26, -33],
    ],
    beam,
    2.6,
  );
  poly(
    c,
    [
      [-17, -9],
      [-17, -24],
      [-8, -19.5],
      [-8, -4],
    ],
    "#805132",
    dark,
  );
  for (let i = 0; i < 3; i++)
    line(
      c,
      [
        [-16 + i * 3, -9.5 + i * 1.5],
        [-16 + i * 3, -22 + i * 1.5],
      ],
      "#c38342",
      1.1,
    );
  ellipse(c, -10, -12, 1, 1, "#ffd26b");
  for (const a of fresh ? [5, 17] : [10]) {
    const y = -7 - a / 2;
    poly(
      c,
      [
        [a, y],
        [a + 6, y - 3],
        [a + 6, y - 12],
        [a, y - 9],
      ],
      fresh ? "#f5bc57" : "#463622",
      dark,
    );
    if (fresh) {
      line(
        c,
        [
          [a + 3, y - 2],
          [a + 3, y - 10],
        ],
        beam,
        1.2,
      );
      line(
        c,
        [
          [a, y - 5],
          [a + 6, y - 8],
        ],
        beam,
        1.1,
      );
      for (const z of [-1.4, 7.4])
        line(
          c,
          [
            [a + z, y - z * 0.5],
            [a + z, y - z * 0.5 - 8],
          ],
          "#3e7967",
          2.4,
        );
    }
  }
  line(
    c,
    [
      [-12, -44],
      [-12, -28],
    ],
    beam,
    2.1,
  );
  ellipse(c, -12, -35, 2.7, 3.6, dark);
  poly(
    c,
    [
      [-29, -31],
      [-13, -56],
      [17, -71],
      [33, -36],
      [1, -19],
      [-5, -20],
    ],
    "#965823",
    dark,
  );
  poly(
    c,
    [
      [-28, -32],
      [-13, -56],
      [2, -21],
      [-2, -21],
      [-12, -47],
      [-23, -30],
    ],
    "#ffcc66",
    beam,
  );
  const top = tile ? "#d87440" : fresh ? "#f0b345" : "#b7803c";
  poly(
    c,
    [
      [-12, -56],
      [17, -71],
      [32, -38],
      [2, -22],
    ],
    top,
  );
  for (let i = 0; i < 31; i++) {
    const h = i * 0.5,
      k = i % 5;
    line(
      c,
      [
        [-12 + i, -55 - h],
        [2 + i, -23 - h + Math.sin(k)],
      ],
      tile ? (i % 3 ? "#b04431" : "#e0925c") : i % 3 ? "#fcd26f" : "#b47928",
      i % 2 ? 0.75 : 1.2,
    );
    if (!tile)
      line(
        c,
        [
          [1 + i, -24 - h],
          [2 + i, -21 - h - (i % 2)],
        ],
        "#cf8335",
        1.3,
      );
  }
  for (let i = 1; i <= (tile ? 5 : 2); i++) {
    const f = i / (tile ? 6 : 3),
      u = -12 + f * 14,
      v = -54 + f * 31;
    line(
      c,
      [
        [u, v],
        [u + 29, v - 14.5],
      ],
      tile ? "#8b3723" : "#ba7835",
      tile ? 1.2 : 1.7,
    );
    line(
      c,
      [
        [u, v - 0.9],
        [u + 29, v - 15.4],
      ],
      tile ? "#f7ac6e" : "#ffe68b",
      0.85,
    );
  }
  line(
    c,
    [
      [-27, -32],
      [-13, -56],
      [17, -71],
    ],
    "#854f27",
    3.3,
  );
  line(
    c,
    [
      [-27, -33],
      [-13, -57],
      [17, -72],
    ],
    "#ffda89",
    2.3,
  );
  if (fresh) {
    poly(
      c,
      [
        [12, -56],
        [12, -73],
        [18, -76],
        [22, -74],
        [22, -60],
        [18, -54],
      ],
      "#bd8055",
      beam,
    );
    line(
      c,
      [
        [12, -73],
        [17, -70],
        [22, -73],
      ],
      "#fce5b5",
      2.5,
    );
  }
  if (level >= 3) {
    poly(
      c,
      [
        [-27, -8],
        [-18, -14],
        [-5, -7],
        [-13, -1],
      ],
      "#cd8f50",
      beam,
    );
    line(
      c,
      [
        [-26, -9],
        [-13, -2],
      ],
      "#f1be76",
      1.4,
    );
    for (const a of [-24, -13])
      line(
        c,
        [
          [a, 4 + a * 0.5],
          [a, -14 + a * 0.5],
        ],
        beam,
        1.8,
      );
    poly(
      c,
      [
        [-28, -25],
        [-20, -30],
        [-5, -22],
        [-11, -17],
      ],
      tile ? "#bd5638" : "#ac6b35",
      dark,
    );
    line(
      c,
      [
        [-27, -25],
        [-12, -18],
      ],
      "#ffcd75",
      1.8,
    );
  }
}

function patch(c: Ctx) {
  poly(
    c,
    [
      [-73, 0],
      [-52, -10],
      [-28, 2],
      [-49, 12],
    ],
    "#906235",
    beam,
  );
  for (let i = 0; i < 4; i++) {
    const a = -68 + i * 4.5;
    for (let j = 0; j < 4; j++) {
      const x = a + j * 5,
        y = (a + 68) * -0.48 + j * 2.52;
      ellipse(c, x, y, 2.7, 1.75, "#4d6c27");
      ellipse(c, x - 1, y - 1.6, 1.65, 1.8, "#9fbd48");
      ellipse(c, x + 1, y - 1.1, 1.7, 1.5, j % 2 ? "#8da53d" : "#ee8845");
    }
  }
}

function barn(c: Ctx, r: number) {
  ellipse(c, 2, -3, 25, 9, shade);
  if (r >= 9) {
    poly(
      c,
      [
        [-20, -9],
        [-20, -31],
        [0, -21],
        [20, -31],
        [20, -10],
        [0, 1],
      ],
      "#ac562f",
      dark,
    );
    poly(
      c,
      [
        [0, -21],
        [20, -31],
        [20, -10],
        [0, 1],
      ],
      "#854127",
      beam,
    );
    for (let i = -19; i < 20; i += 4)
      line(
        c,
        [
          [i, -Math.abs(i) / 2],
          [i, -20 - Math.abs(i) / 2],
        ],
        "#ce7945",
        1.2,
      );
    poly(
      c,
      [
        [-15, -8],
        [-15, -22],
        [-5, -17],
        [-5, -2],
      ],
      "#844326",
      "#ffda9d",
    );
    line(
      c,
      [
        [-14, -21],
        [-6, -4],
      ],
      "#f5d399",
      1.6,
    );
    line(
      c,
      [
        [-6, -17],
        [-14, -9],
      ],
      "#f5d399",
      1.6,
    );
    poly(
      c,
      [
        [-21, -30],
        [-10, -48],
        [1, -20],
      ],
      "#9f4b2d",
      dark,
    );
    ellipse(c, -10, -32, 2.7, 3.6, dark);
  } else {
    for (const a of [-20, 0, 20])
      line(
        c,
        [
          [a, -Math.abs(a) * 0.5],
          [a, -20 - Math.abs(a) * 0.5],
        ],
        beam,
        3.5,
      );
    grain(c, 1, -1, 0.65);
  }
  const top = r >= 9 ? -49 : -29;
  poly(
    c,
    [
      [-24, -31],
      [-11, top],
      [11, top - 11],
      [24, -30],
      [1, -18],
      [-11, top + 6],
    ],
    r >= 9 ? "#b97432" : "#bb7137",
    "#654127",
  );
  for (let i = 0; i < 5; i++)
    line(
      c,
      [
        [-10 + i * 5, top - i * 2.5],
        [2 + i * 5, -21 - i * 2.5],
      ],
      r >= 9 ? "#ffcd6a" : "#e6a764",
      1.9,
    );
  line(
    c,
    [
      [-24, -31],
      [-11, top],
      [11, top - 11],
    ],
    "#ffda88",
    2.1,
  );
}

function stock(c: Ctx, x: number, y: number, role: Specialty, k: number) {
  if (role === "food") grain(c, x, y, k);
  if (role === "wood") logs(c, x, y, k);
  if (role === "gold")
    shifted(c, x, y, k, () => {
      ellipse(c, 3, -2, 15, 5, shade);
      for (const [a, b, col] of [
        [-5, -3, "#aa3e38"],
        [6, 0, "#467c78"],
        [0, -8, "#df9f45"],
      ] as const) {
        poly(
          c,
          [
            [a - 6, b - 2],
            [a, b + 1],
            [a + 7, b - 2],
            [a + 7, b - 9],
            [a, b - 12],
            [a - 6, b - 9],
          ],
          col,
          dark,
        );
        line(
          c,
          [
            [a - 5, b - 9],
            [a, b - 6],
            [a + 6, b - 9],
          ],
          "#ffdf97",
          1.3,
        );
        line(
          c,
          [
            [a - 4, b - 1],
            [a - 4, b - 8],
            [a + 3, b - 10],
          ],
          "#ffeab3",
          1.5,
        );
      }
    });
}

function clothesline(c: Ctx) {
  line(
    c,
    [
      [14, -20],
      [23, -16],
      [33, -15],
      [46, -19],
    ],
    "#614125",
    1.4,
  );
  for (const [a, b, col] of [
    [18, -18, "#f7f3d9"],
    [26, -16, "#7ab6ac"],
    [34, -16, "#df8267"],
  ] as const) {
    poly(
      c,
      [
        [a, b],
        [a + 7, b + 0.6],
        [a + 6, b + 10],
        [a, b + 9],
      ],
      col,
      "#8d633d",
    );
    line(
      c,
      [
        [a + 1, b - 1],
        [a + 1, b + 1],
      ],
      "#ab7041",
      1.3,
    );
  }
}

function workbench(c: Ctx) {
  shifted(c, -50, 0, 1, () => {
    ellipse(c, 3, 3, 15, 5, shade);
    for (const [x, y] of [
      [-10, -3],
      [3, 4],
      [12, -2],
    ])
      line(
        c,
        [
          [x, y],
          [x, y - 8],
        ],
        beam,
        3.4,
      );
    poly(
      c,
      [
        [-14, -10],
        [0, -17],
        [15, -10],
        [1, -3],
      ],
      "#de964a",
      beam,
    );
    line(
      c,
      [
        [-9, -10],
        [-2, -14],
        [7, -10],
      ],
      "#f9df92",
      1.6,
    );
    line(
      c,
      [
        [-1, -10],
        [7, -14],
      ],
      "#8c5529",
      2.5,
    );
    line(
      c,
      [
        [3, -17],
        [10, -12],
      ],
      "#445457",
      3.9,
    );
    line(
      c,
      [
        [4, -18],
        [9, -14],
      ],
      "#dadac7",
      1.1,
    );
    wheel(c, 9, 0, 0.37);
  });
}

function awning(c: Ctx, x: number, y: number, role: Specialty) {
  shifted(c, x, y, 1, () => {
    for (const a of [-12, 11])
      line(
        c,
        [
          [a, -1],
          [a, -17],
        ],
        beam,
        1.8,
      );
    const cloth = { food: "#e39828", wood: "#398268", gold: "#ae3d36" }[role];
    for (let i = 0; i < 5; i++) {
      const a = -15 + i * 6;
      poly(
        c,
        [
          [a, -22],
          [a + 6, -22],
          [a + 4, -15],
          [a - 2, -15],
        ],
        i % 2 ? "#fff1c8" : cloth,
        beam,
      );
      ellipse(c, a + 1, -15, 3.2, 2.1, i % 2 ? "#fff1c8" : cloth);
    }
    stock(c, -1, 0, role, 0.67);
  });
}

function wagon(c: Ctx, x: number, y: number, role?: Specialty) {
  shifted(c, x, y, 0.86, () => {
    ellipse(c, 2, 0, 17, 5, shade);
    line(
      c,
      [
        [4, -7],
        [25, -16],
      ],
      beam,
      2.5,
    );
    line(
      c,
      [
        [2, -3],
        [23, -12],
      ],
      "#d59245",
      2.2,
    );
    if (role) stock(c, -1, -10, role, 0.78);
    poly(
      c,
      [
        [-17, -9],
        [-17, -17],
        [-4, -11],
        [12, -19],
        [12, -12],
        [-4, -4],
      ],
      "#b57a3b",
      dark,
    );
    line(
      c,
      [
        [-16, -16],
        [-4, -10],
        [11, -18],
      ],
      "#fbd289",
      1.4,
    );
    wheel(c, 4, -6, 0.43);
  });
}

function plaza(c: Ctx) {
  ellipse(c, 3, 21, 30, 15, "#a79176");
  ellipse(c, 3, 20, 30, 15, "#f2e3bf");
  for (let i = 0; i < 22; i++) {
    const a = (i / 11) * Math.PI;
    ellipse(
      c,
      3 + 26 * Math.cos(a),
      20 + 12.6 * Math.sin(a),
      3.7,
      1.9,
      i % 2 ? "#c3b3a0" : "#d7c7a6",
    );
  }
  ellipse(c, 3, 20, 21, 10, "#d1c7a6");
}

function foundation(c: Ctx, x: number, y: number, k: number) {
  shifted(c, x, y, k, () => {
    line(
      c,
      [
        [-21, -10],
        [0, 0.5],
        [21, -10],
      ],
      "#625647",
      5,
    );
    for (let i = -21; i < 21; i += 6)
      line(
        c,
        [
          [i, -Math.abs(i) * 0.5],
          [i + 4, -Math.abs(i + 4) * 0.5],
        ],
        i % 4 === 1 ? "#c0bbab" : "#e4d7ba",
        3.6,
      );
  });
}

// The same footprint and anchor are used in the map and in the art review.
// The gallery can show later concepts without unlocking levels in a save.
export function hamlet(
  c: Ctx,
  r: number,
  role: Specialty = "food",
  plan: Plan = PLANS[0],
) {
  const neighbours = plan === PLANS[1],
    craft = plan === PLANS[2];
  const dense = r >= 12;
  const dirt = r === 0 ? "#71615b" : "#d6bb84";
  poly(
    c,
    [
      [0, -46],
      [92, 0],
      [0, 46],
      [-92, 0],
    ],
    r ? "#95ae53" : "#4e4b54",
    r ? "#657942" : "#433e42",
  );
  poly(
    c,
    [
      [0, -42],
      [84, 0],
      [0, 42],
      [-84, 0],
    ],
    r ? "#b9cc73" : "#6c6163",
  );
  for (let i = 0; i < 110; i++) {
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
    if (i % 5 === 1)
      line(
        c,
        [
          [x, y],
          [x - 1.6, y - 2.8],
        ],
        "#829643",
        1.3,
      );
  }
  if (!r) return abandonedYard(c);
  // All hamlets start with the same house. The garden and the workbench
  // give way to a neighbour's plot once the second street opens.
  c.save();
  c.beginPath();
  c.moveTo(0, -45);
  c.lineTo(90, 0);
  c.lineTo(0, 45);
  c.lineTo(-90, 0);
  c.closePath();
  c.clip();
  if (r >= 3) {
    line(
      c,
      [
        [-44, 22],
        [-22, 6],
        [-8, 1],
        [20, 10],
        [45, 22],
      ],
      dirt,
      r >= 13 ? 14 : 7,
    );
    if (dense)
      line(
        c,
        [
          [25, 12],
          [5, -3],
          [38, -19],
        ],
        "#ddc896",
        11,
      );
  }
  if (r >= 13) {
    line(
      c,
      [
        [-45, 21],
        [-24, 9],
        [3, 12],
        [43, 22],
      ],
      "#d8ba82",
      16,
    );
    for (let i = 0; i < 15; i++) {
      const x = -42 + 6 * i,
        y = 8 + Math.abs(x) * 0.32;
      ellipse(c, x, y, 3.8, 1.9, i % 2 ? "#fbe5b9" : "#f1d4a3");
      ellipse(c, x + 3, y + 5, 3.8, 2, "#b98b5980");
    }
  }
  if (r >= 19) plaza(c);
  c.restore();
  if (neighbours && r < 12) {
    for (let i = 0; i < 7; i++) {
      const x = 36 + i * 4,
        y = 35 - x * 0.45;
      ellipse(c, x, y, 4.3, 2.4, "#568043");
      ellipse(c, x, y - 1.6, 2.3, 2, i % 2 ? "#c9503d" : "#fff2b0");
    }
  }
  if (craft && r < 5) logs(c, -46, 1, 0.66);
  for (let i = 0; i < 5; i++)
    ellipse(
      c,
      -34 + i * 6,
      17 - i * 3,
      2.1,
      1.1,
      r >= 3 ? "#90774d75" : "#acc268",
    );
  if (r >= 4) {
    fence(c, [-67, -7], [-34, -24]);
    fence(c, [-34, -24], [-15, -15]);
    fence(c, [34, -20], [66, -5]);
  }
  if (r >= 5 && !dense) {
    if (craft) workbench(c);
    else patch(c);
  }
  if (r >= 11) cottage(c, -29, -15, 0.69, r >= 17 ? "clay" : "straw");
  if (dense) {
    cottage(c, -50, 3, 0.69, "straw");
    if (r >= 16) foundation(c, -50, 3, 0.69);
  }
  if (neighbours && r >= 6) {
    cottage(c, 43, -3, 0.72, "straw", r >= 9);
    if (r >= 16) foundation(c, 43, -3, 0.72);
  } else if (r >= 8) {
    if ((r >= 20 || (craft && r >= 15)) && !neighbours) {
      if (role === "food") mill(c, 38, 2, 0.81);
      if (role === "gold") {
        cottage(c, 39, -4, 0.74, "clay");
        stall(c, 37, 8, 0.95, "#a83739");
      }
      if (role === "wood") {
        cottage(c, 38, 0, 0.68, "green");
        logs(c, 35, 7, 0.82);
        logs(c, 53, 2, 0.61);
      }
    } else shifted(c, 40, -1, r >= 15 ? 0.97 : 0.79, () => barn(c, r));
  } else fruitTree(c, 44, -7, 0.89);
  if (r >= 16 && !neighbours && !craft && r < 20) foundation(c, 40, -1, 0.97);
  shifted(c, r < 3 ? 0 : -6, -6, r < 2 ? 0.83 : r >= 11 ? 0.93 : 0.88, () =>
    thatchedHouse(c, r),
  );
  if (neighbours && r >= 8 && r < 15) clothesline(c);
  if (r >= 4 && !dense) {
    fence(c, [-68, 7], [-43, 19]);
    fence(c, [-43, 19], [-31, 13], true);
  }
  if (r >= 6 && !neighbours && !(craft && r >= 15)) {
    poly(
      c,
      [
        [29, 14],
        [46, 5],
        [64, 12],
        [47, 21],
      ],
      "#ad7848",
    );
    fence(c, [29, 14], [46, 5]);
    pig(c, 46, 15, 0.9);
    fence(c, [46, 21], [65, 11]);
  }
  if (r >= 7) {
    const x = r >= 19 ? 3 : -9,
      y = r >= 19 ? 25 : 23;
    villageWell(c, x, y, r >= 19 ? 1.12 : 0.9);
    shifted(c, x + (r >= 19 ? 13 : 10), y + 3, 0.83, () => {
      ellipse(c, 1, 1, 5, 2, shade);
      poly(
        c,
        [
          [-4, -6],
          [4, -6],
          [3, 0],
          [-3, 0],
        ],
        "#bd793a",
        beam,
      );
      line(
        c,
        [
          [-3, -2],
          [3, -2],
        ],
        "#f0d091",
        1.3,
      );
      ellipse(c, 0, -6, 4, 1.8, "#64452e");
      ellipse(c, 0, -6, 2.9, 1, "#69aeac");
      line(
        c,
        [
          [-4, -6],
          [-2, -10],
          [2, -10],
          [4, -6],
        ],
        "#463e32",
        1.1,
      );
    });
  }
  if (r >= 10 && (r < 20 || craft)) {
    if (neighbours && r >= 15) awning(c, 39, 12, role);
    else if (craft || r >= 15) awning(c, 21, 12, role);
    else stock(c, 19, 12, role, 0.89);
  }
  if (r >= 14) wagon(c, -33, 17, r === 20 && craft ? role : undefined);
  if (r >= 18) {
    lantern(c, -63, 9, 0.86);
    line(
      c,
      [
        [26, 26],
        [26, 5],
      ],
      beam,
      2.5,
    );
    poly(
      c,
      [
        [20, 13],
        [20, 6],
        [32, 6],
        [36, 9.5],
        [32, 13],
      ],
      "#f2b34e",
      beam,
    );
  }
  if (r >= 20 && craft) wagon(c, 40, 13, role);
  if (r >= 20 && neighbours) {
    stall(c, -21, 14, 0.77, "#b64437");
    awning(c, 37, 12, role);
    line(
      c,
      [
        [-49, -24],
        [-1, -14],
        [50, -27],
      ],
      beam,
      1.1,
    );
    for (let i = -5; i <= 5; i++) {
      const x = i * 9,
        y = -14 - Math.abs(x) * 0.24;
      poly(
        c,
        [
          [x - 3.5, y],
          [x + 3.5, y],
          [x, y + 7],
        ],
        i % 2 ? "#c75043" : "#ffdb64",
      );
    }
  }
}
