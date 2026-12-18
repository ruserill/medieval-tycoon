import { bakeNow, staticTexture, type TextureRegistration } from "./static-texture";
import Phaser from "phaser";
import { makePeopleSheet, PEOPLE_SHEET } from "./people-art";
import { paintForest, type ForestPaint } from "./forest-art";
import { FOREST_GROUND, forestFamily, forestFrame } from "./forest-textures";
import { type Point, type Ctx, poly, ellipse, line } from "./drawing";
import { countryTextures } from "./countryside-art";
import { paintKnoll } from "./quarry-art";
import { makeRuins } from "./ruins";
import { BANNERS, type Banner, type State } from "./world";
import { flagTexture } from "./heraldry";
import {
  paintFigures,
  paintCapital,
  pixelKit,
  ruinedHut,
} from "./pixel-sprites";
import { paintLandTextures } from "./pixel-terrain";
import { paintMist, mistFrame } from "./mist";
export { drawTerrainDetails, drawRoad, drawFieldFences } from "./pixel-terrain";

// Points are in the original drawing coordinates, before texture resolution
// and camera zoom. Match the centre of the foundation to the tile centre.
const footings: Record<string, Point> = {
  manor: [100, 176],
  village: [80, 141],
  meadow: [80, 148],
};
export function placeObject(image: Phaser.GameObjects.Image, texture: string) {
  const forest = forestFamily(texture);
  if (forest)
    return image
      .setOrigin(0.5, FOREST_GROUND[forest] / 119)
      .setDisplaySize(112, 119);
  const manor = texture.startsWith("manor");
  const [x, y] = footings[manor ? "manor" : texture] ?? [80, 140];
  return image
    .setOrigin(x / (manor ? 200 : 160), y / (manor ? 220 : 170))
    .setDisplaySize(manor ? 130 : 112, manor ? 143 : 119);
}
function yard(c: Ctx, kind: string, r: number, fill: string) {
  const [x, y] = footings[kind];
  const bottom: Point[] = [
    [x - r, y],
    [x, y + r / 2],
    [x + r, y],
  ];
  poly(c, [[x, y - r / 2], ...bottom], fill, "#7759306b");
  line(c, bottom, "#7756308f", 2);
  line(
    c,
    [
      [x - r + 3, y],
      [x, y + r / 2 - 1.6],
      [x + r - 3, y],
    ],
    "#fae4a77d",
    1.3,
  );
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const d = 8 + 11 * i;
      ellipse(
        c,
        x + sign * d,
        y + (r - d) / 2 - 5,
        2.4,
        1.3,
        i % 2 ? "#98754263" : "#f2dfad9c",
      );
    }
  }
}
function tree(c: Ctx, x: number, y: number, size = 1, hue = 0) {
  c.save();
  c.translate(x, y);
  c.scale(size, size);
  ellipse(c, 3, 0, 15, 5, "#38533352");
  ellipse(c, 0, 0, 5, 2, "#33402170");
  line(
    c,
    [
      [0, 0],
      [0, -30],
    ],
    "#776347",
    4,
  );
  const palettes = [
    ["#426b4c", "#668652", "#87a365"],
    ["#647a49", "#88a15d", "#a8b66d"],
    ["#a09b51", "#b6b265", "#ced284"],
  ];
  const p = palettes[hue % 3];
  ellipse(c, -7, -27, 13, 18, p[0]);
  ellipse(c, 6, -29, 15, 19, p[1]);
  ellipse(c, -3, -40, 13, 17, p[2]);
  ellipse(c, -7, -43, 4, 7, "#ffffff12");
  c.restore();
}
function pine(c: Ctx, x: number, y: number, size = 1) {
  c.save();
  c.translate(x, y);
  c.scale(size, size);
  ellipse(c, 2, 0, 13, 5, "#32492955");
  line(
    c,
    [
      [0, 0],
      [0, -35],
    ],
    "#776347",
    4,
  );
  poly(
    c,
    [
      [-19, -10],
      [0, -42],
      [19, -10],
      [0, -4],
    ],
    "#426d57",
  );
  poly(
    c,
    [
      [-15, -23],
      [0, -54],
      [15, -23],
      [0, -16],
    ],
    "#547f60",
  );
  poly(
    c,
    [
      [-10, -37],
      [0, -62],
      [10, -37],
      [0, -32],
    ],
    "#7d9d72",
  );
  c.restore();
}
// Keep the same layouts and silhouettes if the sprite sheets fail to load.
const fallbackTree: ForestPaint = (c, key, x, y, width, mirror) => {
  c.save();
  c.translate(x, y);
  if (mirror) c.scale(-1, 1);
  if (key === "spruce") {
    c.scale(width / 38, (width * 1.29) / 62);
    pine(c, 0, 0);
  } else if (key === "oak" || key === "linden") {
    c.scale(width / 41, (width * 1.1) / 57);
    tree(c, 0, 0, 1, key === "linden" ? 1 : 0);
  } else {
    ellipse(c, 0, -2, width / 2, 3, "#527d35");
    if (key === "flowers") ellipse(c, -1, -4, 2, 2, "#fff3b7");
  }
  c.restore();
};

function house(
  c: Ctx,
  x: number,
  y: number,
  size = 1,
  roof = "#b66d50",
  tower = false,
) {
  c.save();
  c.translate(x, y);
  c.scale(size, size);
  poly(
    c,
    [
      [-28, -9],
      [-1, -23],
      [32, -14],
      [37, -9],
      [4, 7],
      [-2, 6],
    ],
    "#57402555",
  );
  poly(
    c,
    [
      [-25, -11],
      [0, 1],
      [29, -14],
      [29, -10],
      [0, 5],
      [-25, -7],
    ],
    "#7c6347",
  );
  line(
    c,
    [
      [-24, -8],
      [0, 4],
      [28, -11],
    ],
    "#453c306b",
    1.6,
  );
  const h = tower ? 57 : 33;
  poly(
    c,
    [
      [-25, -h],
      [0, -h + 12],
      [0, 1],
      [-25, -11],
    ],
    "#f1dfb8",
  );
  poly(
    c,
    [
      [0, -h + 12],
      [29, -h - 3],
      [29, -14],
      [0, 1],
    ],
    "#c9bd97",
  );
  poly(
    c,
    [
      [-29, -h - 1],
      [-5, -h - 29],
      [3, -h + 15],
    ],
    roof,
  );
  poly(
    c,
    [
      [-5, -h - 29],
      [25, -h - 44],
      [34, -h - 3],
      [3, -h + 15],
    ],
    "#864f40",
  );
  line(
    c,
    [
      [-5, -h - 29],
      [25, -h - 44],
    ],
    "#e6b280",
    3,
  );
  for (let i = 0; i < 3; i++)
    line(
      c,
      [
        [3 + i * 7, -h - 27 - i * 3],
        [9 + i * 7, -h + 7 - i * 4],
      ],
      "#d3906938",
      1,
    );
  line(
    c,
    [
      [-24, -h + 1],
      [-24, -11],
      [0, 1],
      [29, -14],
    ],
    "#927f5d",
    2,
  );
  line(
    c,
    [
      [0, -h + 14],
      [0, 0],
    ],
    "#9a7954",
    2,
  );
  poly(
    c,
    [
      [-17, -19],
      [-8, -15],
      [-8, -3],
      [-17, -7],
    ],
    "#6c6952",
  );
  line(
    c,
    [
      [-12, -16],
      [-12, -5],
    ],
    "#b6a075",
    1,
  );
  poly(
    c,
    [
      [8, -26],
      [17, -30],
      [17, -20],
      [8, -16],
    ],
    "#526f68",
  );
  line(
    c,
    [
      [12, -27],
      [12, -19],
    ],
    "#d8d1ad",
    1,
  );
  if (!tower) {
    poly(
      c,
      [
        [15, -h - 35],
        [21, -h - 38],
        [21, -h - 53],
        [15, -h - 50],
      ],
      "#d2bd98",
    );
    poly(
      c,
      [
        [21, -h - 38],
        [25, -h - 36],
        [25, -h - 51],
        [21, -h - 53],
      ],
      "#a79980",
    );
  }
  c.restore();
}
function fence(c: Ctx, x: number, y: number, length: number) {
  for (let i = 0; i <= length; i += 9)
    line(
      c,
      [
        [x + i, y + i / 2],
        [x + i, y + i / 2 - 9],
      ],
      "#a59b73",
      2,
    );
  line(
    c,
    [
      [x, y - 6],
      [x + length, y + length / 2 - 6],
    ],
    "#b9a784",
    2,
  );
}

// Single-cell manors can remain on old crowded maps. Only draw a
// miniature if such a map is loaded, and cache it by rank and banner.
export function singleManorTexture(scene: Phaser.Scene, s: State) {
  const level = Math.min(9, s.level);
  const name = `manor${level}-${s.banner}`;
  if (!scene.textures || scene.textures.exists(name)) return name;
  const draw = pixelKit(scene);
  const scale = draw ? 0.65 : 2;
  const tex = scene.textures.createCanvas(name, 200 * scale, 220 * scale)!;
  const c = tex.context;
  const colour = BANNERS[s.banner][1];
  if (draw) {
    const [x, y] = footings.manor;
    c.translate(Math.round(x * scale), Math.round(y * scale));
    c.scale(scale, scale);
    paintCapital(c, draw, level, colour);
    tex.setFilter(Phaser.Textures.FilterMode.NEAREST);
  } else {
    c.scale(scale, scale);
    paintLegacyManor(c, level, colour);
  }
  tex.refresh();
  return name;
}

function paintLegacyManor(c: Ctx, level: number, colour: string) {
  yard(c, "manor", 58, "#c5bb91");
  if (level >= 5) house(c, 100, 161, 0.72 + (level - 5) * 0.1, "#697d76", true);
  if (level >= 6) house(c, 67, 174, 0.68, "#a34935", true);
  if (level >= 7) house(c, 131, 173, 0.72, "#697d76", true);
  if (level >= 2) house(c, 121, 175, 0.85, "#957450", level >= 3);
  house(c, 91, 190, 1.15, "#b36b4e", level >= 3);
  if (level >= 4) house(c, 65, 185, 0.65, "#b36b4e", true);
  if (level >= 8) {
    poly(
      c,
      [
        [53, 169],
        [91, 188],
        [91, 200],
        [53, 181],
      ],
      "#d7cdb5",
    );
    poly(
      c,
      [
        [91, 188],
        [138, 165],
        [138, 177],
        [91, 200],
      ],
      "#aba68e",
    );
    for (let i = 0; i < 6; i++) {
      c.fillStyle = "#eae1c9";
      c.fillRect(54 + i * 6, 166 + i * 3, 4, 7);
      c.fillStyle = "#bdbba7";
      c.fillRect(94 + i * 8, 182 - i * 4, 5, 8);
    }
    if (level >= 9) house(c, 104, 197, 0.6, "#6f7a75", true);
  }
  tree(c, 139, 184, 0.7, 1);
  fence(c, 47, 177, 24);
  // Start the pole on a roof ridge at every level, including the cottage.
  const flagX = level < 5 ? 92 : 101;
  const ridge =
    level < 3
      ? 116
      : level < 5
        ? 88
        : Math.round(161 - (0.72 + (level - 5) * 0.1) * 89);
  const finial = ridge - 34;
  line(
    c,
    [
      [flagX, ridge],
      [flagX, finial],
    ],
    "#786d51",
    2,
  );
  poly(
    c,
    [
      [flagX + 1, finial + 1],
      [flagX + 22, finial + 5],
      [flagX + 15, finial + 11],
      [flagX + 1, finial + 10],
    ],
    colour,
  );
  ellipse(c, flagX, finial, 2, 2, "#e4c876");
}

export function makeTextures(
  scene: Phaser.Scene,
  register: TextureRegistration = bakeNow,
) {
  register(PEOPLE_SHEET, () => makePeopleSheet(scene));
  const draw = pixelKit(scene);
  if (draw) paintFigures(scene, draw, footings);
  function texture(
    name: string,
    width: number,
    height: number,
    draw: (c: Ctx) => void,
    resolution = 2,
  ) {
    // If the sheets are unavailable, the original procedural figures still work.
    if (scene.textures.exists(name)) return;
    const tex = staticTexture(
      scene.textures,
      name,
      width * resolution,
      height * resolution,
      (c) => {
        c.scale(resolution, resolution);
        draw(c);
      },
    );
    if (resolution === 1) tex.setFilter(Phaser.Textures.FilterMode.NEAREST);
  }
  const figure: typeof texture = (name, w, h, paint, resolution = 1) =>
    register(name, () => texture(name, w, h, paint, resolution));
  paintLandTextures(texture);
  makeRuins(
    figure,
    draw && ((c) => ruinedHut(c, draw)),
  );
  countryTextures((name, w, h, paint) =>
    figure(name, w, h, paint, name === "interest" ? 2 : 1),
  );
  const fog = mistFrame(0, 0, 1, 1);
  texture("fog", fog.width, fog.height, (c) => paintMist(c, fog), 1);
  for (const kind of ["forest", "pines"] as const) {
    for (let level = 1; level <= 5; level++) {
      for (let variant = 0; variant < 3; variant++) {
        figure(
          forestFrame(kind, level, variant),
          112,
          119,
          (c) => {
            c.translate(56, FOREST_GROUND[kind]);
            paintForest(c, draw ?? fallbackTree, kind, variant, level);
          },
          1,
        );
      }
    }
  }
  texture("meadow", 160, 170, (c) => {
    tree(c, 99, 145, 0.55, 1);
    ellipse(c, 59, 151, 4, 2.5, "#8e9b77");
    ellipse(c, 64, 154, 3, 2, "#c7c9a6");
    for (let i = 0; i < 4; i++)
      ellipse(c, 72 + i * 3, 151 - i * 2, 1.5, 1.5, "#f4e3aa");
  });
  texture("village", 160, 170, (c) => {
    yard(c, "village", 55, "#cdb985");
    house(c, 95, 140, 0.68, "#a78c64");
    house(c, 69, 154, 0.82);
    tree(c, 113, 149, 0.55, 1);
    fence(c, 31, 141, 25);
  });
  texture(
    "hill",
    112,
    119,
    (c) => {
      c.translate(56, 98);
      paintKnoll(c);
    },
    1,
  );
  for (const colour of Object.keys(BANNERS) as Banner[]) {
    const id = "crane-" + colour;
    if (!scene.textures.exists(id)) continue;
    const sprite = scene.textures.get(id).getSourceImage() as HTMLImageElement;
    figure(flagTexture("quarryCrane", colour), 112, 119, (c) => c.drawImage(sprite, 0, 0), 1);
  }
  if (scene.textures.exists("wood-store-c01")) {
    const sheet = scene.textures.get("wood-store-c01").getSourceImage() as HTMLImageElement;
    // C01 has the standard 56,98 footing. Keep its native pixel grid in the inspector too.
    figure("woodStore", 112, 119, (c) => c.drawImage(sheet, 0, 0), 1);
  }
  if (scene.textures.exists("bridge-m04")) {
    // M04. The inspector uses the whole crossing. On the map travellers
    // pass between the far and near rails, in either direction.
    const sheet = scene.textures.get("bridge-m04").getSourceImage() as HTMLImageElement;
    for (const [row, axis] of ["x", "y"].entries())
      for (const [column, layer] of ["", "-deck", "-rail"].entries())
        figure(
          "bridge-" + axis + layer,
          100,
          80,
          (c) => c.drawImage(sheet, column * 100, row * 80, 100, 80, 0, 0, 100, 80),
          1,
        );
  }
}
