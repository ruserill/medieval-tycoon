import { type Ctx, ellipse, line, poly } from "./drawing";
const timber = "#79492f";
const plaster = "#ffe5ae";
const shadow = "#4d422e52";
const roofs = {
  clay: ["#c05b35", "#99432a", "#f7ac55"],
  blue: ["#48778a", "#2f5064", "#87b4b1"],
  straw: ["#d2953d", "#a35a29", "#ffe091"],
  berry: ["#94364a", "#62253a", "#e49773"],
  violet: ["#827199", "#554272", "#ceacd0"],
  slate: ["#686a72", "#424552", "#b5bec1"],
  copper: ["#439483", "#2b5757", "#9bd39a"],
  green: ["#478366", "#315d50", "#b8ce76"],
} as const;
export type Roof = keyof typeof roofs;

export function shifted(
  c: Ctx,
  x: number,
  y: number,
  scale: number,
  draw: () => void,
) {
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  draw();
  c.restore();
}

export function flag(c: Ctx, x: number, y: number, colour: string, scale = 1) {
  shifted(c, x, y, scale, () => {
    line(
      c,
      [
        [0, 1],
        [0, -21],
      ],
      "#644730",
      1.9,
    );
    ellipse(c, 0, -22, 2, 2, "#f5c168");
    poly(
      c,
      [
        [1, -20],
        [10, -18],
        [20, -19],
        [16, -14],
        [20, -10],
        [10, -9],
        [1, -11],
      ],
      colour,
      "#855034",
    );
    line(
      c,
      [
        [2, -19],
        [10, -17],
        [17, -18],
      ],
      "#fff2ac",
      1,
    );
    poly(
      c,
      [
        [7, -17],
        [10, -14],
        [7, -11],
        [4, -14],
      ],
      "#fff7cb",
    );
  });
}

export function fruitTree(c: Ctx, x: number, y: number, k = 1, apples = true) {
  shifted(c, x, y, k, () => {
    ellipse(c, 3, 0, 9, 3.8, shadow);
    line(
      c,
      [
        [0, -1],
        [0, -14],
      ],
      "#725132",
      3,
    );
    ellipse(c, 0, -14, 8, 11, "#345f48");
    ellipse(c, -3, -17, 7, 9, "#668f42");
    ellipse(c, 1, -21, 6, 6, "#92af4a");
    ellipse(c, -2, -23, 3.8, 3, "#bad66a");
    if (apples)
      for (const [a, b] of [
        [-5, -17],
        [2, -22],
        [4, -12],
        [-2, -10],
      ]) {
        ellipse(c, a, b, 1.7, 1.9, "#c14c2b");
        ellipse(c, a - 0.4, b - 0.7, 0.7, 0.7, "#ffca65");
      }
  });
}

export function villageWell(c: Ctx, x: number, y: number, k = 1) {
  shifted(c, x, y, k, () => {
    ellipse(c, 2, 0, 13, 5, shadow);
    for (let i = 0; i < 3; i++)
      ellipse(c, 0, -2 - i * 2, 9, 4, i === 2 ? "#ded2ad" : "#96856e");
    ellipse(c, 0, -6, 6, 2.4, "#356373");
    for (const a of [-7, 7])
      line(
        c,
        [
          [a, -5],
          [a, -17],
        ],
        timber,
        1.7,
      );
    line(
      c,
      [
        [-7, -11],
        [7, -11],
      ],
      "#d29648",
      2,
    );
    line(
      c,
      [
        [1, -11],
        [1, -6],
      ],
      "#524235",
      1,
    );
    poly(
      c,
      [
        [-12, -17],
        [-2, -24],
        [10, -19],
        [12, -15],
        [-1, -12],
      ],
      "#386772",
      timber,
    );
    poly(
      c,
      [
        [-12, -17],
        [-2, -24],
        [-1, -12],
      ],
      "#76a6a6",
      timber,
    );
    line(
      c,
      [
        [-2, -24],
        [10, -19],
      ],
      "#a0d4c3",
      1.7,
    );
  });
}

export function cottage(
  c: Ctx,
  x: number,
  y: number,
  k: number,
  roof: Roof,
  loft = false,
) {
  shifted(c, x, y, k, () => {
    const [tile, shade, trim] = roofs[roof];
    ellipse(c, 3, -7, 26, 10, shadow);
    const h = loft ? 36 : 24;
    poly(
      c,
      [
        [-20, -10],
        [0, 0],
        [22, -11],
        [22, -h - 11],
        [0, -h],
        [-20, -h - 10],
      ],
      plaster,
      timber,
    );
    poly(
      c,
      [
        [0, 0],
        [22, -11],
        [22, -h - 11],
        [0, -h],
      ],
      "#cfac7b",
      timber,
    );
    poly(
      c,
      [
        [-21, -h - 9],
        [-11, -h - 28],
        [1, -h],
      ],
      plaster,
      timber,
    );
    line(
      c,
      [
        [-10, -h - 24],
        [-10, -h - 5],
      ],
      timber,
      1.7,
    );
    for (const a of [-19, 0, 21])
      line(
        c,
        [
          [a, -Math.abs(a) / 2],
          [a, -h - Math.abs(a) / 2],
        ],
        timber,
        2,
      );
    for (const z of loft ? [0, 18, h] : [0, h])
      line(
        c,
        [
          [-20, -z - 10],
          [0, -z],
          [22, -z - 11],
        ],
        timber,
        2,
      );
    poly(
      c,
      [
        [-15, -8],
        [-15, -21],
        [-7, -17],
        [-7, -4],
      ],
      "#633d26",
      timber,
    );
    line(
      c,
      [
        [-12, -18],
        [-12, -7],
      ],
      "#a67444",
      1.5,
    );
    ellipse(c, -9, -11, 1, 1, "#ebb448");
    for (const a of [5, 14])
      for (const z of loft ? [6, 22] : [6]) {
        const b = -z - a / 2;
        poly(
          c,
          [
            [a, b],
            [a + 5, b - 2.5],
            [a + 5, b - 10],
            [a, b - 7.5],
          ],
          "#41565a",
          timber,
        );
        line(
          c,
          [
            [a + 2, b - 1],
            [a + 2, b - 8.5],
          ],
          "#febc52",
          1.1,
        );
        line(
          c,
          [
            [a - 1, b + 1],
            [a + 6, b - 2],
          ],
          plaster,
          1.4,
        );
      }
    if (loft)
      for (const a of [-18, -10]) {
        line(
          c,
          [
            [a, -20 + a / 2],
            [a + 8, -h + (a + 8) / 2],
          ],
          timber,
          1.5,
        );
        line(
          c,
          [
            [a, -h + a / 2],
            [a + 8, -20 + (a + 8) / 2],
          ],
          timber,
          1.5,
        );
      }
    poly(
      c,
      [
        [1, -h + 3],
        [-11, -h - 28],
        [13, -h - 40],
        [26, -h - 9],
      ],
      shade,
      timber,
    );
    poly(
      c,
      [
        [3, -h - 1],
        [-10, -h - 27],
        [12, -h - 38],
        [24, -h - 12],
      ],
      tile,
    );
    for (let i = 1; i <= 5; i++) {
      const a = -10 + i * 2,
        b = -h - 27 + i * 5;
      line(
        c,
        [
          [a, b],
          [a + 22, b - 11],
        ],
        shade,
        1.3,
      );
      line(
        c,
        [
          [a, b - 1],
          [a + 21, b - 11.5],
        ],
        "#fff0a834",
        0.8,
      );
    }
    line(
      c,
      [
        [-24, -h - 8],
        [-11, -h - 28],
        [2, -h + 2],
        [26, -h - 10],
      ],
      timber,
      3,
    );
    line(
      c,
      [
        [-24, -h - 9],
        [-11, -h - 29],
        [13, -h - 41],
      ],
      trim,
      2.4,
    );
    line(
      c,
      [
        [-11, -h - 28],
        [2, -h + 1],
      ],
      "#fbd996",
      1.5,
    );
    poly(
      c,
      [
        [11, -h - 26],
        [16, -h - 28],
        [16, -h - 42],
        [11, -h - 40],
      ],
      "#bc8d63",
      timber,
    );
    line(
      c,
      [
        [10, -h - 41],
        [16, -h - 43],
      ],
      plaster,
      2.6,
    );
  });
}

export function turret(
  c: Ctx,
  x: number,
  y: number,
  k: number,
  roof: Roof,
  colour?: string,
) {
  shifted(c, x, y, k, () => {
    const [tile, shade, trim] = roofs[roof];
    ellipse(c, 4, -3, 19, 7, shadow);
    poly(
      c,
      [
        [-14, -6],
        [0, 0],
        [14, -6],
        [14, -51],
        [0, -45],
        [-14, -51],
      ],
      "#ffe6b7",
      "#75604a",
    );
    poly(
      c,
      [
        [0, 0],
        [14, -6],
        [14, -51],
        [0, -45],
      ],
      "#c4ab86",
      "#7e614a",
    );
    for (let i = 0; i < 5; i++) {
      const h = i * 8 + 4;
      line(
        c,
        [
          [-14, -h - 6],
          [0, -h],
          [14, -h - 6],
        ],
        "#91785960",
        1,
      );
      for (const a of [i % 2 ? 7 : 4, -(i % 2 ? 4 : 9)])
        line(
          c,
          [
            [a, -h - Math.abs(a) * 0.44],
            [a, -h - Math.abs(a) * 0.44 - 5],
          ],
          "#92775b60",
          1,
        );
    }
    for (const a of [-6.5, 6.5])
      for (const h of [15, 32]) {
        line(
          c,
          [
            [a, -h],
            [a, -h - 7],
          ],
          "#513f35",
          4,
        );
        line(
          c,
          [
            [a, -h],
            [a, -h - 3],
          ],
          "#ffc865",
          1.7,
        );
      }
    poly(
      c,
      [
        [-17, -54],
        [0, -46],
        [17, -54],
        [17, -47],
        [0, -39],
        [-17, -47],
      ],
      "#ecce9d",
      "#7c5c46",
    );
    for (const a of [-13, -7, 0, 7, 13])
      line(
        c,
        [
          [a, -43 - Math.abs(a) / 2],
          [a, -39 - Math.abs(a) / 2],
        ],
        "#87664d",
        2.4,
      );
    poly(
      c,
      [
        [-19, -53],
        [0, -86],
        [19, -53],
        [0, -45],
      ],
      shade,
      "#5b402d",
    );
    poly(
      c,
      [
        [-19, -53],
        [0, -86],
        [0, -45],
      ],
      tile,
    );
    line(
      c,
      [
        [-18, -53],
        [0, -86],
        [18, -53],
      ],
      trim,
      2,
    );
    for (let i = 1; i <= 3; i++)
      line(
        c,
        [
          [-4 * i, -86 + 7.5 * i],
          [0, -86 + 9.3 * i],
          [4 * i, -86 + 7.5 * i],
        ],
        "#fdf4cb66",
        1.3,
      );
    ellipse(c, 0, -86, 2.2, 2.2, "#f9c362");
    if (colour) flag(c, 0, -86, colour);
  });
}

export function stall(c: Ctx, x: number, y: number, k: number, colour: string) {
  shifted(c, x, y, k, () => {
    ellipse(c, 1, 0, 17, 5, shadow);
    for (const a of [-12, 11])
      line(
        c,
        [
          [a, 0],
          [a, -19],
        ],
        timber,
        1.8,
      );
    poly(
      c,
      [
        [-13, -11],
        [13, -10],
        [13, -3],
        [-13, -2],
      ],
      "#b97a45",
      timber,
    );
    for (let i = 0; i < 8; i++)
      ellipse(
        c,
        i * 3 - 11,
        -10 - (i % 2),
        1.9,
        1.9,
        ["#dd592f", "#f3c64c", "#9ab138"][i % 3],
      );
    for (let i = 0; i < 6; i++) {
      const a = -15 + i * 5;
      poly(
        c,
        [
          [a, -22],
          [a + 5, -22],
          [a + 6, -16],
          [a + 1, -16],
        ],
        i % 2 ? "#fff1c8" : colour,
      );
      ellipse(c, a + 3.5, -16, 2.6, 2.4, i % 2 ? "#ffe6b6" : colour);
    }
  });
}

export function pineTree(c: Ctx, x: number, y: number, k = 1) {
  shifted(c, x, y, k, () => {
    ellipse(c, 4, 0, 10, 3.8, shadow);
    line(
      c,
      [
        [0, 0],
        [0, -19],
      ],
      "#704629",
      3.1,
    );
    for (let i = 0; i < 3; i++) {
      const w = 12 - i * 2.7,
        h = -7 - i * 9;
      poly(
        c,
        [
          [-w, h],
          [0, h - 19],
          [w, h],
          [0, h + 4],
        ],
        ["#215745", "#33725b", "#518558"][i],
        "#32553b",
      );
      poly(
        c,
        [
          [-w, h],
          [0, h - 19],
          [-2, h + 2],
        ],
        ["#4d8c50", "#67a455", "#93b751"][i],
      );
    }
  });
}
export function logs(c: Ctx, x: number, y: number, k = 1) {
  shifted(c, x, y, k, () => {
    ellipse(c, 2, 1, 16, 5.5, shadow);
    for (const [a, b] of [
      [-12, -6],
      [-7, -3],
      [-2, 0],
      [-10, -10],
      [-5, -7],
      [-8, -14],
    ]) {
      line(
        c,
        [
          [a, b],
          [a + 15, b - 7.5],
        ],
        "#603924",
        7.5,
      );
      line(
        c,
        [
          [a, b - 1],
          [a + 15, b - 8.5],
        ],
        "#ab643b",
        4.4,
      );
      line(
        c,
        [
          [a + 2, b - 2],
          [a + 15, b - 9],
        ],
        "#e0a257",
        1.3,
      );
      ellipse(c, a, b, 3.5, 3.5, "#f7be76");
      ellipse(c, a, b, 1.9, 1.9, "#b5713c");
    }
  });
}

export function grain(c: Ctx, x: number, y: number, k = 1) {
  shifted(c, x, y, k, () => {
    ellipse(c, 1, 0, 14, 4, shadow);
    for (const [a, b] of [
      [-6, -3],
      [6, -4],
      [0, 0],
    ]) {
      poly(
        c,
        [
          [a - 5, b],
          [a - 2, b - 12],
          [a - 5, b - 19],
          [a + 4, b - 20],
          [a + 2, b - 12],
          [a + 5, b],
        ],
        "#eaa832",
        "#9d5a28",
      );
      for (let i = -1; i < 2; i++)
        line(
          c,
          [
            [a + i * 3, b - 2],
            [a + i, b - 10],
            [a + i * 3, b - 19 + i],
          ],
          "#ffe588",
          1.3,
        );
      line(
        c,
        [
          [a - 3, b - 10],
          [a + 3, b - 10],
        ],
        timber,
        2,
      );
    }
  });
}
export function wheel(c: Ctx, x: number, y: number, k = 1) {
  shifted(c, x, y, k, () => {
    c.scale(0.72, 1);
    ellipse(c, 4, -1, 18, 18, "#563925");
    ellipse(c, 0, 0, 18, 18, "#aa6034");
    ellipse(c, 0, 0, 14.4, 14.4, "#604132");
    for (let i = 0; i < 10; i++) {
      c.rotate(Math.PI / 5);
      line(
        c,
        [
          [0, 0],
          [0, 16],
        ],
        "#dd9c57",
        2,
      );
      line(
        c,
        [
          [-2, 16],
          [2, 16],
        ],
        "#f9d487",
        1.4,
      );
    }
    ellipse(c, 0, 0, 4, 4, timber);
    ellipse(c, 0, 0, 2, 2, "#f7c36e");
  });
}

export function sails(c: Ctx, x: number, y: number, k = 1, angle = 0.58) {
  shifted(c, x, y, k, () => {
    c.rotate(angle);
    for (let i = 0; i < 4; i++) {
      c.rotate(Math.PI / 2);
      poly(
        c,
        [
          [2, -8],
          [9, -11],
          [8, -35],
          [1, -35],
        ],
        "#ffefc2",
        "#865431",
      );
      for (let j = 0; j < 4; j++)
        line(
          c,
          [
            [3, -13 - j * 6],
            [8, -13 - j * 6],
          ],
          "#ca844d",
          1.2,
        );
      line(
        c,
        [
          [1, 0],
          [1, -37],
        ],
        "#69452a",
        2.5,
      );
    }
    ellipse(c, 0, 0, 4.4, 4.4, "#714229");
    ellipse(c, -1, -1, 2.4, 2.4, "#eab059");
  });
}

export function mill(c: Ctx, x: number, y: number, k = 1, withSails = true) {
  shifted(c, x, y, k, () => {
    ellipse(c, 2, -4, 25, 9, shadow);
    poly(
      c,
      [
        [-19, -7],
        [-12, -54],
        [8, -48],
        [4, 0],
      ],
      "#ffedc5",
      timber,
    );
    poly(
      c,
      [
        [4, 0],
        [8, -48],
        [17, -55],
        [22, -10],
      ],
      "#c4996b",
      timber,
    );
    poly(
      c,
      [
        [-19, -54],
        [-1, -74],
        [21, -56],
        [6, -47],
      ],
      "#ac4129",
      "#6b3523",
    );
    poly(
      c,
      [
        [-19, -54],
        [-1, -74],
        [6, -47],
      ],
      "#df6636",
    );
    line(
      c,
      [
        [-16, -25],
        [6, -17],
        [19, -24],
      ],
      timber,
      3,
    );
    poly(
      c,
      [
        [-12, -5],
        [-11, -18],
        [-3, -15],
        [-3, -2],
      ],
      "#67452c",
    );
    line(
      c,
      [
        [13, -36],
        [13, -31],
      ],
      "#5c4936",
      4,
    );
    if (withSails) sails(c, -5, -47, 0.94);
  });
}

export function bellTower(c: Ctx, x: number, y: number, k = 1) {
  shifted(c, x, y, k, () => {
    ellipse(c, 3, -3, 19, 7, shadow);
    poly(
      c,
      [
        [-15, -8],
        [0, 0],
        [15, -8],
        [15, -58],
        [0, -51],
        [-15, -58],
      ],
      "#ffe8c9",
      "#917558",
    );
    poly(
      c,
      [
        [0, 0],
        [15, -8],
        [15, -58],
        [0, -51],
      ],
      "#cbb4a8",
    );
    for (const a of [-8, 8]) {
      line(
        c,
        [
          [a, -36],
          [a, -45],
        ],
        "#514446",
        8,
      );
      ellipse(c, a, -40, 2.8, 4, "#efaf50");
      line(
        c,
        [
          [a - 3, -36],
          [a + 3, -36],
        ],
        "#ffdb7b",
        1.5,
      );
      line(
        c,
        [
          [a, -14],
          [a, -23],
        ],
        "#76638c",
        4,
      );
    }
    line(
      c,
      [
        [-16, -33],
        [0, -26],
        [16, -33],
      ],
      "#d29356",
      3,
    );
    poly(
      c,
      [
        [-19, -57],
        [0, -88],
        [19, -57],
        [0, -48],
      ],
      "#60497a",
      "#432b4a",
    );
    poly(
      c,
      [
        [-19, -57],
        [0, -88],
        [0, -48],
      ],
      "#9c79a5",
    );
    line(
      c,
      [
        [-19, -57],
        [0, -48],
        [19, -57],
      ],
      "#f9c867",
      1.8,
    );
    line(
      c,
      [
        [0, -86],
        [0, -101],
      ],
      "#b97f35",
      2.1,
    );
    line(
      c,
      [
        [-5, -95],
        [5, -95],
      ],
      "#e7b052",
      2.2,
    );
  });
}

export function arch(c: Ctx, x: number, y: number, k = 1, stone = false) {
  shifted(c, x, y, k, () => {
    const col = stone ? "#f6deb1" : "#b77b42";
    ellipse(c, 2, -3, 19, 6, shadow);
    for (const a of [-11, 11]) {
      line(
        c,
        [
          [a, -3],
          [a, -19],
        ],
        "#63412e",
        9,
      );
      line(
        c,
        [
          [a - 1, -3],
          [a - 1, -19],
        ],
        col,
        5,
      );
    }
    poly(
      c,
      [
        [-15, -14],
        [15, -14],
        [15, -26],
        [0, -31],
        [-15, -26],
      ],
      col,
      "#6e5038",
    );
    poly(
      c,
      [
        [-19, -24],
        [0, -36],
        [19, -24],
        [14, -22],
        [0, -30],
        [-14, -22],
      ],
      stone ? "#387887" : "#a34532",
      "#6f442b",
    );
    ellipse(c, 0, -22, 4.4, 4.4, "#865b36");
    ellipse(c, -0.7, -23, 3, 3, "#f8d36e");
  });
}

export function chimney(c: Ctx, x: number, y: number, k = 1, smoke = true) {
  shifted(c, x, y, k, () => {
    poly(
      c,
      [
        [-8, -4],
        [0, 0],
        [7, -4],
        [5, -47],
        [0, -44],
        [-5, -47],
      ],
      "#9a5934",
      timber,
    );
    poly(
      c,
      [
        [-8, -4],
        [0, 0],
        [0, -45],
        [-5, -47],
      ],
      "#cd7a46",
    );
    for (let i = 1; i <= 7; i++)
      line(
        c,
        [
          [-5, -6 * i - 3],
          [0, -6 * i],
          [5, -6 * i - 3],
        ],
        "#ebac71",
        1.5,
      );
    line(
      c,
      [
        [-6, -47],
        [0, -44],
        [6, -47],
      ],
      "#584437",
      4,
    );
    if (smoke)
      for (const [a, b, r] of [
        [1, -53, 3.5],
        [5, -58, 5],
        [2, -64, 6],
        [9, -71, 7],
      ])
        ellipse(c, a, b, r, r * 0.75, "#ece4d0b8");
  });
}

export function lantern(c: Ctx, x: number, y: number, k = 1) {
  shifted(c, x, y, k, () => {
    ellipse(c, 3, 0, 8, 2, shadow);
    line(
      c,
      [
        [0, 0],
        [0, -43],
      ],
      "#573a27",
      3,
    );
    line(
      c,
      [
        [-1, -1],
        [-1, -42],
      ],
      "#cb8e4a",
      1.4,
    );
    line(
      c,
      [
        [-3, -40],
        [13, -40],
        [13, -36],
      ],
      "#433934",
      2,
    );
    line(
      c,
      [
        [0, -31],
        [9, -40],
      ],
      "#574431",
      1.8,
    );
    const glow = c.createRadialGradient(12, -29, 1, 12, -29, 18);
    glow.addColorStop(0, "#ffe888d9");
    glow.addColorStop(1, "#ffca4e00");
    c.fillStyle = glow;
    c.fillRect(-6, -47, 36, 36);
    poly(
      c,
      [
        [7, -33],
        [17, -33],
        [15, -22],
        [9, -22],
      ],
      "#ffca53",
      "#603c2b",
    );
    poly(
      c,
      [
        [5, -33],
        [12, -39],
        [19, -33],
      ],
      "#4c4640",
      "#513a23",
    );
    line(
      c,
      [
        [11, -31],
        [11, -24],
      ],
      "#fff2ac",
      2.4,
    );
  });
}
