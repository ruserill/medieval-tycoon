import {
  type Ctx,
  type Point,
  ellipse,
  line,
  poly,
  shadeEdges,
} from "./drawing.ts";
import { type Tile, type RuinKind, isMountain, ruinKind } from "./world.ts";
import { mountainVariant, paintCrags } from "./biome-art";
import { pixelBrush } from "./iso-town";
import { TOWN_GROUND, TOWN_HEIGHT, TOWN_WIDTH, VILLAGE_RUIN } from "./town-art";

// Each preview uses cached artwork. The extra room above the diamond
// holds bare treetops and the broken gable, and works in the inspector as well.
export const RUIN_HEIGHT = 90;
export const RUIN_CENTER = 60;
type RuinArt = RuinKind | "mountain";
const variants: Record<RuinArt, number> = {
  grass: 6,
  forest: 4,
  water: 3,
  hill: 2,
  mountain: 3,
  vein: 1,
  village: 1,
};
export function ruinTexture(t: Tile) {
  const kind = ruinKind(t);
  if (kind === "hill" && isMountain(t))
    return `ruin-mountain-${mountainVariant(t)}`;
  const seed =
    Math.imul(t.x, 73856093) ^
    Math.imul(t.y, 19349663) ^
    Math.imul(t.x * t.y, 83492791);
  return `ruin-${kind}-${(seed >>> 0) % variants[kind]}`;
}

function shard(c: Ctx, x: number, y: number, r: number, gold = false) {
  c.save();
  c.translate(x, y);
  c.scale(r, r);
  ellipse(c, 0.2, 0.1, 1.3, 0.45, "#23273870");
  poly(
    c,
    [
      [-1, -0.28],
      [-0.65, -1],
      [0.36, -1.23],
      [1, -0.36],
      [0.62, 0.16],
      [-0.35, 0.35],
    ],
    gold ? "#a56b3b" : "#595866",
  );
  poly(
    c,
    [
      [-1, -0.28],
      [-0.65, -1],
      [0.36, -1.23],
      [0.04, -0.42],
      [-0.35, 0.35],
    ],
    gold ? "#f7ca61" : "#b3a79d",
  );
  poly(
    c,
    [
      [0.04, -0.42],
      [1, -0.36],
      [0.62, 0.16],
      [-0.35, 0.35],
    ],
    gold ? "#815136" : "#3f4150",
  );
  c.restore();
}

function tuft(c: Ctx, x: number, y: number, size: number) {
  c.save();
  c.translate(x, y);
  c.scale(size, size);
  poly(
    c,
    [
      [-4, -3],
      [0, -1],
      [1, -6],
      [2, -1],
      [5, -3],
      [2, 1],
      [-1, 1],
    ],
    "#807354",
  );
  line(
    c,
    [
      [-3, -4],
      [0, 0],
      [2, -5],
    ],
    "#d2b579",
    1.3,
  );
  c.restore();
}

function ground(c: Ctx, kind: RuinArt, v: number) {
  const wet = kind === "water";
  const soil = wet
    ? "#386074"
    : kind === "mountain"
      ? "#605f76"
      : kind === "forest"
        ? "#595666"
        : ["#736572", "#73696c", "#666172"][v % 3];
  const rim: Point[] = [
    [2, 26],
    [50, 2],
    [98, 26],
    [50, 50],
  ];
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
    "#3d4153",
  );
  poly(c, rim, soil, "#343746");
  c.save();
  c.clip();
  // Small patches of exposed soil break up the repeating tile shape.
  const wash = c.createLinearGradient(36, 8, 58, 47);
  wash.addColorStop(0, "#ecdec41e");
  wash.addColorStop(0.63, "#c6b5b40a");
  wash.addColorStop(1, "#19192c44");
  c.fillStyle = wash;
  c.fillRect(0, 0, 100, 50);
  for (let i = 0; i < 13; i++) {
    const x = ((11 + i * 23 + v * 17) % 90) + 5,
      y = 6 + ((i * 11 + v * 19) % 39);
    ellipse(
      c,
      x,
      y,
      2 + ((i * 7 + v) % 13),
      1 + (i % 4),
      i % 3 ? "#24253522" : "#f2d4a21e",
    );
  }
  shadeEdges(c, "#27253b77");
  c.restore();
  line(
    c,
    [
      [2, 26],
      [50, 50],
      [98, 26],
    ],
    "#282f40bd",
    1.5,
  );
  line(
    c,
    [
      [5, 26],
      [50, 3.8],
      [95, 26],
    ],
    "#e2dce125",
    1,
  );
}

function meadow(c: Ctx, v: number) {
  c.save();
  if (v % 2) {
    c.translate(100, 0);
    c.scale(-1, 1);
  }
  // Each pair of weathered meadows has its own fracture and debris pattern.
  const layout = v % 3;
  const cracks: Point[][] = [
    [
      [26, 29],
      [39, 24],
      [47, 26],
      [54, 21],
      [70, 20],
    ],
    [
      [19, 26],
      [31, 26],
      [47, 19],
      [58, 20],
      [62, 17],
    ],
    [
      [34, 34],
      [43, 28],
      [53, 29],
      [61, 25],
      [74, 26],
    ],
  ];
  const crack = cracks[layout];
  line(
    c,
    crack.map(([a, b]) => [a, b + 1]),
    "#c2a99688",
    1.3,
  );
  line(c, crack, "#3e3948", 1.6);
  const [x, y] = crack[2];
  line(
    c,
    [
      [x, y],
      [x + 5, y + 5],
      [x + 14, y + 6],
    ],
    "#423d49",
    1.2,
  );
  if (layout === 0) {
    line(
      c,
      [
        [26, 25],
        [25, 15],
      ],
      "#594236",
      3.3,
    );
    line(
      c,
      [
        [44, 34],
        [47, 27],
      ],
      "#594236",
      3,
    );
    line(
      c,
      [
        [23, 18],
        [41, 31],
      ],
      "#73523f",
      3.5,
    );
    line(
      c,
      [
        [23, 16.8],
        [41, 29.8],
      ],
      "#b0916d",
      1.25,
    );
    tuft(c, 27, 26, 0.76);
    tuft(c, 63, 33, 0.88);
  } else if (layout === 1) {
    tuft(c, 34, 32, 1);
    tuft(c, 39, 33, 0.68);
    tuft(c, 64, 23, 0.82);
    shard(c, 53, 35, 3.8);
    shard(c, 59, 34, 2.4);
  } else {
    tuft(c, 52, 19, 0.74);
    tuft(c, 66, 34, 0.93);
    ellipse(c, 39, 22, 10, 3, "#43334342");
    poly(
      c,
      [
        [33, 23],
        [37, 15],
        [41, 16],
        [44, 23],
      ],
      "#534449",
    );
    ellipse(c, 39, 16, 2.5, 1.3, "#cbac83");
    line(
      c,
      [
        [35, 22],
        [38, 17],
      ],
      "#95765b",
      1.4,
    );
  }
  shard(c, 36 + v * 2, 36 - v, 2.3);
  shard(c, 61 - v * 3, 20, 1.8);
  c.restore();
}

function bareTree(c: Ctx, x: number, y: number, size: number, flip = 1) {
  c.save();
  c.translate(x, y);
  c.scale(size * flip, size);
  ellipse(c, 4, 0, 10, 3.3, "#24223468");
  const bark = "#463842";
  for (const branch of [
    [
      [-1, -11],
      [-9, -17],
      [-12, -26],
    ],
    [
      [-8, -17],
      [-14, -18],
      [-18, -23],
    ],
    [
      [1, -20],
      [10, -26],
      [12, -34],
    ],
    [
      [9, -26],
      [16, -27],
      [18, -31],
    ],
    [
      [-1, -30],
      [-8, -34],
      [-9, -41],
    ],
    [
      [-3, -33],
      [2, -39],
      [1, -45],
    ],
  ] as Point[][]) {
    line(c, branch, bark, 2.6);
    line(
      c,
      branch.map(([a, b]) => [a - 0.6, b - 0.8]),
      "#b19779",
      0.85,
    );
  }
  poly(
    c,
    [
      [-7, 1],
      [-3, -6],
      [-4, -17],
      [-1, -24],
      [-4, -36],
      [1, -31],
      [3, -22],
      [1, -13],
      [3, -5],
      [6, 0],
    ],
    bark,
  );
  line(
    c,
    [
      [-3, -2],
      [-2, -16],
      [0, -23],
      [-2, -31],
    ],
    "#aa896b",
    1.3,
  );
  for (const [a, b] of [
    [-13, -26],
    [12, -34],
    [2, -43],
    [-17, -22],
  ]) {
    ellipse(c, a, b, 2.7, 1.65, "#ae7345");
    ellipse(c, a - 0.5, b - 1, 1.8, 1, "#d2995d");
  }
  c.restore();
}

function forest(c: Ctx, v: number) {
  bareTree(c, 44 + v * 4, 20, 0.75, v % 2 ? 1 : -1);
  bareTree(c, 28 + v * 2, 28, v === 1 ? 0.54 : 0.68, -1);
  bareTree(c, 65 - v * 2, 32, v === 2 ? 0.66 : 0.86);
  const x = 44 - v;
  ellipse(c, x + 2, 36, 9, 3, "#29253877");
  poly(
    c,
    [
      [x - 6, 36],
      [x - 4, 30],
      [x + 4, 30],
      [x + 6, 37],
    ],
    "#45333b",
  );
  ellipse(c, x, 30, 4.7, 2.3, "#d6a86e");
  ellipse(c, x, 30, 2.5, 1.3, "#845642");
  tuft(c, 69, 32, 0.8);
  tuft(c, 35, 34, 0.76);
  line(
    c,
    [
      [17, 27],
      [24, 29],
      [25, 33],
    ],
    "#4c3844",
    1.7,
  );
}

function river(c: Ctx, v: number) {
  for (let i = 0; i < 11; i++) {
    const x = 22 + ((17 * i + v * 3) % 50),
      y = 12 + ((11 * i + 5 * v) % 28);
    if (Math.abs(x - 50) / 45 + Math.abs(y - 26) / 22 > 0.92) continue;
    line(
      c,
      [
        [x - 6, y],
        [x, y - 1],
        [x + 5, y],
      ],
      "#86b5b89c",
      1.2,
    );
  }
  if (v === 0) {
    // A fallen branch breaking the surface.
    ellipse(c, 46, 27, 17, 4.3, "#1b384a88");
    line(
      c,
      [
        [35, 28],
        [56, 22],
      ],
      "#644c41",
      4,
    );
    line(
      c,
      [
        [35, 27],
        [56, 21],
      ],
      "#ba9264",
      1.5,
    );
    line(
      c,
      [
        [43, 24],
        [47, 19],
        [46, 16],
      ],
      "#594244",
      2.4,
    );
    line(
      c,
      [
        [31, 29],
        [38, 30],
        [44, 29],
      ],
      "#b1d0c8",
      1.1,
    );
  } else if (v === 1) {
    ellipse(c, 58, 27, 15, 4, "#1b384a66");
    for (const [a, b] of [
      [48, 22],
      [44, 26],
    ]) {
      line(
        c,
        [
          [a, b],
          [a + 16, b + 6],
        ],
        "#5b4940",
        3,
      );
      line(
        c,
        [
          [a, b - 1],
          [a + 16, b + 5],
        ],
        "#b08e6c",
        1.5,
      );
    }
    line(
      c,
      [
        [48, 31],
        [56, 32],
        [62, 31],
      ],
      "#b1d0c8",
      1.1,
    );
  } else {
    shard(c, 39, 26, 6);
    shard(c, 48, 28, 4);
    line(
      c,
      [
        [31, 27],
        [42, 29],
        [55, 28],
      ],
      "#bdd1cb",
      1.1,
    );
  }
  for (const [a, b] of [
    [27, 23 + v * 2],
    [66, 32 - v * 6],
  ]) {
    tuft(c, a, b, 0.85);
    line(
      c,
      [
        [a - 1, b],
        [a - 3, b - 9],
      ],
      "#a78251",
      1.2,
    );
    line(
      c,
      [
        [a - 3, b - 9],
        [a - 3.5, b - 12],
      ],
      "#795b3e",
      2.5,
    );
  }
}

function fracturedPeak(c: Ctx, v: number) {
  c.save();
  c.translate(50, 26);
  paintCrags(c, v, "ruined");
  if (v === 1) c.scale(-1, 1);
  bareTree(c, v === 2 ? 24 : 22, 6, v === 1 ? 0.46 : 0.4, -1);
  shard(c, -21, 3, 5);
  shard(c, -16, 8, 3.7);
  shard(c, -25, 6, 2.8);
  shard(c, 15, 11, 2.3);
  c.restore();
}

function rocks(c: Ctx, vein: boolean, v: number) {
  ellipse(c, 51, 27, 31, 11, "#29263e66");
  poly(
    c,
    [
      [27, 22],
      [38, 6],
      [51, 1],
      [73, 14],
      [80, 25],
      [53, 39],
      [25, 27],
    ],
    "#414152",
  );
  poly(
    c,
    [
      [27, 22],
      [38, 6],
      [49, 2],
      [44, 18],
      [37, 29],
      [25, 27],
    ],
    "#8b8889",
  );
  poly(
    c,
    [
      [45, 3],
      [55, 3],
      [71, 13],
      [60, 18],
      [49, 15],
    ],
    "#b2a399",
  );
  poly(
    c,
    [
      [45, 18],
      [60, 18],
      [71, 13],
      [62, 29],
      [52, 37],
      [38, 29],
    ],
    "#676476",
  );
  line(
    c,
    [
      [51, 4],
      [49, 11],
      [55, 17],
      [50, 23],
      [53, 29],
      [48, 34],
    ],
    "#343243",
    2.8,
  );
  line(
    c,
    [
      [53, 17],
      [45, 16],
      [42, 21],
    ],
    "#373445",
    1.8,
  );
  for (const [x, y, r] of [
    [25, 28, 5],
    [34, 30, 4],
    [63, 34, 5],
    [56, 38, 3],
    [71, 30, 3.8],
  ])
    shard(c, x, y, r);
  if (vein) {
    for (const [x, y, r] of [
      [46, 16, 5.1],
      [53, 23, 4.5],
      [47, 31, 4],
      [38, 34, 3],
      [66, 22, 3.8],
    ])
      shard(c, x, y, r, true);
  } else {
    bareTree(c, 39 + v * 16, 12, 0.43);
    tuft(c, 36, 33, 0.88);
  }
}

function village(c: Ctx) {
  // The missing roof exposes the chimney and a dark, rubble-filled interior.
  ellipse(c, 51, 29, 32, 11, "#29253390");
  poly(
    c,
    [
      [21, 23],
      [53, 6],
      [79, 21],
      [48, 38],
    ],
    "#40323f",
  );
  poly(
    c,
    [
      [24, 21],
      [24, 3],
      [35, -3],
      [35, 2],
      [43, -2],
      [43, -8],
      [55, -14],
      [55, 10],
    ],
    "#9f8170",
    "#56414a",
  );
  poly(
    c,
    [
      [55, 10],
      [55, -14],
      [63, -10],
      [63, -5],
      [68, -3],
      [68, 4],
      [78, 8],
      [78, 22],
    ],
    "#735955",
    "#493641",
  );
  poly(
    c,
    [
      [54, -7],
      [54, -25],
      [61, -28],
      [61, -10],
    ],
    "#cca481",
    "#60483f",
  );
  poly(
    c,
    [
      [61, -28],
      [67, -25],
      [67, -4],
      [61, -9],
    ],
    "#74534b",
  );
  poly(
    c,
    [
      [52, -25],
      [61, -30],
      [69, -26],
      [60, -21],
    ],
    "#dfbc98",
  );
  poly(
    c,
    [
      [55, -25],
      [61, -28],
      [66, -26],
      [60, -23],
    ],
    "#493d42",
  );
  line(
    c,
    [
      [55, -17],
      [60, -19],
    ],
    "#7d5140",
    1.7,
  );
  // One side of the gable and a few red tiles survived the collapse.
  poly(
    c,
    [
      [24, 24],
      [24, 1],
      [35, -15],
      [39, -13],
      [38, -7],
      [42, -6],
      [40, 0],
      [44, 2],
      [42, 9],
      [48, 12],
      [48, 36],
    ],
    "#e1bf94",
    "#624843",
  );
  poly(
    c,
    [
      [20, 2],
      [34, -18],
      [45, -23],
      [42, -17],
      [46, -15],
      [39, -8],
      [34, -8],
      [29, 0],
    ],
    "#a24b38",
    "#6c3e38",
  );
  line(
    c,
    [
      [20, 2],
      [34, -18],
      [45, -23],
    ],
    "#edb376",
    2.5,
  );
  line(
    c,
    [
      [26, -4],
      [38, -10],
    ],
    "#cc7251",
    1.6,
  );
  line(
    c,
    [
      [24, 24],
      [24, 3],
      [42, 12],
    ],
    "#70483e",
    2.7,
  );
  poly(
    c,
    [
      [29, 26],
      [29, 13],
      [37, 17],
      [37, 31],
    ],
    "#473745",
  );
  line(
    c,
    [
      [34, -5],
      [31, 1],
      [36, 4],
      [35, 9],
    ],
    "#7e5d53",
    1.6,
  );
  line(
    c,
    [
      [44, 8],
      [43, 24],
      [47, 27],
    ],
    "#795349",
    2.4,
  );
  // The remaining low wall falls away in steps towards the broken rafters.
  poly(
    c,
    [
      [48, 36],
      [48, 12],
      [54, 10],
      [54, 18],
      [60, 15],
      [60, 23],
      [68, 19],
      [68, 13],
      [73, 10],
      [73, 6],
      [78, 5],
      [78, 22],
    ],
    "#8b7063",
    "#4c3b42",
  );
  line(
    c,
    [
      [48, 12],
      [54, 10],
      [54, 18],
      [60, 15],
    ],
    "#e4bd97",
    1.7,
  );
  line(
    c,
    [
      [46, 8],
      [56, -5],
    ],
    "#644638",
    3.5,
  );
  line(
    c,
    [
      [47, 7],
      [56, -6],
    ],
    "#cda06d",
    1.1,
  );
  line(
    c,
    [
      [53, 25],
      [75, -5],
    ],
    "#4c3640",
    4,
  );
  line(
    c,
    [
      [52, 24],
      [74, -6],
    ],
    "#b98661",
    1.6,
  );
  poly(
    c,
    [
      [55, 27],
      [70, 21],
      [79, 27],
      [62, 35],
    ],
    "#a04634",
    "#633937",
  );
  line(
    c,
    [
      [59, 29],
      [72, 23],
    ],
    "#da8052",
    1.6,
  );
  line(
    c,
    [
      [64, 32],
      [75, 26],
    ],
    "#d98657",
    1.5,
  );
  for (const [x, y, r] of [
    [22, 26, 4],
    [29, 31, 3],
    [40, 34, 5],
    [48, 37, 4],
    [55, 38, 3],
    [61, 35, 3.8],
    [74, 29, 4],
    [79, 23, 3],
  ])
    shard(c, x, y, r);
  line(
    c,
    [
      [22, 26],
      [42, 36],
    ],
    "#845a48",
    3.2,
  );
  line(
    c,
    [
      [22, 25],
      [42, 35],
    ],
    "#dfa779",
    1.1,
  );
  tuft(c, 70, 31, 0.78);
}

function raised(kind: RuinArt) {
  return kind !== "grass" && kind !== "water";
}
export const hasRuinDetail = (t: Tile) => raised(ruinKind(t));

// One solid 192 × 96 lot. The footprint has the same half-pixel
// convention and front lip as a restored courtyard, with no inner seams.
function abandonedYard(c: Ctx) {
  const { dot, line } = pixelBrush(c);
  for (let y = 0; y < 48; y++) {
    const r = 95 - 2 * y;
    dot([-r, y + 1], "#373344", 2 * r, 3);
    dot([-r, y + 1], "#5c4d51", r, 2);
  }
  for (let y = -48; y < 48; y++) {
    const r = 96 - 2 * Math.abs(y + 0.5);
    dot([-r, y], y < 0 ? "#b29a83" : "#413749", 2 * r);
    if (r <= 2) continue;
    dot([-r + 2, y], "#534858", 2 * r - 4);
    if (r > 5) dot([-r + 5, y], "#756371", 2 * r - 10);
  }
  // The door, garden path and old apple tree occupy the same plots as
  // their living counterparts after restoration.
  for (let y = -42; y < 42; y++) {
    const r = 88 - 2 * Math.abs(y);
    for (let x = -r; x <= r; x += 2) {
      const grain = Math.imul(x + 238 * y, 741103597) >>> 24;
      const apron = Math.hypot((x + 10) * 0.84, 2 * (y + 10));
      const path =
        y > 0 &&
        Math.abs(x + 17 - 13 * Math.sin((y - 5) * 0.112)) < 7 + (grain % 3);
      if (apron < 37 + (grain % 5))
        dot([x, y], grain < 30 ? "#715259" : "#5f4b52", 2);
      else if (apron < 47 + (grain % 6) || path)
        dot([x, y], grain < 35 ? "#ad8162" : "#906859", 2);
      else if (grain < 14) dot([x, y], grain < 6 ? "#645665" : "#897476", 2);
    }
  }
  for (const [x, y] of [
    [-54, 9],
    [37, -14],
    [51, 5],
    [-44, 19],
    [38, 16],
  ]) {
    line([x - 6, y - 3], [x + 2, y + 1], "#513e4a");
    line([x + 2, y + 1], [x + 8, y - 2], "#513e4a");
    line([x - 6, y - 2], [x + 2, y + 2], "#997b6e");
    tuft(c, x, y, 0.68);
  }
}

export function makeRuins(
  texture: (name: string, w: number, h: number, draw: (c: Ctx) => void) => void,
  fragment: (c: Ctx) => void = village,
) {
  for (const suffix of ["", "-base", "-detail"]) {
    texture(VILLAGE_RUIN + suffix, TOWN_WIDTH, TOWN_HEIGHT, (c) => {
      c.translate(TOWN_WIDTH / 2, TOWN_GROUND);
      if (suffix !== "-detail") abandonedYard(c);
      if (suffix === "-base") return;
      bareTree(c, -68, -1, 0.68);
      bareTree(c, 60, 1, 0.52, -1);
      c.translate(-60, -39);
      fragment(c);
    });
  }
  for (const kind of Object.keys(variants) as RuinArt[]) {
    for (let v = 0; v < variants[kind]; v++) {
      const name = `ruin-${kind}-${v}`;
      const paint = (c: Ctx, layer: "full" | "base" | "detail") => {
        c.translate(0, RUIN_CENTER - 26);
        if (layer !== "detail") ground(c, kind, v);
        if (layer === "base") return;
        if (kind === "grass") meadow(c, v);
        else if (kind === "forest") forest(c, v);
        else if (kind === "village") fragment(c);
        else if (kind === "water") river(c, v);
        else if (kind === "mountain") fracturedPeak(c, v);
        else rocks(c, kind === "vein", v);
      };
      // The inspector uses the complete miniature. On the board, the grid runs
      // between the ground and the taller trees, broken walls and outcrops.
      texture(name, 100, RUIN_HEIGHT, (c) => paint(c, "full"));
      if (raised(kind)) {
        texture(name + "-base", 100, RUIN_HEIGHT, (c) => paint(c, "base"));
        texture(name + "-detail", 100, RUIN_HEIGHT, (c) => paint(c, "detail"));
      }
    }
  }
}
