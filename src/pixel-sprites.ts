import type Phaser from "phaser";
import { type Ctx, type Point, ellipse, line, poly } from "./drawing";
import { CRAFTS, CRAFT_KEYS, MAX_LEVEL, type Material } from "./levels";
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

// Mature woods grow above the old canopy, keeping their trunks and the
// smaller trees within the same tile. Vary the grouping, never its yield.
function grove(
  c: Ctx,
  draw: Paint,
  kind: "forest" | "pines",
  variant: number,
  level: number,
) {
  const pine = kind === "pines";
  const side = variant === 1 ? -1 : 1;
  const rank = level - 2;
  const crown = pine ? "spruce" : variant === 2 ? "linden" : "oak";
  const middle = pine ? "spruce" : "linden";
  const crownWidth = (pine ? 38 : 43) + rank * 7;
  shadow(c, -12, 1, 25);
  shadow(c, 11, 4, 26);
  if (level >= 4) draw(c, "spruce", side * 16, -4, 33 + rank * 6);
  draw(c, crown, -side * (variant === 2 ? 2 : 6), -7, crownWidth, side < 0);
  draw(c, middle, -side * 21, 2, 30 + rank * 4, side > 0);
  draw(
    c,
    variant === 2 || pine ? "spruce" : "oak",
    side * 20,
    3,
    29 + rank * 4,
    side < 0,
  );
  if (level >= 3) draw(c, "spruce", side * 10, 8, 21 + rank * 5);
  draw(
    c,
    pine ? "spruce" : variant === 1 ? "oak" : "linden",
    -side * 4,
    15,
    32 + rank * 3,
    true,
  );
  draw(c, "bush", side * 22, 10, 12 + rank * 2);
  draw(c, "bush", -side * 26, 7, 12);
  if (level >= 3) draw(c, "flowers", -side * 20, 12, 10);
  if (level >= 5) {
    draw(c, "bush", -side * 15, 14, 13);
    for (const [x, y] of [
      [13, 11],
      [17, 14],
      [-9, 15],
    ]) {
      c.fillStyle = "#ffdda5";
      c.fillRect(side * x, y - 2, 2, 3);
      c.fillStyle = "#c33021";
      c.fillRect(side * x - 1, y - 3, 4, 2);
      c.fillStyle = "#ffdc97";
      c.fillRect(side * x, y - 3, 1, 1);
    }
  }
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
  // A timber shaft sits beneath the roof, with no masonry or metal fittings.
  poly(
    c,
    [
      [-14, 0],
      [-8, -49],
      [22, -49],
      [25, 0],
      [6, 7],
    ],
    "#a75b2b",
    "#542e24",
  );
  poly(
    c,
    [
      [-12, -1],
      [-6, -49],
      [5, -49],
      [7, 6],
    ],
    "#f4c17e",
  );
  for (let i = 0; i < 5; i++) {
    const y = -i * 8;
    line(
      c,
      [
        [-12 + i, y],
        [5, y + 5],
        [24 - i, y],
      ],
      "#6c3523",
      2,
    );
    line(
      c,
      [
        [-11 + i, y - 1],
        [5, y + 4],
        [23 - i, y - 1],
      ],
      "#f2a04b",
      1,
    );
  }
  c.save();
  c.beginPath();
  c.rect(-24, -75, 62, 34);
  c.clip();
  draw(c, "mill", 7, 8, 55);
  c.restore();
  poly(
    c,
    [
      [-6, 1],
      [-6, -14],
      [0, -17],
      [6, -12],
      [6, 5],
    ],
    "#79411c",
    "#562a21",
  );
  plank(c, -5, -11, 5, -8, 1);
  plank(c, -5, -3, 5, 0, 1);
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
      // Wooden posts continue underneath the lookout in place of stone feet.
      for (const [x, y] of [
        [-13, 1],
        [0, 6],
        [18, 1],
      ])
        plank(c, x, -16, x, y, 3);
      c.save();
      c.beginPath();
      c.rect(-20, -72, 47, 62);
      c.clip();
      draw(c, "tower", 3, 6, 40);
      c.restore();
      for (let i = 0; i < 4; i++)
        plank(c, -9 - i * 2, -10 + i * 4, -3 - i * 2, -8 + i * 4, 1);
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
      draw(c, "vein", 0, 10, 57);
      poly(
        c,
        [
          [-17, 2],
          [-17, -19],
          [0, -13],
          [0, 11],
        ],
        "#281d2c",
        "#382024",
      );
      plank(c, -17, 2, -17, -19);
      plank(c, 1, 11, 1, -13);
      plank(c, -20, -20, 4, -12);
      for (const [x, y] of [
        [10, 9],
        [17, 6],
        [13, 3],
      ]) {
        poly(
          c,
          [
            [x - 5, y],
            [x - 3, y - 5],
            [x + 2, y - 6],
            [x + 5, y - 2],
            [x + 2, y + 2],
          ],
          "#f9a41c",
          "#814021",
        );
        line(
          c,
          [
            [x - 3, y - 4],
            [x + 1, y - 5],
          ],
          "#fff2a1",
          2,
        );
      }
      break;
    case "village":
      shadow(c, 0, 3, 30);
      draw(c, "linden", -22, 5, 20);
      draw(c, "hut", 2, 12, 52);
      draw(c, "bush", -19, 11, 13);
      break;
    case "house":
      shadow(c, 0, 3, 31);
      draw(c, "oak", 26, 1, 17);
      timberHome(c, draw, -5, 9, 47, 3);
      draw(c, "bush", 19, 11, 12);
      break;
    case "farm":
    case "lumber":
      patch(c, 0, 0, 37);
      shadow(c, 0, 1, 29);
      if (kind === "farm") draw(c, kind, -1, 13, 58);
      else {
        draw(c, "spruce", 20, -1, 23);
        firewoodYard(c, draw, -5, 10, 54);
      }
      break;
    case "well":
    case "garden":
    case "lantern":
      shadow(c, 0, 2, 19);
      if (kind === "well") woodenWell(c, 0, 9, 34);
      else if (kind === "garden") draw(c, kind, 0, 9, 41);
      else {
        plank(c, -5, 7, -5, -25);
        plank(c, -8, -21, 10, -27);
        line(
          c,
          [
            [6, -24],
            [6, -17],
          ],
          "#542d23",
          2,
        );
        poly(
          c,
          [
            [1, -15],
            [6, -20],
            [11, -15],
            [10, -5],
            [2, -5],
          ],
          "#d2741d",
          "#4c2526",
        );
        c.fillStyle = "#ffdf4d";
        c.fillRect(3, -14, 6, 7);
        c.fillStyle = "#fff6ac";
        c.fillRect(4, -13, 2, 4);
        draw(c, "bush", -9, 9, 12);
      }
      break;
    case "orchard":
      shadow(c, 0, 2, 30);
      draw(c, "orchard", 2, -8, 31);
      draw(c, "orchard", -15, 8, 30, true);
      draw(c, "orchard", 13, 11, 29);
      break;
    case "chapel":
      shadow(c, 0, 0, 30);
      draw(c, "spruce", -24, 0, 18);
      timberHome(c, draw, 3, 7, 43, 3);
      belfry(c, 4, -30);
      plank(c, 4, -59, 4, -68, 2);
      plank(c, -1, -64, 9, -64, 2);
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
    if (name === "forest" || name === "pines") {
      for (let level = 2; level <= 5; level++) {
        for (let variant = 0; variant < 3; variant++) {
          const key = name + level + (variant ? "-" + variant : "");
          figure(key, 112, 119, [x * 0.7, y * 0.7], (c) =>
            grove(c, draw, name, variant, level),
          );
        }
      }
      for (let variant = 1; variant <= 2; variant++)
        figure(name + "-" + variant, 112, 119, [x * 0.7, y * 0.7], (c) =>
          plants(c, draw, name, variant),
        );
    }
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
  c.fillStyle = "#d3823c";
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

export function paintCapital(
  c: Ctx,
  draw: Paint,
  level: number,
  colour: string,
) {
  if (level < 12) return eldersCourt(c, draw, level, colour);
  royalCourt(c, draw, level, colour);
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
  if (level >= 12) return villageStreet(c, draw, level, specialty);
  earlyVillage(c, draw, level, specialty);
}

// Up to the quarry unlock, even the well, the door latch and the footings
// are timber. The same painter supplies the map, the inspector and thumbnails.
function plank(c: Ctx, x: number, y: number, a: number, b: number, w = 3) {
  line(
    c,
    [
      [x, y],
      [a, b],
    ],
    "#512a22",
    w + 2,
  );
  line(
    c,
    [
      [x, y],
      [a, b],
    ],
    "#a85827",
    w,
  );
  line(
    c,
    [
      [x, y - 1],
      [a, b - 1],
    ],
    "#f9af50",
    1,
  );
}

function awning(c: Ctx, x: number, y: number, width: number) {
  c.save();
  c.translate(x, y);
  c.scale(width / 28, width / 28);
  poly(
    c,
    [
      [-14, 0],
      [-7, -9],
      [2, -13],
      [14, -3],
      [7, 2],
      [-7, -6],
    ],
    "#6c3523",
    "#432124",
  );
  poly(
    c,
    [
      [-14, -3],
      [-7, -12],
      [2, -15],
      [-4, -6],
    ],
    "#e99c40",
    "#68301f",
  );
  poly(
    c,
    [
      [-7, -12],
      [2, -15],
      [14, -6],
      [5, -2],
    ],
    "#cc692a",
    "#562525",
  );
  for (let i = 0; i < 3; i++) {
    line(
      c,
      [
        [-6 + i * 4, -12 + i * 3],
        [1 + i * 4, -14 + i * 3],
      ],
      "#ffb94b",
      1,
    );
    line(
      c,
      [
        [-14 + i * 3, -3 - i],
        [-7 + i * 3, -12 - i],
      ],
      "#ffcf66",
      1,
    );
  }
  line(
    c,
    [
      [-14, -2],
      [-7, -11],
      [5, -1],
      [14, -5],
    ],
    "#552723",
    3,
  );
  line(
    c,
    [
      [-14, -3],
      [-7, -12],
      [5, -2],
      [14, -6],
    ],
    "#ffc865",
    1,
  );
  c.restore();
}

function timberHome(
  c: Ctx,
  draw: Paint,
  x: number,
  y: number,
  w: number,
  rank: number,
  trim = "#358a7e",
) {
  draw(c, "hut", x, y, w);
  c.save();
  c.translate(x, y);
  c.scale(w / 60, w / 60);
  // A carved wooden latch in place of hardware.
  line(
    c,
    [
      [-10, -10],
      [-5, -11],
    ],
    "#7d411c",
    3,
  );
  line(
    c,
    [
      [-10, -11],
      [-6, -12],
    ],
    "#e39539",
    1,
  );
  if (rank >= 2) {
    poly(
      c,
      [
        [7, -21],
        [21, -26],
        [21, -14],
        [7, -9],
      ],
      "#512a24",
      "#3f2423",
    );
    for (const a of [6, 17]) {
      const b = -20 - Math.round((a - 6) * 0.35);
      poly(
        c,
        [
          [a, b],
          [a + 5, b - 2],
          [a + 5, b + 8],
          [a, b + 10],
        ],
        trim,
        "#4c2624",
      );
      for (const h of [1, 6])
        line(
          c,
          [
            [a + 1, b + h],
            [a + 4, b + h - 1],
          ],
          "#f6d08b",
          1,
        );
    }
    line(
      c,
      [
        [9, -8],
        [20, -12],
      ],
      "#60271b",
      4,
    );
    line(
      c,
      [
        [9, -9],
        [20, -13],
      ],
      "#df7728",
      2,
    );
    for (const i of [0, 1, 2, 3]) {
      const a = 10 + i * 3,
        b = -12 - i;
      c.fillStyle = "#76b62f";
      c.fillRect(a - 2, b, 4, 3);
      c.fillStyle = i % 2 ? "#ed4266" : "#fff7b2";
      c.fillRect(a - 1, b - 1, 3, 3);
    }
  }
  if (rank >= 3) {
    for (let i = 0; i < 3; i++) {
      const a = -18 - 2 * i,
        b = -6 + i * 2;
      plank(c, a, b, a + 14, b + 4, 2);
    }
    plank(c, -21, -21, -21, -2, 2);
    plank(c, -5, -16, -5, 2, 2);
    awning(c, -11, -16, 26);
  }
  c.restore();
}

function woodenWell(c: Ctx, x: number, y: number, width: number) {
  c.save();
  c.translate(x, y);
  c.scale(width / 28, width / 28);
  shadow(c, 0, 0, 11);
  ellipse(c, 0, -2, 11, 4, "#582b1f");
  for (let i = -10; i < 10; i += 2) {
    const h = Math.round(Math.abs(i) * 0.27);
    c.fillStyle = i % 4 ? "#9f4d24" : "#cd7931";
    c.fillRect(i, -9 - h, 2, 10);
  }
  for (const z of [-2, -8]) {
    line(
      c,
      [
        [-10, z - 3],
        [0, z],
        [10, z - 3],
      ],
      "#562921",
      2,
    );
    line(
      c,
      [
        [-10, z - 4],
        [0, z - 1],
        [10, z - 4],
      ],
      "#fcc064",
      1,
    );
  }
  ellipse(c, 0, -12, 11, 4, "#633020");
  ellipse(c, 0, -12, 9, 3, "#eaac50");
  ellipse(c, 0, -12, 7, 2, "#266c95");
  c.fillStyle = "#73d9ff";
  c.fillRect(-6, -12, 6, 1);
  plank(c, -9, -11, -9, -24, 2);
  plank(c, 9, -11, 9, -24, 2);
  plank(c, -10, -20, 13, -21, 1);
  line(
    c,
    [
      [0, -21],
      [0, -14],
    ],
    "#ffe460",
    1,
  );
  awning(c, 0, -21, 29);
  c.restore();
}

function treasury(c: Ctx, x: number, y: number) {
  c.save();
  c.translate(x, y);
  shadow(c, 0, 0, 11);
  poly(
    c,
    [
      [-9, -12],
      [-7, -16],
      [7, -16],
      [9, -12],
      [9, -5],
      [-9, -5],
    ],
    "#a44c23",
    "#4b2021",
  );
  c.fillStyle = "#5c2d20";
  c.fillRect(-7, -13, 14, 6);
  poly(
    c,
    [
      [-10, -8],
      [-1, -5],
      [9, -8],
      [9, -1],
      [-1, 2],
      [-10, -1],
    ],
    "#a45324",
    "#4d2722",
  );
  line(
    c,
    [
      [-10, -8],
      [-1, -5],
      [9, -8],
    ],
    "#ffd147",
    2,
  );
  for (const [a, b] of [
    [-6, -10],
    [3, -10],
    [-2, -12],
    [0, -9],
    [8, 0],
    [12, -1],
    [9, -3],
  ]) {
    ellipse(c, a, b, 3, 2.4, "#a34a15");
    ellipse(c, a, b - 1, 2.7, 1.8, "#ffbe13");
    c.fillStyle = "#fff7a4";
    c.fillRect(a - 1, b - 2, 2, 1);
  }
  c.fillStyle = "#ffcc37";
  c.fillRect(-3, -6, 4, 5);
  c.fillStyle = "#642b1d";
  c.fillRect(-2, -5, 2, 2);
  c.fillStyle = "#fffdda";
  c.fillRect(4, -16, 1, 7);
  c.fillRect(1, -13, 7, 1);
  c.restore();
}

function logs(c: Ctx, x: number, y: number) {
  c.save();
  c.translate(x, y);
  shadow(c, 1, -1, 14);
  for (const [a, b] of [
    [-9, -3],
    [-2, -1],
    [5, 1],
    [-5, -8],
    [2, -6],
    [-1, -12],
  ]) {
    line(
      c,
      [
        [a, b],
        [a + 9, b - 5],
      ],
      "#49201c",
      8,
    );
    line(
      c,
      [
        [a, b],
        [a + 9, b - 5],
      ],
      "#99401d",
      6,
    );
    line(
      c,
      [
        [a + 1, b - 2],
        [a + 9, b - 6],
      ],
      "#e48938",
      2,
    );
    ellipse(c, a, b, 4, 4, "#6b311d");
    ellipse(c, a, b, 3, 3, "#fdb251");
    ellipse(c, a, b, 1.6, 1.6, "#d17022");
    c.fillStyle = "#fee298";
    c.fillRect(a - 1, b - 1, 2, 2);
  }
  c.restore();
}

function countryLane(c: Ctx, capital: boolean) {
  const way: Point[] = capital
    ? [
        [7, -5],
        [7, 10],
        [0, 20],
        [0, 27],
        [-14, 34],
        [-22, 36],
      ]
    : [
        [-14, -8],
        [-14, 4],
        [-12, 14],
        [-16, 26],
        [-23, 35],
      ];
  c.save();
  c.lineJoin = "round";
  line(c, way, "#926033", capital ? 13 : 8);
  line(c, way, "#efb85f", capital ? 11 : 6);
  c.restore();
  for (const [x, y] of way.slice(1)) {
    c.fillStyle = "#ce8241";
    c.fillRect(x - 2, y, 4, 1);
    c.fillStyle = "#ffe398";
    c.fillRect(x - 2, y - 1, 4, 1);
  }
}

// A wooden portico over the open road. The centre remains walkable.
function gateway(c: Ctx, colour: string) {
  for (const side of [-1, 1]) {
    const x = side * 12;
    plank(c, x, 30, x, 10, 3);
    plank(c, x, 19, side * 4, 11, 2);
    c.fillStyle = "#69412a";
    c.fillRect(x - 3, 26, 6, 5);
    c.fillStyle = "#ed9542";
    c.fillRect(x - 2, 26, 4, 2);
  }
  plank(c, -15, 11, 15, 11, 3);
  plank(c, -14, 10, 0, 4, 2);
  plank(c, 0, 4, 14, 10, 2);
  poly(
    c,
    [
      [-4, 8],
      [4, 8],
      [4, 14],
      [0, 17],
      [-4, 14],
    ],
    colour,
    "#653226",
  );
  c.fillStyle = "#ffeda4";
  c.fillRect(-1, 10, 2, 3);
}

function belfry(c: Ctx, x: number, y: number) {
  c.save();
  c.translate(x, y);
  for (const side of [-1, 1]) plank(c, side * 8, 2, side * 8, -18, 2);
  plank(c, -10, 0, 10, 0, 2);
  plank(c, -8, -16, 8, -16, 2);
  line(
    c,
    [
      [0, -15],
      [0, -4],
    ],
    "#613021",
    2,
  );
  poly(
    c,
    [
      [-5, -5],
      [-3, -7],
      [-2, -12],
      [2, -12],
      [3, -7],
      [5, -5],
    ],
    "#e18b19",
    "#683326",
  );
  c.fillStyle = "#ffde47";
  c.fillRect(-2, -11, 2, 5);
  c.fillRect(-5, -6, 9, 1);
  awning(c, 0, -15, 27);
  c.restore();
}

function goldenHome(
  c: Ctx,
  draw: Paint,
  x: number,
  y: number,
  w: number,
  trim: string,
) {
  timberHome(c, draw, x, y, w, 3, trim);
  // Only the fresh thatch from the second roof. Its glass and stonework
  // stay outside the clip until those materials are unlocked.
  c.save();
  c.translate(x, y);
  c.scale(w / 60, w / 60);
  c.beginPath();
  c.rect(-31, -58, 62, 29);
  c.clip();
  draw(c, "thatch", 0, 0, 60);
  c.restore();
}

function earlyVillage(c: Ctx, draw: Paint, level: number, role?: Specialty) {
  const trim =
    role === "wood" ? "#367d40" : role === "gold" ? "#b33647" : "#3676a7";
  patch(c, 0, -7, 34, "#eeb769");
  if (level >= 3) countryLane(c, false);
  shadow(c, -2, -11, 23);
  if (level >= 10) goldenHome(c, draw, 0, -7, 58, trim);
  else timberHome(c, draw, 0, -7, level === 1 ? 46 : 52, level, trim);

  if (level >= 11) {
    draw(c, "spruce", -61, 3, 23);
    draw(c, "linden", -39, 1, 16);
    draw(c, "bush", -48, 15, 12);
  } else draw(c, "orchard", -48, 3, 26);

  if (level >= 9) draw(c, "farm", 49, 3, 31);
  else if (level >= 6) draw(c, "hay", 46, 6, 29);
  else if (level >= 4) fenceRail(c, 61, 6, 5, -1);
  else draw(c, "flowers", 41, 3, 17);

  if (level === 5) treasury(c, 7, 25);
  else if (level === 6) draw(c, "pig", 13, 25, 26);
  else if (level === 7) woodenWell(c, 14, 29, 23);
  else if (level >= 8) logs(c, 13, 24);
}

// Centre of the flame is (+11, -10) from the courtyard centre. Keep the
// fire itself in the texture so a still image also shows the gathering place.
function campfire(c: Ctx) {
  c.save();
  c.translate(11, 0);
  ellipse(c, 0, 0, 10, 4, "#9d5328");
  ellipse(c, 0, -1, 8, 3, "#693026");
  for (const s of [-1, 1]) {
    plank(c, -s * 6, 1, s * 6, -4, 2);
    ellipse(c, -s * 6, 1, 2, 2, "#fdc46d");
  }
  poly(
    c,
    [
      [-6, -4],
      [-7, -9],
      [-4, -13],
      [-4, -9],
      [0, -19],
      [3, -12],
      [4, -9],
      [6, -13],
      [7, -6],
      [4, -3],
      [0, -2],
    ],
    "#f45211",
    "#a44419",
  );
  poly(
    c,
    [
      [-5, -5],
      [-4, -9],
      [-2, -8],
      [0, -15],
      [3, -7],
      [5, -9],
      [4, -5],
      [1, -3],
    ],
    "#ffaf17",
  );
  poly(
    c,
    [
      [-3, -4],
      [0, -11],
      [1, -7],
      [3, -5],
      [1, -3],
    ],
    "#fff2a1",
  );
  c.restore();
}

function eldersCourt(c: Ctx, draw: Paint, level: number, colour: string) {
  patch(c, 0, -4, 52, "#d59342");
  patch(c, 0, -4, 48, "#efbe71");
  countryLane(c, true);
  shadow(c, -31, -14, 27);
  shadow(c, 44, -11, 18);
  if (level >= 10) {
    goldenHome(c, draw, -29, -10, 66, colour);
    plank(c, -53, -9, -28, -3, 3);
    plank(c, -55, -6, -30, 0, 2);
    plank(c, -57, -3, -32, 3, 2);
  } else timberHome(c, draw, -29, -9, level >= 3 ? 65 : 61, level, colour);
  banner(c, -36, level >= 3 ? -63 : -59, colour);

  if (level >= 9) draw(c, "farm", 46, -7, 46, true);
  else {
    c.save();
    c.scale(-1, 1);
    timberHome(
      c,
      draw,
      -46,
      -7,
      level >= 2 ? 43 : 36,
      level >= 2 ? 2 : 1,
      "#358773",
    );
    c.restore();
  }
  if (level >= 7) belfry(c, 44, level >= 9 ? -45 : -42);
  campfire(c);

  if (level >= 4) {
    c.save();
    c.translate(-4, 4);
    gateway(c, colour);
    c.restore();
  }
  if (level === 5) treasury(c, -41, 18);
  if (level >= 6 && level < 9) draw(c, "hay", -42, 20, 24);
  if (level >= 8) logs(c, 37, 20);
  if (level >= 11) {
    draw(c, "spruce", -73, 3, 17);
    draw(c, "linden", 78, 1, 14);
    draw(c, "bush", -58, 13, 12);
  }
}

// The courtyard stays inside a 2×2 square. Later stages replace buildings in
// the same three plots instead of hiding the eight possible street ends.
function plaza(c: Ctx, paved: boolean, capital = false) {
  if (paved) patch(c, 0, 0, 62, "#d1b998");
  if (capital) countryLane(c, true);
  else {
    const path: Point[] = [
      [-24, 35],
      [-21, 24],
      [-10, 8],
      [0, 2],
    ];
    line(c, path, paved ? "#947557" : "#a27037", 14);
    line(c, path, paved ? "#e1caaa" : "#efbe75", 12);
  }
  for (let i = 0; i < 48; i++) {
    const x = ((i * 17) % 99) - 49;
    const y = 2 + ((i * 7) % 29);
    if (Math.abs(x) + y * 2 > 64) continue;
    c.fillStyle = i % 3 ? "#ffedc3" : "#ba8660";
    c.fillRect(x, y, 4, 2);
  }
}

function garland(c: Ctx, x: number, y: number, side: number, colour: string) {
  c.save();
  c.translate(x, y);
  c.scale(side, 1);
  const cord: Point[] = [
    [0, -2],
    [12, 4],
    [25, 7],
    [37, 5],
  ];
  line(c, cord, "#613325", 1.3);
  for (const [u, v] of [
    [4, 0],
    [12, 4],
    [20, 6],
    [28, 7],
    [36, 5],
  ]) {
    poly(
      c,
      [
        [u - 3, v],
        [u + 3, v],
        [u, v + 7],
      ],
      u % 16 === 4 ? colour : "#ffcd45",
      "#853c32",
    );
  }
  c.restore();
}

function cart(c: Ctx, x: number, y: number) {
  shadow(c, x, y, 10);
  for (const a of [-4, 1])
    line(
      c,
      [
        [x + a, y - 4],
        [x + a - 10, y + 2],
      ],
      "#6d3b29",
      2,
    );
  patch(c, x, y - 5, 10, "#794326");
  line(
    c,
    [
      [x - 9, y - 5],
      [x, y],
      [x + 10, y - 5],
    ],
    "#be6426",
    4,
  );
  line(
    c,
    [
      [x - 10, y - 7],
      [x, y - 2],
      [x + 10, y - 7],
    ],
    "#ffc67b",
    2,
  );
  for (const a of [-6, 5]) {
    ellipse(c, x + a, y, 3.8, 4.7, "#502532");
    ellipse(c, x + a, y, 2, 2.7, "#de984a");
  }
}

function fountain(c: Ctx, x: number, y: number, ornate: boolean) {
  shadow(c, x, y, 16);
  for (const [dy, w, colour] of [
    [-1, 15, "#5a4b67"],
    [-3, 14, "#d8cbbe"],
    [-4, 12, "#4fa9cd"],
    [-5, 9, "#81deef"],
  ] as const) {
    ellipse(c, x, y + dy, w, w * 0.42, colour);
  }
  c.fillStyle = "#68566b";
  c.fillRect(x - 3, y - 17, 6, 14);
  c.fillStyle = "#ffe7bd";
  c.fillRect(x - 2, y - 17, 3, 14);
  ellipse(c, x, y - 14, 6, 3, "#bd975d");
  ellipse(c, x, y - 15, 6, 2, "#f7dd98");
  for (const side of [-1, 1]) {
    line(
      c,
      [
        [x, y - 16],
        [x + side * 5, y - 16],
        [x + side * 8, y - 10],
        [x + side * 8, y - 5],
      ],
      "#b2f6ff",
      1.5,
    );
    c.fillStyle = "#efffff";
    c.fillRect(x + side * 8 - 2, y - 6, 5, 1);
  }
  if (ornate) {
    ellipse(c, x, y - 19, 4, 4, "#f7b037");
    c.fillStyle = "#fff3ac";
    c.fillRect(x - 2, y - 22, 3, 3);
  }
}

// A small illuminated clock turns into a leaded rose window when the
// glass workshop becomes available.
function rose(c: Ctx, x: number, y: number, r: number, glass: boolean) {
  ellipse(c, x, y, r + 2, r + 2, "#442847");
  ellipse(c, x, y, r + 1, r + 1, "#e79c35");
  ellipse(c, x, y, r, r, glass ? "#303066" : "#ffedba");
  if (glass) {
    const hues = ["#4ed9f3", "#f44861", "#6eaff4", "#fbc731"];
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      ellipse(
        c,
        x + Math.cos(a) * r * 0.62,
        y + Math.sin(a) * r * 0.62,
        r * 0.21,
        r * 0.21,
        hues[i % 4],
      );
    }
    ellipse(c, x, y, r * 0.25, r * 0.25, "#fff384");
  } else
    line(
      c,
      [
        [x, y - r + 2],
        [x, y],
        [x + r - 2, y + 2],
      ],
      "#834332",
      1.6,
    );
}

function cupola(c: Ctx, x: number, y: number, r: number, gold: boolean) {
  c.save();
  c.translate(x, y);
  const shade = gold ? "#9f4f29" : "#242951";
  const face = gold ? "#e88d24" : "#39548c";
  const light = gold ? "#ffde5d" : "#7f95c6";
  const highlight = gold ? "#fff1a7" : "#bdd4ed";
  ellipse(c, 0, 0, r + 1, r * 0.35, "#45273b");
  for (let j = 0; j < r; j++) {
    const half = Math.round(Math.sqrt(r * r - j * j));
    c.fillStyle = shade;
    c.fillRect(-half, -j, 2 * half, 1);
    c.fillStyle = face;
    c.fillRect(-half + 1, -j, Math.ceil(half * 1.52), 1);
    c.fillStyle = light;
    c.fillRect(-half + 2, -j, Math.ceil(half * 0.56), 1);
    c.fillStyle = highlight;
    c.fillRect(-Math.round(half * 0.65), -j, 1, 1);
  }
  line(
    c,
    [
      [-r, 0],
      [0, r * 0.26],
      [r, 0],
    ],
    "#613021",
    3,
  );
  line(
    c,
    [
      [-r, 0],
      [0, r * 0.26],
      [r, 0],
    ],
    "#ffce5b",
    1,
  );
  ellipse(c, 0, -r - 1, 2.5, 2.5, "#f3a528");
  c.fillStyle = "#fff6a2";
  c.fillRect(-1, -r - 3, 2, 2);
  c.restore();
}

// The same small wares sit in the workshop yard and on market counters.
export function wares(
  c: Ctx,
  material: Material,
  x: number,
  y: number,
  scale = 1,
) {
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  const mark = (a: number, b: number, w: number, h: number, fill: string) => {
    c.fillStyle = fill;
    c.fillRect(a, b, w, h);
  };
  if (material === "glass") {
    for (const [a, b, r] of [
      [5, -8, 7],
      [-6, -5, 5],
    ]) {
      const throat = b - r - 6;
      ellipse(c, a, b, r + 1, r + 1, "#213662");
      ellipse(c, a, b, r, r, "#167fc2");
      ellipse(c, a - 1, b - 1, r - 2, r - 2, "#39d8ef");
      mark(a - 3, throat, 6, 8, "#273758");
      mark(a - 2, throat, 4, 8, "#55dbfa");
      mark(a - 4, throat - 1, 8, 3, "#1b4578");
      mark(a - 3, throat, 6, 1, "#89f9fc");
      mark(a - 1, throat + 2, 1, 6, "#d4ffff");
      mark(a - r + 2, b - 2, 2, 4, "#fff");
      mark(a - r + 3, b - 3, 2, 1, "#c9ffff");
      mark(a - 1, b + r - 2, 4, 1, "#7bf9ef");
    }
  } else if (material === "sand") {
    const mound: Point[] = [
      [-15, -4],
      [-10, -9],
      [-6, -15],
      [-1, -19],
      [4, -17],
      [11, -8],
      [16, -6],
      [15, -2],
      [6, 0],
      [-4, 1],
    ];
    poly(c, mound, "#db9945", "#77412d");
    poly(
      c,
      [
        [-14, -5],
        [-5, -15],
        [-1, -18],
        [4, -16],
        [9, -7],
        [6, -8],
        [12, -5],
        [6, -3],
        [0, -4],
        [-7, -1],
      ],
      "#f9d56d",
    );
    poly(
      c,
      [
        [-9, -8],
        [-1, -18],
        [4, -16],
        [5, -12],
        [2, -14],
        [-1, -10],
        [-3, -11],
        [-7, -6],
      ],
      "#fff8cb",
    );
    for (const [a, b] of [
      [-8, -6],
      [3, -12],
      [6, -6],
      [0, -7],
      [-1, -14],
      [-6, -3],
    ])
      mark(a, b, 2, 1, "#fffdfa");
    mark(-1, -18, 1, 6, "#fff");
    mark(-3, -16, 5, 1, "#fff");
  } else if (material === "copper") {
    for (const [a, b] of [
      [-3, -6],
      [4, 0],
      [-1, -12],
    ]) {
      poly(
        c,
        [
          [a - 10, b - 1],
          [a - 9, b - 6],
          [a + 5, b - 11],
          [a + 10, b - 8],
          [a + 11, b - 3],
          [a - 4, b + 2],
        ],
        "#934027",
        "#522439",
      );
      poly(
        c,
        [
          [a - 9, b - 6],
          [a + 5, b - 11],
          [a + 10, b - 8],
          [a - 4, b - 3],
        ],
        "#ffa55c",
        "#782e24",
      );
      poly(
        c,
        [
          [a - 10, b - 1],
          [a - 9, b - 6],
          [a - 4, b - 3],
          [a - 4, b + 2],
        ],
        "#ec6c38",
      );
      line(
        c,
        [
          [a - 8, b - 6],
          [a + 4, b - 10],
          [a + 7, b - 9],
        ],
        "#ffe3a2",
        1,
      );
      mark(a - 4, b - 2, 7, 1, "#f5703a");
    }
  } else if (material === "resin") {
    ellipse(c, 0, -3, 10, 4, "#49261f");
    mark(-10, -19, 20, 16, "#743520");
    for (let i = -9; i < 10; i += 3)
      mark(i, -16, 2, 13, i < 0 ? "#e18532" : "#b9622e");
    for (const b of [-13, -5]) {
      line(
        c,
        [
          [-10, b - 2],
          [-5, b],
          [5, b],
          [10, b - 2],
        ],
        "#38273a",
        3,
      );
      mark(-5, b - 1, 9, 1, "#b6b3ae");
    }
    ellipse(c, 0, -18, 11, 5, "#5a2924");
    ellipse(c, 0, -18, 10, 4, "#ffc45c");
    ellipse(c, 0, -18, 8, 3, "#301c2c");
    mark(-4, -17, 7, 4, "#3e2132");
    mark(-2, -14, 3, 7, "#492335");
    mark(-1, -14, 1, 6, "#d67828");
    mark(-5, -19, 4, 1, "#ffab40");
    mark(3, -18, 3, 1, "#ae622a");
  } else if (material === "brick") {
    for (let j = 0; j < 3; j++) {
      const n = j === 2 ? 2 : 3;
      for (let i = 0; i < n; i++) {
        const a = i * 8 + (j === 2 ? 3 : 0) - 12,
          b = -j * 5;
        mark(a, b - 5, 9, 6, "#70272a");
        mark(a + 1, b - 4, 7, 4, i % 2 ? "#cb4330" : "#e75031");
        mark(a + 1, b - 4, 7, 1, "#ffb156");
        mark(a + 2, b - 3, 3, 1, "#fb713b");
        poly(
          c,
          [
            [a, b - 5],
            [a + 4, b - 8],
            [a + 12, b - 8],
            [a + 8, b - 5],
          ],
          "#ff9250",
          "#803322",
        );
        poly(
          c,
          [
            [a + 8, b - 5],
            [a + 12, b - 8],
            [a + 12, b - 3],
            [a + 8, b],
          ],
          "#993127",
          "#702524",
        );
      }
    }
  } else if (material === "iron") {
    poly(
      c,
      [
        [-12, -14],
        [12, -14],
        [8, -9],
        [3, -8],
        [6, -1],
        [-8, -1],
        [-5, -8],
      ],
      "#586482",
      "#31233d",
    );
    line(
      c,
      [
        [-11, -14],
        [10, -14],
      ],
      "#b8d7f0",
      2,
    );
  }
  c.restore();
}

const newestFirst = [...CRAFT_KEYS].sort(
  (a, b) => CRAFTS[b].unlock - CRAFTS[a].unlock,
);
function currentMaterial(level: number) {
  return CRAFTS[newestFirst.find((key) => CRAFTS[key].unlock <= level)!]
    .material;
}

function goods(c: Ctx, x: number, y: number, level: number) {
  c.save();
  c.translate(x, y);
  shadow(c, 0, 0, 11);
  c.transform(1, 0.21, 0, 1, 0, 0);
  for (const dx of [-8, 6]) {
    c.fillStyle = "#663628";
    c.fillRect(dx, -7, 3, 8);
  }
  poly(
    c,
    [
      [-11, -9],
      [-6, -12],
      [14, -12],
      [11, -9],
    ],
    "#d78641",
    "#642b1f",
  );
  c.fillStyle = "#663628";
  c.fillRect(-11, -9, 22, 5);
  c.fillStyle = "#f1a44c";
  c.fillRect(-10, -8, 20, 2);
  wares(c, currentMaterial(level), 0, -9, 0.76);
  c.restore();
}

// Fit shutters over the openings of a timber or plaster house. Latticed
// windows and rose glass appear only after the glassworks opens.
function building(
  c: Ctx,
  draw: Paint,
  kind: "house" | "hall" | "manor" | "keep",
  x: number,
  y: number,
  width: number,
  level: number,
) {
  draw(c, kind, x, y, width);
  if (level >= CRAFTS.glassworks.unlock || kind === "keep") return;
  const windows =
    kind === "house"
      ? [[72, -80, 47, 38]]
      : kind === "manor"
        ? [
            [-54, -190, 36, 47],
            [76, -99, 32, 49],
          ]
        : [
            [-59, -191, 21, 32],
            [-52, -132, 34, 43],
            [-19, -138, 25, 40],
            [19, -126, 34, 48],
            [81, -145, 33, 45],
            [55, -67, 36, 49],
          ];
  c.save();
  c.translate(x, y);
  c.scale(width / frames[kind][2], width / frames[kind][2]);
  for (const [a, b, w, h] of windows) {
    c.fillStyle = "#512922";
    c.fillRect(a - w / 2, b - h / 2, w, h);
    for (const side of [-1, 1]) {
      const left = a + (side * w) / 4 - w / 6;
      c.fillStyle = kind === "house" ? "#4c7467" : "#ad5528";
      c.fillRect(left, b - h / 2 + 4, w / 3, h - 8);
      c.fillStyle = "#eda355";
      c.fillRect(left, b - h / 3, w / 3, 4);
      c.fillRect(left, b + h / 4, w / 3, 4);
    }
  }
  c.restore();
}

function plinth(c: Ctx, x: number, y: number, r: number) {
  patch(c, x, y, r, "#b7b0aa");
  for (const side of [-1, 1]) {
    const p = (u: number, h = 0): Point => [x + side * u, y + (r - u) / 2 - h];
    line(c, [p(0), p(r - 1)], "#524e62", 4);
    line(c, [p(0, 1), p(r - 1, 1)], side < 0 ? "#efe3cc" : "#b9aec2", 3);
    for (let i = 3; i < r; i += 6) line(c, [p(i), p(i, 2)], "#857887", 1);
  }
}

function firewoodYard(c: Ctx, draw: Paint, x: number, y: number, size: number) {
  c.save();
  c.translate(x, y);
  c.scale(size / 50, size / 50);
  plank(c, -18, -6, -18, -27);
  plank(c, 16, -7, 16, -29);
  plank(c, 5, -2, 5, -22);
  awning(c, 0, -20, 47);
  logs(c, -6, 3);
  c.restore();
}

function workbench(c: Ctx, x: number, y: number) {
  for (const side of [-1, 1])
    plank(c, x + side * 9, y, x + side * 9, y - 14, 2);
  plank(c, x - 10, y - 5, x + 10, y - 5, 3);
  awning(c, x, y - 12, 27);
}

function signpost(c: Ctx, x: number, y: number) {
  plank(c, x, y, x, y - 23, 2);
  poly(
    c,
    [
      [x - 9, y - 20],
      [x + 5, y - 20],
      [x + 11, y - 16],
      [x + 5, y - 12],
      [x - 9, y - 12],
    ],
    "#cd7132",
    "#572d24",
  );
  line(
    c,
    [
      [x - 8, y - 19],
      [x + 5, y - 19],
    ],
    "#ffcc65",
    1,
  );
  c.fillStyle = "#fff6c1";
  c.fillRect(x - 4, y - 17, 7, 2);
}

// The three outlying plots have distinct silhouettes. When a trade changes,
// it replaces the previous occupant of its plot.
function villageStreet(c: Ctx, draw: Paint, level: number, role?: Specialty) {
  const trim =
    role === "wood" ? "#3f9767" : role === "gold" ? "#c73541" : "#3687ad";
  yard(c, false);
  if (level >= 13) plaza(c, level >= 19);
  else countryLane(c, false);
  if (level >= 16) plinth(c, 0, -11, 32);
  shadow(c, -2, -12, 25);
  if (level < 17) goldenHome(c, draw, 0, -8, 55, trim);
  else {
    const kind = level >= 180 ? "keep" : level >= 60 ? "hall" : "manor";
    building(c, draw, kind, 0, -8, level >= 60 ? 62 : 54, level);
  }
  if (level >= 30)
    banner(c, -5, level >= 180 ? -79 : level >= 60 ? -68 : -60, trim);
  if (level >= 90)
    rose(c, 0, -49, level >= 198 ? 7 : 5, level >= CRAFTS.glassworks.unlock);
  if (level >= 180) cupola(c, 0, -65, 15, level >= 220);
  if (level >= 200) garland(c, -23, -39, 1, trim);
  if (level === MAX_LEVEL) crown(c, 0, -68);

  if (level < 15) timberHome(c, draw, -50, 0, 29, 2, trim);
  else if (level < CRAFTS.smithy.unlock) workbench(c, -49, 3);
  else if (level < 40) goods(c, -49, 5, level);
  else {
    if (level < 70) building(c, draw, "house", -51, -4, 30, level);
    else {
      const w = level >= 120 ? 33 : 28;
      draw(c, "turret", -52, -5, w);
      if (level >= 140) cupola(c, -52, -49, 11, level >= 240);
      if (level >= 160) banner(c, -54, -58, trim);
    }
    wares(c, currentMaterial(level), -51, 10, 0.56);
  }

  if (level < 20 || !role) draw(c, "farm", 51, 1, level >= 20 ? 34 : 30);
  else if (role === "food") draw(c, "windmill", 51, 2, 31);
  else if (role === "wood") firewoodYard(c, draw, 51, 2, 33);
  else draw(c, "stall", 51, 2, 32);
  if (level >= 80) draw(c, "flowers", 51, 13, 11);

  if (level < 14) logs(c, 12, 25);
  else if (level < 18) cart(c, 11, 23);
  else if (level === 18) signpost(c, 13, 26);
  else if (level < 50) draw(c, "well", 13, 30, 22);
  else fountain(c, 12, 26, level >= 100);
}

function stonePortal(c: Ctx, colour: string, gilded: boolean) {
  c.save();
  c.translate(-4, 34);
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    const stone = side === 1 ? "#93889f" : "#d6c6b8";
    poly(
      c,
      [
        [9, 0],
        [9, -14],
        [4, -19],
        [0, -19],
        [0, -25],
        [17, -25],
        [17, 0],
      ],
      stone,
      "#55415a",
    );
    for (let j = 0; j < 3; j++) {
      const y = -j * 5;
      line(
        c,
        [
          [9, y],
          [17, y],
        ],
        "#625975",
        1.3,
      );
      c.fillStyle = "#f1debb";
      c.fillRect(10, y - 5, 2, 2);
    }
    for (const x of [1, 8, 15]) {
      c.fillStyle = "#51445b";
      c.fillRect(x - 1, -29, 6, 6);
      c.fillStyle = stone;
      c.fillRect(x, -28, 4, 5);
    }
    line(
      c,
      [
        [0, -23],
        [17, -23],
      ],
      gilded ? "#ffbd2f" : "#f2dbac",
      2,
    );
    c.restore();
  }
  poly(
    c,
    [
      [-5, -25],
      [5, -25],
      [5, -20],
      [0, -15],
      [-5, -20],
    ],
    colour,
    "#453049",
  );
  c.fillStyle = "#fff4b1";
  c.fillRect(-2, -22, 4, 3);
  c.restore();
}

function highCourt(c: Ctx, draw: Paint, level: number, colour: string) {
  const x = -35;
  const palace = level >= 220;
  const width = level >= 100 ? 76 : level >= 30 ? 72 : 66;
  const roof = -6 - Math.round(width * 1.04);
  building(c, draw, palace ? "hall" : "keep", x, -8, width, level);
  if (level >= 60 && level < 160) cupola(c, x, roof + 8, 15, level >= 140);
  if (level >= 90)
    rose(c, x, -49, level >= 200 ? 9 : 6, level >= CRAFTS.glassworks.unlock);
  if (level >= 100) {
    for (const side of [-1, 1]) {
      const a = x + side * 23;
      poly(
        c,
        [
          [a - 4, -46],
          [a + 4, -46],
          [a + 4, -32],
          [a, -28],
          [a - 4, -32],
        ],
        colour,
        "#642c24",
      );
      c.fillStyle = "#ffea74";
      c.fillRect(a - 2, -41, 4, 4);
    }
  }
  if (level >= 160) {
    plank(c, x - 13, roof + 1, x + 13, roof + 1, 4);
    belfry(c, x, roof);
  }
  if (level >= 240) cupola(c, x, roof - 19, 11, true);
  if (level === MAX_LEVEL) crown(c, x, roof + 3);
  banner(c, x - 3, roof - (level >= 160 ? 26 : level >= 60 ? 6 : 0), colour);
}

// Keep the original meeting place and two plots as the capital changes.
// There is space between the hall, the eastern tower and both trade counters.
function royalCourt(c: Ctx, draw: Paint, level: number, colour: string) {
  yard(c, true);
  plaza(c, level >= 16, true);
  shadow(c, -35, -13, 28);
  shadow(c, 47, -11, 20);
  if (level < 17) {
    plinth(c, -32, -11, 34);
    if (level < 16) goldenHome(c, draw, -32, -9, 63, colour);
    else building(c, draw, "manor", -32, -8, 64, level);
    banner(c, -38, level < 16 ? -61 : -73, colour);
  } else highCourt(c, draw, level, colour);

  if (level < 15) {
    draw(c, "farm", 46, -7, 46, true);
    belfry(c, 44, -45);
  } else {
    const w = level >= 40 ? 45 : 39;
    draw(c, "turret", 48, -7, w);
    if (level >= 50) garland(c, 30, -35, 1, colour);
    if (level >= 120) cupola(c, 48, -68, 14, level >= 180);
    if (level >= 18)
      banner(c, 46, level >= 120 ? -81 : level >= 40 ? -73 : -64, colour);
  }
  if (level < 19) campfire(c);
  else {
    c.save();
    c.translate(12, 1);
    c.scale(0.65, 0.65);
    fountain(c, 0, 0, level >= 70);
    c.restore();
  }
  if (level < 20) {
    c.save();
    c.translate(-4, 4);
    gateway(c, colour);
    c.restore();
  } else stonePortal(c, colour, level >= 80);
  if (level >= CRAFTS.smithy.unlock) {
    c.save();
    c.translate(-45, 18);
    c.scale(0.79, 0.79);
    goods(c, 0, 0, level);
    c.restore();
  } else if (level >= 14) draw(c, "stall", -43, 18, 20);
  else if (level >= 13) cart(c, -43, 17);
  if (level < 24) logs(c, 37, 20);
  else draw(c, "stall", 40, 18, 20);
}

function crown(c: Ctx, x: number, y: number) {
  c.save();
  c.translate(x, y);
  poly(
    c,
    [
      [-14, -8],
      [-6, -3],
      [0, -13],
      [6, -3],
      [14, -8],
      [11, 4],
      [-11, 4],
    ],
    "#f7a41c",
    "#6b3b20",
  );
  line(
    c,
    [
      [-14, -8],
      [-6, -3],
      [0, -13],
      [6, -3],
      [14, -8],
    ],
    "#ffef77",
    2,
  );
  line(
    c,
    [
      [-10, 3],
      [10, 3],
    ],
    "#fff2ac",
    2,
  );
  ellipse(c, 0, -3, 3, 3, "#bd2237");
  c.fillStyle = "#fff";
  c.fillRect(-1, -5, 2, 2);
  c.restore();
}
