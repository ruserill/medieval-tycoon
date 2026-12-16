import type Phaser from "phaser";
import { MOUNTAIN_QUARRY_FRAMES, paintCrags } from "./biome-art";
import { pixelBrush } from "./iso-town";
import { CRAFT_KEYS } from "./levels";
import { type Ctx, type Point, ellipse, line, poly } from "./drawing";
import { nearest, pixelKit, wares } from "./pixel-sprites";

type Draw = ReturnType<typeof pixelKit>;
type Finish = readonly [shadow: string, mid: string, light: string];
const wood = "#572e25",
  dark = "#392434";
const slate: Finish = ["#42294a", "#515477", "#8999be"];
const copper: Finish = ["#1d5355", "#238e80", "#62d3a0"];
const steel: Finish = ["#4b485e", "#9294ac", "#deddee"];

// Local coordinates are relative to the centre of one 96 × 48 ground tile.
// Keep the road visible at all four entrances, including on the quarry hill.
class Workshop {
  constructor(
    readonly c: Ctx,
    readonly draw: Draw,
  ) {}

  pixel(x: number, y: number, w: number, h: number, ink: string) {
    this.c.fillStyle = ink;
    this.c.fillRect(x, y, w, h);
  }

  beam(x: number, y: number, a: number, b: number) {
    line(
      this.c,
      [
        [x, y],
        [a, b],
      ],
      wood,
      4,
    );
    line(
      this.c,
      [
        [x, y - 1],
        [a, b - 1],
      ],
      "#ce7736",
      2,
    );
    line(
      this.c,
      [
        [x, y - 2],
        [a, b - 2],
      ],
      "#ffc26c",
      1,
    );
  }

  glint(x: number, y: number) {
    this.pixel(x - 3, y, 7, 1, "#e8ffff");
    this.pixel(x, y - 3, 1, 7, "#fbffff");
    this.pixel(x - 1, y - 1, 3, 3, "#ffffff");
  }

  // A cut stone block or an isometric timber base.
  block(x: number, y: number, w: number, finish: Finish = steel) {
    const [shadow, mid, light] = finish;
    const a = w / 2;
    const c = this.c;
    poly(
      c,
      [
        [x - w, y - a],
        [x, y],
        [x + w, y - a],
        [x + w, y],
        [x, y + a],
        [x - w, y],
      ],
      shadow,
      dark,
    );
    poly(
      c,
      [
        [x - w, y - a],
        [x, y],
        [x, y + a],
        [x - w, y],
      ],
      mid,
      dark,
    );
    poly(
      c,
      [
        [x - w, y - a],
        [x, y - w],
        [x + w, y - a],
        [x, y],
      ],
      light,
      dark,
    );
    line(
      c,
      [
        [x - w + 2, y - a],
        [x, y - 1],
        [x + 2, y - 2],
      ],
      "#fff2d6",
      1,
    );
  }

  foundation() {
    const c = this.c;
    poly(
      c,
      [
        [0, -19],
        [38, 0],
        [0, 19],
        [-38, 0],
      ],
      "#d89753",
      "#754231",
    );
    poly(
      c,
      [
        [0, -17],
        [34, 0],
        [0, 17],
        [-34, 0],
      ],
      "#e9b569",
    );
    for (let i = 0; i < 16; i++) {
      const x = ((i * 35) % 49) - 24;
      const y = ((i * 19) % 23) - 11;
      if (Math.abs(x) + 2 * Math.abs(y) < 32)
        this.pixel(x, y, 3, 1, i % 2 ? "#ffd98e" : "#ac6b3b");
    }
    ellipse(c, 3, 2, 28, 10, "#5a332671");
  }

  bush(x: number, y: number) {
    if (this.draw) this.draw(this.c, "bush", x, y, 13);
    else {
      ellipse(this.c, x, y - 3, 6, 4, "#285a32");
      ellipse(this.c, x - 1, y - 5, 4, 3, "#94c335");
      this.pixel(x - 3, y - 6, 2, 2, "#fff4bc");
    }
  }

  quarry() {
    const c = this.c;
    if (this.draw) this.draw(c, "hill", -7, 7, 47);
    else {
      this.block(-7, -8, 17);
      this.block(-12, -19, 11);
      this.block(-19, -1, 11);
    }
    // A timber crane with a suspended limestone block.
    this.beam(9, 8, 17, -20);
    this.beam(26, 3, 17, -20);
    this.beam(17, 4, 17, -42);
    this.beam(17, -22, -9, -41);
    this.beam(-15, -45, 25, -36);
    this.beam(-6, -47, 17, -42);
    for (const [x, y] of [
      [-13, -42],
      [16, -39],
      [17, -14],
    ]) {
      ellipse(c, x, y, 4, 4, wood);
      ellipse(c, x - 1, y - 1, 2.4, 2.4, "#ffa63e");
      this.pixel(x - 1, y - 1, 2, 2, dark);
    }
    line(
      c,
      [
        [-14, -42],
        [-14, -31],
      ],
      wood,
      2,
    );
    line(
      c,
      [
        [-14, -42],
        [-14, -31],
      ],
      "#fff2a1",
      1,
    );
    line(
      c,
      [
        [-21, -22],
        [-14, -31],
        [-7, -22],
      ],
      wood,
      2,
    );
    this.block(-14, -18, 9, ["#77604b", "#c9ac89", "#ffe2bd"]);
    line(
      c,
      [
        [-18, -23],
        [-18, -16],
      ],
      wood,
      2,
    );
    line(
      c,
      [
        [-10, -23],
        [-10, -16],
      ],
      wood,
      2,
    );
    this.pixel(13, -6, 9, 2, wood);
    ellipse(c, 17, -9, 4, 4, "#563425");
    ellipse(c, 16, -10, 2, 2, "#f29029");
    this.pixel(15, -11, 2, 2, "#ffd04f");
    this.block(-12, 5, 8);
    this.block(0, 10, 9);
    this.block(0, 5, 8);
    this.bush(24, 7);
  }

  mountainQuarry(variant: number) {
    const c = this.c;
    paintCrags(c, variant, "quarry");
    c.save();
    if (variant === 1) c.scale(-1, 1);
    const { poly, line, dot } = pixelBrush(c);
    const edge = "#493b39",
      cleft = "#615055",
      cut = "#80706a",
      stone = "#a69381",
      sun = "#c6af92",
      chalk = "#e1cfb1";
    const bark = "#472927",
      timber = "#76442c",
      oak = "#a4693e",
      light = "#d49b5b";
    const moss = "#526c32",
      leaf = "#87a537",
      bud = "#b3cb52";
    const face = (ink: string, ...p: Point[]) => poly(p, ink, ink);

    // A compacted apron. The edge breaks into gravel, interrupted by
    // exposed rock along the left side and moss at the toe of the slope.
    poly(
      [
        [-38, -4],
        [-33, -12],
        [-5, -19],
        [26, -11],
        [37, -3],
        [31, 2],
        [5, 15],
        [-3, 16],
        [-26, 6],
        [-33, 0],
      ],
      cut,
      edge,
    );
    face(
      stone,
      [-34, -3],
      [-25, -10],
      [-4, -13],
      [28, -7],
      [28, 1],
      [9, 9],
      [1, 14],
      [-9, 12],
      [-18, 6],
    );
    face(
      "#bc9a71",
      [-27, -2],
      [-16, -11],
      [6, -8],
      [21, -4],
      [19, 4],
      [2, 12],
      [-7, 12],
      [-16, 6],
    );
    face(sun, [-21, 1], [-13, -6], [5, -1], [9, 3], [2, 9], [-6, 9]);
    face(
      cut,
      [-38, -6],
      [-35, -15],
      [-29, -16],
      [-25, -10],
      [-29, -5],
      [-31, -2],
    );
    face(
      stone,
      [-36, -7],
      [-34, -15],
      [-30, -17],
      [-27, -13],
      [-31, -10],
      [-33, -6],
    );
    line([-34, -11], [-31, -15], sun);
    // Upper fault, picked back to make headroom for the timber set.
    face(
      cleft,
      [-29, -12],
      [-26, -24],
      [-20, -27],
      [-7, -18],
      [-3, -19],
      [1, -17],
      [13, -23],
      [20, -17],
      [24, -10],
      [2, 2],
      [-14, -3],
    );
    face(
      stone,
      [-29, -12],
      [-26, -23],
      [-20, -26],
      [-15, -22],
      [-10, -21],
      [-7, -17],
      [-4, -18],
      [1, -14],
      [1, 0],
      [-13, -4],
    );
    face(sun, [-24, -24], [-19, -26], [-11, -20], [-7, -17], [-6, -15]);
    face(cut, [-7, -17], [-2, -16], [2, -10], [2, -6], [-4, -11]);
    // The upper shelf ends in a split, with rougher stone below.
    face(
      sun,
      [-1, -14],
      [9, -19],
      [14, -19],
      [19, -16],
      [16, -14],
      [16, -12],
      [9, -9],
      [2, -10],
    );
    face(chalk, [0, -14], [8, -18], [13, -18], [8, -15], [4, -15], [3, -13]);
    face(
      cut,
      [2, -10],
      [7, -9],
      [11, -11],
      [13, -10],
      [20, -14],
      [21, -9],
      [4, 1],
      [1, -3],
    );
    face(stone, [1, -12], [7, -10], [6, -7], [3, -5], [4, -2], [1, 0]);
    face(
      cleft,
      [9, -10],
      [10, -7],
      [8, -5],
      [10, -5],
      [9, -3],
      [14, -6],
      [12, -8],
      [12, -11],
    );
    line([6, -12], [9, -11], stone);
    dot([5, -13], chalk, 2);
    dot([16, -15], cut, 2);
    face(
      cleft,
      [13, -6],
      [16, -9],
      [23, -11],
      [28, -15],
      [33, -14],
      [36, -8],
      [29, 0],
      [22, 4],
      [11, 1],
    );
    face(
      stone,
      [13, -6],
      [16, -8],
      [24, -10],
      [29, -14],
      [32, -13],
      [34, -10],
      [25, -6],
      [20, -3],
    );
    face(
      sun,
      [14, -6],
      [17, -8],
      [23, -9],
      [28, -12],
      [32, -12],
      [29, -10],
      [24, -9],
      [22, -6],
      [19, -5],
    );
    face(
      cut,
      [24, -5],
      [29, -6],
      [33, -9],
      [35, -6],
      [30, -4],
      [26, 1],
      [24, -2],
    );
    line([27, -3], [27, -5], stone);
    line([20, -5], [23, -7], chalk);
    dot([30, -10], cut, 2);
    // Moss remains on the lip, away from the newly exposed cut.
    face(
      moss,
      [9, -19],
      [12, -22],
      [18, -22],
      [23, -20],
      [21, -17],
      [20, -13],
      [17, -16],
      [15, -15],
      [16, -19],
    );
    face(
      leaf,
      [10, -20],
      [13, -22],
      [18, -22],
      [21, -20],
      [19, -17],
      [17, -20],
      [14, -20],
    );
    dot([14, -22], bud, 2);
    dot([18, -18], leaf, 1, 3);
    dot([23, -17], moss, 2, 2);

    // Recessed gallery with visible wall thickness and a small amber lamp.
    face("#2c232c", [-24, -23], [-4, -13], [-4, 3], [-23, -6]);
    face("#503537", [-23, -21], [-16, -18], [-16, -10], [-23, -6]);
    face("#392933", [-17, -18], [-9, -14], [-12, -13], [-12, -10], [-16, -9]);
    line([-20, -11], [-17, -13], timber);
    line([-20, -9], [-17, -11], timber);
    face(cleft, [-22, -6], [-17, -9], [-6, -4], [-6, 2], [-17, 4], [-24, 0]);
    // Timber slide on sleepers, extending a short way beyond the threshold.
    for (const [x, y] of [
      [-17, -8],
      [-21, -6],
      [-25, -4],
      [-29, -2],
    ]) {
      line([x, y], [x + 14, y + 7], bark);
      line([x, y - 1], [x + 14, y + 6], oak);
    }
    for (const [x, y] of [
      [-14, -9],
      [-5, -4],
    ]) {
      line([x, y], [x - 14, y + 7], bark);
      line([x, y - 1], [x - 14, y + 6], sun);
    }
    // Slender braced posts rest on individual limestone footings.
    for (const [x, y, i] of [
      [-23, -6, 1],
      [-5, 3, -1],
    ]) {
      face(cleft, [x - 2, y], [x + 2, y - 2], [x + 4, y], [x + 1, y + 2]);
      dot([x - 1, y - 1], sun, 3, 2);
      dot([x - 1, y - 16], bark, 4, 15);
      dot([x, y - 15], timber, 2, 14);
      dot([x, y - 14], light, 1, 9);
      dot([x, y - 5], oak, 1, 3);
      line([x + i, y - 11], [x + 4 * i, y - 15 + 2 * i], bark);
      line([x + i, y - 12], [x + 4 * i, y - 16 + 2 * i], oak);
    }
    poly(
      [
        [-26, -24],
        [-23, -26],
        [-1, -15],
        [-1, -13],
        [-4, -11],
        [-26, -22],
      ],
      timber,
      bark,
    );
    line([-25, -24], [-4, -14], oak);
    line([-24, -24], [-3, -14], light);
    line([-19, -21], [-15, -19], sun);
    line([-7, -15], [-4, -14], oak);
    dot([-23, -22], bark, 1, 2);
    dot([-5, -13], bark);
    dot([-18, -18], timber, 1, 3);
    dot([-19, -16], "#a05026", 3, 4);
    dot([-18, -16], "#f39838", 2, 3);
    dot([-18, -15], "#ffdc7e", 1, 2);

    // Three cut blocks read separately from the warm bedrock.
    const block = (x: number, y: number) => {
      poly(
        [
          [x - 6, y],
          [x, y + 3],
          [x + 6, y],
          [x + 6, y + 5],
          [x, y + 8],
          [x - 6, y + 5],
        ],
        "#867573",
        edge,
      );
      face(
        "#b2a290",
        [x - 5, y + 1],
        [x - 1, y + 3],
        [x - 1, y + 6],
        [x - 5, y + 4],
      );
      poly(
        [
          [x - 6, y],
          [x, y - 3],
          [x + 6, y],
          [x, y + 3],
        ],
        "#d8cbb5",
        cleft,
      );
      line([x - 4, y], [x, y + 2], "#f1e3c9");
      dot([x + 2, y], sun, 2);
      dot([x + 1, y + 5], stone, 1, 2);
      dot([x - 4, y + 3], sun);
    };
    ellipse(c, 10, 7, 13, 4, "#462e2c99");
    block(15, -1);
    block(7, 3);
    block(11, -4);
    face(moss, [17, 7], [20, 3], [25, 2], [29, -1], [30, 1], [24, 4]);
    face(leaf, [19, 5], [21, 3], [25, 2], [23, 4]);
    dot([21, 1], leaf, 1, 2);
    dot([24, 2], bud, 2);
    dot([-32, -4], moss, 4, 2);
    dot([-31, -6], leaf, 2, 3);
    dot([-33, -4], bud, 2);
    dot([-4, 12], cut, 3, 1);
    dot([-8, 8], chalk, 2, 1);
    dot([-13, 6], cut, 2, 2);
    dot([-13, 6], sun);
    dot([-1, 8], stone, 2);
    c.restore();
  }

  // A half-timbered gable, with tiled rows following the pitch of the roof.
  cottage(finish: Finish) {
    const c = this.c;
    const [shade, roof, shine] = finish;
    poly(
      c,
      [
        [-22, 0],
        [-22, -21],
        [-12, -31],
        [0, -11],
        [0, 11],
      ],
      "#ffda93",
      wood,
    );
    poly(
      c,
      [
        [0, 11],
        [22, 0],
        [22, -23],
        [0, -12],
      ],
      "#d38c54",
      wood,
    );
    line(
      c,
      [
        [-21, -19],
        [-13, -28],
        [2, -9],
        [21, -19],
      ],
      "#b25432",
      3,
    );
    line(
      c,
      [
        [0, -5],
        [21, -16],
      ],
      "#ae5833",
      3,
    );
    for (const x of [-21, 0, 21]) {
      const y = 10 - Math.abs(x) / 2;
      this.pixel(x - 1, y - 22, 3, 22, wood);
      this.pixel(x - 1, y - 22, 1, 21, "#ef9b4c");
    }
    for (const y of [8, -9]) {
      line(
        c,
        [
          [-21, y - 10],
          [0, y],
          [21, y - 10],
        ],
        wood,
        2,
      );
      line(
        c,
        [
          [-21, y - 11],
          [0, y - 1],
          [21, y - 11],
        ],
        "#ec9851",
        1,
      );
    }
    poly(
      c,
      [
        [-16, 2],
        [-16, -12],
        [-11, -14],
        [-6, -8],
        [-6, 7],
      ],
      "#7d3920",
      wood,
    );
    this.pixel(-14, -10, 2, 11, "#bc6430");
    this.pixel(-11, -9, 1, 13, "#af5a26");
    this.beam(-17, -13, -5, -7);
    this.pixel(-19, -8, 2, 6, "#864023");
    this.pixel(-19, -7, 2, 3, "#ffe562");
    this.pixel(-20, -8, 4, 1, "#e78a26");
    line(
      c,
      [
        [-17, 2],
        [-7, 7],
      ],
      wood,
      3,
    );
    line(
      c,
      [
        [-18, 1],
        [-8, 6],
      ],
      "#e49a59",
      2,
    );
    this.pixel(-9, -5, 2, 2, "#ffe685");
    this.pixel(-14, -22, 5, 6, wood);
    this.pixel(-13, -21, 3, 4, "#ffaf29");
    for (const x of [4, 13]) {
      const y = -Math.floor(x / 2) - 5;
      this.pixel(x, y, 6, 9, wood);
      this.pixel(x + 1, y + 1, 4, 6, "#ffb024");
      this.pixel(x + 1, y + 1, 2, 4, "#fff6b8");
      this.pixel(x, y + 4, 6, 1, wood);
      this.pixel(x - 1, y + 8, 8, 2, wood);
      this.pixel(x, y + 8, 6, 1, "#f7aa5c");
    }
    poly(
      c,
      [
        [-26, -22],
        [-13, -35],
        [5, -10],
        [2, -9],
        [-13, -29],
        [-23, -19],
      ],
      roof,
      shade,
    );
    const point = (u: number, v: number): Point => [
      -13 + u + v * 0.72,
      -35 - u / 2 + v,
    ];
    line(c, [point(0, 25), point(25, 25)], shade, 4);
    for (let v = 0; v < 25; v += 5) {
      poly(
        c,
        [point(0, v), point(25, v), point(25, v + 5), point(0, v + 5)],
        roof,
        shade,
      );
      line(c, [point(1, v + 1), point(24, v + 1)], shine, 1);
      const glint = ((v + 4) * 3) % 18;
      line(c, [point(glint, v + 2), point(glint + 5, v + 2)], "#fff1c664", 1.3);
      for (let u = v % 2 ? 7 : 4; u < 25; u += 8)
        line(c, [point(u, v + 1), point(u, v + 4)], shade, 1);
    }
    line(c, [point(0, 0), point(26, 0)], shade, 4);
    line(c, [point(0, 0), point(25, 0)], shine, 2);
    line(c, [point(0, 0), point(0, 24)], shine, 1);
    line(
      c,
      [
        [-24, -22],
        [-13, -33],
      ],
      "#ffe588",
      1,
    );
  }

  chimney(x: number, y: number, stone = false) {
    this.pixel(x - 5, y, 11, 30, dark);
    this.pixel(x - 4, y, 6, 30, stone ? "#8b7b76" : "#a34c3b");
    this.pixel(x + 2, y, 3, 30, stone ? "#5b5369" : "#733737");
    for (let i = 1; i < 7; i++) {
      this.pixel(x - 4, y + i * 4, 9, 1, "#562d37");
      this.pixel(x - 4 + (i % 2) * 2, y + i * 4 + 1, 4, 1, "#ed9559");
    }
    this.block(x, y, 8, stone ? steel : ["#763737", "#b65f43", "#f3ab6b"]);
    ellipse(this.c, x, y - 4, 4, 2, "#422433");
  }

  fire(x: number, y: number) {
    const c = this.c;
    for (let i = 0; i < 7; i++) {
      const a = (i * Math.PI) / 6;
      const u = Math.round(x + Math.cos(a) * 9),
        v = Math.round(y - 5 - Math.sin(a) * 11);
      this.pixel(u - 2, v - 2, 5, 5, wood);
      this.pixel(u - 1, v - 1, 4, 3, "#cf6c37");
      this.pixel(u - 1, v - 1, 3, 1, "#ffad41");
    }
    ellipse(c, x, y - 6, 8, 9, "#542433");
    this.pixel(x - 8, y - 7, 16, 7, "#4d202b");
    ellipse(c, x, y - 4, 7, 5, "#fc5316");
    poly(
      c,
      [
        [x - 5, y - 2],
        [x - 5, y - 8],
        [x - 2, y - 6],
        [x, y - 13],
        [x + 4, y - 8],
        [x + 5, y - 2],
      ],
      "#ffac15",
    );
    poly(
      c,
      [
        [x - 4, y - 2],
        [x - 2, y - 8],
        [x, y - 5],
        [x + 1, y - 9],
        [x + 4, y - 2],
      ],
      "#fff598",
    );
    this.pixel(x - 8, y, 16, 2, dark);
    this.pixel(x - 6, y, 12, 1, "#ff6935");
    this.pixel(x - 6, y - 11, 1, 2, "#ff9635");
    this.pixel(x + 4, y - 15, 1, 2, "#ffdf45");
  }

  smithy() {
    const c = this.c;
    this.chimney(-9, -52, true);
    c.save();
    c.translate(5, 2);
    c.scale(0.83, 0.79);
    this.cottage(slate);
    c.restore();
    poly(
      c,
      [
        [-26, 0],
        [-26, -17],
        [-21, -24],
        [-6, -24],
        [-2, -16],
        [-2, 5],
      ],
      "#696471",
      wood,
    );
    for (let i = 0; i < 5; i++) {
      this.pixel(-24 + (i % 2), -16 + 4 * i, 20, 1, wood);
      this.pixel(-24 + (i % 2), -15 + 4 * i, 5, 1, "#fc954f");
    }
    this.pixel(-24, -22, 19, 3, "#d9743a");
    this.pixel(-21, -22, 14, 1, "#fbb357");
    this.fire(-14, 1);
    this.block(10, 9, 10, ["#613522", "#ac5432", "#fca45c"]);
    // Dark iron anvil on a wooden stump.
    poly(
      c,
      [
        [0, -9],
        [22, -9],
        [19, -5],
        [14, -4],
        [14, 0],
        [18, 4],
        [4, 4],
        [7, 0],
        [7, -4],
        [3, -5],
      ],
      "#4c5274",
      "#242039",
    );
    this.pixel(1, -9, 21, 2, "#a2bbcc");
    this.pixel(4, -9, 6, 1, "#f3ffff");
    this.pixel(8, -4, 2, 6, "#747b90");
    this.pixel(6, -6, 7, 1, "#e0f0f3");
    this.glint(18, -10);
    this.bush(24, 6);
  }

  brickyard() {
    // Brick-drying yard with a vaulted kiln.
    const c = this.c;
    this.chimney(-11, -43);
    for (let i = 0; i < 6; i++) {
      const w = 17 - Math.max(0, i - 2) * 2;
      const x = -9 - w,
        y = -i * 5;
      this.pixel(x, y - 5, w * 2, 6, "#67292a");
      this.pixel(x + 1, y - 4, w, 4, "#e15930");
      this.pixel(x + w + 1, y - 4, w - 2, 4, "#9f3631");
      for (let j = 2 + (i % 2) * 4; j < w * 2 - 2; j += 8) {
        this.pixel(x + j, y - 4, 1, 4, wood);
        this.pixel(x + j + 1, y - 4, 4, 1, "#ffab5d");
      }
    }
    this.fire(-10, 1);
    c.save();
    c.transform(1, -0.28, 0, 1, 16, 6);
    wares(c, "brick", -2, -13, 0.82);
    wares(c, "brick", 0, 0, 1);
    c.restore();
    this.bush(-23, 6);
  }

  pitchworks() {
    const c = this.c;
    // A small tar kiln with its chimney, the pine grove and two open vats.
    if (this.draw) {
      this.draw(c, "spruce", 9, -6, 37);
      this.draw(c, "spruce", 24, 0, 21);
    } else {
      for (let i = 0; i < 4; i++) {
        const w = 7 + i * 3;
        poly(
          c,
          [
            [11, -51 + i * 8],
            [11 - w, -29 + i * 8],
            [11 + w, -29 + i * 8],
          ],
          "#367038",
          "#234433",
        );
      }
    }
    this.chimney(-12, -38);
    ellipse(c, -12, -12, 14, 18, "#3d2833");
    ellipse(c, -13, -13, 12, 16, "#776761");
    for (let i = 0; i < 3; i++) {
      const y = -24 + i * 6;
      line(
        c,
        [
          [-21, y],
          [-13, y + 2],
          [-2, y],
        ],
        "#392834",
        2,
      );
      this.pixel(-20, y + 2, 6, 1, "#e2af6a");
    }
    this.fire(-13, 2);
    wares(c, "resin", 18, 2, 0.81);
    wares(c, "resin", 6, 13, 0.95);
    this.bush(-24, 5);
  }

  coppersmith() {
    const c = this.c;
    this.chimney(-3, -53);
    this.cottage(copper);
    // Warm copper flashing, green patina and freshly cast bars.
    for (const i of [0, 8, 17]) {
      const x = -13 + i,
        y = -35 + Math.round(i / 0.72);
      line(
        c,
        [
          [x, y],
          [x + 25, y - 12],
        ],
        "#793536",
        3,
      );
      line(
        c,
        [
          [x, y - 1],
          [x + 25, y - 13],
        ],
        "#f68e4c",
        2,
      );
      this.pixel(x + 2, y - 2, 4, 1, "#fff0ae");
    }
    this.fire(-11, 4);
    wares(c, "copper", 12, 9);
    this.glint(17, -12);
    this.bush(-23, 4);
  }

  sandpit() {
    const c = this.c;
    // A sloping timber sieve over two heaps of quartz sand.
    wares(c, "sand", -9, -3, 1.52);
    this.beam(10, 4, 10, -32);
    this.beam(26, -2, 26, -37);
    this.beam(8, -33, 27, -39);
    this.beam(10, -21, 23, -36);
    const p = (u: number, v: number): Point => [
      u + 9 - v * 0.54,
      -27 - u * 0.4 + v,
    ];
    poly(c, [p(0, 0), p(20, 0), p(20, 22), p(0, 22)], "#995a35", wood);
    for (let i = 0; i <= 20; i += 4) {
      line(c, [p(i, 0), p(i, 22)], "#f0ae52", 1.3);
      line(c, [p(0, i), p(20, i)], "#cc8836", 1);
    }
    for (const i of [0, 20]) this.beam(...p(i, 0), ...p(i, 22));
    wares(c, "sand", 8, 11, 1.1);
    this.bush(-21, 6);
  }

  glassworks() {
    const c = this.c;
    this.chimney(5, -48);
    for (let i = 0; i < 7; i++) {
      const x = 6,
        y = -i * 5,
        w = 18 - (i - 2) ** 2 * 0.7;
      ellipse(c, x, y, w, 8, "#56283c");
      ellipse(c, x, y - 2, w - 1, 7, i % 2 ? "#a03d35" : "#c5502e");
      for (let j = 0; j < 4; j++) {
        const a = ((j + 0.6 + (i % 2) * 0.5) * Math.PI) / 4.5;
        const u = Math.round(x + w * Math.cos(a)) - 1,
          v = Math.round(y + Math.sin(a) * 7) - 4;
        this.pixel(u, v, 1, 3, wood);
        this.pixel(u + 1, v, 3, 1, "#ea8345");
      }
      this.pixel(x - Math.round(w) + 3, y - 3, 5, 2, "#f49b4d");
    }
    this.fire(5, 6);
    this.beam(-26, -6, -26, 1);
    this.beam(-10, 2, -10, 9);
    this.beam(-30, -6, -6, 6);
    wares(c, "glass", -18, 0, 1.12);
    this.glint(-20, -14);
    this.bush(22, 4);
  }

  crystal(x: number, y: number, width: number, tilt: number) {
    const c = this.c;
    c.save();
    c.translate(x, y);
    c.rotate(tilt);
    c.scale(width / 12, width / 12);
    poly(
      c,
      [
        [-6, -20],
        [0, -27],
        [6, -20],
        [6, -3],
        [0, 0],
        [-6, -3],
      ],
      "#73269c",
      "#431d52",
    );
    poly(
      c,
      [
        [-5, -20],
        [0, -18],
        [0, -2],
        [-5, -4],
      ],
      "#b856ee",
    );
    poly(
      c,
      [
        [-5, -20],
        [0, -26],
        [5, -20],
        [0, -17],
      ],
      "#e5afff",
    );
    poly(
      c,
      [
        [0, -26],
        [5, -20],
        [0, -17],
      ],
      "#9525d4",
    );
    this.pixel(-4, -20, 2, 12, "#f9d6ff");
    this.pixel(1, -15, 2, 13, "#9328d5");
    c.restore();
  }

  // The purple facets remain visible on both stages of the same deposit.
  gemVein() {
    const c = this.c;
    ellipse(c, 0, 4, 31, 11, "#33403871");
    if (this.draw) this.draw(c, "hill", -3, 12, 56);
    else {
      this.block(-5, -1, 18);
      this.block(10, -9, 16);
    }
    this.crystal(10, -18, 14, 0.48);
    this.crystal(-6, -19, 16, -0.16);
    this.crystal(-16, -6, 10, -0.62);
    this.crystal(10, 9, 10, 0.5);
    this.block(-7, 8, 6);
    this.glint(-10, -49);
    this.glint(21, -34);
  }

  gemMine() {
    const c = this.c;
    this.gemVein();
    poly(
      c,
      [
        [-19, 1],
        [-19, -19],
        [-9, -25],
        [7, -19],
        [7, 10],
      ],
      "#302037",
      dark,
    );
    this.beam(-19, -20, -19, 1);
    this.beam(6, -14, 6, 11);
    this.beam(-21, -21, 9, -12);
    this.beam(-19, -12, -13, -17);
    this.beam(0, -15, 6, -6);
    this.beam(-15, 0, -3, 6);
    for (const a of [-9, 1]) {
      ellipse(c, a, 9, 3, 3, dark);
      ellipse(c, a, 9, 1.6, 1.6, "#a19cb0");
    }
    this.crystal(-6, 1, 6, -0.38);
    this.crystal(-2, 3, 6, 0.22);
    poly(
      c,
      [
        [-14, -3],
        [5, 1],
        [3, 9],
        [-12, 6],
      ],
      "#a4592a",
      wood,
    );
    line(
      c,
      [
        [-13, -2],
        [4, 2],
      ],
      "#f39b45",
      2,
    );
    this.bush(22, 4);
  }
}

export function makeCraftTextures(scene: Phaser.Scene) {
  const draw = pixelKit(scene);
  const add = (name: string, paint: (shop: Workshop) => void) => {
    if (scene.textures.exists(name)) return;
    const tex = scene.textures.createCanvas(name, 112, 119)!;
    tex.context.translate(56, 98);
    paint(new Workshop(tex.context, draw));
    tex.refresh();
    tex.setFilter(nearest);
  };
  for (const [i, name] of MOUNTAIN_QUARRY_FRAMES.entries())
    add(name, (shop) => shop.mountainQuarry(i));
  for (const name of [...CRAFT_KEYS, "gemVein", "gemMine"] as const) {
    add(name, (shop) => {
      if (name !== "gemVein") shop.foundation();
      shop[name]();
    });
  }
}
