import type Phaser from "phaser";
import { TOWN_GROUND, TOWN_HEIGHT, TOWN_WIDTH } from "./town-art";
import { nearest } from "./pixel-sprites";

type Ctx = CanvasRenderingContext2D;
type Point = [number, number];
type Stamp = (
  x: number,
  y: number,
  ink: string,
  w?: number,
  h?: number,
) => void;

// Each half-step along the ground axes advances exactly one row. This is
// the union of the four 96 × 48 diamonds, with no central seam or gutter.
const half = (y: number) => 96 - 2 * Math.abs(y + 0.5);

function fleck(x: number, y: number) {
  let n = Math.imul(x, 73856093) ^ Math.imul(y, 19349663);
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
  return (n ^ (n >>> 16)) & 255;
}

function meadow(dot: Stamp, pedestal: boolean) {
  if (pedestal) {
    // A three-pixel cut earth edge fits below the feet in the shared frame.
    for (let i = 0; i < 48; i++) {
      const y = 48 - i;
      for (const side of [-1, 1]) {
        const x = side < 0 ? -2 * i - 1 : 2 * i - 1;
        dot(x, y, "#573629", 2, 3);
        dot(x, y, side < 0 ? "#ba6941" : "#914831", 2, 2);
        if (fleck(x, y) > 120) dot(x, y, side < 0 ? "#ed9951" : "#b95d32", 2);
      }
    }
  }
  for (let y = -48; y < 48; y++) {
    const r = half(y);
    dot(-r, y, y < 0 ? "#d0e96b" : "#547d2d", r * 2);
    if (r > 2) dot(-r + 2, y, y < 0 ? "#a8d84c" : "#77ad38", 2 * r - 4);
    if (r < 5) continue;
    dot(-r + 4, y, "#93c944", 2 * r - 8);
    for (let x = -r + 5; x < r - 6; x += 2) {
      const seed = fleck(x, y);
      if (seed < 16)
        dot(x, y, seed < 8 ? "#83b838" : "#b0d746", 2 + (seed % 3));
      if (seed === 22 && y > -42 && y < 42 && Math.abs(x) < r - 8) {
        dot(x, y, "#6a9c2a", 4);
        dot(x, y - 2, "#bde85a", 1, 2);
        dot(x + 2, y - 1, "#d4ec6f", 1, 2);
      }
    }
  }
}

// A patch of packed earth is formed by the union of a handful of round
// footprints. The distance is measured on the ground, before foreshortening.
function lanes(dot: Stamp, capital: boolean, level: number, iso: boolean) {
  const edge = new Float32Array(192 * 96).fill(Infinity);
  function patch(cx: number, cy: number, radius: number) {
    const extent = radius + 3;
    for (
      let y = Math.max(-48, cy - Math.ceil(extent / 2));
      y <= Math.min(47, cy + Math.ceil(extent / 2));
      y++
    ) {
      const r = half(y) - 3;
      for (
        let x = Math.max(cx - extent, -r);
        x <= Math.min(cx + extent, r - 1);
        x++
      ) {
        const d = Math.hypot(x - cx, 2 * (y - cy)) - radius;
        const i = (y + 48) * 192 + x + 96;
        if (d < edge[i]) edge[i] = d;
      }
    }
  }
  function trail(width: number, ...stops: Point[]) {
    for (let i = 1; i < stops.length; i++) {
      const [x, y] = stops[i - 1],
        [u, v] = stops[i];
      const steps = Math.max(1, Math.ceil(Math.hypot(x - u, 2 * (y - v)) / 4));
      for (let j = 0; j <= steps; j++)
        patch(
          x + Math.round(((u - x) * j) / steps),
          y + Math.round(((v - y) * j) / steps),
          width,
        );
    }
  }
  if (capital) {
    patch(-5, -2, 40);
    patch(-32, -7, 34);
    patch(36, -8, 30);
    patch(20, 1, 29);
    trail(
      10,
      [-44, -11],
      [-53, -6],
      [-37, 2],
      [5, 4],
      [33, 2],
      [55, -4],
      [50, -9],
    );
    if (iso) trail(10, [4, 7], [-2, 18], [-2, 24], [-24, 35]);
    else trail(10, [4, 7], [0, 26], [-22, 36]);
    if (level > 4) trail(7, [-21, 9], [-38, 17]);
    if (!iso && level >= 8) trail(7, [17, 10], [30, 18]);
  } else {
    patch(0, -10, 35);
    patch(-14, -4, 23);
    patch(12, -2, 22);
    if (iso)
      trail(
        level >= 3 ? 8 : 6,
        [-13, -7],
        [-24, -1],
        [-20, 4],
        [-5, 12],
        [-4, 22],
        [-13, 30],
        [-24, 35],
      );
    else trail(6, [-14, 0], [-13, 13], [-17, 26], [-23, 35]);
    if (iso && level >= 5 && level < 8)
      trail(7, [-11, 10], [-24, 14], [-37, 18]);
    else if (!iso && level >= 5) patch(14, 18, 14);
    if (iso && level >= 6) trail(7, [-8, 10], [16, 10], [32, 14], [36, 19]);
    else if (level >= 4)
      trail(
        6,
        [-8, 10],
        [15, 11],
        [32, 5],
        [level >= 6 && level < 9 ? 70 : 45, 3],
      );
    if (level >= 9) trail(8, [32, 5], [47, 11], [60, 8], [66, 5]);
  }
  for (let y = -46; y <= 46; y++)
    for (let x = -half(y) + 2; x < half(y) - 2; x++) {
      const dist = edge[(y + 48) * 192 + x + 96];
      if (dist > 2) continue;
      const k = fleck(x >> 1, y),
        grain = fleck(x, y);
      const d = dist + ((k & 7) - 4) * 0.35;
      if (d > 0) continue;
      const ink =
        d > -0.9
          ? "#9c8b32"
          : d > -2.4
            ? "#c89443"
            : d > -4
              ? "#dda454"
              : grain < 5
                ? "#f5cb78"
                : grain > 249
                  ? "#d79a4d"
                  : "#ecb761";
      dot(x, y, ink);
    }
  for (const [x, y] of [
    [-21, 0],
    [-15, 5],
    [-8, 9],
    [0, 8],
    [-14, 30],
    [-17, 32],
    [17, 0],
    [22, 4],
  ]) {
    dot(x, y, "#ce8e45", 3);
    dot(x - 1, y - 1, "#ffd585", 3);
  }
}

// Contact shadows follow the exact front corner and both rear wall axes.
// Rows are dithered between tones, so the resulting tile stays fully opaque.
function footing(dot: Stamp, x: number, y: number, w: number, d: number) {
  for (let j = y - Math.ceil((w + d) / 2); j <= y + 5; j++) {
    const r = half(j) - 4;
    for (let i = Math.max(x - w - 3, -r); i < Math.min(x + d + 6, r); i++) {
      const u = y - j + (x - i) / 2,
        v = y - j - (x - i) / 2;
      const dist = Math.max(-u - 1, -v, u - w, v - d);
      const shade = dist + ((fleck(i, j) % 4) - 2) * 0.34;
      if (shade < 3.6)
        dot(
          i,
          j,
          shade < 0.5
            ? "#743e29"
            : shade < 1.6
              ? "#98582f"
              : shade < 2.6
                ? "#b37437"
                : "#d7984b",
        );
    }
  }
}

function flowers(dot: Stamp, x: number, y: number) {
  dot(x - 2, y, "#4f822c", 6);
  dot(x - 1, y - 1, "#65902e", 4);
  dot(x, y - 3, "#37692a", 1, 3);
  dot(x - 1, y - 4, "#fff8c6", 3, 2);
  dot(x, y - 3, "#ef9833");
  dot(x + 3, y - 2, "#d5e75f", 1, 2);
}

// The eight approaches to the block lie at x = ±24 and ±72. Keep the
// weaving between entrances on the two near edges, below all road layers.
function wattle(dot: Stamp, side: number, start: number, end: number) {
  const post = "#593020";
  const step = (x: number, z: number, ink: string, w = 1, h = 1) =>
    dot(side > 0 ? x : x * -1 - w, 44 - Math.floor(x / 2) - z, ink, w, h);
  for (let a = start; a <= end; a += 2) {
    step(a, 0, "#60792b", 2, 2);
    step(a, 6, post, 2, 6);
    const front = (a - start) % 8 < 4;
    step(a, 5, front ? "#ffd082" : "#d98a40", 2);
    step(a, 4, front ? "#b76532" : "#83442a", 2);
    step(a, 2, front ? "#bf7336" : "#edab53", 2);
  }
  for (let a = start; a <= end; a += 6) {
    step(a, 8, post, 3, 9);
    step(a + 1, 7, "#c77439", 1, 7);
    step(a, 8, "#ffcf83", 2);
    step(a, 4, "#e4994e", 3);
    step(a, 2, "#8d4829", 3);
  }
}

function tipFence(dot: Stamp) {
  // A low V at the very front of the diamond stays clear of both gates.
  for (let x = -6; x <= 6; x++) {
    const y = 45 - Math.floor(Math.abs(x) / 2);
    dot(x, y - 5, "#673821", 1, 6);
    dot(x, y - 4, "#ed9f4d");
    dot(x, y - 2, "#c37933");
    if (x % 6 === 0) {
      const h = x === 0 ? 9 : 5;
      dot(x - 1, y - h, "#5e3220", 3, h + 1);
      dot(x, y - h, "#d2823a", 1, h);
      dot(x - 1, y - h, "#ffcf83", 2);
    }
  }
}

export function paintCourtyard(
  c: Ctx,
  capital: boolean,
  level: number,
  iso = true,
  pedestal = true,
) {
  const dot: Stamp = (x, y, ink, w = 1, h = 1) => {
    c.fillStyle = ink;
    c.fillRect(x, y, w, h);
  };
  meadow(dot, pedestal);
  lanes(dot, capital, level, iso);
  if (level > 11) return;
  if (iso) {
    if (capital) {
      footing(dot, -28, -5, 28, 28);
      footing(
        dot,
        42,
        -5,
        level === 1 ? 14 : level >= 9 ? 18 : 20,
        level >= 9 ? 20 : 16,
      );
    } else {
      footing(
        dot,
        0,
        -1,
        level >= 10 ? 28 : 24,
        level === 1 ? 20 : level >= 10 ? 26 : 24,
      );
      if (level >= 9) footing(dot, 57, 8, 18, 20);
    }
  }
  const leftFree = iso
    ? level < 5 || (!capital && level >= 8)
    : !capital || level < 5 || level > 8;
  const rightFree = iso ? capital || level < 6 : !capital || level < 8;
  if (leftFree) wattle(dot, -1, 36, 48);
  if (rightFree) wattle(dot, 1, 36, 48);
  if (capital && level < 11) flowers(dot, -69, 5);
  if (capital && level < 9) flowers(dot, 65, 6);
  tipFence(dot);
  if (!capital && level < 5) flowers(dot, 15, 21);
}

export function courtyardTexture(
  scene: Phaser.Scene,
  capital: boolean,
  level: number,
  iso: boolean,
  foreground?: string,
) {
  const rank = Math.min(12, level);
  const key = foreground
    ? `town-yard-${foreground}`
    : `yard-${capital ? "capital" : "village"}-${iso ? "iso" : "classic"}-${rank}`;
  if (!scene.textures.exists(key)) {
    const tex = scene.textures.createCanvas(key, TOWN_WIDTH, TOWN_HEIGHT)!;
    const c = tex.context;
    c.imageSmoothingEnabled = false;
    c.translate(TOWN_WIDTH / 2, TOWN_GROUND);
    paintCourtyard(c, capital, level, iso, !!foreground);
    if (foreground)
      c.drawImage(
        scene.textures.get(foreground).getSourceImage() as HTMLCanvasElement,
        -TOWN_WIDTH / 2,
        -TOWN_GROUND,
        TOWN_WIDTH,
        TOWN_HEIGHT,
      );
    tex.setFilter(nearest);
    tex.refresh();
  }
  return key;
}
