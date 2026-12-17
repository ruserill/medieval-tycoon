import type { Banner } from "./world";
import type { Ctx, Point } from "./drawing";
import { flowers as plant, pixelBrush } from "./iso-town";
import { ink, shade, timber as oak } from "./timber-art";
import {
  paintGarden,
  paintLantern,
  paintTowerFlag,
  paintWell,
} from "./homestead-art";
import { paintHillQuarry, paintQuarryLoad } from "./quarry-art";
import { paintRoyalFlag } from "./royal-mine-art";

type Brush = ReturnType<typeof pixelBrush>;

// All keys use the one-plot (56,98) origin. The mill already has a
// separate rotor, and abandoned plots deliberately stay still.
export const buildingMotionKeys: readonly string[] = [
  "chapel",
  "house",
  "farm",
  "lumber",
  "mine",
  "royalMine",
  "gemMine",
  "tower",
  "tower-scout",
  "lantern",
  "well",
  "garden",
  "quarry",
  "mountain-quarry",
  "mountain-quarry-1",
  "mountain-quarry-2",
];

// The first ripple runs to the free edge before the next one starts.
// The fixed point on the staff is shared by the gold and red standards.
function pennant(f: number) {
  const pulse = [
    0, 1, 1, 2, 2, 1, 0, -1, -2, -2, -1, -1, 0, 0, 1, 2, 1, 0, -1, -2, -1, 0, 0,
    0,
  ];
  return (u: number) => {
    if (u < 4) return 0;
    const lag = Math.floor((u - 4) / 5);
    const wave = pulse[(f - lag + 24) % 24];
    return Math.round(wave * Math.min(1, u / 16));
  };
}

const flicker = [
  0, 0, 1, 1, 0, 0, -1, 0, 0, 1, 0, -1, -1, 0, 1, 1, 1, 0, 0, 1, 0, 0, -1, 0,
];

// The bell pivots just below the cap. The clapper trails the lip rather
// than moving rigidly with it. All paint is inside the open dark bay.
function bell({ dot, line, poly }: Brush, f: number) {
  const stroke = [
    0, 1, 2, 2, 1, 0, -1, -2, -2, -1, 0, 1, 2, 2, 1, 0, -1, -1, -1, 0, 1, 0, 0,
    0,
  ];
  const dx = stroke[f];
  if (!dx && !stroke[f - 1]) return;
  const h = Math.abs(dx) === 2 ? 1 : 0;
  const point = (x: number, y: number): Point => [
    Math.max(1, Math.min(12, x + Math.round((dx * (y + 50)) / 8))),
    y - h + Math.round((dx * (6 - x)) / 10),
  ];
  dot([4, -49], ink, 6, 8);
  dot([2, -45], ink, 10, 6);
  dot([6, -49], oak.board, 1, 2);
  poly(
    [
      point(2, -42),
      point(4, -45),
      point(4, -48),
      point(6, -49),
      point(8, -48),
      point(9, -45),
      point(11, -42),
    ],
    "#f99225",
    "#bd5723",
  );
  for (const x of [5, 6]) line(point(x, -47), point(x, -43), "#ffe274");
  line(point(4, -45), point(4, -43), "#fff4c0");
  line(point(2, -42), point(10, -42), "#ffde70");
  line(point(3, -41), point(9, -41), "#be5526");
  dot([6 + stroke[f - 1], -40 - h], "#ffbb3c", 2);
}

// A kitten peeks out from the space between the tree and the flower bed.
function kitten(b: Brush, f: number) {
  const high = [
    0, 0, 0, 1, 3, 5, 7, 9, 10, 10, 10, 10, 10, 10, 10, 9, 9, 10, 9, 7, 5, 3, 1,
    0,
  ][f];
  if (!high) return;
  const { dot, line } = b;
  const x = high <= 3 ? 23 : f >= 11 && f < 17 ? 26 : 25;
  const blink = f === 9 || f === 15;
  const face = [
    "oo.....oo",
    "oao...oao",
    "oaoooooao",
    "oaababbao",
    blink ? "oooaaaooo" : "owoaaowao",
    "oaawwwaao",
    ".owwpwwo.",
    "..owwwo..",
    "..oawao..",
    "..owowo..",
  ];
  const palette: Record<string, string> = {
    o: ink,
    a: oak.rim,
    b: oak.wood,
    w: "#fff0cd",
    p: "#cf5960",
  };
  if (high > 6) {
    const tail = x + 5,
      top = -high + 4 + (f % 8 < 4 ? 0 : 1);
    line([x + 2, 0], [tail + 1, -2], ink);
    dot([tail, top], ink, 3, -top - 1);
    dot([tail + 1, top + 1], oak.rim, 1, -top - 2);
    dot([tail + 1, top + 2], oak.wood);
    dot([tail - 1, top], ink, 2, 2);
    dot([tail, top + 1], "#fff0cd");
  }
  for (let v = 0; v < high; v++)
    for (let u = 0; u < face[v].length; u++) {
      const tone = palette[face[v][u]];
      if (tone) dot([x - 4 + u, 1 - high + v], tone);
    }
  plant(b, 22, 6);
}

// The sheaf hides the hen on her way into the side yard. Its edge and
// the door of the barn stay unobstructed when a road joins the plot.
function hen(c: Ctx, { dot, oval }: Brush, f: number) {
  const track = [
    0, 0, 0, 2, 4, 6, 8, 9, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 9, 7, 5, 3,
    1, 0,
  ];
  const d = track[f];
  if (!d) return;
  c.save();
  c.beginPath();
  c.rect(29, -15, 14, 20);
  c.clip();
  const x = 23 + d,
    y = 2;
  const step = d < 10 && f % 2;
  const peck = [10, 11, 15, 16].includes(f)
    ? 2
    : [9, 12, 14, 17].includes(f)
      ? 1
      : 0;
  oval([x, y], 4, 1, "#64803b");
  c.translate(x, y);
  if (f >= 18) c.scale(-1, 1);
  const p = (u: number, z: number): Point => [u, -z];
  dot(p(-1, 2), oak.deep, 1, step ? 1 : 2);
  dot(p(1, 2), oak.deep, 1, step ? 2 : 1);
  const back = step ? 5 : 4;
  for (let i = 0; i < 2; i++) {
    dot(p(-4 + i, back + 3 - i), shade, 1, 4);
    dot(p(-4 + i, back + 2 - i), "#fff4ca", 1, 2);
  }
  oval(p(0, back), 3, 2, shade);
  oval(p(0, back), 2, 1, "#fff4ca");
  dot(p(-1, back), "#e9b46c", 2);
  const z = back + 3 - 2 * peck;
  const u = peck ? 4 : 3;
  dot(p(2, back + 2), "#fff4ca", 1, 2);
  oval(p(u, z), 2, 2, shade);
  oval(p(u, z), 1, 1, "#fff4ca");
  dot(p(u, z), ink);
  dot(p(u - 1, z + 2), "#c72236", 3, 1);
  dot(p(u - 1, z + 3), "#ef5141", 2, 1);
  dot(p(u + 2, z - 1), "#ffb329", 2);
  c.restore();
}

// A carpenter leans out through the open side of the mill. The stacked
// logs hide his feet. The board and shavings pass in front of his hands.
function sawmill(c: Ctx, { line, dot }: Brush, f: number) {
  const reach = [
    0, 0, 1, 3, 5, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 5, 4, 3, 1, 0, 0, 0,
  ][f];
  if (reach) {
    const lean = [
      0, 0, 0, 0, 1, 1, 2, 2, 1, 0, 1, 2, 2, 1, 0, 1, 2, 1, 0, 0, 0, 0, 0, 0,
    ][f];
    const x = 10 + reach + lean;
    const y = -6 - reach + Math.floor(lean / 2);
    c.save();
    c.beginPath();
    c.rect(14, -14, 9, 12);
    c.clip();
    // Red woollen cap, ear, beard and a rolled-up teal sleeve.
    dot([x - 3, y + 1], ink, 7, 9);
    dot([x - 2, y], ink, 5);
    dot([x - 2, y + 1], oak.roof, 5);
    dot([x - 2, y + 1], oak.edge, 2);
    dot([x - 3, y + 2], oak.course, 7);
    dot([x - 2, y + 3], "#ffbd78", 5, 3);
    dot([x + 3, y + 5], "#ffdc9c");
    dot([x + 1, y + 4], ink, 1, 2);
    dot([x - 2, y + 5], shade, 2, 2);
    dot([x - 1, y + 6], shade, 4);
    dot([x - 2, y + 7], "#277e83", 5, 4);
    dot([x - 2, y + 7], "#74ceaa", 2, 3);
    line([x - 1, y + 9], [x + 2, -4], "#ffbd78");
    c.restore();
  }
  const end = Math.min(14, f - 1),
    start = Math.max(0, f - 10);
  const p = (i: number, z = 0): Point => [
    12 + i,
    3 - Math.floor((i + 1) / 2) - z,
  ];
  if (end > start) {
    for (const [z, tone] of [
      shade,
      oak.board,
      oak.light,
      oak.rim,
      shade,
    ].entries())
      line(p(start, z), p(end, z), tone);
    dot(p(start, 2), oak.rim, 1, 2);
    dot(p(end, 3), oak.light, 1, 2);
  }
  for (const t of [f - 3, f - 6, f - 10, f - 12, f - 15]) {
    if (t < 0 || t > 7) continue;
    const u = 17 + Math.floor(t * 1.5);
    const v = [-3, -5, -5, -4, -2, 1, 4, 6][t];
    dot([u, v], t < 5 ? "#fff0ae" : "#d69844", t % 3 === 0 ? 2 : 1);
  }
}

function glint({ dot }: Brush, x: number, y: number, t: number, gem = false) {
  if (t < 0 || t >= 8) return;
  const width = [0, 1, 2, 3, 2, 1, 1, 0][t];
  const rim = gem ? "#efd4ff" : "#fff092";
  if (width) {
    dot([x - width, y], rim, 2 * width + 1);
    dot([x, y - width - 1], rim, 1, 2 * width + 3);
    dot([x - width + 1, y], "#fffef2", 2 * width - 1);
    if (width > 1) dot([x - 1, y - 1], "#fffef2", 3, 3);
  }
  dot([x, y], "#ffffff", 1, 2);
}

// Two narrow facets catch the same sweep of sunlight at different times.
// The flecks never extend past the angled faces of the crystal.
function crystalLight(b: Brush, f: number) {
  const sweep = f < 11 ? f - 1 : f - 11;
  if (sweep >= 0 && sweep < 10) {
    const first = f < 11;
    const y = first ? -46 + 2 * sweep : -38 + sweep;
    const x = first ? -15 + Math.floor(sweep / 3) : 16 - Math.floor(sweep / 2);
    const w = 2 + Math.min(3, sweep, 9 - sweep);
    b.line([x, y], [x + w, y - 2], "#e5afff");
    b.line([x, y + 1], [x + w, y - 1], "#fff4ff");
  }
  glint(b, -10, -49, f - 1, true);
  glint(b, 21, -34, f - 9, true);
  glint(b, -6, -7, f - 16, true);
}

// Light rises in the depth of the passage and picks out one timber
// sleeper at a time. The two orientations use the same local axes.
function tunnel({ dot, line }: Brush, f: number, mountain: boolean) {
  const k = [
    0, 0, 1, 1, 2, 2, 3, 3, 3, 2, 2, 2, 1, 1, 2, 2, 3, 2, 2, 1, 1, 0, 0, 0,
  ][f];
  if (mountain) {
    const l = flicker[f];
    dot([-18, -15], "#ffdc7e", 1, 2);
    if (l > 0) dot([-18, -16], "#fff0af", 2, 3);
    if (l < 0) dot([-18, -15], "#ed8c2b", 1, 2);
  }
  if (!k) return;
  const x = mountain ? -11 : -8,
    y = mountain ? -8 : -7;
  const warmth = ["", "#543037", "#804028", "#ad5927"][k];
  dot([x - 1, y - 2], warmth, 3, 4);
  dot([x - 2, y], warmth, 5, 1);
  dot([x, y - 1], k === 1 ? "#9c5030" : "#ff9b30", 2, k);
  if (k === 3) dot([x, y - 1], "#fff2a1", 1, 2);
  if (k > 1) {
    const u = x - 6,
      v = y + 6;
    line([u, v], [u + 2, v + 1], k > 2 ? "#fabb66" : "#bb7137");
  }
}

// A little oak bucket surfaces inside the opening. The surface ripples
// spread to the rim on both the rise and the dip.
function drawWater(c: Ctx, { dot, line }: Brush, f: number) {
  const rise = [
    0, 0, 0, 1, 2, 3, 4, 5, 7, 8, 9, 9, 9, 8, 7, 6, 5, 4, 2, 1, 0, 0, 0, 0,
  ][f];
  const y = -9 - rise;
  if (rise) {
    c.clearRect(17, -23, 7, 10);
    paintWell(c, rise);
    c.save();
    c.beginPath();
    c.rect(-5, -19, 11, 11);
    c.clip();
    for (const [z, tone] of [
      ink,
      oak.light,
      oak.board,
      oak.wood,
      oak.board,
      shade,
    ].entries()) {
      dot([-3, y + z], tone, 8, 1);
    }
    for (const x of [-3, 4]) dot([x, y], ink, 1, 5);
    dot([-2, y + 2], oak.rim, 1, 2);
    line([0, y - 3], [-3, y], shade);
    line([1, y - 3], [4, y], shade);
    c.restore();
  }
  for (const t of [f - 1, f - 14]) {
    if (t < 0 || t >= 10) continue;
    const w = 2 + Math.floor(t * 0.65);
    const tone = t < 5 ? "#eaffde" : "#88e5d6";
    dot([-w - 1, -9], tone, 2);
    dot([w, -10], tone, 2);
    dot([-2, -7], tone, 4);
  }
  if (f > 8 && f < 13) dot([3, -14 + f - 9], "#c6f4df", 1, 2);
}

// The blue butterfly follows an irregular arc between the higher blooms.
function flowers(c: Ctx, { dot }: Brush, f: number) {
  const breeze = [
    0, 0, 0, 0, 1, 1, 1, 2, 2, 2, 1, 1, 0, -1, -1, -1, -1, 0, 0, 0, 0, 0, 0, 0,
  ];
  c.clearRect(-26, -30, 53, 45);
  paintGarden(
    c,
    (x, y) =>
      breeze[(f - Math.floor((x + 18) / 9) - (y > 0 ? 1 : 0) + 24) % 24],
  );
  if (f < 3 || f > 21) return;
  const i = f - 3;
  const x = -14 + Math.round(i * 1.6);
  const y = [
    -14, -16, -19, -22, -25, -26, -25, -24, -25, -28, -30, -29, -27, -25, -24,
    -24, -22, -19, -16,
  ][i];
  const w = [1, 2, 3, 1][i % 4];
  dot([x, y], "#2a3848", 1, 3);
  for (const s of [-1, 1]) {
    dot([x + (s > 0 ? 1 : -w), y - 1], "#136084", w, 3);
    dot([x + (s > 0 ? 1 : -w), y - 1], "#55dbf5", w, 1);
    dot([x + s, y + 2], "#24b1d5");
  }
}

// Only a 15 × 26 patch of the cut is exposed when the stone rises.
// Keep that background once instead of repainting the entire crag.
let cutting: HTMLCanvasElement | undefined;
function hoist(c: Ctx, rise: number) {
  const x = -7,
    y = -36,
    w = 15,
    h = 26;
  c.clearRect(x, y, w, h);
  if (typeof document !== "undefined") {
    if (!cutting) {
      cutting = document.createElement("canvas");
      cutting.width = w;
      cutting.height = h;
      const back = cutting.getContext("2d")!;
      back.translate(-x, -y);
      paintHillQuarry(back, false);
    }
    c.drawImage(cutting, x, y);
  } else paintHillQuarry(c, false);
  paintQuarryLoad(c, rise);
}

/** Draw a single 125 ms pose onto a fresh copy of the static texture. */
export function paintBuildingMotion(
  c: Ctx,
  key: string,
  frame: number,
  banner: Banner = "amber",
) {
  const f = ((Math.floor(frame) % 24) + 24) % 24;
  if (!f || !buildingMotionKeys.includes(key)) return;
  c.save();
  c.translate(56, 98);
  const b = pixelBrush(c, true);
  switch (key) {
    case "chapel":
      bell(b, f);
      break;
    case "house":
      kitten(b, f);
      break;
    case "farm":
      hen(c, b, f);
      break;
    case "lumber":
      sawmill(c, b, f);
      break;
    case "mine":
      tunnel(b, f, false);
      glint(b, 13, -10, f - 2);
      glint(b, -6, -32, f - 14);
      break;
    case "royalMine":
      c.clearRect(-40, -52, 17, 15);
      paintRoyalFlag(c, pennant(f), banner);
      glint(b, -7, -40, f - 1);
      glint(b, 22, -21, f - 12);
      break;
    case "gemMine":
      crystalLight(b, f);
      break;
    case "tower":
    case "tower-scout":
      c.clearRect(3, -80, 19, 10);
      c.clearRect(8, -70, 14, 4);
      paintTowerFlag(c, pennant(f), banner);
      if (key === "tower-scout" && f === 13) b.dot([-10, -36], oak.rim, 6);
      break;
    case "lantern": {
      const swing = [
        0, 1, 1, 2, 2, 2, 1, 1, 0, -1, -1, -2, -2, -2, -1, -1, 0, 0, 1, 1, 1, 0,
        0, 0,
      ][f];
      c.clearRect(-3, -38, 27, 30);
      paintLantern(c, swing, flicker[f]);
      break;
    }
    case "well":
      drawWater(c, b, f);
      break;
    case "garden":
      flowers(c, b, f);
      break;
    case "quarry": {
      const rise = [
        0, 0, 1, 2, 3, 4, 5, 6, 7, 8, 8, 8, 8, 8, 7, 6, 5, 4, 3, 2, 1, 0, 0, 0,
      ][f];
      if (rise) hoist(c, rise);
      break;
    }
    default:
      if (key === "mountain-quarry-1") c.scale(-1, 1);
      tunnel(b, f, true);
  }
  c.restore();
}
