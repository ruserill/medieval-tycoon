import Phaser from "phaser";
import { LEVEL_NAMES } from "./game";
import {
  type Point,
  type Ctx,
  poly,
  ellipse,
  line,
  shadeEdges,
} from "./drawing";
import { countryTextures } from "./countryside-art";
import { makeRuins } from "./ruins";

export const TILE_HALF_WIDTH = 48;
export const TILE_HALF_HEIGHT = 24;
export const FOG_BLOCK = 10;
export const FOG_WIDTH = FOG_BLOCK * 2 * TILE_HALF_WIDTH;
export const FOG_HEIGHT = FOG_BLOCK * 2 * TILE_HALF_HEIGHT;

// Points are in the original drawing coordinates, before texture resolution
// and camera zoom. Match the centre of the foundation to the tile centre.
const footings: Record<string, Point> = {
  manor: [100, 176],
  village: [80, 141],
  house: [80, 140],
  farm: [82, 142.5],
  lumber: [81, 142],
  hill: [77, 136],
  vein: [77, 136],
  mine: [77, 136],
  tower: [77, 136],
  forest: [80, 146],
  meadow: [80, 148],
  pines: [80, 140],
};
export function placeObject(image: Phaser.GameObjects.Image, texture: string) {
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

// One bank of mist covers multiple tiles. Keep the texture small on mobile GPUs.
function mist(c: Ctx, width: number, height: number) {
  let seed = 41;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  c.save();
  c.translate(width / 2, height / 2);
  const w = width / 2,
    h = height / 2;
  poly(
    c,
    [
      [-w, 0],
      [0, -h],
      [w, 0],
      [0, h],
    ],
    "#778b9c",
  );
  c.clip();
  const cloud = (x: number, y: number, r: number, color: string) => {
    c.save();
    c.translate(x, y);
    c.scale(1, 0.53);
    const glow = c.createRadialGradient(0, 0, 0, 0, 0, r);
    glow.addColorStop(0, color + "cb");
    glow.addColorStop(0.52, color + "69");
    glow.addColorStop(1, color + "00");
    c.fillStyle = glow;
    c.fillRect(-r, -r, 2 * r, 2 * r);
    c.restore();
  };
  for (let row = -h; row < h + 40; row += 32) {
    for (let col = -w; col < w + 60; col += 68) {
      const x = col + random() * 58,
        y = row + random() * 31;
      if (Math.abs(x) / w + Math.abs(y) / h > 1.4) continue;
      const r = 43 + random() * 43;
      cloud(x + 9, y + 10, r * 1.2, "#394d68");
      cloud(x, y, r, "#91a5b8");
      cloud(x - r * 0.42, y - 3, r * 0.58, "#cad8df");
      cloud(x + 7, y - 10, r * 0.53, "#e1e9ed");
    }
  }
  // Thin, wind-stretched wisps pick out the light against the denser fog.
  for (let i = 0; i < (width * height) / 3300; i++) {
    const x = (random() - random()) * w;
    const y = (2 * random() - 1) * (1 - Math.abs(x) / w) * h;
    const length = 28 + random() * 72;
    c.save();
    c.translate(x, y);
    c.scale(length / 100, 0.5 + random() * 0.7);
    const haze = c.createLinearGradient(0, -13, 0, 3);
    haze.addColorStop(0, "#eff8ffd4");
    haze.addColorStop(1, "#e3f2ff00");
    c.fillStyle = haze;
    c.beginPath();
    c.moveTo(-50, 2);
    c.bezierCurveTo(-40, 0, -33, -8, -20, -5);
    c.bezierCurveTo(-9, -15, 7, -13, 15, -5);
    c.bezierCurveTo(25, -7, 33, 0, 50, 0);
    c.quadraticCurveTo(0, 8, -50, 2);
    c.fill();
    c.restore();
  }
  c.restore();
}

export function makeTextures(scene: Phaser.Scene) {
  function texture(
    name: string,
    width: number,
    height: number,
    draw: (c: Ctx) => void,
    resolution = 2,
  ) {
    const tex = scene.textures.createCanvas(
      name,
      width * resolution,
      height * resolution,
    )!;
    const c = tex.context;
    c.scale(resolution, resolution);
    draw(c);
    tex.refresh();
  }
  for (let variation = 0; variation < 4; variation++) {
    texture(`grass${variation}`, 100, 58, (c) => {
      poly(
        c,
        [
          [2, 26],
          [50, 50],
          [98, 26],
          [98, 33],
          [50, 57],
          [2, 33],
        ],
        "#8b9b6b",
      );
      poly(
        c,
        [
          [2, 26],
          [50, 2],
          [98, 26],
          [50, 50],
        ],
        ["#a6c478", "#b9d483", "#9fbe74", "#b3cd7d"][variation],
        "#cbd5a87a",
      );
      shadeEdges(c, "#425d2c60");
      for (let i = 0; i < 13; i++) {
        const x = 20 + ((i * 19 + variation * 7) % 60);
        const y = 16 + ((i * 7 + variation) % 21);
        if (Math.abs(x - 50) / 48 + Math.abs(y - 26) / 24 < 0.85) {
          line(
            c,
            [
              [x, y],
              [x - 1, y - 2],
            ],
            "#758e5d55",
            1,
          );
          if (i % 4 === 0) ellipse(c, x + 2, y, 1.2, 0.8, "#e9e3ac");
        }
      }
    });
  }
  texture("water", 100, 58, (c) => {
    poly(
      c,
      [
        [2, 26],
        [50, 2],
        [98, 26],
        [50, 50],
      ],
      "#88b9b5",
      "#aed0c4",
    );
    shadeEdges(c, "#2a526952");
    for (let i = 0; i < 8; i++)
      line(
        c,
        [
          [24 + i * 4, 16 + i * 3],
          [36 + i * 4, 16 + i * 3],
        ],
        "#d0e6d280",
        1,
      );
    poly(
      c,
      [
        [2, 26],
        [50, 50],
        [98, 26],
        [98, 32],
        [50, 56],
        [2, 32],
      ],
      "#6e9c98",
    );
  });
  texture("fogShade", 100, 58, (c) => shadeEdges(c, "#263e5a43"));
  const shade = scene.textures
    .get("fogShade")
    .getSourceImage() as HTMLCanvasElement;
  texture(
    "mist",
    FOG_WIDTH,
    FOG_HEIGHT,
    (c) => {
      mist(c, FOG_WIDTH, FOG_HEIGHT);
      for (let a = 0; a < FOG_BLOCK; a++) {
        for (let b = 0; b < FOG_BLOCK; b++) {
          const x = FOG_WIDTH / 2 + (a - b) * TILE_HALF_WIDTH;
          const y = (a + b + 1) * TILE_HALF_HEIGHT;
          c.drawImage(shade, x - 50, y - 26, 100, 58);
          line(
            c,
            [
              [x - 48, y],
              [x, y - 24],
              [x + 48, y],
              [x, y + 24],
              [x - 48, y],
            ],
            "#3d536c58",
            1.15,
          );
        }
      }
    },
    1,
  );
  makeRuins(texture);
  countryTextures(texture);
  texture("fog", 96, 48, (c) => mist(c, 96, 48));
  texture("forest", 160, 170, (c) => {
    tree(c, 62, 139, 0.85, 1);
    pine(c, 89, 134, 1);
    tree(c, 101, 151, 0.9, 0);
    tree(c, 62, 159, 0.78, 0);
  });
  texture("meadow", 160, 170, (c) => {
    tree(c, 99, 145, 0.55, 1);
    ellipse(c, 59, 151, 4, 2.5, "#8e9b77");
    ellipse(c, 64, 154, 3, 2, "#c7c9a6");
    for (let i = 0; i < 4; i++)
      ellipse(c, 72 + i * 3, 151 - i * 2, 1.5, 1.5, "#f4e3aa");
  });
  texture("house", 160, 170, (c) => {
    yard(c, "house", 50, "#c6ba88");
    house(c, 78, 153, 0.95);
    fence(c, 37, 143, 25);
    tree(c, 111, 145, 0.52, 1);
  });
  texture("village", 160, 170, (c) => {
    yard(c, "village", 55, "#cdb985");
    house(c, 95, 140, 0.68, "#a78c64");
    house(c, 69, 154, 0.82);
    tree(c, 113, 149, 0.55, 1);
    fence(c, 31, 141, 25);
  });
  for (let level = 1; level <= LEVEL_NAMES.length; level++) {
    texture(`manor${level}`, 200, 220, (c) => {
      yard(c, "manor", 58, "#c5bb91");
      if (level >= 5)
        house(c, 100, 161, 0.72 + (level - 5) * 0.1, "#697d76", true);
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
        "#d7b858",
      );
      ellipse(c, flagX, finial, 2, 2, "#e4c876");
    });
  }
  for (const textureName of ["hill", "vein", "mine", "tower"]) {
    texture(textureName, 160, 170, (c) => {
      const gold = textureName === "vein" || textureName === "mine";
      ellipse(c, 78, 140, 52, 18, "#35452668");
      poly(
        c,
        [
          [28, 138],
          [43, 119],
          [77, 99],
          [104, 110],
          [126, 130],
          [123, 144],
          [77, 163],
          [39, 147],
        ],
        gold ? "#867d76" : "#92967a",
      );
      poly(
        c,
        [
          [28, 138],
          [43, 119],
          [77, 99],
          [70, 139],
          [39, 147],
        ],
        gold ? "#b9ae96" : "#bbc588",
      );
      poly(
        c,
        [
          [70, 139],
          [104, 110],
          [126, 130],
          [123, 144],
          [77, 163],
        ],
        gold ? "#625d5e" : "#677560",
      );
      poly(
        c,
        [
          [41, 119],
          [58, 92],
          [82, 86],
          [100, 91],
          [111, 107],
          [72, 129],
        ],
        gold ? "#d1c1a8" : "#acbe73",
      );
      if (gold) {
        for (const [x, y] of [
          [48, 123],
          [64, 131],
          [91, 120],
          [84, 98],
          [110, 133],
        ]) {
          poly(
            c,
            [
              [x - 8, y],
              [x, y - 8],
              [x + 10, y - 4],
              [x + 5, y + 5],
              [x - 3, y + 6],
            ],
            "#e39b32",
            "#9b5b21",
          );
          poly(
            c,
            [
              [x - 8, y],
              [x, y - 8],
              [x + 10, y - 4],
              [x, y + 1],
            ],
            "#ffe37e",
          );
        }
      } else pine(c, 46, 129, 0.53);
      if (textureName === "mine") {
        poly(
          c,
          [
            [59, 148],
            [59, 116],
            [92, 130],
            [92, 160],
          ],
          "#423332",
        );
        line(
          c,
          [
            [58, 145],
            [58, 116],
            [93, 132],
            [93, 156],
          ],
          "#865137",
          7,
        );
        line(
          c,
          [
            [51, 111],
            [101, 135],
          ],
          "#ce9756",
          7,
        );
        line(
          c,
          [
            [65, 142],
            [42, 154],
          ],
          "#665043",
          3,
        );
        line(
          c,
          [
            [81, 150],
            [58, 162],
          ],
          "#665043",
          3,
        );
      } else if (textureName === "tower") {
        house(c, 84, 119, 0.91, "#98643f", true);
        line(
          c,
          [
            [83, 38],
            [83, 10],
          ],
          "#855e4e",
          3,
        );
        poly(
          c,
          [
            [84, 11],
            [106, 17],
            [84, 23],
          ],
          "#e8aa45",
        );
        fence(c, 63, 142, 24);
      }
    });
  }
  texture("road", 100, 58, (c) => {
    const grass = scene.textures
      .get("grass0")
      .getSourceImage() as HTMLCanvasElement;
    c.drawImage(grass, 0, 0, 100, 58);
    poly(
      c,
      [
        [18, 18],
        [34, 10],
        [82, 34],
        [66, 42],
      ],
      "#d8c79c",
    );
    for (const [x, y] of [
      [37, 21],
      [59, 27],
      [64, 34],
    ])
      ellipse(c, x, y, 1.9, 1, "#ad9c72");
  });
  for (const axis of ["x", "y"]) {
    // The inspector uses the complete bridge. On the map the front rail
    // and deck straddle the travellers in the display list.
    for (const layer of ["", "-deck", "-rail"])
      texture("bridge-" + axis + layer, 100, 80, (c) => {
        c.translate(50, 40);
        if (axis === "y") c.scale(-1, 1);
        // The centre line runs from one tile midpoint to the opposite one.
        const point = (u: number, v: number, h = 0): Point => [
          24 * u - 11 * v,
          12 * u + 5.5 * v - h,
        ];
        if (layer !== "-rail") {
          poly(
            c,
            [
              point(-1, -1, -5),
              point(1, -1, -5),
              point(1, 1, -5),
              point(-1, 1, -5),
            ],
            "#28465864",
          );
          for (const side of [-1, 1]) {
            line(c, [point(-1, side, -1), point(1, side, -1)], "#57361f", 5);
            for (const u of [-0.9, 0, 0.9])
              line(c, [point(u, side, -4), point(u, side, 5)], "#805033", 4);
          }
          for (let i = 0; i < 10; i++) {
            const u = (i - 5) / 5;
            poly(
              c,
              [
                point(u, -1, 2),
                point(u + 0.19, -1, 2),
                point(u + 0.19, 1, 2),
                point(u, 1, 2),
              ],
              ["#d3995a", "#ecc283", "#ddaa70"][i % 3],
              "#875332",
            );
          }
        }
        for (const side of [-1, 1]) {
          if (
            (layer === "-rail" && side === -1) ||
            (layer === "-deck" && side === 1)
          )
            continue;
          for (const u of [-0.92, 0, 0.92]) {
            line(c, [point(u, side, 1), point(u, side, 11)], "#825233", 4);
            const [x, y] = point(u, side, 11);
            ellipse(c, x, y, 2.4, 1.4, "#ffe2a1");
          }
          line(c, [point(-0.98, side, 8), point(0.98, side, 8)], "#724327", 3);
          line(
            c,
            [point(-0.98, side, 9.3), point(0.98, side, 9.3)],
            "#edbf7f",
            1.3,
          );
        }
      });
  }
  texture("field", 100, 58, (c) => {
    // Match the exact ground origin of the 96×48 grid. Leave a grassy border
    // and a narrow strip of soil between rows so all seven plots stay distinct.
    const point = (row: number, col: number): Point => [
      50 + (row - col) * 4.2,
      5 + (row + col) * 2.1,
    ];
    poly(
      c,
      [
        [50, 4],
        [94, 26],
        [50, 48],
        [6, 26],
      ],
      "#986036",
      "#875b34",
    );
    for (let i = 0; i < 10; i++) {
      poly(
        c,
        [point(i, 0), point(i + 0.9, 0), point(i + 0.9, 10), point(i, 10)],
        i % 2 ? "#c88432" : "#dda446",
      );
    }
    const colors = ["#ffde6e", "#ffe794", "#ffd35a", "#ffe079"];
    for (let band = 0; band <= 18; band++) {
      for (let i = 0; i < 10; i++) {
        const j = band - i;
        if (j < 0 || j > 9) continue;
        const [x, y] = point(i + 0.58, j + 0.52);
        const seed = (i * 17 + j * 7 + i * j * 5) % 11;
        const tip = [x + 0.4 + seed * 0.1, y - 3.6 - seed * 0.15] as Point;
        line(c, [[x, y], tip], "#edb444", 1.3);
        line(
          c,
          [
            [x - 1.6, y - 3],
            [x, y - 1.4],
            [x + 2.2, y - 3.3],
          ],
          "#ffd966",
          0.9,
        );
        ellipse(c, tip[0], tip[1], 1.1, 1.8, colors[seed % 4]);
      }
    }
  });
  texture("farm", 160, 170, (c) => {
    // Timber-framed barn, loft, hay and wattle fence.
    yard(c, "farm", 53, "#c7ae70");
    ellipse(c, 86, 143, 39, 13, "#57432355");
    poly(
      c,
      [
        [47, 138],
        [47, 110],
        [64, 87],
        [81, 126],
        [81, 155],
      ],
      "#f9dfab",
      "#7d4d33",
    );
    poly(
      c,
      [
        [81, 126],
        [121, 106],
        [121, 135],
        [81, 155],
      ],
      "#caa475",
    );
    const timber = "#74472d";
    for (const x of [81, 100, 120]) {
      const y = 154 - (x - 81) / 2;
      line(
        c,
        [
          [x, y],
          [x, y - 28],
        ],
        timber,
        2.4,
      );
    }
    for (const dy of [0, 19, 27]) {
      line(
        c,
        [
          [47, 138 - dy],
          [81, 155 - dy],
          [121, 135 - dy],
        ],
        timber,
        2,
      );
    }
    for (const x of [86, 106]) {
      const y = 149 - (x - 81) / 2;
      poly(
        c,
        [
          [x, y],
          [x + 10, y - 5],
          [x + 10, y - 16],
          [x, y - 11],
        ],
        "#59402c",
      );
      for (const i of [3, 7])
        line(
          c,
          [
            [x + i, y - i / 2],
            [x + i, y - 11 - i / 2],
          ],
          "#e2bf8c",
          1.6,
        );
    }
    line(
      c,
      [
        [48, 138],
        [48, 110],
        [64, 87],
        [81, 125],
        [81, 155],
      ],
      timber,
      3,
    );
    line(
      c,
      [
        [64, 89],
        [64, 117],
      ],
      timber,
      2,
    );
    for (const x of [52, 64]) {
      const y = 140 + (x - 52) / 2;
      poly(
        c,
        [
          [x, y],
          [x + 11, y + 5.5],
          [x + 11, y - 14.5],
          [x, y - 20],
        ],
        "#a45532",
        timber,
      );
      line(
        c,
        [
          [x + 2, y - 17],
          [x + 9, y + 2],
        ],
        "#ffda99",
        1.7,
      );
      line(
        c,
        [
          [x + 2, y - 1],
          [x + 9, y - 12],
        ],
        "#ffda99",
        1.7,
      );
    }
    poly(
      c,
      [
        [60, 110],
        [60, 102],
        [68, 106],
        [68, 114],
      ],
      "#543e31",
      timber,
    );
    line(
      c,
      [
        [43, 112],
        [64, 84],
        [83, 129],
      ],
      "#874229",
      5,
    );
    poly(
      c,
      [
        [63, 85],
        [105, 64],
        [128, 107],
        [83, 130],
      ],
      "#934532",
    );
    for (let i = 0; i < 6; i++) {
      const x = 64 + 3.45 * i,
        y = 85 + i * 7.35;
      poly(
        c,
        [
          [x, y],
          [x + 42, y - 21],
          [x + 46, y - 14],
          [x + 3.5, y + 7],
        ],
        i % 2 ? "#b65c39" : "#c26a43",
      );
      line(
        c,
        [
          [x + 3.4, y + 7],
          [x + 44, y - 13.5],
        ],
        "#783c2f80",
        1,
      );
    }
    line(
      c,
      [
        [43, 110],
        [63, 84],
        [105, 63],
      ],
      "#ffce77",
      3.3,
    );
    line(
      c,
      [
        [64, 85],
        [83, 128],
        [128, 106],
      ],
      "#713523",
      3,
    );
    line(
      c,
      [
        [64, 85],
        [83, 127],
      ],
      "#ed9c65",
      1.6,
    );
    for (const [x, y] of [
      [109, 149],
      [124, 142],
      [116, 136],
    ]) {
      ellipse(c, x, y, 10, 5, "#865b36");
      c.fillStyle = "#d89934";
      c.fillRect(x - 9, y - 9, 18, 9);
      ellipse(c, x, y - 9, 9, 5, "#ffe18a");
      for (const d of [-5, 5])
        line(
          c,
          [
            [x + d, y - 11],
            [x + d, y + 1],
          ],
          "#a96b2c",
          1.6,
        );
    }
    fence(c, 28, 144, 31);
    fence(c, 76, 164, 9);
  });
  texture("lumber", 160, 170, (c) => {
    // Open-sided shed with a dark shingle roof and stacked timber facing the road.
    yard(c, "lumber", 54, "#b19c71");
    ellipse(c, 82, 141, 50, 16, "#473c2f44");
    pine(c, 110, 128, 0.87);
    house(c, 66, 147, 0.91, "#6e7460");
    poly(
      c,
      [
        [69, 129],
        [108, 109],
        [108, 141],
        [69, 160],
      ],
      "#584234",
    );
    for (const x of [68, 87, 107]) {
      const y = 160 - (x - 68) / 2;
      line(
        c,
        [
          [x, y],
          [x, y - 28],
        ],
        "#855031",
        4,
      );
      line(
        c,
        [
          [x - 1, y - 1],
          [x - 1, y - 25],
        ],
        "#e8b37a",
        1.5,
      );
    }
    poly(
      c,
      [
        [63, 116],
        [97, 99],
        [117, 115],
        [77, 135],
      ],
      "#475b53",
      "#464439",
    );
    for (let i = 0; i < 5; i++) {
      const x = 65 + 7 * i,
        y = 116 - 3.5 * i;
      line(
        c,
        [
          [x, y],
          [x + 14, y + 16],
        ],
        "#92a18a",
        1.4,
      );
    }
    line(
      c,
      [
        [62, 116],
        [77, 135],
        [117, 115],
      ],
      "#d2965b",
      3,
    );
    for (const [x, y] of [
      [75, 147],
      [88, 153],
      [101, 159],
      [82, 137],
      [95, 143],
      [88, 127],
    ]) {
      line(
        c,
        [
          [x, y],
          [x + 23, y - 11.5],
        ],
        "#69452b",
        13,
      );
      line(
        c,
        [
          [x, y - 2],
          [x + 23, y - 13.5],
        ],
        "#ae6e3a",
        7,
      );
      ellipse(c, x, y, 6, 6, "#efc37a");
      ellipse(c, x, y, 3.8, 3.8, "#be803e");
      ellipse(c, x - 1, y - 1, 2.6, 2.6, "#eab372");
    }
    fence(c, 29, 144, 29);
  });
  // Four walking poses. The projected point on the road is directly between
  // the soles, independent of stride length and the bob of the upper body.
  const outfits = [
    ["#ad5434", "#d87c47", "#516749"],
    ["#38606d", "#5a9698", "#a95c32"],
    ["#676635", "#8e9b46", "#693b3b"],
    ["#784655", "#b46d70", "#34475d"],
  ];
  outfits.forEach(([shade, cloth, hat], outfit) => {
    for (let frame = 0; frame < 4; frame++) {
      texture(`person-${outfit}-${frame}`, 20, 28, (c) => {
        const stride = [3, 0, -3, 0][frame];
        const bob = frame % 2;
        ellipse(c, 10, 25, 7, 2.1, "#49533960");
        for (const leg of [-1, 1]) {
          const foot = 10 + leg * (1 + stride),
            y =
              25 -
              ((leg === 1 && frame === 1) || (leg === -1 && frame === 3)
                ? 2
                : 0);
          line(
            c,
            [
              [10 + leg * 1.6, 17 - bob],
              [foot, y - 1],
              [foot + 1.6, y - 1],
            ],
            "#563c33",
            2.7,
          );
        }
        c.translate(0, -bob);
        poly(
          c,
          [
            [6, 10],
            [13, 10],
            [16, 20],
            [5, 20],
          ],
          shade,
        );
        poly(
          c,
          [
            [7, 11],
            [13, 10],
            [14, 17],
            [8, 17],
          ],
          cloth,
        );
        line(
          c,
          [
            [6, 12],
            [8 - stride, 17],
          ],
          "#804931",
          3.3,
        );
        ellipse(c, 8 - stride, 17.4, 1.65, 1.7, "#ffcf95");
        poly(
          c,
          [
            [3, 11],
            [7, 10],
            [8, 16],
            [3, 17],
          ],
          "#966037",
          "#653c2d",
        );
        ellipse(c, 11, 7, 4.7, 4.5, "#5a3b28");
        ellipse(c, 12.6, 7.8, 3.8, 3.5, "#f3bf83");
        ellipse(c, 14.4, 7.5, 0.7, 0.9, "#513426");
        ellipse(c, 10, 4.3, 5.5, 3.9, hat);
        line(
          c,
          [
            [6, 6],
            [16, 5.5],
          ],
          "#e7b666",
          1.3,
        );
      });
    }
  });
}
