import type Phaser from "phaser";
import type { Tile } from "./world";
import { type Ctx, type Point, ellipse } from "./drawing";
import { nearest, pixelKit } from "./pixel-sprites";
import { diamond, die, layer } from "./pixel-terrain";

// Body, lit rim, shaded rim, flecks of reflected light, dark flecks.
const waters = {
  sea: ["#2667c2", "#468ce0", "#184f9f", "#439ae0", "#1958a8"],
  lake: ["#26b7be", "#65daca", "#15939e", "#56d6c6", "#1a9da9"],
  coast: ["#31beda", "#86f1de", "#229bc5", "#6ae7e3", "#1eacc9"],
  fjord: ["#478cc7", "#81cce6", "#3768a7", "#7bbad8", "#2d78b5"],
  marsh: ["#469c88", "#70bea0", "#277865", "#6ec69b", "#318571"],
} as const;
const lands = {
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

// Rasterize rock facets on whole world pixels for a sharp snowy silhouette.
function facet(c: Ctx, ink: string, p: Point[]) {
  const ys = p.map(([, y]) => y);
  const end = Math.max(...ys);
  for (let y = Math.min(...ys); y < end; y++) {
    const xs: number[] = [];
    for (let i = 0; i < p.length; i++) {
      const [x0, y0] = p[i],
        [x1, y1] = p[(i + 1) % p.length];
      if (y0 <= y === y1 <= y) continue;
      xs.push(Math.round(x0 + ((x1 - x0) * (y - y0)) / (y1 - y0)));
    }
    xs.sort((a, b) => a - b);
    for (let i = 0; i < xs.length; i += 2)
      rect(c, xs[i], y, xs[i + 1] - xs[i] + 1, 1, ink);
  }
}

function mountain(c: Ctx, draw: ReturnType<typeof pixelKit>, v: number) {
  ellipse(c, 2, 1, 35, 12, "#23313577");
  const side = v === 1 ? -1 : 1;
  c.save();
  c.scale(side, 1);
  facet(c, "#39354e", [
    [6, -24],
    [19, -48],
    [24, -47],
    [29, -33],
    [33, -31],
    [38, -4],
    [25, 7],
  ]);
  facet(c, "#75708c", [
    [10, -21],
    [21, -46],
    [27, -32],
    [31, -29],
    [36, -4],
    [25, 4],
  ]);
  facet(c, "#c0bdc4", [
    [16, -33],
    [21, -46],
    [25, -35],
    [22, -37],
    [19, -20],
  ]);
  facet(c, "#484259", [
    [29, -19],
    [32, -23],
    [36, -4],
    [32, -6],
    [29, -11],
    [25, -8],
  ]);
  facet(c, "#3d3752", [
    [-36, -4],
    [-31, -29],
    [-25, -35],
    [-20, -57],
    [-12, -64],
    [-10, -72],
    [-6, -77],
    [-1, -76],
    [7, -58],
    [13, -52],
    [16, -39],
    [22, -27],
    [21, -20],
    [29, -4],
    [17, 8],
    [0, 16],
    [-24, 9],
  ]);
  facet(c, "#5f617e", [
    [-33, -4],
    [-28, -28],
    [-22, -35],
    [-18, -55],
    [-10, -63],
    [-5, -74],
    [-1, -72],
    [5, -56],
    [11, -51],
    [14, -38],
    [20, -26],
    [19, -19],
    [26, -4],
    [16, 5],
    [0, 13],
    [-24, 6],
  ]);
  facet(c, "#9491a4", [
    [-33, -5],
    [-28, -28],
    [-22, -35],
    [-18, -55],
    [-10, -63],
    [-5, -74],
    [-2, -44],
    [4, -33],
    [-1, -18],
    [4, 9],
    [-20, 6],
  ]);
  facet(c, "#ceccca", [
    [-28, -23],
    [-22, -35],
    [-17, -54],
    [-5, -66],
    [-13, -42],
    [-21, -27],
  ]);
  facet(c, "#686580", [
    [-22, 0],
    [-13, -41],
    [-13, -25],
    [-7, -31],
    [-16, 4],
  ]);
  facet(c, "#b7b2b4", [
    [-10, -4],
    [-4, -28],
    [-2, -17],
    [-1, -6],
    [-4, 8],
  ]);
  facet(c, "#433e5b", [
    [2, -13],
    [9, -42],
    [16, -29],
    [11, -29],
    [15, -14],
    [17, -19],
    [21, -8],
    [13, 3],
    [7, 6],
  ]);
  facet(c, "#adb3c7", [
    [-22, -38],
    [-19, -56],
    [-12, -62],
    [-8, -72],
    [-5, -75],
    [-1, -74],
    [6, -57],
    [11, -51],
    [15, -37],
    [11, -39],
    [7, -47],
    [6, -42],
    [1, -50],
    [-3, -39],
    [-8, -45],
    [-12, -41],
    [-13, -48],
  ]);
  facet(c, "#d1e8f3", [
    [-21, -42],
    [-18, -56],
    [-11, -62],
    [-8, -71],
    [-5, -75],
    [-1, -74],
    [5, -56],
    [11, -50],
    [13, -42],
    [6, -51],
    [6, -46],
    [0, -55],
    [-4, -42],
    [-8, -50],
    [-12, -45],
    [-13, -50],
  ]);
  facet(c, "#fff8df", [
    [-19, -47],
    [-18, -55],
    [-10, -63],
    [-7, -71],
    [-4, -74],
    [-1, -73],
    [0, -68],
    [-3, -68],
    [-5, -53],
    [-9, -57],
    [-10, -51],
    [-12, -54],
  ]);
  for (const [x, y, r] of [
    [-13, 8, 4],
    [12, 7, 5],
    [21, 6, 6],
    [1, 13, 4],
    [-31, 1, 3],
    [28, 3, 3],
  ])
    pebble(c, x, y, r);
  c.restore();
  if (draw) {
    draw(c, "hill", -side * 16, 10, 26);
    draw(c, "spruce", side * 24, 7, 16);
    draw(c, "spruce", side * 15, 11, v === 2 ? 18 : 12);
    draw(c, "bush", -side * 7, 15, 12);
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
    const texture = scene.textures.createCanvas(name, w, h)!;
    texture.context.translate(x, y);
    paint(texture.context);
    texture.refresh();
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

export function drawBiome(
  scene: Phaser.Scene,
  world: Phaser.GameObjects.Container,
  t: Tile,
  base?: Phaser.GameObjects.Image,
) {
  if (!t.revealed || !t.biome) return;
  const water = t.terrain === "water";
  const name =
    (t.biome === "island" && water) || (t.biome === "sea" && !water)
      ? "coast"
      : t.biome;
  if (!Object.hasOwn(water ? waters : lands, name)) return;
  const i = ((Math.imul(t.x, 73856093) ^ Math.imul(t.y, 19349663)) >>> 0) % 3;
  const key = (water ? "water-" : "land-") + name + i;
  if (base) base.setTexture(key);
  else layer(scene, world, t, key);
}
