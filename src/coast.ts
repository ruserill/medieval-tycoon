import { sample } from "./frontier.ts";
import { tileIndex, WORLD_CELLS as N, WORLD_RADIUS as R, WORLD_SIZE as W } from "./regions.ts";
import { bogAtSea } from "./biome-zones.ts";
import { coastPlan, COAST_SALT, type Path } from "./coast-plan.ts";

// The spline fields extend past the map so the distortion and its four
// interpolation samples never run off the edge.
const RELIEF = 0.92;
const PAD = 32;
const STRIDE = W + 2 * PAD;
const origin = R + PAD;
const id = (x: number, y: number) => (y + R) * W + (x + R);
const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(x, hi));
const smooth = (t: number) => t * t * (3 - 2 * t);
const mix = (x: number, y: number, t: number) => x + (y - x) * t;

function valueNoise(x: number, y: number, step: number, salt: number) {
  const xx = x / step + 71.315,
    yy = y / step - 46.112;
  const u = Math.floor(xx),
    v = Math.floor(yy);
  const a = smooth(xx - u),
    b = smooth(yy - v);
  return (
    mix(
      mix(sample(u, v, salt), sample(u + 1, v, salt), a),
      mix(sample(u, v + 1, salt), sample(u + 1, v + 1, salt), a),
      b,
    ) /
      2147483648 -
    1
  );
}

// The warp uses nine noise layers at every cell. Each pair of lattice
// rows and each x weight can be reused across several adjacent cells.
function noiseRows(step: number, salt: number) {
  const columns = new Int16Array(W),
    t = new Float64Array(W);
  for (let i = 0; i < W; i++) {
    const x = (i - R) / step + 71.315;
    columns[i] = Math.floor(x);
    t[i] = smooth(x - columns[i]);
  }
  function fill(row: Float64Array, v: number) {
    for (let i = 0; i < W; i++) {
      const u = columns[i];
      row[i] = mix(sample(u, v, salt), sample(u + 1, v, salt), t[i]);
    }
  }
  let top = new Float64Array(W),
    bottom = new Float64Array(W);
  let row = -Infinity;
  const values = new Float64Array(W);
  return (y: number) => {
    const yy = y / step - 46.112;
    const v = Math.floor(yy),
      a = smooth(yy - v);
    if (v !== row) {
      const prev = top;
      top = bottom;
      bottom = prev;
      if (v !== row + 1) fill(top, v);
      fill(bottom, v + 1);
      row = v;
    }
    for (let i = 0; i < W; i++) values[i] = mix(top[i], bottom[i], a) / 2147483648 - 1;
    return values;
  };
}

function read(f: Float32Array, p: number, a: number, b: number) {
  return mix(mix(f[p], f[p + 1], a), mix(f[p + STRIDE], f[p + STRIDE + 1], a), b);
}

// Interpolate the spine and its width with the same Catmull–Rom spline.
function spline(a: number, b: number, c: number, d: number, t: number) {
  return (
    b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (-a + 3 * b - 3 * c + d)))
  );
}
function stroke(grid: Float32Array, path: Path) {
  function segment(x: number, y: number, r: number, x2: number, y2: number, r2: number) {
    const vx = x2 - x,
      vy = y2 - y,
      lengthSquared = vx * vx + vy * vy;
    const maxRadius = Math.max(r, r2);
    const pad = maxRadius + 10;
    const left = Math.max(-origin, Math.floor(Math.min(x, x2) - pad));
    const top = Math.max(-origin, Math.floor(Math.min(y, y2) - pad));
    const right = Math.min(origin, Math.ceil(Math.max(x, x2) + pad));
    const bottom = Math.min(origin, Math.ceil(Math.max(y, y2) + pad));
    for (let j = top; j <= bottom; j++) {
      const row = (j + origin) * STRIDE + origin;
      for (let i = left; i <= right; i++) {
        if (grid[row + i] >= maxRadius) continue;
        const f =
          lengthSquared === 0 ? 0 : clamp(((i - x) * vx + (j - y) * vy) / lengthSquared, 0, 1);
        const dx = i - x - f * vx,
          dy = j - y - f * vy;
        const height = mix(r, r2, f) - Math.sqrt(dx * dx + dy * dy);
        if (height > grid[row + i]) grid[row + i] = height;
      }
    }
  }
  for (let i = 0; i < path.length - 1; i++) {
    const a = path[Math.max(0, i - 1)],
      p = path[i],
      q = path[i + 1],
      b = path[Math.min(path.length - 1, i + 2)];
    const steps = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 8));
    let [x, y, r] = p;
    for (let k = 1; k <= steps; k++) {
      const t = k / steps;
      const xx = spline(a[0], p[0], q[0], b[0], t);
      const yy = spline(a[1], p[1], q[1], b[1], t);
      const rr = Math.max(0.15, spline(a[2], p[2], q[2], b[2], t));
      segment(x, y, r, xx, yy, rr);
      x = xx;
      y = yy;
      r = rr;
    }
  }
}

function field(lines: readonly Path[]) {
  const f = new Float32Array(STRIDE * STRIDE).fill(-14);
  for (const path of lines) stroke(f, path);
  return f;
}

// Static flags share one byte with the three temporary flags used per seed.
const FRESH = 1,
  NARROW = 2,
  EDGE = 4,
  DETAIL = 8,
  POND = 16;
const LOCKED = 32,
  SWAMP = 64,
  FRINGE = 128;
type Features = [harbour: number, landfall: number, scarp: number, shoals: number];

function buildRelief() {
  const design = coastPlan();
  const land = field(design.land),
    bays = field(design.bays),
    islands = field(design.islands);
  const cuts = field(design.cuts),
    lakes = field(design.lakes),
    lanes = field(design.lanes);
  const fixed = new Float32Array(N);
  const flags = new Uint8Array(N);
  const layers = [
    ...[36, 15, 6].map((step, i) => noiseRows(step, COAST_SALT + 4 + i)),
    ...[36, 15, 6].map((step, i) => noiseRows(step, COAST_SALT + 11 + i)),
    ...[13, 5, 2].map((step, i) => noiseRows(step, COAST_SALT + 15 + i)),
  ];
  for (let y = -R; y <= R; y++) {
    const [xa, xb, xc, ya, yb, yc, za, zb, zc] = layers.map((row) => row(y));
    for (let h = 0; h < W; h++) {
      const x = h - R;
      const k = id(x, y);
      const u = x + origin + RELIEF * (11 * xa[h] + 4.4 * xb[h] + 1.9 * xc[h]);
      const v = y + origin + RELIEF * (11 * ya[h] + 4.4 * yb[h] + 1.9 * yc[h]);
      const i = Math.floor(u),
        j = Math.floor(v),
        a = u - i,
        b = v - j;
      const p = j * STRIDE + i;

      const mainland = Math.min(read(land, p, a, b), -read(bays, p, a, b));
      const dry = Math.max(mainland, read(islands, p, a, b));
      const passage = read(lanes, p, a, b),
        basin = read(lakes, p, a, b);
      const detail = RELIEF * (2.5 * za[h] + 1.3 * zb[h] + 0.56 * zc[h]);
      fixed[k] = Math.min(dry, -read(cuts, p, a, b), -passage, -basin) + detail;
      if (basin > -0.25) flags[k] |= FRESH;
      if (Math.abs(fixed[k]) < 4.4) flags[k] |= EDGE;
      if (passage > 1.3) flags[k] |= NARROW;
    }
  }

  // Reuse the land grid for the harbour and reefs. Below -3.5 even the
  // largest tide cannot expose a cell or put it within the coastal fringe.
  const details = new Map<number, Features>();
  const features = [design.harbour, design.landfall, design.scarp, design.shoals];
  features.forEach((lines, layer) => {
    land.fill(-14);
    for (const path of lines) stroke(land, path);
    for (let y = -R; y <= R; y++)
      for (let x = -R; x <= R; x++) {
        const height = land[(y + origin) * STRIDE + x + origin];
        if (height <= -3.5) continue;
        const k = id(x, y);
        let entry = details.get(k);
        if (!entry) {
          entry = [-14, -14, -14, -14];
          details.set(k, entry);
          flags[k] |= DETAIL;
        }
        entry[layer] = height;
      }
  });
  for (const [x, y] of design.pond) flags[id(x, y)] |= POND;
  return { fixed, flags, details };
}

type Reserve = (index: number) => boolean;
type Relief = ReturnType<typeof buildRelief>;
const INLAND = 1,
  SEA = 2,
  LAKE = 3,
  ISLAND = 4,
  COAST = 5,
  SHORE_BOG = 6;

function classify(seed: number, reserve: Reserve, relief: Relief) {
  const { fixed, details } = relief;
  const flags = relief.flags.slice();
  const water = new Uint8Array(N);
  const salt = seed ^ COAST_SALT ^ 0x6a2f21d0;
  for (let y = -R; y <= R; y++)
    for (let x = -R; x <= R; x++) {
      const k = id(x, y),
        distance = Math.abs(x) + Math.abs(y);
      let z = fixed[k];
      if (flags[k] & EDGE)
        z +=
          1.55 * valueNoise(x, y, 7, salt) +
          0.64 * valueNoise(x, y, 2.4, salt + 1) +
          0.14 * (sample(x, y, salt + 2) / 2147483648 - 1);
      // Transition to the teaching valley. Only its southern harbour is open.
      if (distance <= 32) {
        const t = smooth(clamp((32 - distance) / 13, 0, 1));
        const mouth = 15.8 - y + 0.043 * x * x + 0.33 * valueNoise(x, y, 3, salt + 3);
        z = mix(z, clamp(mouth, -8, 8), t);
      }
      let local = -14,
        dock = -14;
      if (flags[k] & DETAIL) {
        const [harbour, landfall, scarp, shoals] = details.get(k)!;
        local = harbour;
        dock = landfall;
        const bend =
          local > -3 || dock > -3 || scarp > -3
            ? 0.56 * valueNoise(x, y, 3, salt + 8) +
              0.39 * valueNoise(x, y, 2, COAST_SALT + 19)
            : 0;
        z = Math.max(Math.min(z, -local + bend), dock + bend);
        if (scarp > -3) {
          const slope = 0.36 + 0.64 * clamp((y - 21) / 5, 0, 1);
          z = Math.max(z, scarp + slope * bend);
        }
        if (shoals > -3.5) {
          const tide =
            1.62 * valueNoise(x, y, 10, salt + 81) +
            0.62 * valueNoise(x, y, 3, salt + 82) +
            0.45 * valueNoise(x, y, 2, COAST_SALT + 83);
          z = Math.max(z, shoals + tide);
        }
      }

      // The original fringe test runs on a Float32 elevation. Keep the
      // rounding at this boundary, but use the full height for water.
      if (Math.abs(Math.fround(z)) <= 0.26 && sample(k, 0, COAST_SALT + 71) % 4 === 0)
        flags[k] |= FRINGE;
      let wet = z < 0;
      if (flags[k] & NARROW && dock < -1) {
        wet = true;
        flags[k] |= LOCKED;
      }
      if (distance <= 15 || (y === 15 && Math.abs(x) <= 2)) {
        wet = false;
        flags[k] |= LOCKED;
      }
      if (x === 0 && y >= 16 && y <= 18) {
        wet = y === 18 || sample(x, y, seed ^ 30) % 10000 < (y === 16 ? 5000 : 9000);
        flags[k] |= LOCKED;
      }
      if (flags[k] & POND || (local > 1 && dock < -1)) {
        wet = true;
        flags[k] |= LOCKED;
      }
      const idx = tileIndex(x, y);
      if (reserve(idx)) {
        wet = false;
        flags[k] |= LOCKED;
      }
      if (wet && bogAtSea(idx, sample(x, y, seed ^ 59) % 10000)) {
        wet = false;
        flags[k] |= LOCKED | SWAMP;
      }
      water[k] = Number(wet);
    }
  smoothWater(water, flags);
  const output = label(water, flags);
  // A sea swamp breaks water connectivity and does not create a beach.
  // The biome layer uses its own roll to pick the kind of swamp.
  for (let k = 0; k < N; k++) {
    if (flags[k] & SWAMP) {
      output[k] = SHORE_BOG;
      continue;
    }
    if (!(flags[k] & FRINGE) || output[k] !== INLAND || flags[k] & LOCKED) continue;
    if (
      (k % W && output[k - 1] === SEA) ||
      (k % W !== W - 1 && output[k + 1] === SEA) ||
      output[k - W] === SEA ||
      output[k + W] === SEA
    )
      output[k] = COAST;
  }
  return output;
}

function smoothWater(water: Uint8Array, flags: Uint8Array) {
  // Suppress isolated pinholes and unsupported points. Narrow connected
  // headlands and inner channels are retained at their original widths.
  const source = water.slice();
  for (let k = W; k < N - W; k++) {
    if (flags[k] & LOCKED || !(k % W) || k % W === W - 1) continue;
    const n = source[k - W] + source[k + W] + source[k - 1] + source[k + 1];
    if (n === 4 && !source[k]) water[k] = 1;
    if (n === 0 && source[k]) water[k] = 0;
  }
}

// Flood each connected component once. A provisional nonzero label
// doubles as the visited mark while the component grows.
function label(water: Uint8Array, flags: Uint8Array) {
  const output = new Uint8Array(N),
    queue = new Int32Array(N);
  for (let first = 0; first < N; first++) {
    if (output[first]) continue;
    const wet = water[first];
    let border = false,
      home = false,
      retain = false,
      tail = 0;
    const enqueue = (k: number) => {
      if (!output[k] && water[k] === wet) {
        queue[tail++] = k;
        output[k] = INLAND;
      }
    };
    enqueue(first);
    for (let head = 0; head < tail; head++) {
      const k = queue[head],
        col = k % W;
      if (col === 0 || col === W - 1 || k < W || k >= N - W) border = true;
      if (k === id(0, 0)) home = true;
      if (flags[k] & (FRESH | LOCKED)) retain = true;
      if (col > 0) enqueue(k - 1);
      if (col < W - 1) enqueue(k + 1);
      if (k >= W) enqueue(k - W);
      if (k < N - W) enqueue(k + W);
    }
    // Keep small springs and protected channels. Discard stray puddles.
    let code = INLAND;
    if (wet) {
      if (border) code = SEA;
      else if (tail >= 5 || retain) code = LAKE;
    } else if (!home && !border) code = ISLAND;
    if (code !== INLAND) for (let i = 0; i < tail; i++) output[queue[i]] = code;
  }
  return output;
}

// Older geographies never build the plan. A new seed reuses only the
// permanent relief and replaces the single cached classification.
let stable: Relief | undefined;
let seedInUse: number | undefined, biome: Uint8Array;
export function coast(seed: number, x: number, y: number, reserve: Reserve) {
  if (seed !== seedInUse) {
    stable ??= buildRelief();
    biome = classify(seed, reserve, stable);
    seedInUse = seed;
  }
  const code = biome[id(clamp(x, -R, R), clamp(y, -R, R))];
  if (code === SEA || code === SHORE_BOG) return "sea";
  if (code === LAKE) return "lake";
  if (code === COAST) return "coast";
  if (code === ISLAND) return "island";
  return "meadow";
}
