import type Phaser from "phaser";
import { type Ctx, type Point, ellipse, line, poly } from "./drawing";
import { type Specialty } from "./world";

// Keep Phaser out of the standalone restart screen, which imports the same art.
export const nearest: Phaser.Textures.FilterMode.NEAREST = 1;

// Source rectangles are measured to the opaque silhouettes, rather than to
// nominal grid lines. Every use below positions a sprite by its feet.
const valley = {
  oak: [46, 29, 241, 270],
  spruce: [374, 29, 204, 264],
  hill: [662, 72, 242, 198],
  vein: [979, 68, 234, 204],
  house: [35, 338, 261, 271],
  farm: [335, 344, 265, 255],
  lumber: [644, 344, 279, 259],
  mine: [954, 332, 286, 284],
  tower: [80, 632, 167, 303],
  windmill: [354, 635, 209, 297],
  chapel: [663, 632, 243, 301],
  orchard: [971, 651, 250, 278],
  well: [54, 976, 221, 254],
  garden: [337, 1001, 266, 215],
  lantern: [710, 981, 141, 244],
  bush: [975, 1001, 243, 200],
} as const;

const settlements = {
  hut: [30, 54, 258, 241],
  thatch: [337, 49, 265, 247],
  porch: [649, 19, 273, 288],
  ruin: [958, 49, 276, 247],
  manor: [26, 330, 273, 300],
  hall: [329, 328, 283, 297],
  keep: [649, 337, 271, 293],
  turret: [1003, 330, 187, 297],
  pig: [54, 728, 202, 153],
  shelter: [331, 656, 272, 257],
  stall: [654, 658, 267, 264],
  cart: [964, 674, 262, 230],
  mill: [58, 944, 200, 287],
  hay: [338, 992, 264, 229],
  linden: [656, 961, 254, 272],
  flowers: [969, 1005, 253, 200],
} as const;

const frames = { ...valley, ...settlements };
type Icon = keyof typeof frames;
export function pixelKit(scene: Phaser.Scene) {
  if (
    !scene.textures.exists("valley-sprites") ||
    !scene.textures.exists("settlement-sprites")
  )
    return;
  const land = scene.textures
    .get("valley-sprites")
    .getSourceImage() as HTMLImageElement;
  const towns = scene.textures
    .get("settlement-sprites")
    .getSourceImage() as HTMLImageElement;
  return (
    ctx: Ctx,
    key: Icon,
    x: number,
    y: number,
    width: number,
    mirror = false,
  ) => {
    const [u, v, w, h] = frames[key];
    const height = Math.round((width * h) / w);
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.translate(x, y);
    if (mirror) ctx.scale(-1, 1);
    ctx.drawImage(
      key in valley ? land : towns,
      u - 1,
      v - 1,
      w + 2,
      h + 2,
      -Math.round(width / 2),
      -height,
      width,
      height,
    );
    ctx.restore();
  };
}

type Paint = NonNullable<ReturnType<typeof pixelKit>>;
function shadow(c: Ctx, x: number, y: number, r: number) {
  ellipse(c, x + 2, y, r, r * 0.34, "#25443162");
  ellipse(c, x, y, r * 0.77, r * 0.24, "#1d35285b");
}

function patch(c: Ctx, x: number, y: number, r: number, colour = "#dbab64") {
  const lip: Point[] = [
    [x - r, y],
    [x, y + r * 0.5],
    [x + r, y],
  ];
  poly(c, [[x, y - r * 0.5], ...lip], colour, "#745332b0");
  line(c, lip, "#764531a9", 1.3);
}

function plants(c: Ctx, draw: Paint, kind: "forest" | "pines", variant = 0) {
  const pine = kind === "pines";
  shadow(c, -12, 1, 25);
  shadow(c, 13, 5, 21);
  if (variant === 1) {
    draw(c, pine ? "spruce" : "oak", 11, -4, pine ? 35 : 39);
    draw(c, pine ? "spruce" : "linden", -17, 5, pine ? 32 : 37, true);
    draw(c, "spruce", 9, 14, 32);
    draw(c, "bush", 27, 6, 12);
    draw(c, "flowers", -7, 13, 9);
    return;
  }
  if (variant === 2) {
    draw(c, "spruce", -10, -6, 32);
    draw(c, pine ? "spruce" : "linden", 18, 2, pine ? 28 : 37);
    draw(c, pine ? "spruce" : "oak", -6, 14, pine ? 35 : 40);
    draw(c, "bush", -24, 8, 14);
    draw(c, "flowers", 14, 12, 10);
    return;
  }
  draw(c, pine ? "spruce" : "linden", 2, -8, pine ? 33 : 34);
  draw(c, pine ? "spruce" : "oak", -19, 3, pine ? 31 : 35);
  draw(c, "spruce", 20, 4, 29, pine);
  draw(c, pine ? "spruce" : "oak", 0, 15, pine ? 30 : 34, true);
  draw(c, "bush", -16, 11, 13);
}

function blade(c: Ctx) {
  for (let i = 0; i < 4; i++) {
    c.rotate(Math.PI / 2);
    poly(
      c,
      [
        [-1, -3],
        [6, -8],
        [6, -29],
        [-1, -27],
      ],
      "#ffeec1",
      "#552f22",
    );
    for (let d = 9; d <= 26; d += 4)
      line(
        c,
        [
          [0, -d],
          [5, -d - 1],
        ],
        "#d89758",
        1,
      );
    line(
      c,
      [
        [-1, 0],
        [-1, -27],
      ],
      "#552f22",
      3,
    );
    line(
      c,
      [
        [-1, 0],
        [-1, -27],
      ],
      "#d28a3c",
      1,
    );
  }
  ellipse(c, 0, 0, 4.5, 4.5, "#602b20");
  ellipse(c, -0.5, -0.5, 3, 3, "#df8a3f");
  ellipse(c, -1, -1, 1.3, 1.3, "#ffcf68");
}

// The animated mill's axle is at (-6.93, -32.52) in scene coordinates.
function mill(c: Ctx, draw: Paint, still: boolean) {
  shadow(c, 2, 1, 28);
  draw(c, "spruce", -19, 0, 19);
  draw(c, "mill", 7, 8, 55);
  draw(c, "bush", 22, 7, 13);
  if (still) {
    c.save();
    c.translate(-7, -33);
    c.rotate(0.64);
    blade(c);
    c.restore();
  }
}

export function ruinedHut(c: Ctx, draw: Paint) {
  shadow(c, 50, 29, 30);
  draw(c, "ruin", 50, 39, 56);
}

function deadTree(c: Ctx, x: number, y: number, scale: number) {
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  shadow(c, 0, 0, 8);
  const wood: Point[][] = [
    [
      [0, 0],
      [-2, -10],
      [2, -22],
      [0, -30],
    ],
    [
      [-1, -14],
      [-9, -19],
      [-11, -26],
    ],
    [
      [-7, -18],
      [-13, -18],
    ],
    [
      [1, -20],
      [10, -23],
      [13, -29],
    ],
    [
      [8, -22],
      [7, -28],
    ],
  ];
  for (const [i, branch] of wood.entries()) {
    line(c, branch, "#442939", i ? 3 : 6);
    line(
      c,
      branch.map(([u, v]) => [u - 1, v - 0.75]),
      "#ac6442",
      i ? 1 : 2,
    );
  }
  for (const [a, b] of [
    [-12, -26],
    [-15, -19],
    [10, -31],
    [3, -29],
  ]) {
    c.fillStyle = "#bc6933";
    c.fillRect(a, b, 4, 3);
    c.fillStyle = "#eea74e";
    c.fillRect(a, b, 2, 1);
  }
  c.restore();
}

function remnant(c: Ctx, draw: Paint, kind: string) {
  patch(c, 0, 1, 39, "#976a50");
  shadow(c, 0, 2, 28);
  if (kind === "ruined-orchard") {
    deadTree(c, 4, -6, 1);
    deadTree(c, -15, 3, 0.84);
    deadTree(c, 13, 9, 0.78);
    for (const [x, y] of [
      [-10, 9],
      [-6, 7],
      [6, 5],
      [19, 4],
      [-14, -3],
    ]) {
      c.fillStyle = "#632834";
      c.fillRect(x - 2, y - 2, 5, 4);
      c.fillStyle = "#cb4828";
      c.fillRect(x - 1, y - 2, 3, 3);
      c.fillStyle = "#fdb844";
      c.fillRect(x - 1, y - 2, 1, 1);
    }
    return;
  }
  if (kind === "ruined-chapel") {
    line(
      c,
      [
        [13, -23],
        [16, -51],
      ],
      "#593529",
      4,
    );
    line(
      c,
      [
        [9, -46],
        [22, -44],
      ],
      "#744127",
      4,
    );
    line(
      c,
      [
        [9, -47],
        [22, -45],
      ],
      "#ffc459",
      1,
    );
  }
  draw(c, "ruin", 2, 10, 49);
  if (kind === "ruined-windmill") {
    c.save();
    c.translate(-11, -9);
    c.scale(0.72, 0.72);
    c.rotate(-0.43);
    blade(c);
    c.restore();
  }
  draw(c, "hill", 16, 11, 13);
}

function single(c: Ctx, draw: Paint, kind: string) {
  switch (kind) {
    case "ruined-orchard":
    case "ruined-windmill":
    case "ruined-chapel":
      remnant(c, draw, kind);
      break;
    case "pines":
    case "forest":
      plants(c, draw, kind);
      break;
    case "meadow":
      draw(c, "flowers", -15, -3, 13);
      draw(c, "flowers", 14, 10, 9, true);
      break;
    case "hill":
    case "vein":
      shadow(c, 0, 3, 31);
      draw(c, kind, 0, 13, kind === "vein" ? 56 : 54);
      draw(c, "flowers", -20, 10, 10);
      break;
    case "tower":
    case "tower-scout":
      shadow(c, 0, 1, 30);
      draw(c, "hill", -8, 11, 46);
      draw(c, "tower", 3, 6, 40);
      if (kind === "tower-scout") {
        c.fillStyle = "#542a21";
        c.fillRect(-6, -44, 8, 8);
        c.fillStyle = "#2b7988";
        c.fillRect(-5, -41, 6, 5);
        c.fillStyle = "#ffcc89";
        c.fillRect(-5, -44, 5, 4);
        c.fillStyle = "#542a21";
        c.fillRect(-5, -42, 1, 1);
        c.fillRect(-2, -42, 1, 1);
        c.fillStyle = "#883424";
        c.fillRect(-7, -46, 9, 2);
        c.fillStyle = "#ed8037";
        c.fillRect(-5, -48, 5, 3);
      }
      draw(c, "bush", 19, 9, 13);
      break;
    case "mine":
      shadow(c, 0, 1, 31);
      draw(c, "mine", 0, 15, 62);
      break;
    case "village":
      shadow(c, 0, 3, 30);
      draw(c, "linden", -22, 5, 20);
      draw(c, "hut", 2, 12, 52);
      draw(c, "bush", -19, 11, 13);
      break;
    case "house":
      shadow(c, 0, 3, 31);
      draw(c, "oak", 19, 0, 22);
      draw(c, "house", -3, 13, 52);
      draw(c, "bush", 19, 9, 16);
      draw(c, "flowers", -21, 10, 8);
      break;
    case "farm":
    case "lumber":
      patch(c, 0, 0, 37);
      shadow(c, 0, 1, 29);
      draw(c, kind, -1, 13, 58);
      if (kind === "farm") draw(c, "hay", 16, 12, 16);
      else draw(c, "spruce", -24, 4, 16);
      break;
    case "well":
    case "garden":
    case "lantern":
      shadow(c, 0, 2, 19);
      draw(c, kind, 0, 9, kind === "well" ? 33 : kind === "garden" ? 41 : 20);
      if (kind === "lantern") draw(c, "bush", -9, 9, 12);
      break;
    case "orchard":
      shadow(c, 0, 2, 30);
      draw(c, "orchard", 2, -8, 31);
      draw(c, "orchard", -15, 8, 30, true);
      draw(c, "orchard", 13, 11, 29);
      break;
    case "chapel":
      shadow(c, 0, 0, 30);
      draw(c, "spruce", -21, 0, 23);
      draw(c, "chapel", 2, 12, 51);
      draw(c, "bush", 17, 11, 16);
      break;
    case "mill-base":
    case "windmill":
      mill(c, draw, kind === "windmill");
      break;
  }
}

export function paintFigures(
  scene: Phaser.Scene,
  draw: Paint,
  anchors: Record<string, Point>,
  ranks: number,
) {
  function figure(
    name: string,
    w: number,
    h: number,
    center: Point,
    paint: (c: Ctx) => void,
  ) {
    if (scene.textures.exists(name)) return;
    const tex = scene.textures.createCanvas(name, w, h)!;
    const c = tex.context;
    c.translate(Math.round(center[0]), Math.round(center[1]));
    paint(c);
    tex.refresh();
    tex.setFilter(nearest);
  }
  for (const name of [
    "forest",
    "pines",
    "meadow",
    "hill",
    "vein",
    "tower",
    "tower-scout",
    "mine",
    "house",
    "farm",
    "lumber",
    "well",
    "garden",
    "lantern",
    "chapel",
    "orchard",
    "windmill",
    "mill-base",
    "village",
    "ruined-orchard",
    "ruined-windmill",
    "ruined-chapel",
  ]) {
    const [x, y] = anchors[name] ?? [80, 140];
    figure(name, 112, 119, [x * 0.7, y * 0.7], (c) => single(c, draw, name));
    if (name === "forest" || name === "pines")
      for (let variant = 1; variant <= 2; variant++)
        figure(name + "-" + variant, 112, 119, [x * 0.7, y * 0.7], (c) =>
          plants(c, draw, name, variant),
        );
  }
  figure("mill-sails", 62, 62, [31, 31], blade);
  for (let rank = 1; rank <= ranks; rank++) {
    const [x, y] = anchors.manor;
    figure(`manor${rank}`, 130, 143, [x * 0.65, y * 0.65], (c) => {
      c.scale(0.65, 0.65);
      paintCapital(c, draw, rank, "#f4af36");
    });
  }
}

function banner(c: Ctx, x: number, y: number, colour: string) {
  c.save();
  c.translate(x, y);
  c.fillStyle = "#573522";
  c.fillRect(-1, -18, 2, 21);
  c.fillStyle = "#ffc03b";
  c.fillRect(-1, -20, 3, 3);
  poly(
    c,
    [
      [1, -17],
      [10, -15],
      [19, -16],
      [16, -11],
      [19, -6],
      [11, -5],
      [1, -7],
    ],
    colour,
    "#542d23",
  );
  line(
    c,
    [
      [2, -16],
      [11, -14],
      [17, -15],
    ],
    "#fff2bc",
    1,
  );
  poly(
    c,
    [
      [6, -11],
      [9, -14],
      [12, -11],
      [9, -8],
    ],
    "#fff3c1",
  );
  c.restore();
}

function fenceRail(c: Ctx, x: number, y: number, steps: number, side: number) {
  c.save();
  c.translate(x, y);
  c.scale(side, 1);
  for (const z of [-3, -7]) {
    line(
      c,
      [
        [0, z],
        [steps * 6, steps * 3 + z],
      ],
      "#563821",
      3,
    );
    line(
      c,
      [
        [0, z - 1],
        [steps * 6, steps * 3 + z - 1],
      ],
      "#e79645",
      1,
    );
  }
  for (let i = 0; i <= steps; i++) {
    c.fillStyle = "#613421";
    c.fillRect(i * 6 - 1, i * 3 - 10, 3, 11);
    c.fillStyle = "#d58438";
    c.fillRect(i * 6 - 1, i * 3 - 9, 1, 9);
    c.fillStyle = "#ffcc78";
    c.fillRect(i * 6 - 1, i * 3 - 10, 3, 2);
  }
  c.restore();
}

// The outer third of the 2×2 footprint is transparent on the map.
// This lets the actual streets enter the courtyard from any of its eight gates.
function yard(c: Ctx, capital: boolean) {
  patch(c, 0, 0, capital ? 59 : 54, "#eeb769");
  for (let i = 0; i < 42; i++) {
    const x = ((i * 35) % 101) - 50,
      y = ((i * 23) % 49) - 24;
    if (Math.abs(x) + 2 * Math.abs(y) > 50) continue;
    c.fillStyle = i % 3 ? "#ffdb8d" : "#c88745";
    c.fillRect(x, y, 3, 1);
  }
}

function palisade(c: Ctx, side: number) {
  c.save();
  c.scale(side, 1);
  shadow(c, 49, 14, 16);
  for (let i = 0; i < 8; i++) {
    const x = 65 - i * 4,
      y = 8 + i * 2;
    const top = y - 12 - (i % 3 === 0 ? 2 : 0);
    c.fillStyle = "#54291e";
    c.fillRect(x - 2, top, 5, y - top);
    c.fillRect(x - 1, top - 2, 3, 2);
    c.fillStyle = side < 0 ? "#bf642f" : "#8a4122";
    c.fillRect(x - 1, top, 3, y - top - 1);
    c.fillStyle = side < 0 ? "#ffbb52" : "#e58833";
    c.fillRect(x - 1, top, 1, y - top - 2);
    c.fillRect(x - 1, top - 1, 3, 2);
  }
  line(
    c,
    [
      [66, 2],
      [36, 17],
    ],
    "#5b3023",
    3,
  );
  line(
    c,
    [
      [66, 1],
      [36, 16],
    ],
    "#ee9749",
    1,
  );
  c.restore();
}

export function paintCapital(
  c: Ctx,
  draw: Paint,
  level: number,
  colour: string,
) {
  if (level < 8) return farmstead(c, draw, level, colour);
  yard(c, true);
  shadow(c, 0, -1, 50);
  draw(c, "tower", -44, 0, level === 9 ? 37 : 33);
  draw(c, level === 9 ? "manor" : "house", 43, 0, 43);
  draw(c, level === 9 ? "hall" : "manor", 0, 6, level === 9 ? 77 : 67);
  banner(c, -7, level === 9 ? -66 : -54, colour);
  for (const side of [-1, 1]) {
    draw(c, "bush", side * 63, 3, 17);
    if (level === 9) palisade(c, side);
    else fenceRail(c, side * 61, 10, 5, -side);
    draw(c, "flowers", side * 49, 17, 10);
    if (level === 9) draw(c, "lantern", side * 15, 23, 13, side < 0);
  }
  draw(c, "well", -29, 14, 18);
  draw(c, "hay", 28, 16, 19);
  draw(c, "flowers", 2, 35, 13, true);
}

function vegetablePlot(c: Ctx, x: number, y: number) {
  patch(c, x, y, 17, "#945532");
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 4; i++) {
      const a = x + (i - row) * 4 - 2,
        b = y + (i + row) * 2 - 5;
      c.fillStyle = "#456325";
      c.fillRect(a - 2, b - 2, 4, 3);
      c.fillStyle = "#ace03d";
      c.fillRect(a - 1, b - 3, 3, 2);
      c.fillStyle = i % 2 ? "#ff8b38" : "#f2df65";
      c.fillRect(a, b, 1, 2);
    }
  }
}

// A village remains a small working farmstead throughout the first chapter.
// Upgrades accumulate around the same familiar doorway.
export function paintVillage(
  c: Ctx,
  draw: Paint,
  level: number,
  specialty?: Specialty,
) {
  if (level === 0) {
    patch(c, 0, 0, 87, "#716071");
    patch(c, -2, 0, 70, "#857172");
    shadow(c, 0, 0, 44);
    draw(c, "hill", -36, 12, 24);
    draw(c, "ruin", 0, 7, 67);
    draw(c, "hill", 37, 10, 22);
    return;
  }
  farmstead(c, draw, level, undefined, specialty);
}

function farmstead(
  c: Ctx,
  draw: Paint,
  level: number,
  colour?: string,
  specialty?: Specialty,
) {
  const capital = colour !== undefined;
  yard(c, capital);
  if (level >= 3) {
    const track: Point[] = [
      [-13, 3],
      [-25, 12],
      [-22, 25],
      [-25, 34],
    ];
    line(c, track, "#a6703a", 8);
    line(c, track, "#efbe75", 6);
    for (const [x, y] of [
      [-22, 13],
      [-26, 17],
      [-23, 23],
      [-22, 29],
    ]) {
      c.fillStyle = "#c78541";
      c.fillRect(x - 2, y, 4, 2);
      c.fillStyle = "#ffe19c";
      c.fillRect(x - 2, y - 1, 4, 2);
    }
  }
  shadow(c, -5, -5, capital ? 47 : 40);
  draw(c, "orchard", -43, -3, capital ? 37 : 30);
  if (level >= 8)
    draw(c, level === 9 ? "farm" : "shelter", 40, -3, level === 9 ? 43 : 36);
  else if (capital) draw(c, "oak", 43, 0, 35);
  else draw(c, "bush", 39, -5, 19);
  const size = capital ? 66 : level === 1 ? 52 : 58;
  draw(c, level === 1 ? "hut" : level === 2 ? "thatch" : "porch", -4, 5, size);
  if (colour) banner(c, -11, level < 3 ? -49 : -54, colour);
  if (level >= 5) vegetablePlot(c, -40, 9);
  else draw(c, "flowers", -36, 7, 15);
  if (level >= 4) {
    fenceRail(c, -63, 9, 5, 1);
    fenceRail(c, -14, 33, 1, 1);
  }
  if (level >= 6) {
    patch(c, 42, 12, 17, "#c78c42");
    fenceRail(c, 45, 5, 3, -1);
    draw(c, "pig", 43, 16, 20);
    fenceRail(c, 61, 9, 3, -1);
  } else draw(c, "flowers", 46, 7, 14);
  if (level >= 7) draw(c, "well", -7, 24, 24);
  else draw(c, "bush", -3, 27, 17);
  if (level >= 2 && specialty) {
    const detail = { food: "hay", gold: "stall", wood: "cart" } as const;
    draw(c, detail[specialty], 21, 25, 18);
  }
  draw(c, "bush", -64, 4, 13);
  draw(c, "flowers", 10, 31, 9, true);
  if (capital) {
    draw(c, "bush", 63, 6, 16, true);
    draw(c, "flowers", -17, 29, 12);
    if (level === 9) draw(c, "hay", 21, 24, 17);
  }
}
