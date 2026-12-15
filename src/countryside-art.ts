import { type Ctx, line, poly, ellipse } from "./drawing";
import {
  villageWell,
  fruitTree,
  lantern,
  mill,
  bellTower,
  cottage,
  pineTree,
  sails,
} from "./town-parts";
import {
  LANDMARKS,
  DECORATIONS,
  type Landmark,
  type Decoration,
} from "./world";

function decor(c: Ctx, kind: Decoration) {
  if (kind === "well") {
    villageWell(c, -5, 9, 2.1);
    fruitTree(c, 22, -7, 0.89);
  } else if (kind === "lantern") {
    lantern(c, -7, 4, 1.34);
    for (let i = 0; i < 5; i++)
      ellipse(c, 8 + i * 3, 2 - i, 2, 1.3, i % 2 ? "#eee0a1" : "#a68c55");
  } else {
    for (let row = 0; row < 3; row++) {
      const p = 6 + row * 12;
      for (let j = 0; j < 7; j++) {
        const x = 8 + j * 4 - p,
          y = -17 + j * 2 + p / 2;
        ellipse(c, x, y, 5.2, 3.8, "#386338");
        ellipse(c, x, y - 3, 4, 3.4, "#719339");
        ellipse(
          c,
          x - 1,
          y - 5,
          2.3,
          2.3,
          ["#bd3c49", "#ffdb69", "#f79b83"][(row + j) % 3],
        );
        ellipse(c, x - 2, y - 6, 0.9, 0.9, "#fdf6cf");
      }
    }
  }
}

function building(c: Ctx, kind: Landmark, ruined: boolean, animated: boolean) {
  if (ruined) {
    for (const a of [-28, 25]) {
      line(
        c,
        [
          [a, 3],
          [a + 3, -17],
          [a - 1, -31],
        ],
        "#603a2c",
        3.9,
      );
      line(
        c,
        [
          [a + 3, -17],
          [a + 12, -22],
        ],
        "#604230",
        2.5,
      );
    }
    if (kind !== "orchard") {
      poly(
        c,
        [
          [-21, -4],
          [-21, -30],
          [-12, -24],
          [-6, -38],
          [2, -22],
          [14, -30],
          [20, -14],
          [0, 6],
        ],
        "#ae9271",
        "#654732",
      );
      poly(
        c,
        [
          [0, 6],
          [2, -22],
          [14, -30],
          [20, -14],
        ],
        "#857061",
      );
      if (kind === "windmill") sails(c, -2, -22, 0.52, 0.9);
      else {
        line(
          c,
          [
            [-3, -13],
            [-4, -55],
          ],
          "#6d4d37",
          3.4,
        );
        line(
          c,
          [
            [-11, -47],
            [4, -47],
          ],
          "#966344",
          3.7,
        );
      }
    } else {
      line(
        c,
        [
          [1, -8],
          [4, -36],
          [-5, -50],
        ],
        "#673d26",
        5,
      );
      line(
        c,
        [
          [4, -34],
          [13, -44],
        ],
        "#925732",
        3,
      );
      for (const a of [-14, 3, 14]) ellipse(c, a, -4, 4, 3.6, "#b2542d");
    }
    for (let i = 0; i < 7; i++)
      ellipse(
        c,
        -21 + i * 7,
        8 - Math.abs(3 - i) * 1.6,
        4,
        2.6,
        i % 2 ? "#715c44" : "#b2966d",
      );
  } else if (kind === "chapel") {
    bellTower(c, 14, 0, 1.08);
    cottage(c, -10, 12, 1, "violet");
    pineTree(c, -33, -3, 0.92);
  } else if (kind === "orchard") {
    fruitTree(c, 1, -9, 1.6);
    fruitTree(c, -23, 3, 1.23);
    fruitTree(c, 23, 4, 1.33);
    fruitTree(c, -2, 14, 1.13);
  } else {
    fruitTree(c, 24, 2, 1.06);
    mill(c, -4, 9, 1.18, !animated);
  }
}

export function countryTextures(
  texture: (key: string, w: number, h: number, draw: (c: Ctx) => void) => void,
) {
  function plot(c: Ctx, ruin: boolean) {
    c.translate(80, 140);
    poly(
      c,
      [
        [0, -23],
        [46, 0],
        [0, 23],
        [-46, 0],
      ],
      ruin ? "#92836d" : "#d4ba82",
      "#86553484",
    );
    poly(
      c,
      [
        [0, -19],
        [38, 0],
        [0, 19],
        [-38, 0],
      ],
      ruin ? "#ad906e" : "#e7d19c",
    );
  }
  for (const kind of DECORATIONS)
    texture(kind, 160, 170, (c) => {
      plot(c, false);
      decor(c, kind);
    });
  for (const site of LANDMARKS) {
    for (const ruin of [false, true])
      texture((ruin ? "ruined-" : "") + site, 160, 170, (c) => {
        plot(c, ruin);
        building(c, site, ruin, false);
      });
  }
  texture("mill-base", 160, 170, (c) => {
    plot(c, false);
    building(c, "windmill", false, true);
  });
  texture("mill-sails", 88, 88, (c) => sails(c, 44, 44, 1.18 * 0.94, 0));
  texture("pines", 160, 170, (c) => {
    pineTree(c, 80, 126, 1.71);
    pineTree(c, 54, 139, 1.4);
    pineTree(c, 108, 140, 1.47);
    pineTree(c, 78, 155, 1.49);
  });
  texture("rich", 100, 58, (c) => {
    poly(
      c,
      [
        [50, 4],
        [94, 26],
        [50, 48],
        [6, 26],
      ],
      "#53943765",
    );
    for (let i = 0; i < 17; i++) {
      const x = 15 + ((i * 29) % 70),
        y = 10 + ((i * 13) % 31);
      if (Math.abs(x - 50) + 2 * Math.abs(y - 26) > 39) continue;
      line(
        c,
        [
          [x, y],
          [x - 3, y - 4],
        ],
        "#4c8528",
        1.3,
      );
      line(
        c,
        [
          [x, y],
          [x + 2, y - 4],
        ],
        "#5b903d",
        1.4,
      );
      ellipse(c, x + 2, y - 4, 1.45, 1.45, i % 2 ? "#fff1c1" : "#fec43c");
    }
  });
  for (const [region, fill] of [
    ["pines", "#277c6257"],
    ["highlands", "#db984456"],
  ]) {
    texture("region-" + region, 100, 58, (c) => {
      poly(
        c,
        [
          [50, 3],
          [96, 26],
          [50, 49],
          [4, 26],
        ],
        fill,
      );
    });
  }
  texture("interest", 34, 38, (c) => {
    ellipse(c, 17, 33, 7, 3, "#47322a73");
    line(
      c,
      [
        [16, 24],
        [17, 32],
      ],
      "#654027",
      2,
    );
    poly(
      c,
      [
        [4, 14],
        [16, 1],
        [30, 14],
        [17, 30],
      ],
      "#ffda7e",
      "#53351f",
    );
    poly(
      c,
      [
        [7, 14],
        [16, 4],
        [27, 14],
        [17, 26],
      ],
      "#426450",
    );
    poly(
      c,
      [
        [17, 6],
        [19, 12],
        [25, 14],
        [19, 16],
        [17, 23],
        [15, 16],
        [9, 14],
        [15, 12],
      ],
      "#ffe295",
    );
  });
}
