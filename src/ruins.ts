import type { Ctx, Point } from "./drawing.ts";
import { type Tile, type RuinKind, isMountain, ruinKind } from "./world.ts";
import { mountainVariant, paintCrags } from "./biome-art";
import { paintKnoll } from "./quarry-art";
import { paintSeam } from "./mine-art";
import { corner, pixelBrush } from "./iso-town";
import { die } from "./pixel-terrain";
import { weathered as wood } from "./timber-art";
import { TOWN_GROUND, TOWN_HEIGHT, TOWN_WIDTH, VILLAGE_RUIN } from "./town-art";

// Each preview uses cached artwork. The extra room above the diamond
// holds bare treetops and the broken gable, and works in the inspector as well.
export const RUIN_HEIGHT = 90;
export const RUIN_CENTER = 60;
type RuinArt = RuinKind | "mountain";
const variants: Record<RuinArt, number> = {
  grass: 6,
  forest: 4,
  water: 5,
  hill: 2,
  mountain: 3,
  vein: 1,
  village: 1,
};
export function ruinTexture(t: Tile) {
  const kind = ruinKind(t);
  if (kind === "hill" && isMountain(t))
    return `ruin-mountain-${mountainVariant(t)}`;
  // A one-cell river can run a long way in a straight line. Adjacent
  // fragments must never repeat the very same branch or clump of reeds.
  if (kind === "water") {
    const n = variants.water;
    return `ruin-water-${(((t.x + 2 * t.y) % n) + n) % n}`;
  }
  const seed =
    Math.imul(t.x, 73856093) ^
    Math.imul(t.y, 19349663) ^
    Math.imul(t.x * t.y, 83492791);
  return `ruin-${kind}-${((seed ^ (seed >>> 16)) >>> 0) % variants[kind]}`;
}

type Brush = ReturnType<typeof pixelBrush>;
const ink = "#322638",
  shade = "#43394f",
  bark = "#5b3e40";
const dry = ["#4c4054", "#83564a", "#b1774c", "#dea462", "#ffd883"] as const;
const moss = ["#394152", "#5d6550", "#76854e", "#aebb63", "#e2df8a"] as const;
const soil = [
  ["#685d76", "#73667c", "#584f6c"],
  ["#635e78", "#716a83", "#554e6a"],
  ["#726073", "#826e7a", "#625267"],
] as const;
const riverBed = ["#285778", "#35688a", "#234565"] as const;

// Work in the same integer grid as the open terrain, including its half-
// pixel edges. The outermost two rows carry the grid even without prices.
function ground(b: Brush, kind: RuinArt, v: number) {
  const { dot, oval } = b;
  const wet = kind === "water";
  const [tile, lit, dim] = wet ? riverBed : soil[kind === "forest" ? 1 : v % 3];
  const rand = die(3299 + 839 * v + kind.length * 31);
  for (let y = 0; y < 24; y++) {
    const r = 47 - 2 * y;
    dot([-r, y + 1], "#272b44", 2 * r, 5);
    dot([-r, y + 1], wet ? "#2c506a" : "#51485d", r, 3);
    dot([0, y + 1], wet ? "#213956" : "#39354e", r, 3);
  }
  for (let y = -24; y < 24; y++) {
    const r = 48 - 2 * Math.abs(y + 0.5);
    dot([-r, y], wet ? "#24334d" : "#302f48", 2 * r);
    if (r > 2)
      dot([-r + 2, y], y < 0 ? (wet ? "#4c8396" : "#908093") : dim, 2 * r - 4);
    if (r > 5) dot([-r + 5, y], tile, 2 * r - 10);
  }
  // Restrained flat facets survive the gold highlight on the frontier.
  for (let i = 0; i < 18; i++) {
    const y = rand(29) - 14;
    const r = 30 - 2 * Math.abs(y);
    const x = rand(2 * r) - r;
    const tone = i % 3 ? lit : dim;
    const span = 3 + rand(6);
    dot([x - span, y], tone, span * 2, 2);
    dot([x - 1, y - 1], tone, span);
  }
  if (wet) return;
  for (let i = 0; i < 22; i++) {
    const y = rand(33) - 16;
    const r = 37 - 2 * Math.abs(y);
    const x = rand(2 * r) - r;
    const w = 1 + rand(3);
    if (w > 1) dot([x, y + 1], dim, w);
    dot([x, y], i % 5 ? "#96828b" : "#b9a190", w);
  }
  oval([0, 2], 8, 2, dim);
}

function tuft(b: Brush, x: number, y: number, green = false) {
  const [a, d, n, l, s] = green ? moss : dry;
  b.oval([x + 1, y], 5, 1, a);
  b.line([x - 4, y - 4], [x - 1, y], d);
  b.line([x - 3, y - 4], [x, y - 1], l);
  b.line([x + 1, y], [x + 4, y - 4], d);
  b.line([x + 1, y - 1], [x + 3, y - 4], n);
  b.dot([x - 1, y - 5], d, 2, 5);
  b.dot([x - 1, y - 5], n, 1, 4);
  b.dot([x - 1, y - 5], l, 1, 2);
  b.dot([x + 3, y - 4], s);
  b.dot([x - 4, y - 4], s);
}

function pebble(b: Brush, x: number, y: number, r: number) {
  b.oval([x + 1, y], r + 2, 1, shade);
  b.oval([x, y - 1], r, Math.ceil(r * 0.55), ink);
  b.dot([x - r + 1, y - r + 1], "#89788a", 2 * r - 1, r - 1);
  b.dot([x + 1, y - 2], "#584d64", r - 1, 2);
  b.dot([x - r + 1, y - r], "#c0a99b", r);
  b.dot([x - r + 1, y - r + 1], "#d4c3b4", 1);
}

function stump(b: Brush, x: number, y: number) {
  const { oval, poly, dot, line } = b;
  oval([x + 2, y], 9, 2, shade);
  poly(
    [
      [x - 8, y],
      [x - 5, y - 3],
      [x - 4, y - 9],
      [x + 4, y - 9],
      [x + 5, y - 3],
      [x + 7, y - 1],
      [x + 3, y],
      [x + 1, y + 1],
      [x - 3, y],
    ],
    bark,
    ink,
  );
  line([x - 3, y - 6], [x - 4, y - 2], wood.board);
  line([x + 1, y - 5], [x, y], ink);
  dot([x - 2, y - 6], wood.wood, 2, 5);
  oval([x, y - 8], 5, 2, ink);
  oval([x, y - 8], 4, 1, wood.rim);
  dot([x - 3, y - 9], wood.light, 5);
  dot([x - 1, y - 8], wood.wood, 3);
  dot([x + 3, y - 8], wood.board, 1, 2);
}

function fissure(b: Brush, x: number, y: number, dir: number) {
  const p = (u: number, v: number): Point => [x + dir * u, y + v];
  const ends = [p(-18, -1), p(-8, -4), p(-2, 0), p(6, -1), p(13, 2), p(22, 0)];
  for (let i = 1; i < ends.length; i++) {
    const a = ends[i - 1],
      z = ends[i];
    b.line([a[0], a[1] + 1], [z[0], z[1] + 1], "#a1898b");
    b.line(a, z, shade);
  }
  b.poly([p(-8, -4), p(-2, 0), p(6, -1), p(-5, 1)], shade, shade);
  b.line(p(-3, 0), p(-6, 4), shade);
  b.line(p(-6, 4), p(-5, 7), shade);
}

// Keep the outside thirds legible even with the price on the centre.
function meadow(b: Brush, v: number) {
  const sign = v % 2 ? 1 : -1;
  fissure(b, 0, (v % 3) - 2, sign);
  const x = sign * 26;
  if (v === 2 || v === 3) stump(b, x, 3);
  else {
    pebble(b, x, 4, v % 3 === 0 ? 4 : 3);
    pebble(b, x - sign * 5, 6, 2);
  }
  tuft(b, -x, 5, v % 3 === 0);
  tuft(b, sign * 11, -10);
  if (v % 3 === 1) {
    pebble(b, -sign * 12, 12, 2);
    tuft(b, -sign * 7, 13, true);
  } else tuft(b, sign * 6, 14);
  if (v < 2) pebble(b, -sign * 29, 1, 2);
}

// A trunk with a broken crown and two asymmetrical forks. Rescale the
// endpoints before rasterizing so even a short sapling has crisp bark.
function snag(b: Brush, x: number, y: number, h: number, mirror = false) {
  const { oval, poly, line, dot } = b;
  const p = (u: number, z: number): Point => [
    x + Math.round(((mirror ? -u : u) * h) / 40),
    y - Math.round((z * h) / 40),
  ];
  const large = h >= 31;
  oval([x + 2, y], Math.ceil(h / 4), Math.ceil(h / 20), shade);
  const forks: Point[][] = [
    [p(-2, 12), p(-10, 18), p(-12, 26)],
    [p(-10, 18), p(-16, 20), p(-18, 24)],
    [p(0, 20), p(9, 24), p(12, 31)],
    [p(9, 24), p(15, 26), p(17, 30)],
    [p(0, 27), p(-7, 32), p(-8, 37)],
    [p(0, 29), p(4, 34), p(4, 40)],
  ];
  for (const [a, m, z] of forks) {
    line([a[0], a[1] + 1], [m[0], m[1] + 1], ink);
    line([m[0] + 1, m[1]], [z[0] + 1, z[1]], ink);
    line(a, m, ink);
    line(m, z, bark);
    if (large) {
      line([a[0], a[1] - 1], [m[0], m[1] - 1], wood.board);
      line([m[0] - 1, m[1]], [z[0] - 1, z[1]], wood.rim);
    } else {
      dot([m[0] - 1, m[1] - 1], wood.board, 2);
      dot([z[0], z[1]], wood.rim);
    }
  }
  poly(
    [
      p(-8, 0),
      p(-4, 4),
      p(-4, 14),
      p(-1, 23),
      p(-3, 30),
      p(1, 33),
      p(3, 23),
      p(1, 12),
      p(3, 5),
      p(7, 0),
      p(3, 0),
      p(1, -1),
      p(-3, 0),
    ],
    bark,
    ink,
  );
  const path = [p(-5, 1), p(-2, 6), p(-2, 14), p(1, 22), p(-1, 30)];
  for (let i = 1; i < path.length; i++) {
    const [a, u] = path[i - 1],
      [d, v] = path[i];
    line([a, u], [d, v], wood.wood);
    line([a - 1, u], [d - 1, v], wood.board);
  }
  line(p(-2, 6), p(-1, 10), wood.rim);
  line(p(0, 8), p(1, 3), ink);
  dot(p(-2, 29), wood.rim, 2);
  // A few last curled leaves identify the tips against the distant mist.
  for (const [u, z] of [
    [-12, 26],
    [4, 40],
    [17, 30],
    [-18, 23],
  ]) {
    const [i, j] = p(u, z);
    dot([i - 1, j], bark, 3, 2);
    dot([i - 1, j - 1], "#c8763e", 3, 2);
    dot([i - 1, j - 1], "#ffbf6a", 2);
    if (large) dot([i + 2, j], "#ed9543", 1, 2);
  }
}

function forest(b: Brush, v: number) {
  const sign = v % 2 ? 1 : -1;
  const x = v < 2 ? 17 : 20;
  snag(b, -sign * x, -2, v < 2 ? 40 : 32, v < 2);
  snag(b, sign * 21, 4, v < 2 ? 27 : 38, v % 2 === 0);
  if (v < 2) stump(b, -sign * 3, 11);
  else {
    // Break the repeating row of stumps with a fallen trunk.
    const p = (u: number, z: number): Point => [
      sign * u,
      8 + Math.floor(u / 3) - z,
    ];
    b.oval([0, 8], 11, 3, shade);
    b.poly(
      [p(-10, 1), p(-10, 6), p(-5, 5), p(-6, 6), p(7, 6), p(8, 0)],
      bark,
      ink,
    );
    b.line(p(-9, 4), p(7, 4), wood.board);
    b.line(p(-9, 3), p(5, 3), wood.wood);
    b.line(p(-3, 4), p(-1, 10), bark);
    b.oval(p(8, 3), 2, 3, ink);
    b.oval(p(8, 3), 1, 2, wood.rim);
    b.dot(p(8, 3), wood.wood);
  }
  tuft(b, -sign * 25, 3, v < 2);
  tuft(b, sign * 12, 10);
  pebble(b, sign * 26, 6, 2);
  const [u, j] = [-sign * 10, 8];
  b.dot([u, j], wood.wood, 2, 1);
  b.dot([u - 1, j - 1], wood.rim, 2);
}

function river(b: Brush, v: number) {
  const { dot, oval, poly, line } = b;
  const rand = die(2247 + v * 111);
  const foam = "#98dbe8";
  const ripple = (x: number, y: number, w: number) => {
    dot([x - w, y + 1], "#234766", 2 * w);
    dot([x - w, y], "#5c9db1", w + 1);
    dot([x, y - 1], foam, w);
  };
  for (let i = 0; i < 15; i++) {
    const y = rand(31) - 15;
    const r = 35 - 2 * Math.abs(y);
    const x = rand(2 * r) - r;
    dot([x - 2, y], i % 4 ? "#5990a8" : foam, 3 + rand(4));
  }
  const sign = v % 2 ? 1 : -1;
  const r = sign * 23;
  // Waterlogged branch and broken reeds, clear of the main glints.
  if (v < 2) {
    const p = (a: number, h: number): Point => [sign * a, h];
    oval(p(10, 4), 14, 3, "#263e59");
    line(p(6, 1), p(6, -6), ink);
    line(p(6, -5), p(3, -8), wood.board);
    poly([p(-4, -2), p(18, 3), p(21, 6), p(18, 7), p(-4, 1)], bark, ink);
    line(p(-3, -1), p(18, 4), wood.board);
    line(p(-3, 0), p(18, 5), wood.wood);
    dot(p(18, 4), wood.rim, 2, 2);
    ripple(12 * sign, 8, 7);
  } else if (v === 2 || v === 3) {
    oval([r, 3], 9, 2, "#243e5c");
    pebble(b, r, 2, 5);
    pebble(b, r - sign * 7, 3, 3);
    ripple(r, 4, 8);
  } else {
    line([-28, 1], [-19, -4], ink);
    line([-27, 1], [-19, -3], wood.board);
    line([-19, -4], [-17, -8], wood.wood);
    line([-20, -3], [-11, -1], bark);
    ripple(-22, 3, 8);
    ripple(-12, 8, 4);
  }
  const x = -sign * (v === 2 ? 18 : 27);
  if (v !== 4) {
    line([x, 3], [x - 3, -7], ink);
    line([x + 1, 3], [x + 5, -6], bark);
    line([x + 2, 3], [x + 6, -5], wood.rim);
    dot([x - 4, -9], wood.wood, 3, 5);
    dot([x - 4, -9], wood.rim, 1, 4);
    if (v === 2) {
      line([x, 3], [x + 1, -9], bark);
      dot([x, -10], wood.board, 3, 4);
    }
  }
  ripple(x, 4, 7);
  ripple(-sign * 4, -14, 8);
  ripple(-6, 14, 5);
  ripple(sign * 28, -1, 4);
  dot([-1, 12], foam, 1, 3);
}

function fracturedPeak(c: Ctx, b: Brush, v: number) {
  paintCrags(c, v, "ruined");
  const sign = v === 1 ? -1 : 1;
  snag(b, (v === 2 ? 24 : 22) * sign, 6, v === 1 ? 20 : 17, v !== 1);
  for (const [x, y, r] of [
    [-21, 3, 5],
    [-16, 8, 4],
    [-25, 6, 3],
    [15, 11, 2],
  ])
    pebble(b, x * sign, y, r);
}

// A collapsed, unlit version of the first shared cottage. One roof beam
// still rests on the gable, with exposed rafters in the missing thatch.
function abandonedHouse(b: Brush, x: number, y: number) {
  const { oval, poly, dot, line } = b;
  const p = corner(x, y);
  const w = 22,
    d = 24,
    h = 17,
    peak = 34;
  const ridge = (u: number, v: number, z = 0) =>
    p(11 - u, v, peak - Math.floor(u * 1.5) + z);
  oval([x + 2, y - 8], 29, 11, shade);
  poly(
    [p(w, 0), p(0, 0), p(0, 0, h), p(11, 0, peak), p(w, 0, h)],
    wood.board,
    ink,
  );
  poly([p(0, 0), p(0, d), p(0, d, h), p(0, 0, h)], wood.wood, ink);
  for (let z = 2; z < h; z += 4) {
    line(p(w, 0, z), p(0, 0, z), wood.wood);
    line(p(0, 0, z), p(0, d, z), wood.deep);
    line(p(w - 1, 0, z + 1), p(0, 0, z + 1), wood.rim);
  }
  for (const [u, v] of [
    [w - 1, 0],
    [1, 0],
    [0, d - 1],
  ]) {
    const [i, j] = p(u, v);
    dot([i - 2, j - h], ink, 4, h + 1);
    dot([i - 1, j - h], wood.wood, 2, h);
    dot([i - 1, j - h + 3], wood.rim, 1, h - 5);
  }
  poly([p(6, 0), p(16, 0), p(16, 0, 13), p(6, 0, 13)], ink);
  line(p(5, 0), p(5, 0, 13), wood.rim);
  line(p(17, 0), p(17, 0, 13), wood.rim);
  poly([p(0, 7, 4), p(0, 17, 4), p(0, 17, 13), p(0, 7, 11)], ink);
  line(p(0, 6, 3), p(0, 17, 3), wood.rim);
  line(p(0, 10, 5), p(0, 12, 10), wood.board);
  line(p(0, 11, 5), p(0, 13, 10), wood.deep);
  line(p(0, 17, 5), p(0, 17, 10), wood.board);
  line(p(4, 0, 14), p(17, 0, 14), ink);
  line(p(4, 0, 15), p(17, 0, 15), wood.light);
  poly([p(3, 0, 17), p(11, 0, 29), p(18, 0, 17)], ink);
  line(p(10, 0, 18), p(10, 0, 28), wood.rim);
  line(p(11, 0, 17), p(11, 0, 29), wood.wood);

  // The missing patch and broken edge expose a few empty tie beams.
  poly([ridge(0, -3), ridge(0, d + 3), ridge(14, d + 3), ridge(14, -3)], ink);
  for (let v = 0; v <= d; v += 5) {
    line(ridge(0, v), ridge(13, v), wood.deep);
    line(ridge(0, v + 1), ridge(13, v + 1), wood.board);
  }
  for (const sign of [-1, 1]) {
    const at = (i: number, v: number, z = 0) =>
      p(11 - sign * i, v, peak - Math.floor(i * 1.5) + z);
    for (const start of [9, 4, 0]) {
      for (let v = -3; v < d + 3; v += 4) {
        if (
          sign === 1 &&
          ((start === 4 && v > 0 && v < 17) ||
            (start === 9 && v === 17) ||
            (start === 0 && v === 9))
        )
          continue;
        const end = start + 4 + ((v + start) % 3 === 1 ? 1 : 0);
        const j = Math.min(v + 5, d + 3);
        const light = sign === -1 || (start + v) % 3 === 1;
        const fill = light ? wood.rim : wood.board;
        poly(
          [
            at(start, v),
            at(start, j),
            at(end, j),
            at(end - 1, v + 2),
            at(end, v),
          ],
          fill,
          fill,
        );
        line(at(end, v), at(end, j), wood.deep);
        line(
          at(start + 1, v + 1),
          at(end - 1, v + 1),
          light ? wood.light : wood.rim,
        );
        line(at(start + 1, v + 3), at(end, v + 3), wood.wood);
      }
    }
    for (const z of [-1, 0, 1, 2])
      line(at(0, -3, z), at(14, -3, z), [ink, wood.wood, wood.rim, ink][z + 1]);
  }
  for (let i = 0; i < 14; i++) {
    line(ridge(i, d + 3), ridge(i + 1, d + 3), wood.deep);
    line(ridge(i, d + 3, 1), ridge(i + 1, d + 3, 1), ink);
  }
  line(ridge(0, -3, 1), ridge(0, d + 3, 1), ink);
  line(ridge(0, -3, 0), ridge(0, d + 3, 0), wood.rim);
  line(ridge(0, 7, 1), ridge(0, 14, 1), wood.deep);
  for (const v of [1, 6, 17, 22])
    line(ridge(1, v, -1), ridge(0, v, 1), wood.wood);
  for (const [u, z] of [
    [6, 13],
    [13, 9],
  ]) {
    const a = p(u, 0, z),
      j = p(u + 2, -4, 0);
    for (let i = -2; i <= 3; i++)
      line(
        [a[0] + i, a[1]],
        [j[0] + i, j[1]],
        [ink, wood.rim, wood.board, wood.wood, wood.deep, ink][i + 2],
      );
  }
  for (const [i, j, r] of [
    [-21, -9, 4],
    [-22, -6, 3],
    [-18, -3, 2],
    [0, 0, 3],
    [6, -2, 2],
    [18, -8, 3],
    [21, -7, 3],
  ])
    pebble(b, x + i, y + j, r);
}

// The scouted town is a single 192×96 lawn. Its ground is composited over
// the adjoining faces, so keep its lower edge exactly on the footprint.
function abandonedYard(b: Brush) {
  const { dot } = b;
  for (let y = -48; y < 48; y++) {
    const r = 96 - 2 * Math.abs(y + 0.5);
    dot([-r, y], "#302f48", 2 * r);
    if (r > 2) dot([-r + 2, y], y < 0 ? "#998592" : "#584f6c", 2 * r - 4);
    if (r > 5) dot([-r + 5, y], "#6d6077", 2 * r - 10);
  }
  const rand = die(20219);
  for (let y = -43; y <= 43; y++) {
    const r = 88 - 2 * Math.abs(y);
    for (let x = -r; x < r; x += 2) {
      const grain = rand(32);
      const apron = Math.hypot((x + 10) * 0.84, 2 * (y + 10));
      const path =
        y > 0 &&
        Math.abs(x + 17 - 13 * Math.sin((y - 5) * 0.112)) < 7 + (grain % 3);
      if (apron < 37 + (grain % 5))
        dot([x, y], grain < 5 ? "#6e5157" : "#594654", 2);
      else if (apron < 47 + (grain % 6) || path)
        dot([x, y], grain < 5 ? "#b88d6f" : "#936d61", 2);
      else if (grain < 3) dot([x, y], grain === 0 ? "#554e6a" : "#897483", 2);
    }
  }
  for (const [x, y] of [
    [-52, 9],
    [39, -15],
    [52, 6],
    [-42, 20],
    [35, 18],
    [-18, -29],
    [4, 32],
  ])
    tuft(b, x, y, y === 9 || y === 18);
  fissure(b, 26, 12, 1);
  fissure(b, -42, -14, -1);
  pebble(b, 22, 17, 3);
  pebble(b, 28, 16, 2);
}

function raised(kind: RuinArt) {
  return kind !== "grass" && kind !== "water";
}
export const hasRuinDetail = (t: Tile) => raised(ruinKind(t));

export function makeRuins(
  texture: (name: string, w: number, h: number, draw: (c: Ctx) => void) => void,
  legacyHut?: (c: Ctx) => void,
) {
  for (const suffix of ["", "-base", "-detail"]) {
    texture(VILLAGE_RUIN + suffix, TOWN_WIDTH, TOWN_HEIGHT, (c) => {
      c.translate(TOWN_WIDTH / 2, TOWN_GROUND);
      const b = pixelBrush(c);
      if (suffix !== "-detail") abandonedYard(b);
      if (suffix === "-base") return;
      snag(b, -65, -1, 30);
      snag(b, 57, 1, 33, true);
      stump(b, 39, 9);
      abandonedHouse(b, -10, 0);
    });
  }
  for (const kind of Object.keys(variants) as RuinArt[]) {
    for (let v = 0; v < variants[kind]; v++) {
      const name = `ruin-${kind}-${v}`;
      const paint = (c: Ctx, layer: "full" | "base" | "detail") => {
        c.translate(50, RUIN_CENTER);
        const b = pixelBrush(c);
        if (layer !== "detail") ground(b, kind, v);
        if (layer === "base") return;
        if (kind === "grass") meadow(b, v);
        else if (kind === "forest") forest(b, v);
        else if (kind === "water") river(b, v);
        else if (kind === "mountain") fracturedPeak(c, b, v);
        else if (kind === "vein") paintSeam(c, "ruin");
        else if (kind === "hill") paintKnoll(c, true, v);
        else if (legacyHut) {
          // Single-plot settlements only occur on old maps.
          c.translate(-50, -26);
          legacyHut(c);
        } else abandonedHouse(b, 0, 11);
      };
      // The inspector uses the complete miniature. On the board, the grid
      // runs between the ground and the taller trees, walls and outcrops.
      texture(name, 100, RUIN_HEIGHT, (c) => paint(c, "full"));
      if (raised(kind)) {
        texture(name + "-base", 100, RUIN_HEIGHT, (c) => paint(c, "base"));
        texture(name + "-detail", 100, RUIN_HEIGHT, (c) => paint(c, "detail"));
      }
    }
  }
}
