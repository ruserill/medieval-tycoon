import { staticTexture } from "./static-texture";
import type Phaser from "phaser";
import { isMountain, type Tile } from "./world";
import { type Ctx, type Point, ellipse, terrainVariant } from "./drawing";
import { pixelBrush } from "./iso-town";
import { nearest, pixelKit } from "./pixel-sprites";
import { diamond, die } from "./pixel-terrain";
import { soilAt } from "./soil";

// Body, lit rim, shaded rim, flecks of reflected light, dark flecks.
const waters = {
  sea: ["#2667c2", "#468ce0", "#184f9f", "#439ae0", "#1958a8"],
  lake: ["#26b7be", "#65daca", "#15939e", "#56d6c6", "#1a9da9"],
  coast: ["#31beda", "#86f1de", "#229bc5", "#6ae7e3", "#1eacc9"],
  fjord: ["#478cc7", "#81cce6", "#3768a7", "#7bbad8", "#2d78b5"],
  marsh: ["#469c88", "#70bea0", "#277865", "#6ec69b", "#318571"],
} as const;
const lands = {
  // Keep the original underlays for legacy sites. Their random draws also
  // seed the other biomes that follow them in makeBiomeTextures.
  sand: ["#efbd61", "#ffe892", "#cf8f43", "#ffdb80", "#df9e4c"],
  coast: ["#e8c77d", "#ffeea4", "#bc8d53", "#ffdf94", "#d4a466"],
  island: ["#a6d649", "#e1ec68", "#7cac42", "#cfed68", "#7db33b"],
  marsh: ["#75aa59", "#a9cf61", "#4d803b", "#95bc48", "#579445"],
  mountain: ["#9ca796", "#c5d5ac", "#727d80", "#bdc39d", "#7e8e83"],
  moor: ["#a69662", "#dbc174", "#776749", "#c3ae65", "#907452"],
  fjord: ["#70ac91", "#a3d8ac", "#548477", "#96cf9d", "#5a9985"],
  grove: ["#6bb841", "#a4db52", "#498b38", "#96d946", "#57a239"],
  downs: ["#b6cd53", "#e4e973", "#90a643", "#cde05d", "#a7bd3a"],
  meadow: ["#90ca46", "#c5ec60", "#6faf3c", "#b3de55", "#77b73a"],
} as const;
type Water = keyof typeof waters;
type Land = keyof typeof lands;
type Rand = ReturnType<typeof die>;

function rect(c: Ctx, x: number, y: number, w: number, h: number, ink: string) {
  c.fillStyle = ink;
  c.fillRect(x, y, w, h);
}

function lily(c: Ctx, x: number, y: number, flower: boolean) {
  rect(c, x - 4, y, 9, 2, "#266758");
  rect(c, x - 3, y - 2, 6, 3, "#90c840");
  rect(c, x - 4, y - 1, 4, 2, "#bbdc48");
  if (!flower) return;
  rect(c, x - 2, y - 3, 5, 2, "#da5b94");
  rect(c, x - 1, y - 4, 3, 2, "#ffd2cf");
  rect(c, x, y - 3, 1, 1, "#fff191");
}

function waves(c: Ctx, kind: Water, rand: Rand) {
  const [ink, light, shade, glint, deep] = waters[kind];
  diamond(c, 48, ink, light, shade);
  for (let i = 0; i < 38; i++) {
    const u = rand(35) - 17,
      v = rand(35) - 17;
    const x = u - v,
      y = Math.floor((u + v) / 2);
    const w = 2 + rand(6);
    rect(c, x - 3, y, w, 1, rand(3) ? glint : deep);
    if (i % 5) continue;
    if (kind === "sea") {
      rect(c, x - 7, y + 1, 4, 1, glint);
      rect(c, x - 4, y - 1, w, 1, "#84d9fb");
      rect(c, x + w - 5, y - 2, 4, 1, "#b2ebff");
      rect(c, x + w, y - 1, 3, 1, glint);
    } else if (kind === "fjord") {
      rect(c, x - 3, y + 1, w + 1, 1, deep);
      rect(c, x - 2, y, 4, 1, "#c0f1f8");
    } else {
      rect(c, x - 2, y - 1, 4, 1, light);
    }
  }
  if (kind === "marsh" || (kind === "lake" && !rand(3))) {
    const side = rand(2) ? 1 : -1;
    lily(c, side * 22, -3, true);
    lily(c, side * 14, -6, false);
    if (kind === "marsh") lily(c, -side * 21, 6, true);
  }
}

function reeds(c: Ctx, x: number, y: number, rand: Rand) {
  for (let j = 0; j < 4; j++) {
    const h = 3 + rand(6);
    const a = x - 4 + j * 2;
    rect(c, a, y - h, 2, h, "#385c29");
    rect(c, a, y - h, 1, h - 1, "#c1d449");
    if (h >= 6) {
      rect(c, a, y - h - 2, 2, 4, "#854323");
      rect(c, a, y - h - 2, 1, 2, "#e77b25");
    }
  }
}

function pool(c: Ctx, x: number, y: number, rand: Rand) {
  const w = 8 + rand(4);
  for (let j = -4; j <= 4; j++) {
    const r = w - Math.abs(j) * 2 + rand(3);
    rect(c, x - r, y + j, r * 2, 1, "#4f7934");
    if (Math.abs(j) < 4)
      rect(c, x - r + 1, y + j, r * 2 - 2, 1, j === 3 ? "#8bcc83" : "#3f9987");
  }
  rect(c, x + 3, y + 1, 4, 1, "#97e0c3");
  reeds(c, x - 6, y + 2, rand);
  if (rand(2)) lily(c, x + 3, y - 1, true);
}

function heather(c: Ctx, x: number, y: number, rand: Rand) {
  rect(c, x - 6, y, 14, 2, "#7f5a46");
  rect(c, x - 4, y - 1, 10, 3, "#65652e");
  for (let i = -5; i <= 5; i += 2) {
    const j = y - 2 - rand(3);
    rect(c, x + i, j, 2, 3, "#75436c");
    rect(c, x + i, j - 1, 2, 2, "#c161aa");
    rect(c, x + i, j - 2, 1, 1, rand(2) ? "#ffb0dd" : "#ffc0a8");
  }
}

function pebble(c: Ctx, x: number, y: number, r: number) {
  rect(c, x - r, y - r + 1, 2 * r + 1, r, "#565371");
  rect(c, x - r, y - r, 2 * r - 1, r, "#898ca2");
  rect(c, x - r + 1, y - r - 1, r, 1, "#ded6bf");
}

function blossom(c: Ctx, x: number, y: number, ink: string) {
  rect(c, x - 2, y, 5, 1, "#598f28");
  rect(c, x, y - 4, 1, 5, "#325c27");
  rect(c, x - 2, y - 4, 5, 1, ink);
  rect(c, x - 1, y - 5, 3, 3, ink);
  rect(c, x, y - 4, 1, 1, "#ffaf1d");
}

function earth(c: Ctx, kind: Land, rand: Rand) {
  const [ink, light, shade, glint, deep] = lands[kind];
  diamond(c, 48, ink, light, shade);
  const beach = kind === "coast" || kind === "sand";
  for (let i = 0; i < 64; i++) {
    const a = rand(37) - 18,
      b = rand(37) - 18;
    const x = a - b,
      y = Math.floor((a + b) / 2);
    rect(c, x - 1, y, 2 + rand(3), 1, rand(2) ? glint : deep);
    if (beach || i % 4) continue;
    rect(c, x, y - 1, 2, 2, shade);
    rect(c, x - 1, y - 2, 1, 2, glint);
    rect(c, x + 2, y - 3, 1, 2, light);
  }
  const side = rand(2) ? 1 : -1;
  if (kind === "marsh") {
    pool(c, -side * 18, 5, rand);
    pool(c, side * 15, -4, rand);
    reeds(c, side * 8, 14, rand);
  } else if (kind === "moor") {
    for (const [x, y] of [
      [-22, 5],
      [-11, 10],
      [21, 0],
      [5, -8],
    ])
      heather(c, side * x, y, rand);
  } else if (kind === "mountain" || kind === "fjord") {
    for (const [x, y] of [
      [-23, 4],
      [-28, 2],
      [9, 11],
      [18, -4],
    ])
      pebble(c, side * x, y, 1 + rand(3));
    rect(c, side * 17, 6, 6, 1, "#f0f7e4");
  } else if (beach || kind === "downs") {
    for (let i = 0; i < 3; i++) {
      const x = side * (i * 10 - 10),
        y = 9 * i - 9;
      for (let j = -9; j <= 9; j++) {
        const dy = Math.floor(Math.sin(j * 0.24) * 1.6) + y;
        rect(c, x + j, dy, 1, 2, deep);
        rect(c, x + j, dy - 1, 1, 1, glint);
      }
    }
    if (kind === "coast") {
      const x = side * 22;
      rect(c, x - 2, 4, 5, 2, "#a66145");
      rect(c, x - 1, 2, 4, 3, "#ff9773");
      rect(c, x, 2, 1, 2, "#ffe7ca");
      rect(c, x + 2, 3, 1, 2, "#fff4d8");
      for (const [u, v] of [
        [-23, 3],
        [-15, 5],
        [-20, 1],
      ])
        pebble(c, side * u, v, 1 + rand(2));
    }
  } else if (kind === "grove") {
    for (const [x, y] of [
      [-22, 3],
      [-18, 5],
      [16, 8],
    ]) {
      rect(c, side * x, y - 1, 2, 3, "#fff1c8");
      rect(c, side * x - 1, y - 2, 4, 2, "#d4431f");
      rect(c, side * x, y - 3, 2, 1, "#ff8956");
    }
  } else {
    const petals = kind === "island" ? "#ff9049" : "#fff7dd";
    for (const [x, y] of [
      [-20, 6],
      [-15, 4],
      [12, -7],
      [26, 1],
    ])
      blossom(c, side * x, y, petals);
  }
}

// Horizontal and vertical neighbours on the projected grid advance by one
// and two respectively. Use tile coordinates, before the 48 × 24 projection.
export function mountainVariant({ x, y }: Pick<Tile, "x" | "y">) {
  const phase = x + Math.floor((x + y) / 2);
  return ((phase % 3) + 3) % 3;
}

export function mountainTexture(t: Pick<Tile, "x" | "y">) {
  const v = mountainVariant(t);
  return v ? "mountain-" + v : "mountain";
}

export const MOUNTAIN_QUARRY_FRAMES = [
  "mountain-quarry",
  "mountain-quarry-1",
  "mountain-quarry-2",
] as const;

export function quarryTexture(t: Tile) {
  return isMountain(t) ? MOUNTAIN_QUARRY_FRAMES[mountainVariant(t)] : "quarry";
}

// A pair of rounded crags on a 96 × 48 diamond. Keep the ridge line and
// the two grass shelves in place as the player restores the tile.
export function paintCrags(
  c: Ctx,
  variant: number,
  state: "open" | "ruined" | "quarry",
) {
  const fog = state === "ruined";
  c.save();
  if (variant === 1) c.scale(-1, 1);
  const { poly, dot } = pixelBrush(c);
  const face = (colour: string, ...points: Point[]) =>
    poly(points, colour, colour);
  const [ink, cleft, shade, stone, sun, glint] = fog
    ? ["#3e3642", "#564955", "#6d6067", "#877879", "#a5968a", "#c9b698"]
    : ["#493e38", "#605351", "#81716a", "#a19082", "#c4ae94", "#e2cbab"];
  const [root, moss, grass, leaf] = fog
    ? ["#524745", "#786147", "#a08050", "#c1985a"]
    : ["#3b5d31", "#598035", "#86ac39", "#bad54d"];
  const rear = [-40, -36, -49][variant];
  const top = [-57, -55, -51][variant];
  ellipse(c, 1, 1, 37, 13, "#31253872");

  // Secondary summit and the cleft between the peaks.
  face(
    ink,
    [1, -8],
    [6, rear + 9],
    [15, rear + 1],
    [19, rear],
    [24, rear],
    [29, rear + 4],
    [32, -23],
    [36, -19],
    [39, -4],
    [29, 3],
    [8, 6],
  );
  face(
    shade,
    [4, -7],
    [8, rear + 10],
    [16, rear + 3],
    [23, rear + 2],
    [27, rear + 5],
    [30, -21],
    [34, -18],
    [37, -4],
    [24, 3],
  );
  face(
    stone,
    [7, -18],
    [8, rear + 10],
    [16, rear + 3],
    [23, rear + 2],
    [21, rear + 10],
    [23, -21],
    [15, -14],
    [17, -10],
    [8, -6],
  );
  face(
    sun,
    [9, rear + 10],
    [16, rear + 3],
    [23, rear + 2],
    [26, rear + 6],
    [20, rear + 6],
    [16, rear + 12],
    [16, -20],
    [10, -15],
  );
  face(
    glint,
    [12, rear + 7],
    [16, rear + 3],
    [22, rear + 2],
    [20, rear + 4],
    [16, rear + 5],
    [13, rear + 9],
  );
  face(
    cleft,
    [25, rear + 9],
    [30, -20],
    [32, -16],
    [33, -10],
    [25, -8],
    [18, -13],
    [21, -16],
    [25, -15],
    [23, -23],
  );
  face(root, [18, -18], [22, -23], [30, -25], [34, -21], [34, -18], [24, -17]);
  face(moss, [19, -19], [22, -23], [29, -24], [33, -21], [29, -21], [27, -19]);
  face(grass, [20, -21], [23, -23], [29, -24], [30, -22], [27, -22], [25, -21]);

  // Exposed warm grey rock on the high ridge. The western face catches light.
  face(
    ink,
    [-38, -3],
    [-36, -17],
    [-31, -23],
    [-28, -36],
    [-23, -41],
    [-20, top + 7],
    [-13, top + 1],
    [-9, top],
    [-5, top],
    [2, top + 3],
    [6, -43],
    [9, -39],
    [10, -30],
    [15, -25],
    [20, -8],
    [11, 8],
    [-18, 10],
  );
  face(
    shade,
    [-36, -4],
    [-34, -16],
    [-29, -22],
    [-26, -35],
    [-21, -40],
    [-18, top + 8],
    [-12, top + 3],
    [-5, top + 2],
    [1, top + 5],
    [4, -42],
    [7, -38],
    [8, -29],
    [13, -24],
    [17, -7],
    [9, 6],
    [-15, 8],
  );
  face(
    stone,
    [-35, -6],
    [-29, -21],
    [-26, -35],
    [-21, -40],
    [-18, top + 8],
    [-12, top + 3],
    [-5, top + 2],
    [-7, -41],
    [-3, -36],
    [-3, -25],
    [2, -17],
    [-6, -2],
    [-19, 7],
  );
  face(
    sun,
    [-27, -27],
    [-26, -35],
    [-21, -40],
    [-18, top + 8],
    [-12, top + 3],
    [-5, top + 2],
    [0, top + 5],
    [-5, top + 8],
    [-9, -41],
    [-15, -36],
    [-14, -29],
    [-21, -23],
    [-20, -30],
  );
  face(
    glint,
    [-22, -39],
    [-18, top + 8],
    [-12, top + 3],
    [-6, top + 2],
    [-8, top + 5],
    [-14, top + 7],
    [-16, -42],
    [-21, -37],
  );
  face(
    cleft,
    [0, top + 9],
    [4, -42],
    [6, -37],
    [4, -34],
    [8, -29],
    [10, -16],
    [1, -28],
    [0, -36],
    [-3, -39],
    [1, -39],
  );
  face(shade, [-15, -38], [-10, -43], [-12, -36], [-10, -34], [-14, -28]);
  face(sun, [-7, -31], [-5, -35], [-4, -27], [-2, -22], [-7, -14], [-10, -19]);
  face(
    cleft,
    [-10, -25],
    [-14, -20],
    [-16, -12],
    [-9, -15],
    [-7, -20],
    [-11, -18],
  );
  face(shade, [-20, -10], [-17, -19], [-18, -9], [-13, -7], [-16, -1]);

  // Grass follows the fault lines. The wider paired summit has a grassy
  // crown, the mirrored outcrop a descending seam of moss just below it.
  if (variant === 2) {
    face(
      root,
      [-21, top + 11],
      [-19, top + 6],
      [-12, top + 1],
      [-7, top + 1],
      [1, top + 4],
      [2, top + 10],
      [-3, top + 8],
      [-11, top + 9],
      [-14, top + 13],
    );
    face(
      moss,
      [-20, top + 9],
      [-18, top + 5],
      [-11, top + 1],
      [-6, top + 1],
      [0, top + 4],
      [-5, top + 6],
      [-12, top + 6],
      [-14, top + 10],
    );
    face(
      grass,
      [-18, top + 6],
      [-12, top + 2],
      [-7, top + 1],
      [-3, top + 4],
      [-12, top + 4],
      [-15, top + 7],
    );
    dot([-11, top], leaf, 2, 3);
    dot([-8, top + 2], leaf, 2, 1);
    dot([-18, top + 10], moss, 2, 4);
  }
  if (variant === 1) {
    face(
      root,
      [-23, -41],
      [-17, -44],
      [-11, -43],
      [-5, -45],
      [-7, -39],
      [-13, -34],
      [-15, -38],
      [-21, -37],
    );
    face(
      moss,
      [-22, -41],
      [-16, -44],
      [-11, -43],
      [-6, -45],
      [-9, -41],
      [-14, -38],
      [-15, -40],
      [-20, -39],
    );
    face(grass, [-21, -41], [-17, -44], [-9, -43], [-14, -41]);
    dot([-16, -45], leaf, 2, 3);
    dot([-12, -41], grass, 2, 3);
    dot([-19, -38], moss, 2, 4);
    face(root, [-33, -18], [-28, -24], [-20, -24], [-20, -19], [-26, -19]);
    face(grass, [-31, -20], [-28, -24], [-22, -24], [-27, -21]);
  } else {
    face(
      root,
      [-32, -24],
      [-26, -29],
      [-20, -29],
      [-17, -32],
      [-11, -33],
      [-12, -29],
      [-15, -26],
      [-23, -24],
      [-26, -20],
      [-30, -20],
    );
    face(
      moss,
      [-31, -24],
      [-26, -29],
      [-20, -29],
      [-16, -32],
      [-11, -32],
      [-14, -29],
      [-21, -27],
      [-25, -24],
      [-28, -23],
    );
    face(
      grass,
      [-30, -25],
      [-26, -29],
      [-20, -29],
      [-16, -32],
      [-14, -31],
      [-20, -27],
      [-25, -27],
    );
    face(leaf, [-28, -26], [-26, -29], [-23, -29], [-21, -28], [-25, -28]);
    dot([-24, -31], grass, 2, 2);
    dot([-17, -33], leaf, 2, 2);
    dot([-28, -23], moss, 2, 4);
    dot([-18, -26], moss, 2, 3);
  }

  // The quarry replaces this entire foreground with an excavated terrace.
  if (state === "quarry") {
    c.restore();
    return;
  }

  // The toe of the mountain meets the two front edges at a 2:1 incline.
  face(
    ink,
    [-39, -3],
    [-36, -16],
    [-29, -22],
    [-22, -20],
    [-18, -9],
    [-11, -6],
    [-7, -12],
    [2, -16],
    [7, -20],
    [15, -21],
    [21, -13],
    [29, -11],
    [32, -5],
    [27, 6],
    [5, 16],
    [-4, 17],
    [-24, 9],
  );
  face(
    shade,
    [-37, -4],
    [-34, -15],
    [-28, -20],
    [-23, -18],
    [-20, -8],
    [-11, -4],
    [-6, -10],
    [4, -15],
    [8, -18],
    [14, -19],
    [19, -11],
    [27, -9],
    [30, -5],
    [25, 4],
    [4, 14],
    [-4, 15],
    [-24, 7],
  );
  face(
    stone,
    [-37, -4],
    [-34, -15],
    [-28, -20],
    [-23, -18],
    [-26, -12],
    [-29, -8],
    [-28, -2],
    [-30, 1],
  );
  face(
    sun,
    [-36, -9],
    [-34, -15],
    [-28, -20],
    [-23, -18],
    [-29, -16],
    [-31, -11],
  );
  face(
    cleft,
    [-23, -14],
    [-21, -7],
    [-12, -3],
    [-15, 3],
    [-23, 2],
    [-26, -4],
    [-22, -7],
  );
  face(
    cleft,
    [10, -15],
    [14, -17],
    [19, -11],
    [27, -9],
    [30, -5],
    [24, 4],
    [9, 11],
    [12, 3],
    [10, -3],
    [17, -8],
    [12, -9],
  );
  face(
    stone,
    [-15, 6],
    [-9, -6],
    [-4, -10],
    [5, -14],
    [9, -17],
    [11, -15],
    [7, -10],
    [5, -3],
    [8, 2],
    [4, 11],
    [-3, 14],
    [-8, 9],
  );
  face(
    sun,
    [-12, 4],
    [-9, -6],
    [-4, -10],
    [5, -14],
    [9, -17],
    [7, -11],
    [0, -7],
    [-4, -1],
    [-5, 7],
  );
  face(glint, [-10, -2], [-8, -7], [-2, -10], [1, -10], [-5, -6]);
  face(
    root,
    [-3, -16],
    [2, -20],
    [8, -21],
    [12, -24],
    [19, -22],
    [22, -17],
    [19, -12],
    [13, -13],
    [10, -17],
    [2, -14],
  );
  face(
    moss,
    [-2, -17],
    [3, -20],
    [9, -21],
    [12, -24],
    [19, -22],
    [21, -17],
    [15, -15],
    [12, -18],
    [5, -17],
  );
  face(
    grass,
    [-1, -17],
    [4, -20],
    [9, -21],
    [12, -23],
    [18, -22],
    [18, -20],
    [13, -21],
    [9, -18],
  );
  dot([13, -24], grass, 2, 3);
  dot([17, -18], grass, 2, 2);
  dot([7, -21], leaf, 3, 1);
  dot([3, -19], leaf, 2, 1);
  dot([14, -21], leaf, 2, 2);
  face(
    root,
    [-34, -3],
    [-26, -6],
    [-19, -2],
    [-11, -4],
    [-7, 1],
    [-14, 6],
    [-24, 6],
    [-29, 3],
  );
  face(
    moss,
    [-34, -3],
    [-25, -5],
    [-20, -2],
    [-11, -4],
    [-9, 0],
    [-15, 3],
    [-24, 4],
    [-28, 2],
  );
  face(
    grass,
    [-32, -3],
    [-25, -5],
    [-21, -2],
    [-13, -3],
    [-11, -1],
    [-18, 1],
    [-25, -1],
    [-29, 0],
  );
  dot([-24, -6], grass, 2, 3);
  dot([-31, -3], leaf, 3, 1);
  if (variant === 2) {
    face(
      root,
      [-7, 8],
      [-5, 3],
      [2, 1],
      [9, 2],
      [13, -1],
      [15, 3],
      [10, 7],
      [2, 6],
    );
    face(moss, [-6, 6], [-3, 3], [3, 1], [9, 2], [13, 0], [11, 4], [1, 4]);
    face(grass, [-3, 4], [1, 1], [8, 2], [4, 3]);
    dot([4, 0], grass, 1, 2);
    dot([0, 2], leaf, 2, 1);
  } else {
    face(shade, [2, -1], [4, -4], [2, 4], [4, 7], [-2, 11], [1, 6], [-1, 6]);
    dot([0, 1], sun, 1, 2);
    dot([-8, -5], glint, 2, 1);
  }
  c.restore();
}

function mountain(c: Ctx, draw: ReturnType<typeof pixelKit>, v: number) {
  paintCrags(c, v, "open");
  const side = v === 1 ? -1 : 1;
  if (draw) {
    if (v === 2) {
      draw(c, "bush", 24, 6, 14);
      draw(c, "spruce", -21, 8, 15);
      draw(c, "bush", -13, 12, 8);
    } else {
      draw(c, "spruce", side * 25, 6, v === 1 ? 18 : 16);
      draw(c, "bush", -side * 19, 9, 14);
      draw(c, "bush", side * 11, 13, 9);
    }
  }
}

export function makeBiomeTextures(scene: Phaser.Scene) {
  const draw = pixelKit(scene);
  const add = (
    name: string,
    w: number,
    h: number,
    x: number,
    y: number,
    paint: (c: Ctx) => void,
  ) => {
    if (scene.textures.exists(name)) return;
    const texture = staticTexture(scene.textures, name, w, h, (c) => {
      c.translate(x, y);
      paint(c);
    });
    texture.setFilter(nearest);
  };
  for (let i = 0; i < 3; i++) {
    const rand = die(2394 + 149 * i);
    for (const key of Object.keys(lands) as Land[])
      add("land-" + key + i, 100, 58, 50, 26, (c) => earth(c, key, rand));
    for (const key of Object.keys(waters) as Water[])
      add("water-" + key + i, 100, 58, 50, 26, (c) => waves(c, key, rand));
    add(i ? "mountain-" + i : "mountain", 112, 119, 56, 98, (c) =>
      mountain(c, draw, i),
    );
  }
}

// P04 and B03 each have three coordinate-stable variants. Dry ground has
// a fourth, level bed under roads. Preserve old sites on legacy marshes.
export function soilTexture(t: Tile) {
  if (!t.revealed) return;
  const soil = soilAt(t);
  if (!soil || (t.building && (t.biome !== "sand" || t.building !== "road"))) return;
  return "land-" + soil + "-" + (t.building === "road" ? "road" : terrainVariant(t));
}

export function biomeTexture(t: Tile) {
  if (!t.revealed || !t.biome) return;
  const ground = soilTexture(t);
  if (ground) return ground;
  const water = t.terrain === "water";
  const name =
    (t.biome === "island" && water) || (t.biome === "sea" && !water)
      ? "coast"
      : t.biome;
  if (!Object.hasOwn(water ? waters : lands, name)) return;
  return (water ? "water-" : "land-") + name + terrainVariant(t);
}
