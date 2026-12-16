import type { Ctx } from "./drawing";

type Broadleaf = "oak" | "linden";
type Tree = Broadleaf | "spruce";
export type ForestPaint = (
  c: Ctx,
  key: Tree | "bush" | "flowers",
  x: number,
  y: number,
  width: number,
  mirror?: boolean,
) => void;

type Stem = [x: number, y: number, width: number, species: Tree];

// A crown can rise beyond its tile. Its contact shadow stays on the grass,
// constrained to the 96 × 48 ground diamond and the frame's lower margin.
function shade(c: Ctx, x: number, y: number, width: number) {
  const radius = Math.round(width * 0.41);
  const height = Math.max(2, Math.round(radius * 0.31));
  for (let j = -height; j <= height; j++) {
    const v = y + j;
    if (v > 15) continue;
    const edge = 46 - 2 * Math.abs(v);
    const r = Math.round(radius * Math.sqrt(1 - (j / (height + 0.4)) ** 2));
    const a = Math.max(-edge, x - r + 1),
      b = Math.min(edge, x + r + 1);
    if (b <= a) continue;
    c.fillStyle = Math.abs(j) < height * 0.6 ? "#15392264" : "#2d4d343e";
    c.fillRect(a, v, b - a, 1);
  }
  c.fillStyle = "#193c278a";
  c.fillRect(x - Math.floor(width / 6), y - 2, Math.round(width / 3), 2);
}

// The tall, ancient crown is coloured once on creation. Map the foliage
// through a warm ramp, preserving the trunk, shadows and sprite alpha.
function gild(c: Ctx, pine: boolean) {
  const pixels = c.getImageData(0, 0, c.canvas.width, c.canvas.height);
  const data = pixels.data;
  const ramp = [
    [64, 41, 33],
    [109, 50, 24],
    [161, 66, 23],
    [207, 95, 20],
    [236, 137, 19],
    [254, 176, 26],
    [255, 210, 56],
    [255, 232, 114],
    [255, 248, 179],
  ];
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i],
      g = data[i + 1],
      b = data[i + 2];
    if (data[i + 3] < 45 || g <= b || r > g + 18 || g < 63) continue;
    const t = Math.max(0, Math.min(7.99, (g - 45) / (pine ? 19 : 23)));
    const lo = Math.floor(t);
    for (let k = 0; k < 3; k++)
      data[i + k] = ramp[lo][k] + (ramp[lo + 1][k] - ramp[lo][k]) * (t - lo);
  }
  c.putImageData(pixels, 0, 0);
}

function grass(c: Ctx, x: number, y: number) {
  c.fillStyle = "#48872e";
  c.fillRect(x - 2, y - 1, 5, 1);
  c.fillRect(x - 2, y - 3, 1, 2);
  c.fillRect(x + 1, y - 4, 1, 3);
  c.fillStyle = "#c6df58";
  c.fillRect(x - 1, y - 2, 1, 2);
  c.fillRect(x + 2, y - 5, 1, 2);
}

function toadstool(c: Ctx, x: number, y: number) {
  c.fillStyle = "#315524";
  c.fillRect(x - 1, y, 4, 1);
  c.fillStyle = "#ffdda5";
  c.fillRect(x, y - 2, 2, 3);
  c.fillStyle = "#ad3422";
  c.fillRect(x - 1, y - 3, 4, 2);
  c.fillStyle = "#eb5222";
  c.fillRect(x, y - 4, 2, 2);
  c.fillStyle = "#ffdc97";
  c.fillRect(x, y - 3, 1, 1);
}

// Downsampling the larger tree atlas creates translucent edge pixels. Make
// the pixel silhouettes solid before placing the soft ground shadows below.
function finishTrees(c: Ctx) {
  const pixels = c.getImageData(0, 0, c.canvas.width, c.canvas.height);
  const data = pixels.data;
  for (let i = 3; i < data.length; i += 4) data[i] = data[i] >= 120 ? 255 : 0;
  c.putImageData(pixels, 0, 0);
}

export function forestStems(
  kind: "forest" | "pines",
  variant: number,
  level: number,
) {
  const pine = kind === "pines",
    mirror = variant === 1;
  const drift = variant === 0 ? 0 : variant === 1 ? 2 : -2;
  const primary = variant === 2 ? "linden" : "oak";
  const accent = variant === 2 ? "oak" : "linden";
  const stems: Stem[] = [];
  function tree(x: number, y: number, w: number, species: Broadleaf) {
    const width = pine ? Math.round(w * 0.87) : w;
    stems.push([mirror ? -x : x, y, width, pine ? "spruce" : species]);
  }
  if (level <= 1) {
    tree(
      variant === 0 ? 0 : 4,
      variant === 1 ? 3 : 6,
      variant === 1 ? 43 : variant === 2 ? 39 : 41,
      primary,
    );
  } else if (level === 2) {
    // A hollow triangle, a forward-pointing cluster, and a staggered row
    // retain visible trunks even when neighbouring tiles are also groves.
    if (variant === 0) {
      tree(0, -11, 34, primary);
      tree(-25, 4, 30, accent);
      tree(26, 5, 27, accent);
    } else if (variant === 1) {
      tree(-19, -8, 34, primary);
      tree(19, -4, 30, primary);
      tree(1, 13, 31, accent);
    } else {
      tree(17, -8, 34, primary);
      tree(-28, -1, 30, primary);
      tree(-5, 9, 29, accent);
    }
  } else if (level === 3) {
    if (variant === 0) {
      tree(0, -13, 36, primary);
      tree(-32, -1, 26, accent);
      tree(32, -1, 25, accent);
      tree(-14, 10, 24, primary);
      tree(14, 11, 26, primary);
    } else if (variant === 1) {
      tree(-13, -11, 36, primary);
      tree(14, -9, 30, accent);
      tree(34, 0, 24, primary);
      tree(-32, 2, 26, accent);
      tree(1, 13, 29, primary);
    } else {
      tree(-8, -13, 36, primary);
      tree(16, -7, 26, accent);
      tree(-32, 0, 27, accent);
      tree(pine ? 29 : 32, 5, 26, primary);
      tree(-6, pine ? 13 : 14, pine ? 28 : 24, accent);
    }
  } else if (level === 4) {
    // Nine trunks follow the shape of the whole tile. Their outer crowns
    // are short, with the highest point above the back corner.
    tree(drift, -14, 44, primary);
    tree(-18, -8, 35, accent);
    tree(18, -7, 34, accent);
    tree(-32, 0, 29, primary);
    tree(32, 0, 28, primary);
    tree(-drift, 2, 36, primary);
    tree(-18, 8, 25, accent);
    tree(18, 9, 26, accent);
    tree(drift, 15, 23, primary);
  } else {
    // One golden veteran, framed by ten younger green trees. The open
    // centre at the front gives a sightline to the great trunk.
    tree(drift, -5, variant === 2 ? 75 : 73, primary);
    tree(-26, -4, 33, primary);
    tree(26, -4, 32, accent);
    tree(-33, 0, 28, accent);
    tree(33, 0, 28, primary);
    tree(-15, 4, 30, accent);
    tree(15, 4, 29, primary);
    tree(-21, 9, 20, primary);
    tree(21, 9, 21, accent);
    tree(-10, 14, 18, accent);
    tree(10, 14, 18, primary);
  }

  return stems;
}

export function paintForest(
  c: Ctx,
  draw: ForestPaint,
  kind: "forest" | "pines",
  variant: number,
  level: number,
) {
  const stems = forestStems(kind, variant, level);
  const mirror = variant === 1;
  for (const [i, [x, y, w, name]] of stems.entries()) {
    draw(c, name, x, y, w, mirror !== (i % 3 === 2));
    if (i === 0 && level === 5) gild(c, kind === "pines");
  }

  const dir = mirror ? -1 : 1;
  if (level === 1) {
    grass(c, -18 * dir, 3);
    grass(c, 7 * dir, 12);
    draw(c, "flowers", 16 * dir, 6, 9, mirror);
  } else if (level <= 3) {
    grass(c, -8 * dir, 13);
    grass(c, 17 * dir, 9);
    draw(c, "flowers", -17 * dir, 10, 7, mirror);
  } else {
    for (const sign of [-1, 1]) draw(c, "bush", sign * 26, 8, 12, sign === dir);
    if (level >= 5) {
      draw(c, "bush", 0, 15, 12);
      toadstool(c, -17 * dir, 13);
      toadstool(c, 16 * dir, 12);
      toadstool(c, 12 * dir, 14);
    }
  }
  finishTrees(c);
  c.save();
  c.globalCompositeOperation = "destination-over";
  for (const [x, y, w] of stems) shade(c, x, y, w);
  c.restore();
}
