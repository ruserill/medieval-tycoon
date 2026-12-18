// The same ground plan drives the two buildings, their contact shadows and
// the paved walk. In this view the near corner touches (x, y) on the grass.
import type { corner, pixelBrush } from "./iso-town";

type Brush = ReturnType<typeof pixelBrush>;
type Plan = ReturnType<typeof corner>;
type Point = ReturnType<Plan>;
type Face = (u: number, z: number) => Point;
type Lot = { x: number; y: number; left: number; right: number };

export const STONE_START = 12;
// The old post-and-beam structures are improved in place first.
export function keepsTimberPlan(capital: boolean, level: number) {
  return level >= STONE_START && level <= (capital ? 18 : 17);
}
export const PIG_HOUSE = 17;
export const LAST_BARN = 18;
export const LAST_HAY = 19;
export const STONE_END = 23;
export const FOUNTAIN_START = 18;
export const EAST_BED = { x: 36, y: 15, w: 4, d: 12 } as const;
export const GARDEN_START = 22;
export function isStoneTown(level: number) {
  return level >= STONE_START && level <= STONE_END;
}
export function stoneLots(capital: boolean, level = STONE_END) {
  return capital
    ? {
        main: { x: -25, y: 3, left: 34, right: 34 },
        wing:
          level === 19
            ? { x: 46, y: -6, left: 22, right: 18 }
            : { x: 45, y: level === 20 ? -1 : 3, left: 24, right: 22 },
      }
    : {
        main:
          level === 18
            ? { x: -16, y: -1, left: 32, right: 28 }
            : { x: -19, y: 1, left: 34, right: 30 },
        wing:
          level === 18
            ? { x: 46, y: -7, left: 22, right: 16 }
            : { x: 44, y: level === 19 ? -3 : 2, left: 22, right: 20 },
      };
}

// Chalk in sun, warm violet in shade. Only the outside silhouette and
// openings get a full dark outline. Mortar stays well below that contrast.
const ink = "#38212c",
  deep = "#53343b",
  walnut = "#77382b",
  plank = "#ae572d",
  rim = "#ea984c",
  gold = "#ffc557",
  cream = "#fff1bd";
const sun = {
  stone: "#e5d0b1",
  light: "#ffedc8",
  dark: "#c39981",
  mortar: "#bf9683",
  tones: ["#e5d0b1", "#dbc1a4", "#f1d9b8", "#ead2af", "#dabea6"],
  edge: "#8d6865",
  frame: "#b97646",
  shade: "#855648",
  sky: "#84c9cb",
};
const shade = {
  stone: "#a69a9f",
  light: "#d8c6b8",
  dark: "#817583",
  mortar: "#80707e",
  tones: ["#a69a9f", "#ab9fa5", "#b9a6a4", "#9b909e", "#b49e98"],
  edge: "#655564",
  frame: "#8a4530",
  shade: "#5d3840",
  sky: "#4890a0",
};
type Palette = typeof sun;

// A strip on a vertical wall. Local distances are parallel to its courses.
function strip(
  b: Brush,
  f: Face,
  u: number,
  v: number,
  lo: number,
  hi: number,
  c: string,
  edge = c,
) {
  b.poly([f(u, lo), f(v, lo), f(v, hi), f(u, hi)], c, edge);
}
function wall(b: Brush, f: Face, span: number, height: number, k: Palette) {
  const { line, dot } = b;
  strip(b, f, 0, span, 0, height, k.stone, ink);
  for (let z = 1, row = 0; z < height; z += 5, row++) {
    const end = Math.min(z + 4, height - 1);
    line(f(1, z), f(span - 1, z), k.mortar);
    const bond = [8, 4, 10, 6][row % 4];
    for (let x = 0, i = 0; x < span - 1; i++) {
      const to = Math.min(
        span - 1,
        x + (i === 0 ? bond : [9, 10, 8, 11][(row + i) % 4]),
      );
      if (to - x > 1 && end > z) {
        strip(b, f, x + 1, to, z + 1, end, k.tones[(row * 2 + i * 3) % 5]);
        if (i !== 0) line(f(x, z), f(x, end), k.mortar);
        if (to - x > 4 && (row + i) % 3 === 1)
          line(f(x + 1, end), f(x + 3, end), k.light);
        if (to - x > 5 && (row + i) % 4 === 2) dot(f(to - 3, z + 1), k.dark);
      }
      x = to;
    }
  }
  line(f(0, 0), f(0, height), k.edge);
  line(f(span, 0), f(span, height), ink);
  line(f(0, 0), f(span, 0), ink);
  line(f(0, 1), f(span - 1, 1), k.edge);
  line(f(0, height), f(span, height), ink);
}

// Cut blocks at the near and far corners tie both walls together.
function quoins(
  b: Brush,
  f: Face,
  span: number,
  lo: number,
  hi: number,
  k: Palette,
) {
  for (let z = lo, i = 0; z < hi; z += 5, i++) {
    const h = Math.min(z + 4, hi);
    for (const a of [false, true]) {
      const w = (i % 2 === 0) !== a ? 4 : 3;
      const x = a ? span - 1 : 1,
        y = a ? span - w : w;
      strip(b, f, x, y, z, h, k.light);
      b.line(f(x, z), f(y, z), k.dark);
      b.line(f(y, z), f(y, h - 1), k.stone);
    }
  }
}

function band(b: Brush, p: Plan, w: number, d: number, z: number) {
  const { line, poly } = b;
  if (p(1, 0)[0] > p(0, 0)[0]) {
    band(b, (u, v, t) => p(v, u, t), d, w, z);
    return;
  }
  for (const [f, k] of [
    [(u: number, h: number) => p(u, 0, h), sun],
    [(u: number, h: number) => p(0, u, h), shade],
  ] as const) {
    const span = k === sun ? w : d;
    line(f(0, z - 2), f(span, z - 2), k.edge);
    line(f(0, z - 1), f(span, z - 1), k.dark);
  }
  const a = p(-1, -1, z),
    l = p(w, -1, z),
    r = p(-1, d, z);
  poly([a, l, p(w, -1, z + 2), p(-1, -1, z + 2)], sun.stone, sun.edge);
  poly([a, r, p(-1, d, z + 2), p(-1, -1, z + 2)], shade.stone, shade.edge);
  line(p(-1, -1, z + 2), p(w, -1, z + 2), sun.light);
  line(p(-1, -1, z + 2), p(-1, d, z + 2), shade.light);
}

// Taper the arch from the spring line. The dark reveal, planks, iron
// straps and keystone all live in one plane including the sloped sill.
function arch(
  b: Brush,
  f: Face,
  m: number,
  z: number,
  r: number,
  side: number,
  k: Palette,
  gate = false,
) {
  const { line, dot } = b;
  const h = z + side;
  const rise = (u: number, a: number) =>
    Math.max(0, Math.round(Math.sqrt(Math.max(0, a * a - u * u))));
  for (let j = -r - 2; j <= r + 2; j++) {
    const u = m + j;
    const top = h + rise(j, r + 2);
    line(f(u, z), f(u, top + 1), k.edge);
    line(f(u, z + 1), f(u, top), k.light);
    if (Math.abs(j) === r + 2)
      for (let y = z + 2; y < h; y += 4) dot(f(u, y), k.dark);
    if (Math.abs(j) > r) continue;
    const a = rise(j, r);
    line(f(u, z), f(u, h + a), ink);
    if (Math.abs(j) >= r) continue;
    if (gate) {
      const col = [deep, walnut, plank, "#ca6e34"][(j + r) % 4];
      line(f(u, z + 1), f(u, h + a - 2), j === 0 ? deep : col);
    } else {
      line(f(u, z + 2), f(u, h + a - 2), j <= 0 ? k.sky : "#ffe28d");
      if (j === 0 && r > 2) line(f(u, z + 1), f(u, h + a - 1), deep);
    }
  }
  if (gate) {
    for (const y of [z + 3, h - 2]) {
      for (const s of [-1, 1]) {
        line(f(m + s * (r - 1), y), f(m + s * 2, y), ink);
        dot(f(m + s * 2, y), k.light);
      }
    }
    dot(f(m - 1, z + 6), gold);
    dot(f(m + 1, z + 6), gold);
  } else {
    line(f(m - r + 1, h - 2), f(m + r - 1, h - 2), deep);
    line(f(m - r - 1, z), f(m + r + 1, z), k.edge);
    line(f(m - r - 1, z + 1), f(m + r + 1, z + 1), k.light);
  }
  line(f(m, h + r + 1), f(m, h + r + 3), k.light);
}

// Level twelve retains all of the existing walls, posts and entrances.
// The stone replaces the bottom courses, without expanding the footprint.
export function stoneFoundation(
  b: Brush,
  p: Plan,
  w: number,
  d: number,
  h = 4,
) {
  const mirrored = p(1, 0)[0] > p(0, 0)[0];
  const front: Face = (u, z) => p(u, 0, z),
    side: Face = (u, z) => p(0, u, z);
  for (const [f, n, k] of [
    [front, w, mirrored ? shade : sun],
    [side, d, mirrored ? sun : shade],
  ] as const) {
    strip(b, f, 0, n, 0, h, k.stone, deep);
    for (let i = 1, j = 0; i < n; i += 6, j++) {
      const end = Math.min(n - 1, i + 5);
      if (end > i) strip(b, f, i, end, 1, h - 1, k.tones[(j * 3 + 1) % 5]);
      b.line(f(i, 1), f(i, h - 1), k.edge);
      b.line(f(i, h), f(end, h), k.light);
    }
    b.line(f(0, 0), f(n, 0), ink);
    b.line(f(0, 1), f(n, 1), k.mortar);
    b.line(f(0, h + 1), f(n, h + 1), deep);
  }
  b.line(p(0, 0, 0), p(0, 0, h), deep);
}
// The old hall has a steeper pitch than the small slate cottages. Cut
// both faces of the chimney at the thatcher's original 3:2 slope.
export function hallChimney(b: Brush, p: Plan, m: number, peak: number) {
  const { poly, line } = b;
  const roof = (u: number, v: number, z = 0) =>
    p(u, v, peak - Math.floor((m - u) * 1.5) + z);
  const a = 5,
    e = 10,
    v = 8,
    d = 13,
    h = peak + 9;
  for (let i = 0; i < 2; i++) {
    const edge = i === 0 ? shade.edge : deep;
    line(roof(a - 1, v - 1, i), roof(e + 1, v - 1, i), edge);
    line(roof(a - 1, v - 1, i), roof(a - 1, d + 1, i), edge);
  }
  poly([roof(a, v), roof(e, v), p(e, v, h), p(a, v, h)], shade.stone, ink);
  poly([roof(a, v), roof(a, d), p(a, d, h), p(a, v, h)], sun.stone, ink);
  for (let z = h - 4; z > peak - 14; z -= 4) {
    line(
      p(a + 1, v, z),
      p(Math.min(e - 1, m + Math.floor((z - peak) / 1.5)), v, z),
      shade.mortar,
    );
    line(p(a, v + 1, z), p(a, d - 1, z), sun.mortar);
  }
  line(roof(a, v, 1), p(a, v, h - 1), sun.light);
  poly(
    [
      p(a - 1, v - 1, h),
      p(e + 1, v - 1, h),
      p(e + 1, d + 1, h),
      p(a - 1, d + 1, h),
    ],
    sun.light,
    ink,
  );
  poly(
    [
      p(a + 1, v + 1, h),
      p(e - 1, v + 1, h),
      p(e - 1, d - 1, h),
      p(a + 1, d - 1, h),
    ],
    deep,
    deep,
  );
}

// A hipped roof has a curved end face, not the straight slope of the hall.
// At this point the brickwork breaks through the sunlit, triangular hip.
export function cottageChimney({ poly, line }: Brush, p: Plan, h: number) {
  const a = 0,
    e = 4,
    v = 16,
    d = 20,
    top = h + 21;
  const foot = (u: number, t: number, dz = 0) => {
    const ratio = (u + 3) / 7;
    return p(
      u,
      t,
      h - 2 + Math.round(15 * ratio + 8 * ratio * (1 - ratio)) + dz,
    );
  };
  line(foot(a, v), foot(e, v), deep);
  line(foot(a, v), foot(a, d), deep);
  poly([foot(a, v), foot(e, v), p(e, v, top), p(a, v, top)], shade.stone, ink);
  poly([foot(a, v), foot(a, d), p(a, d, top), p(a, v, top)], sun.stone, ink);
  for (const z of [h + 11, h + 15, h + 18]) {
    line(p(a + 1, v, z), p(z < h + 13 ? 2 : 3, v, z), shade.mortar);
    line(p(a, v + 1, z), p(a, d - 1, z), sun.mortar);
  }
  line(foot(a, v, 1), p(a, v, top - 1), sun.light);
  poly(
    [
      p(a - 1, v - 1, top),
      p(e + 1, v - 1, top),
      p(e + 1, d + 1, top),
      p(a - 1, d + 1, top),
    ],
    sun.light,
    ink,
  );
  poly(
    [
      p(a + 1, v + 1, top),
      p(e - 1, v + 1, top),
      p(e - 1, d - 1, top),
      p(a + 1, d - 1, top),
    ],
    deep,
    deep,
  );
}

export function farmDoor(b: Brush, p: Plan, u: number) {
  arch(b, (i, z) => p(i, 0, z), u, 3, 4, 8, sun, true);
}

export function facedWall(b: Brush, p: Plan, w: number, d: number, h: number) {
  const mirror = p(1, 0)[0] > p(0, 0)[0];
  const front: Face = (u, z) => p(u, 0, z),
    side: Face = (u, z) => p(0, u, z);
  wall(b, front, w, h, mirror ? shade : sun);
  wall(b, side, d, h, mirror ? sun : shade);
  quoins(b, front, w, 1, h - 1, mirror ? shade : sun);
  quoins(b, side, d, 1, h - 1, mirror ? sun : shade);
}

// The hall's entrance is set into its gable wall, not projected over
// the stairs. The door, its shadow, the cut stones and the arched head
// all use the same local axes as the steps and the wall courses.
export function hallPortal(b: Brush, p: Plan, centre: number) {
  const { dot, line } = b;
  const face: Face = (u, z) => p(centre + u, 0, z);
  const spring = 14;
  // Heights of the outer curve and the dark reveal, measured up from
  // the spring line. The key projects one course above the crown.
  const outside = [9, 9, 9, 8, 8, 7, 7, 6, 4, 2];
  const opening = [6, 6, 6, 5, 5, 4, 2];
  const planks = [ink, "#bc5d2d", "#89402b", "#d37a36", "#ab4f26", "#884026"];
  for (let u = -9; u <= 9; u++) {
    const i = Math.abs(u),
      cap = spring + outside[i];
    line(face(u, 2), face(u, cap + 1), deep);
    if (i === 9) continue;
    const stone = u < 0 ? sun.stone : shade.light;
    line(face(u, 3), face(u, cap), stone);
    dot(face(u, cap), u < 0 ? sun.light : sun.stone);
    if (i > 6) continue;
    const top = spring + opening[i];
    line(face(u, 3), face(u, top), ink);
    if (i < 6 && i > 0) {
      line(face(u, 4), face(u, top - 2), planks[i]);
      dot(face(u, top - 1), walnut);
    }
  }
  for (const s of [-1, 1]) {
    const stone = s < 0 ? sun.light : shade.light;
    // The jambs sit on the landing. The two imposts carry the arch.
    for (const z of [3, 8, 13]) {
      line(face(7 * s, z), face(8 * s, z), shade.edge);
      line(face(7 * s, z + 1), face(8 * s, z + 1), stone);
    }
    line(face(7 * s, 14), face(9 * s, 14), shade.edge);
    line(face(7 * s, 15), face(9 * s, 15), stone);
    line(face(7 * s, 19), face(6 * s, 18), shade.edge);
    line(face(5 * s, 21), face(4 * s, 20), shade.edge);
    for (const z of [7, 14]) {
      line(face(5 * s, z), face(2 * s, z), ink);
      dot(face(4 * s, z), rim);
    }
    dot(face(2 * s, 11), deep, 1, 2);
    dot(face(2 * s, 11), gold);
  }
  for (const x of [-2, 2]) line(face(x, 23), face(x, 22), shade.edge);
  for (const x of [-1, 0, 1]) {
    line(face(x, 21), face(x, 24), sun.stone);
    dot(face(x, 24), sun.light);
  }
  dot(face(0, 21), sun.dark);
  line(face(-6, 3), face(6, 3), deep);
}

export function lodgeEntry(b: Brush, p: Plan, m: number) {
  arch(b, (u, z) => p(u, 0, z), m, 3, 4, 9, sun, true);
  steps(b, p, m, 6);
}
export function steps(b: Brush, p: Plan, m: number, r: number) {
  for (let i = 0; i < 3; i++) {
    const a = -6 + i * 2,
      z = 1 + i;
    b.poly(
      [p(m - r, a, z - 1), p(m + r, a, z - 1), p(m + r, a, z), p(m - r, a, z)],
      shade.dark,
      deep,
    );
    b.poly(
      [p(m - r, a, z), p(m + r, a, z), p(m + r, a + 2, z), p(m - r, a + 2, z)],
      sun.stone,
      sun.stone,
    );
    b.line(p(m - r, a, z - 1), p(m + r, a, z - 1), shade.edge);
    b.line(p(m - r, a, z - 1), p(m - r, a + 2, z), deep);
    b.line(p(m + r, a, z - 1), p(m + r, a + 2, z), deep);
    // The leading edge uses exactly the same two-pixel run as its riser.
    for (let u = m - r + 1; u < m + r; u++) {
      b.dot(p(u, a, z - 1), shade.edge);
      b.dot(p(u, a, z), sun.light);
    }
  }
}

// The chimney rises from the roof plane. Its two lower edges are the
// actual intersections with the slates, one level up for each step in.
function flue(b: Brush, p: Plan, h: number, flip: boolean, large: boolean) {
  const k = flip ? shade : sun,
    other = flip ? sun : shade;
  const { line, poly } = b;
  const a = large ? 5 : 4,
    e = large ? 11 : 8,
    near = large ? 20 : 11,
    far = large ? 25 : 15,
    top = h + (large ? 21 : 15);
  poly(
    [p(a, near, h + a), p(e, near, h + e), p(e, near, top), p(a, near, top)],
    k.stone,
    ink,
  );
  poly(
    [p(a, near, h + a), p(a, far, h + a), p(a, far, top), p(a, near, top)],
    other.stone,
    ink,
  );
  for (const z of large ? [h + 11, h + 15, top - 3] : [h + 8, h + 12]) {
    line(p(a + 1, near, z), p(e - 1, near, z), k.mortar);
    line(p(a, near + 1, z), p(a, far - 1, z), other.mortar);
  }
  line(p(a, near, h + a + 1), p(a, near, top - 1), k.light);
  poly(
    [
      p(a - 1, near - 1, top),
      p(e + 1, near - 1, top),
      p(e + 1, far + 1, top),
      p(a - 1, far + 1, top),
    ],
    sun.light,
    ink,
  );
  poly(
    [
      p(a + 1, near + 1, top),
      p(e - 1, near + 1, top),
      p(e - 1, far - 1, top),
      p(a + 1, far - 1, top),
    ],
    deep,
    deep,
  );
}

export function roof(
  b: Brush,
  p: Plan,
  w: number,
  d: number,
  h: number,
  level: number,
  large: boolean,
  lodge: boolean,
) {
  const flip = large;
  const blue = level >= (large || lodge ? 22 : 23);
  const { line, poly, dot } = b;
  const front = flip ? shade : sun;
  const peak = h + w / 2,
    m = w / 2;
  const pitch = (u: number, v: number, z = 0) => p(u, v, h + u + z);
  // Fill the vertical gable before laying the eaves in front of it.
  poly(
    [p(0, 0, h), p(m, 0, peak), p(w, 0, h)],
    flip ? "#c1926c" : "#ffe1a3",
    ink,
  );
  line(p(2, 0, h), p(w - 2, 0, h), walnut);
  line(p(2, 0, h + 1), p(w - 2, 0, h + 1), front.frame);
  for (const dir of [-1, 1]) {
    line(p(m, 0, h + 1), p(m + dir * 6, 0, h + 6), front.shade);
    line(p(m + dir * 7, 0, h + 1), p(m + dir * 7, 0, h + m - 7), walnut);
  }
  strip(b, (u, z) => p(u, 0, z), m - 1, m + 1, h + 1, peak - 2, walnut);
  if (large) {
    arch(b, (u, z) => p(u, 0, z), m, h + 2, 2, 4, front);
    if (level === 18) {
      const f: Face = (u, z) => p(u, 0, z);
      for (const i of [m - 5, m + 4]) {
        strip(b, f, i, i + 1, h + 1, h + 6, "#2b7061", deep);
        line(f(i, h + 2), f(i, h + 5), "#59b895");
      }
    }
  }
  const colours = blue
    ? flip
      ? ["#47758d", "#50839e", "#5688a0", "#416982", "#6298ae"]
      : ["#314661", "#3a5574", "#42617d", "#334b69", "#486d89"]
    : flip
      ? ["#e69b37", "#ffbd50", "#eeab41", "#dc8634", "#f1a64a"]
      : ["#ab502e", "#c1662c", "#db7d36", "#c76833", "#e08f44"];
  const seam = blue ? (flip ? "#294458" : "#222e4a") : walnut;
  const gleam = blue ? (flip ? "#80baca" : "#5b87a0") : honeyEdge(flip);
  // The roof extends two units beyond the masonry on all sides.
  const back = d + 2,
    near = -2;
  poly(
    [p(-2, near, h - 3), p(-2, back, h - 3), pitch(-2, back), pitch(-2, near)],
    deep,
    ink,
  );
  poly(
    [pitch(-2, near), pitch(-2, back), pitch(m, back), pitch(m, near)],
    colours[1],
    ink,
  );
  for (let u = -2, row = 0; u < m; u += 3, row++) {
    const next = Math.min(m, u + 3);
    for (let v = near, j = 0; v < back; j++) {
      const t = Math.min(back, v + (j === 0 && row % 2 ? 3 : 6));
      const key = (row * 3 + j * 2 + Math.floor(j / 3)) % 5;
      const base = colours[key];
      poly(
        [pitch(u, v), pitch(u, t), pitch(next, t), pitch(next, v)],
        base,
        base,
      );
      line(pitch(u, v), pitch(u, t), seam);
      if (t - v >= 4) line(pitch(u, v + 1, 1), pitch(u, v + 3, 1), gleam);
      if (j > 0) line(pitch(u, v), pitch(u + 1, v), seam);
      v = t;
    }
  }
  line(pitch(-2, near), pitch(-2, back), ink);
  line(pitch(-2, back), pitch(m, back), ink);
  line(pitch(-2, near), pitch(m, near), ink);
  const a = p(-2, near, h - 2),
    z = p(m, near, peak),
    e = p(w + 2, near, h - 2);
  // Deep bargeboards, then a single stone ridge. Both ends meet the wall.
  for (const [x, y] of [a, e]) {
    for (let i = 3; i >= 0; i--)
      line(
        [x, y + i],
        [z[0], z[1] + i],
        [ink, front.light, front.frame, ink][i],
      );
  }
  line(pitch(m, near), pitch(m, back), ink);
  line(pitch(m, near, 1), pitch(m, back, 1), blue ? "#9bb7bd" : gold);
  line(pitch(m, near, 2), pitch(m, back, 2), ink);
  dot(z, front.light);
  // The new upper storey takes the place of the old bell tower.
  // Leave the tiled ridge clear until the fireplace is fitted at 21.
  if (large || level >= (lodge ? 21 : 20)) flue(b, p, h, flip, large);
}
function honeyEdge(lit: boolean) {
  return lit ? "#ffd278" : "#eb9a49";
}

// A timber facade on the same sill as the future stone courses. The
// window jambs and roof ridge never move sideways during construction.
function timber(
  b: Brush,
  f: Face,
  span: number,
  lo: number,
  hi: number,
  k: Palette,
) {
  const lit = k === sun;
  const { line, dot } = b;
  strip(b, f, 0, span, lo, hi, lit ? "#d47d37" : "#ac5127", ink);
  for (let z = lo + 1, i = 0; z < hi; z += 4, i++) {
    line(f(1, z), f(span - 1, z), lit ? "#a15027" : "#743727");
    if (z + 1 < hi)
      line(f(1, z + 1), f(span - 1, z + 1), lit ? "#ffbb58" : "#db7839");
    if (z + 2 < hi && i % 2)
      dot(f(4 + i, z + 2), lit ? "#f59943" : "#be5a25", 3);
  }
  for (const u of [1, span / 2, span - 1]) {
    strip(b, f, u - 1, u + 1, lo, hi, deep, ink);
    line(f(u, lo + 1), f(u, hi - 1), lit ? rim : plank);
    for (const z of [lo + 2, hi - 2]) dot(f(u, z), lit ? gold : rim);
  }
  for (const z of [lo, hi - 1]) line(f(0, z), f(span, z), deep);
}
// These small isolated accents are painted in their usual order for the
// approved still. When baking a moving sprite, leave the original backing
// visible and draw the accents once, on top of the cached foundation.
export function animatedDetail(
  b: Brush,
  paint: (brush: Brush, frame: number) => void,
) {
  if (b.details) b.details.push(paint);
  else paint(b, 0);
}

// A breeze moving along the planted rows from left to right. Flexible tips
// bend a pixel first, with a second, shorter gust before they settle.
const breeze = [0, 0, 1, 1, 2, 2, 2, 2, 1, 1, 0, 0, 0, 1, 2, 2, 1, 0];
function bend(frame: number, lag: number, stiff = false) {
  return Number(breeze[frame - lag] >= (stiff ? 2 : 1));
}

function windowBoxes(b: Brush, p: Plan, frame: number) {
  const { line, dot, poly } = b;
  for (const i of [9, 25]) {
    const tip: Face = (u, z) => p(-3, i + u, z);
    for (const s of [-4, 3]) line(p(0, i + s, 19), tip(s, 21), deep);
    strip(b, tip, -5, 5, 20, 23, plank, deep);
    line(tip(-4, 22), tip(4, 22), rim);
    poly(
      [p(0, i - 5, 20), tip(-5, 20), tip(-5, 23), p(0, i - 5, 23)],
      walnut,
      deep,
    );
    for (let j = -4; j <= 4; j++) {
      const t = 23 + (j % 2 === 0 ? 1 : 0);
      line(tip(j, 23), tip(j, t), j % 3 ? "#267043" : "#316430");
      dot(tip(j, 23), j % 3 ? "#479539" : "#89bd3b");
    }
    for (const [u, z, k] of [
      [-4, 25, 0],
      [-1, 24, 1],
      [2, 26, 2],
      [4, 24, 0],
    ]) {
      const [root, y] = tip(u, z);
      const x = root + bend(frame, (i === 9 ? 3 : 1) + (u < 0 ? 1 : 0), z < 25);
      dot([x - 1, y], ["#a52e37", "#bb5d22", "#be7640"][k], 3, 2);
      dot([x - 1, y], ["#fd4944", "#ffb212", "#fff1b7"][k], 3);
      dot([x, y - 1], k === 0 ? "#ffa084" : cream);
      dot([x, y], k === 2 ? gold : cream);
    }
  }
}

function potager(b: Brush, at: typeof corner, level: number, frame: number) {
  const { line, dot, poly, oval } = b;
  const p = at(25, 23),
    w = 14,
    d = 16;
  poly([p(0, 0), p(w, 0), p(w, d), p(0, d)], "#6b4028", deep);
  for (const [f, k] of [
    [(u: number, z: number) => p(u, 0, z), sun],
    [(u: number, z: number) => p(0, u, z), shade],
  ] as const) {
    const n = k === sun ? w : d;
    strip(b, f, 0, n, 0, 3, k === sun ? rim : plank, deep);
    line(f(0, 3), f(n, 3), k === sun ? gold : rim);
    for (const x of [1, Math.floor(n / 2), n - 1]) dot(f(x, 1), deep);
  }
  for (const i of [w, 0]) line(p(i, 0, 3), p(i, d, 3), deep);
  for (const j of [d, 0]) line(p(0, j, 3), p(w, j, 3), deep);
  poly(
    [p(1, 1, 3), p(w - 1, 1, 3), p(w - 1, d - 1, 3), p(1, d - 1, 3)],
    "#855036",
    walnut,
  );
  for (let j = 3; j <= 13; j += 5) line(p(1, j, 3), p(w - 1, j, 3), "#502c20");
  for (const u of [10, 4])
    for (const v of [13, 8, 3]) {
      const [x, y] = p(u, v, 4);
      oval([x, y], 4, 2, "#30572d");
      const lag = (13 - v) / 5 + (u === 4 ? 3 : 0);
      const lean = bend(frame, lag);
      dot([x - 3, y], "#739f29", 2);
      dot([x - 3 + lean, y - 1], "#739f29", 2);
      dot([x + 2, y - 1], "#699039", 2);
      dot([x + 2 + bend(frame, lag + 1, true), y - 2], "#699039", 2);
      if (level < STONE_END) continue;
      if ((u === 4 && v !== 8) || (u === 10 && v === 8)) {
        oval([x, y - 1], 3, 2, "#a23722");
        dot([x - 2, y - 3], "#e96d1f", 5, 3);
        line([x - 1, y - 3], [x - 1, y - 1], "#ffbf2c");
        dot([x + 1, y - 3], "#ff9b20", 1, 3);
        dot([x, y - 4], "#3e5b25");
        dot([x + 1, y - 5 + lean], "#75a638", 2);
        dot([x - 1, y - 3], cream);
      } else {
        oval([x, y - 1], 3, 2, "#308343");
        dot([x - 2, y - 2], "#7db838", 4, 2);
        dot([x - 2 + lean, y - 3], "#aed458", 2);
        dot([x - 1, y - 2], "#cae95a", 2);
        dot([x + 1, y - 1], "#4f9e3b");
        dot([x + 2, y - 3], "#b0d45c");
        dot([x - 3, y], "#8abf48");
      }
    }
  for (const [u, v] of [
    [0, 0],
    [w, 0],
    [0, d],
  ]) {
    const [x, y] = p(u, v, 4);
    dot([x - 1, y], deep, 3, 5);
    dot([x, y + 1], rim, 1, 3);
    dot([x - 1, y], gold, 2);
  }
}

function hall(
  b: Brush,
  at: typeof corner,
  lot: Lot,
  level: number,
  kind: "home" | "lodge" | "cottage",
) {
  const large = kind === "home",
    lodge = kind === "lodge";
  // Both gables face the courtyard. Mirror the plan but keep sunlight
  // coming from the left in both buildings.
  const flip = large;
  const { x, y, left, right } = lot;
  const w = flip ? right : left,
    d = flip ? left : right;
  const p = at(x, y, flip);
  const facade: Face = (u, z) => p(u, 0, z),
    side: Face = (u, z) => p(0, u, z);
  const k = flip ? shade : sun,
    sk = flip ? sun : shade;
  const upper = large && level >= 19;
  const h = upper ? 35 : large ? 22 : lodge ? 30 : 20;
  const m = w / 2;
  for (const [f, n, palette] of [
    [facade, w, k],
    [side, d, sk],
  ] as const) {
    wall(b, f, n, h, palette);
  }
  for (const [f, n, palette] of [
    [facade, w, k],
    [side, d, sk],
  ] as const) {
    quoins(b, f, n, 1, h - 1, palette);
    if (upper && level === 19) timber(b, f, n, 20, h, palette);
  }
  band(b, p, w, d, 3);
  if (upper) band(b, p, w, d, 19);
  for (const u of large ? (level === 18 ? [] : [9, 25]) : [d / 2]) {
    arch(b, side, u, 6, 3, 7, sk);
    if (!lodge && level === 19) {
      for (const j of [u - 6, u + 4]) {
        strip(b, side, j, j + 2, 6, 14, "#30605b", deep);
        b.line(side(j + 1, 7), side(j + 1, 13), "#4faa87");
      }
    }
    if (upper) {
      arch(b, side, u, 23, 3, 6, sk);
      if (level >= 20) {
        b.line(side(u - 4, 23), side(u + 4, 23), deep);
        b.line(side(u - 4, 24), side(u + 4, 24), plank);
        for (const v of [u - 5, u + 4])
          strip(b, side, v, v + 1, 24, 30, "#32716d", deep);
      }
    }
  }
  if (upper && level >= 21)
    animatedDetail(b, (brush, f) => windowBoxes(brush, p, f));
  if (upper) for (const u of [8, w - 8]) arch(b, facade, u, 23, 2, 6, k);
  if (lodge) {
    if (level === 20) {
      const u = d / 2;
      for (const s of [-1, 1]) {
        strip(b, side, u + s * 5, u + s * 7, 6, 14, "#30605b", deep);
        for (const z of [8, 12])
          b.line(side(u + s * 5, z), side(u + s * 7, z), "#62a18f");
      }
      b.line(side(u - 5, 4), side(u + 5, 4), deep);
      for (let j = -4; j <= 4; j += 2) {
        b.dot(side(u + j, 5), "#387040", 3, 2);
        b.dot(
          side(u + j, 7),
          j === -2 || j === 4 ? "#f04732" : "#ffd64b",
          2,
          2,
        );
      }
    }
    band(b, p, w, d, 17);
    for (const i of [6, 16]) {
      arch(b, side, i, 20, 2, 6, sk);
      arch(b, facade, i + 1, 20, 2, 6, k);
    }
    for (const v of [3, 20])
      strip(b, facade, v, v + 1, 21, 26, "#b3492f", deep);
  }
  arch(b, facade, m, 3, large ? 5 : lodge ? 4 : 6, large ? 10 : 9, k, true);
  steps(b, p, m, lodge ? 6 : large ? 7 : 8);
  b.line(p(0, 0, h - 2), p(0, d, h - 2), sk.edge);
  b.line(p(0, 0, h - 1), p(0, d, h - 1), deep);
  roof(b, p, w, d, h, level, large, lodge);
}

// The battlement is a single ledge with teeth resting on it. Back teeth
// are painted before the walk, so the parapet reads as four solid walls.
function parapet(b: Brush, p: Plan, h: number) {
  const { poly, line } = b;
  const tile = (u: number, v: number, z: number) => p(u, v, h + z);
  function block(
    x: number,
    y: number,
    w: number,
    d: number,
    z: number,
    t: number,
  ) {
    const a = tile(x, y, z),
      l = tile(x + w, y, z),
      r = tile(x, y + d, z);
    const tl = tile(x + w, y, t),
      tr = tile(x, y + d, t),
      tc = tile(x, y, t);
    poly([a, l, tl, tc], sun.stone, sun.edge);
    poly([a, r, tr, tc], shade.stone, shade.edge);
    poly([tc, tl, tile(x + w, y + d, t), tr], sun.light, ink);
    line(tl, tc, sun.light);
    line(tr, tc, shade.light);
    for (let j = 0; j <= w; j++) b.dot(tile(x + j, y + d, t), ink);
    for (let j = 0; j <= d; j++) b.dot(tile(x + w, y + j, t), ink);
  }
  block(-2, -2, 38, 38, -2, 1);
  block(-2, 33, 38, 3, 1, 5);
  block(33, -2, 3, 35, 1, 5);
  const keys = [-2, 7, 15, 23, 31];
  for (const x of keys.slice(1)) block(x, 31, 5, 5, 5, 10);
  for (const y of keys.slice(1, -1)) block(31, y, 5, 5, 5, 10);
  // A walk behind the breastwork. The flagpole is fixed in a socket.
  poly(
    [tile(2, 2, 1), tile(30, 2, 1), tile(30, 30, 1), tile(2, 30, 1)],
    shade.dark,
    shade.edge,
  );
  for (const u of [7, 12, 17, 22, 27])
    line(tile(u, 2, 1), tile(u, 30, 1), shade.edge);
  block(17, 17, 6, 6, 1, 5);
  block(-2, -2, 38, 4, 1, 5);
  block(-2, 2, 4, 34, 1, 5);
  for (const x of keys.slice(1)) block(x, -2, 5, 5, 5, 10);
  for (const y of keys) block(-2, y, 5, 5, 5, 10);
  return tile(20, 20, 5);
}

// The shield is hung from two pins directly above the balcony door.
function arms(b: Brush, f: Face) {
  const { poly, line, dot } = b;
  const c: Face = (u, z) => f(17 + u, 50 + z);
  line(c(-7, 17), c(7, 17), ink);
  line(c(-7, 18), c(7, 18), shade.edge);
  for (const s of [-1, 1]) {
    dot(c(7 * s, 17), gold);
    line(c(4 * s, 17), c(4 * s, 15), ink);
  }
  for (const [w, top, y, body, edge] of [
    [8, 16, -2, walnut, ink],
    [7, 15, -1, gold, "#c27936"],
    [6, 14, 1, "#91223d", "#661834"],
  ] as const) {
    poly(
      [
        c(-w, top),
        c(w, top),
        c(w, 7),
        c(w - 2, 4),
        c(0, y),
        c(2 - w, 4),
        c(-w, 7),
      ],
      body,
      edge,
    );
  }
  line(c(-6, 15), c(6, 15), cream);
  line(c(-7, 14), c(-7, 7), gold);
  line(c(-5, 13), c(-5, 8), "#e04431");
  const mark = [
    ".....o.....",
    ".o..o+o..o.",
    ".+...+...+.",
    ".++..+..++.",
    ".+++.+.+++.",
    "..+++++++..",
    "..+o+++o+..",
    "...........",
    "..ooooooo..",
  ];
  mark.forEach((s, y) =>
    [...s].forEach((ch, x) => {
      if (ch !== ".") dot(c(x - 5, 13 - y), ch === "o" ? cream : gold);
    }),
  );
  dot(c(0, 3), gold);
}

// The two jets land in an octagonal, stone-lined pool to the east
// of the main path. It sits on a short plinth, not on the gate lane.
export function fountain(b: Brush) {
  const { poly, line, dot, oval } = b;
  const q = (x: number, y: number): Point => [18 + x, 17 + y];
  const ring = (w: number, h: number, z: number) => [
    q(-w, -2 - z),
    q(-5, -h - z),
    q(5, -h - z),
    q(w, -2 - z),
    q(w, 2 - z),
    q(5, h - z),
    q(-5, h - z),
    q(-w, 2 - z),
  ];
  const base = ring(12, 6, 0),
    lip = ring(12, 6, 4);
  for (let i = 3; i < 7; i++) {
    const k = i === 6 ? sun : i === 5 ? { ...sun, stone: "#cab697" } : shade;
    poly([base[i], base[i + 1], lip[i + 1], lip[i]], k.stone, deep);
  }
  line(q(-2, 6), q(-2, 3), sun.edge);
  line(q(3, 6), q(3, 3), sun.edge);
  line(q(-5, 3), q(4, 3), sun.light);
  poly(lip, sun.light, deep);
  poly(ring(9, 4, 4), "#46b8ce", "#705860");
  poly(
    [q(-7, -6), q(-4, -7), q(4, -7), q(7, -6), q(7, -5), q(-7, -5)],
    "#2c799f",
    "#2c799f",
  );
  line(q(-5, -2), q(-1, -2), "#b7f4ed");
  oval(q(0, -5), 4, 2, shade.edge);
  oval(q(0, -6), 3, 1, sun.stone);
  line(q(-1, -6), q(-1, -13), sun.light);
  line(q(0, -6), q(0, -13), sun.stone);
  line(q(1, -6), q(1, -13), shade.edge);
  oval(q(0, -12), 5, 2, deep);
  oval(q(0, -13), 5, 2, sun.stone);
  oval(q(0, -13), 4, 1, "#329abd");
  waterJets(b, 0);
  oval(q(0, -15), 2, 2, walnut);
  oval(q(0, -16), 1, 1, gold);
  dot(q(-1, -17), cream);
}

// Animate only specular highlights on the falling water. Both the static
// painting and the animation keep the two arcs attached to the upper bowl.
export function waterJets({ dot, line }: Brush, frame: number) {
  const q = (x: number, y: number): Point => [18 + x, 17 + y];
  for (const s of [-1, 1]) {
    for (const [i, y] of [
      [4, -13],
      [5, -13],
      [6, -12],
      [6, -11],
      [7, -10],
      [7, -9],
      [7, -8],
      [7, -7],
      [7, -6],
      [7, -5],
    ]) {
      dot(q(i * s, y), "#147396");
      dot(q((i - 1) * s, y), (y - frame) % 3 ? "#64d6e0" : "#d0fff2");
    }
    line(q(s * 5, -4), q(s * 8, -4), "#edffed");
    dot(q(5 * s, -5), "#bbfcee");
  }
  if (frame % 4 === 1) dot(q(2, -2), "#cbfff2", 3);
  if (frame % 4 === 2) dot(q(3, -2), "#cbfff2", 3);
}

// Stone corbels carry the projecting oak deck. Both rails end
// against the masonry and the doorway threshold meets the floor.
function loggia(b: Brush, p: Plan) {
  const { line, poly, dot } = b;
  const f: Face = (v, z) => p(0, v, z);
  const a: Face = (v, z) => p(-7, v, z);
  arch(b, f, 17, 36, 4, 6, shade, true);
  for (const i of [6, 27]) {
    const face: Face = (u, z) => p(-u, i, z);
    poly(
      [
        face(0, 26),
        face(3, 28),
        face(4, 31),
        face(7, 32),
        face(7, 35),
        face(0, 35),
      ],
      sun.stone,
      deep,
    );
    poly(
      [p(-7, i, 32), p(-7, i + 3, 32), p(-7, i + 3, 35), p(-7, i, 35)],
      shade.stone,
      shade.edge,
    );
    line(face(1, 28), face(3, 30), sun.light);
    line(face(2, 31), face(5, 33), sun.dark);
  }
  strip(b, a, 4, 31, 34, 36, plank, deep);
  poly([p(0, 4, 34), p(-7, 4, 34), p(-7, 4, 36), p(0, 4, 36)], rim, deep);
  poly([p(0, 4, 36), p(0, 31, 36), a(31, 36), a(4, 36)], rim, walnut);
  for (let i = 5; i < 30; i += 3) line(p(0, i, 36), a(i, 36), plank);
  for (let i = 0; i < 8; i += 3) line(p(-i, 4, 36), p(-i, 4, 43), walnut);
  line(p(0, 4, 43), a(4, 43), ink);
  line(p(0, 4, 44), a(4, 44), rim);
  for (const i of [4, 8, 12, 16, 19, 23, 27, 31]) {
    line(a(i, 36), a(i, 43), ink);
    line(a(i - 1, 36), a(i - 1, 43), plank);
    dot(a(i - 1, 41), rim);
  }
  for (const z of [35, 42, 43, 44])
    line(a(3, z), a(31, z), z === 44 ? gold : z === 43 ? plank : deep);
  for (const i of [4, 31]) {
    strip(b, a, i - 1, i + 1, 36, 45, plank, deep);
    line(a(i - 1, 45), a(i + 1, 45), gold);
    dot(a(i, 46), rim);
  }
}

export function raisedHall(b: Brush, p: Plan, w: number, d: number) {
  band(b, p, w, d, 25);
  for (const [f, k] of [
    [(u: number, z: number) => p(u, 0, z), shade],
    [(u: number, z: number) => p(0, u, z), sun],
  ] as const) {
    for (const u of [7, 22]) {
      arch(b, f, u, 29, 3, 5, k);
      b.line(f(u - 5, 29), f(u + 5, 29), deep);
      b.line(f(u - 4, 30), f(u + 4, 30), k.light);
    }
  }
}

function keep(
  b: Brush,
  at: typeof corner,
  lot: Lot,
  colour: string,
  level: number,
) {
  const { x, y, left: w, right: d } = lot;
  const p = at(x, y);
  const l: Face = (u, z) => p(u, 0, z),
    r: Face = (u, z) => p(0, u, z);
  const { line, poly, dot } = b;
  const h = level === 19 ? 73 : 77;
  for (const [f, k] of [
    [l, sun],
    [r, shade],
  ] as const) {
    wall(b, f, w, h, k);
    quoins(b, f, w, 1, h - 1, k);
    for (const i of [9, 25]) {
      if (f === r && level >= 21) {
        arch(b, r, i === 9 ? 6 : 28, 41, 1, 18, k);
      } else {
        arch(b, f, i, 32, 3, 10, k);
        arch(b, f, i, level === 19 ? 53 : 56, 3, level === 19 ? 8 : 10, k);
      }
    }
    for (const i of [3, 10, 17, 24, 31]) {
      strip(b, f, i - 1, i + 1, h - 6, h - 2, k.light, k.edge);
      line(f(i - 1, h - 6), f(i + 1, h - 6), k.dark);
    }
    if (f === l) {
      for (const i of [9, 25]) {
        strip(b, f, i - 1, i + 1, 12, 20, ink, k.edge);
        line(f(i, 12), f(i, 19), deep);
      }
    }
  }
  for (const z of [4, 26, h - 3]) band(b, p, w, d, z);
  // Double-height entrance bay, from the balcony door to the crest.
  // The upper return string course stops where it meets this bay.
  if (level <= 20) band(b, p, w, d, 49);
  else
    for (let i = 0; i < 4; i++)
      line(
        l(0, 49 + i),
        l(w, 49 + i),
        [sun.edge, sun.dark, sun.stone, sun.light][i],
      );
  arch(b, r, 17, 3, 8, 14, shade, true);
  steps(b, (a, b, c) => p(b, a, c), 17, 10);
  if (level >= 21) loggia(b, (a, v, z = 0) => p(a, v, z - 2));
  if (level >= 22) arms(b, r);
  else if (level === 21) arch(b, r, 17, 54, 3, 9, shade);
  // Short livery pinned to the top rail. The two clasps are set into the
  // wall and stay within the central bay between each pair of lancets.
  line(l(13, 66), l(21, 66), ink);
  line(l(13, 65), l(21, 65), rim);
  for (const i of [13, 21]) dot(l(i, 66), gold);
  poly([l(14, 65), l(20, 65), l(20, 50), l(17, 47), l(14, 50)], colour, deep);
  line(l(14, 64), l(14, 51), cream);
  line(l(17, 55), l(17, 59), cream);
  line(l(16, 57), l(18, 57), cream);
  return parapet(b, p, h);
}

// The gate occupies the open section of the south-west wall. The two
// piers meet the fence on the ground, with the path centred at (−24, 35).
export function gateway(b: Brush, at: typeof corner, colour: string) {
  const { line, poly, dot } = b;
  const p = at(-7, 42);
  const a: Face = (u, z) => p(u, 0, z);
  const height = 13;
  for (const u of [27, 0]) {
    const f: Face = (i, z) => p(u + i, 0, z),
      g: Face = (i, z) => p(u, i, z);
    wall(b, f, 5, height, sun);
    wall(b, g, 5, height, shade);
    for (const z of [1, height - 1]) {
      strip(b, f, 0, 5, z, z + 1, sun.light, sun.edge);
      strip(b, g, 0, 5, z, z + 1, shade.stone, shade.edge);
    }
  }
  for (let i = 5; i <= 27; i++) {
    const z = height + Math.min(4, Math.min(i - 5, 27 - i));
    const next = height + Math.min(4, Math.min(i + 1 - 5, 27 - i - 1));
    poly(
      [a(i, z), p(i, 5, z), p(i + 1, 5, next), a(i + 1, next)],
      shade.dark,
      shade.edge,
    );
  }
  for (let i = 0; i <= 32; i++) {
    const inner = height + Math.min(4, Math.max(0, Math.min(i - 5, 27 - i)));
    line(a(i, inner), a(i, 20), deep);
    line(a(i, inner + 1), a(i, 19), sun.stone);
    if (i >= 5 && i <= 27) dot(a(i, inner), deep);
    if (i >= 6 && i <= 26) dot(a(i, inner + 1), sun.light);
  }
  for (const [x, y, dx] of [
    [4, 14, -1],
    [7, 15, -1],
    [11, 17, 0],
    [16, 17, 0],
    [21, 17, 0],
    [25, 15, 1],
    [28, 14, 1],
  ])
    line(a(x, y), a(x + dx, 19), sun.edge);
  strip(b, (u, z) => p(0, u, z), 0, 5, height, 20, shade.stone, deep);
  const cap = 21;
  strip(b, a, -1, 33, cap - 3, cap, sun.stone, ink);
  poly([a(-1, cap), a(33, cap), p(33, 5, cap), p(-1, 5, cap)], sun.light, ink);
  line(a(0, cap), a(32, cap), sun.light);
  for (const i of [6, 14, 23, 30]) line(p(i, 1, cap), p(i, 4, cap), sun.dark);
  animatedDetail(b, (brush, frame) => {
    // The top seam stays pinned under the coping. Only the free corners
    // and the small point at the hem follow the flag above the roof.
    const tip = (u: number, z: number, lag: number): Point => {
      const [x, y] = a(u, cap - z);
      return [x + bend(frame, lag, z === 6), y];
    };
    brush.poly(
      [
        a(12, cap - 1),
        a(20, cap - 1),
        tip(20, 6, 2),
        tip(16, 9, 3),
        tip(12, 6, 3),
      ],
      colour,
      ink,
    );
    brush.line(a(16, cap - 2), a(16, cap - 6), cream);
    brush.line(a(14, cap - 4), a(18, cap - 4), cream);
  });
}

// A low straw roof over a plank wall and an open, shaded stall. The
// lower rail and both load-bearing posts end on the same stone pad.
export function hogHouse(b: Brush, at: typeof corner) {
  const p = at(-73, 1, true);
  const a: Face = (u, z) => p(u, 0, z),
    s: Face = (v, z) => p(0, v, z);
  const { poly, line, dot } = b;
  const w = 13,
    d = 9,
    h = 11;
  strip(b, s, 0, d, 0, h, plank, deep);
  for (let i = 1; i < d; i += 3) {
    line(s(i, 1), s(i, h - 1), rim);
    line(s(i + 1, 1), s(i + 1, h - 1), walnut);
  }
  strip(b, s, 0, d, 1, 2, walnut, ink);
  line(s(1, 2), s(d - 1, h - 1), gold);
  strip(b, a, 0, w, 0, h, "#492230", ink);
  for (let i = 2; i < w - 1; i += 2) {
    line(a(i, 0), a(i, 2 + (i % 3)), rim);
    line(a(i + 1, 0), a(i + 1, 1 + (i % 2)), gold);
    dot(a(i, 1), cream);
  }
  for (const u of [0, w - 2]) {
    strip(b, a, u, u + 2, 0, h, walnut, ink);
    line(a(u + 1, 1), a(u + 1, h - 1), rim);
  }
  strip(b, a, 0, w, h - 1, h + 1, plank, deep);
  const top = (u: number, v: number, z = 0) =>
    p(u, v, h + Math.floor(u * 0.48) + z);
  poly([a(0, h), a(w, h), top(w, 0)], "#b3582d", deep);
  for (let i = 4; i < w; i += 3) line(a(i, h + 1), top(i, 0), rim);
  // A single lean-to, bound straw with its lower eave over the closed wall.
  for (let v = -1; v < d + 2; v += 2) {
    const i = Math.round((v + 1) / 2);
    const j = Math.min(d + 2, v + 2);
    poly(
      [top(-1, v), top(-1, j), top(w + 1, j), top(w + 1, v)],
      i % 3 === 0 ? "#db7827" : "#f2a932",
      walnut,
    );
    line(top(1, v + 1), top(w, v + 1), i % 3 ? "#ffcf68" : gold);
    line(top(7, v), top(8, v), walnut);
    line(top(w - 2, v), top(w - 1, v), cream);
    line(top(-2, v), top(-2, j), deep);
  }
  for (const i of [0, 1, 2])
    line(top(-2, -1, i - 1), top(w + 1, -1, i - 1), [ink, rim, deep][i]);
  line(top(w + 1, -1), top(w + 1, d + 2), ink);
  line(top(w, -1), top(w, d + 2), gold);
}

// A planted bed with a low cut-stone kerb, set back from the oak gates.
export function flowerGarden(b: Brush, at: typeof corner, frame = 0) {
  const p = at(-51, 9);
  const { poly, line, dot } = b;
  const w = 16,
    d = 8;
  const bed = (z: number) => [p(0, 0, z), p(w, 0, z), p(w, d, z), p(0, d, z)];
  poly(bed(1), walnut, ink);
  poly(bed(3), "#71402e", sun.edge);
  for (const [f, k] of [
    [(u: number, z: number) => p(u, 0, z), sun],
    [(u: number, z: number) => p(0, u, z), shade],
  ] as const) {
    const n = k === sun ? w : d;
    strip(b, f, 0, n, 0, 3, k.stone, k.edge);
    line(f(0, 3), f(n, 3), k.light);
    for (let i = 3; i < n; i += 4) line(f(i, 0), f(i, 2), k.edge);
  }
  for (const [u, v, z, i] of [
    [14, 6, 4, 1],
    [10, 6, 6, 2],
    [14, 3, 5, 0],
    [14, 1, 3, 2],
    [11, 2, 4, 1],
    [7, 6, 6, 0],
    [3, 6, 5, 1],
    [8, 3, 5, 2],
    [5, 4, 4, 0],
    [1, 6, 4, 2],
    [8, 1, 3, 0],
    [4, 1, 3, 2],
    [2, 3, 4, 1],
    [1, 1, 3, 0],
  ]) {
    const base = p(u, v, 3),
      [x, y] = p(u, v, 3 + z);
    const head = x + bend(frame, Math.floor((16 - u) / 4), z < 5);
    line(base, [head, y], "#204b32");
    for (const dir of [-1, 1]) {
      line([x, y + z - 1], [x + 2 * dir, y + z - 2], "#266538");
      dot([x + dir, y + z - 2], dir < 0 ? "#98c733" : "#57ac42");
    }
    const col = ["#ed4532", "#ffaf1b", "#fff2b0"][i];
    dot([head - 1, y], ["#a12b33", "#cb5322", "#ce8b48"][i], 3, 2);
    dot([head - 1, y], col, 3);
    dot([head, y - 1], i === 0 ? "#ff976b" : cream);
    dot([head, y + 1], gold);
  }
}

// Low flowers planted parallel to the front wall, below the guest house.
export function roseBorder(b: Brush, at: typeof corner, frame = 0) {
  const { x, y, w, d } = EAST_BED;
  const p = at(x, y);
  const { poly, line, dot } = b;
  poly([p(0, 0, 2), p(w, 0, 2), p(w, d, 2), p(0, d, 2)], "#54662b", deep);
  strip(b, (u, z) => p(u, 0, z), 0, w, 0, 2, sun.stone, sun.edge);
  strip(b, (v, z) => p(0, v, z), 0, d, 0, 2, shade.stone, shade.edge);
  line(p(0, 0, 2), p(w, 0, 2), sun.light);
  line(p(0, 0, 2), p(0, d, 2), shade.light);
  for (let i = 3; i < d; i += 4) dot(p(0, i, 1), shade.edge);
  const colors = ["#f33841", "#fff3cc", "#ffa42c"];
  for (let i = d - 1; i >= 1; i--) {
    const u = i > d - 6 ? 2 : i % 3 === 0 ? 2 : 3;
    const h = i > d - 6 ? 3 : 4;
    line(p(u, i, 2), p(u, i, h), "#28583b");
    dot(p(u - 1, i, 3), i % 2 ? "#7eb133" : "#4e9230");
    if (i % 2 !== 0) {
      const [root, z] = p(u, i, h);
      const a = root + bend(frame, 3 + Math.floor(i / 4), h < 4);
      const k = (i >> 1) % 3;
      dot([a - 1, z], ["#a51e39", "#c76b2e", "#b44625"][k], 3, 2);
      dot([a - 1, z], colors[k], 3);
      dot([a, z - 1], k === 0 ? "#ffa09d" : "#fff7b2");
      dot([a, z], k === 1 ? gold : cream);
    }
  }
}

export function paintPrecinct(
  b: Brush,
  at: typeof corner,
  capital: boolean,
  level: number,
  colour: string,
) {
  const { main, wing } = stoneLots(capital, level);
  if (capital ? level >= 20 : level > LAST_BARN)
    hall(b, at, wing, level, capital ? "lodge" : "cottage");
  if (capital) {
    const mast = keep(b, at, main, colour, level);
    animatedDetail(b, (brush, f) => flowerGarden(brush, at, f));
    fountain(b);
    if (level === STONE_END)
      animatedDetail(b, (brush, f) => roseBorder(brush, at, f));
    gateway(b, at, colour);
    return mast;
  }
  hall(b, at, main, level, "home");
  hogHouse(b, at);
  if (level >= GARDEN_START)
    animatedDetail(b, (brush, f) => potager(brush, at, level, f));
  return undefined;
}
