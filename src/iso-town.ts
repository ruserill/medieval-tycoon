import {
  keepsTimberPlan,
  cottageChimney,
  farmDoor,
  PIG_HOUSE,
  LAST_BARN,
  LAST_HAY,
  hogHouse,
  isStoneTown,
  paintPrecinct,
  stoneFoundation,
  roof as tileBarn,
  steps as stoneSteps,
  hallChimney,
  facedWall,
  lodgeEntry,
  stoneLots,
  hallPortal,
  raisedHall,
  gateway,
  flowerGarden,
  animatedDetail,
  fountain,
  FOUNTAIN_START,
} from "./stone-town";
// Dimetric 96 × 48. All points below are measured from the centre of
// the four occupied diamonds, at (102,142) on a 204 × 194 logical frame.
type Point = [number, number];
type Brush = ReturnType<typeof pixelBrush>;

// Light from upper left. One ink for silhouettes, then material ramps.
// The shadow tones are opaque to keep the sprite edges halo-free.
const ink = "#38212c",
  bark = "#5d3229",
  darkWood = "#89402b",
  wood = "#a8552b",
  board = "#da8544",
  honey = "#fab661",
  pale = "#ffe080",
  sun = "#fff6c1",
  straw = "#ffcf4c",
  ochre = "#ec9030",
  rust = "#be5727",
  cream = "#fff0cd",
  soil = "#ab693c",
  dirt = "#d6974e",
  sand = "#edbf72",
  grassShadow = "#64803b",
  leafDark = "#174c35",
  leaf = "#337e39",
  spring = "#72ac33",
  lime = "#b2d53e",
  bud = "#e2ed7d",
  berry = "#b33950",
  red = "#ee5344",
  pink = "#ffab89",
  teal = "#296a70",
  jade = "#51b895",
  sky = "#88e5d6";

export function pixelBrush(
  c: CanvasRenderingContext2D,
  grounded = false,
  details?: TownJoints["details"],
) {
  function dot([x, y]: Point, colour: string, w = 1, h = 1) {
    c.fillStyle = colour;
    c.fillRect(x, y, w, h);
  }
  function line(a: Point, b: Point, colour: string) {
    // Always rasterize a segment in the same direction. Using floor keeps
    // adjacent pairs on the same scanline along both 2:1 ground axes.
    if (a[0] > b[0]) [a, b] = [b, a];
    const dx = b[0] - a[0],
      dy = b[1] - a[1];
    if (!dx || !dy) {
      dot([a[0], Math.min(a[1], b[1])], colour, dx + 1, Math.abs(dy) + 1);
      return;
    }
    const length = Math.max(dx, Math.abs(dy));
    const sign = Math.sign(dy);
    c.fillStyle = colour;
    for (let i = 0; i <= length; i++) {
      c.fillRect(
        a[0] + Math.floor((i * dx) / length),
        a[1] + sign * Math.floor((i * Math.abs(dy)) / length),
        1,
        1,
      );
    }
  }
  function poly(points: Point[], colour: string, stroke = ink) {
    const ys = points.map((p) => p[1]);
    const bottom = Math.max(...ys);
    for (let y = Math.min(...ys); y < bottom; y++) {
      const edges: number[] = [];
      for (let i = 0; i < points.length; i++) {
        const [ax, ay] = points[i],
          [bx, by] = points[(i + 1) % points.length];
        if (ay > y !== by > y)
          edges.push(ax + ((bx - ax) * (y - ay)) / (by - ay));
      }
      edges.sort((a, b) => a - b);
      for (let i = 0; i < edges.length; i += 2) {
        const x = Math.ceil(edges[i]);
        dot([x, y], colour, Math.floor(edges[i + 1]) - x + 1);
      }
    }
    for (let i = 0; i < points.length; i++)
      line(points[i], points[(i + 1) % points.length], stroke);
  }
  function oval([x, y]: Point, rx: number, ry: number, colour: string) {
    for (let i = -ry; i <= ry; i++) {
      const r = Math.round(rx * Math.sqrt(1 - (i * i) / (ry + 0.35) ** 2));
      dot([x - r, y + i], colour, 2 * r + 1);
    }
  }
  return { dot, line, poly, oval, grounded, details };
}

// A corner touches the ground at x,y. u runs back along the gable wall,
// v along the roof ridge. Flip the plan (never the light) for a facing door.
export function corner(x: number, y: number, flip = false) {
  return (u: number, v: number, z = 0): Point => [
    x + (flip ? -1 : 1) * (v - u),
    y - Math.floor((u + v) / 2) - z,
  ];
}
type Plan = ReturnType<typeof corner>;

function block(
  b: Brush,
  p: Plan,
  w: number,
  d: number,
  h: number,
  top = honey,
  left = board,
  right = darkWood,
  flip = false,
) {
  const { poly, line } = b;
  poly([p(0, 0), p(w, 0), p(w, 0, h), p(0, 0, h)], flip ? right : left);
  poly([p(0, 0), p(0, d), p(0, d, h), p(0, 0, h)], flip ? left : right);
  poly([p(0, 0, h), p(w, 0, h), p(w, d, h), p(0, d, h)], top);
  line(p(1, 1, h), p(w - 1, 1, h), pale);
}

// Thatch on the inhabited plots is cut in overlapping courses, with the
// tufts staggered along the ridge. Avoid the bright straight bands of the
// original style and vary both the edge and length of adjacent bundles.
export function reedBundles(
  b: Brush,
  p: Plan,
  w: number,
  d: number,
  peak: number,
  flip: boolean,
) {
  const { poly, line } = b;
  const mid = w / 2,
    run = mid + 3;
  for (const s of [1, -1]) {
    const lit = (s === 1) !== flip;
    const strand = (i: number, v: number, z = 0) =>
      p(mid + s * i, v, peak - Math.floor(i * 1.5) + z);
    const tones = lit
      ? ["#a9542c", "#d57c36", "#e9a549", "#f5ba5f", "#ffcf7e"]
      : ["#8b422c", "#ae542d", "#d17b32", "#e29238", "#f2aa48"];
    poly(
      [strand(0, -3), strand(0, d + 3), strand(run, d + 3), strand(run, -3)],
      tones[1],
    );
    for (let i = run - 1; i > 0; i -= 6) {
      const high = Math.max(0, i - 6);
      for (let v = -3; v < d + 3; ) {
        const seed = (v * 13 + i * 7 + 112) % 17;
        const span = Math.min(d + 3 - v, 3 + (seed % 3));
        const hem = i - (seed % 2);
        const shade = tones[seed % 4 === 0 ? 2 : 3];
        poly(
          [
            strand(high, v),
            strand(high, v + span),
            strand(hem, v + span),
            strand(hem + 1, v + 1),
            strand(hem, v),
          ],
          shade,
          shade,
        );
        line(strand(hem, v), strand(hem + 1, v + 1), tones[1]);
        line(strand(hem + 1, v + 1), strand(hem, v + span), tones[0]);
        if (hem > high + 2) {
          line(strand(high + 1, v + 1), strand(hem - 1, v + 1), tones[4]);
          line(strand(high + 2, v + 2), strand(hem, v + 2), tones[2]);
          line(strand(hem - 1, v), strand(hem, v), tones[1]);
        }
        v += span;
      }
    }
    // Cap the exposed ends of the last course along the rear verge.
    for (let i = 0; i < run; i++) {
      line(strand(i, d + 3), strand(i + 1, d + 3), tones[1]);
      line(strand(i, d + 3, 1), strand(i + 1, d + 3, 1), tones[0]);
    }
    line(strand(0, -3), strand(run, -3), tones[1]);
    line(strand(0, -3, 1), strand(run, -3, 1), tones[3]);
    line(strand(0, -3, 2), strand(run, -3, 2), ink);
    for (let v = -2; v < d + 1; v += 4) {
      line(strand(run - 1, v), strand(run, v), tones[1]);
      line(strand(run, v, -1), strand(run, v + 1, -1), ink);
    }
  }
  for (let z = -1; z <= 1; z++)
    line(
      p(mid, -4, peak + z),
      p(mid, d + 4, peak + z),
      [bark, board, ink][z + 1],
    );
  for (let v = -2; v < d + 4; v += 6)
    line(p(mid - 1, v, peak - 2), p(mid + 1, v, peak + 1), darkWood);
}

function thatch(
  b: Brush,
  p: Plan,
  w: number,
  d: number,
  h: number,
  rise: number,
  flip = false,
) {
  const { line, poly } = b;
  const mid = w / 2,
    peak = h + rise;
  if (b.grounded) return reedBundles(b, p, w, d, peak, flip);
  // Bound reed bundles roll over the eaves. All horizontal rows and the
  // ridge use the depth axis, including the small stepped overhangs.
  for (const side of [1, -1]) {
    const lit = side === (flip ? -1 : 1);
    const at = (i: number, v: number, offset = 0) =>
      p(mid + side * i, v, peak - Math.floor(i * 1.5) + offset);
    const run = mid + 3;
    poly(
      [at(0, -3), at(0, d + 3), at(run, d + 3), at(run, -3)],
      lit ? straw : ochre,
    );
    for (let i = 1; i < run; i++) {
      const band = (run - i) % 6;
      line(
        at(i, -2),
        at(i, d + 2),
        band === 0
          ? lit
            ? ochre
            : rust
          : band >= 4
            ? lit
              ? pale
              : straw
            : lit
              ? straw
              : ochre,
      );
      for (let v = -1; v < d + 2; v += 3) {
        if ((((v * 5 + i) % 9) + 9) % 9 === 0)
          line(at(i, v), at(i + 1, v), lit ? sun : straw);
        else if ((v + i) % 9 === 1)
          line(at(i, v), at(i + 1, v), lit ? ochre : rust);
      }
    }
    for (let i = run - 6; i > 0; i -= 6) {
      for (let v = 0; v <= d; v += 5) {
        const extent = 1 + ((v + run - i) % 3);
        line(at(i - 1, v), at(i, v), lit ? ochre : rust);
        line(at(i + 1, v + 2), at(i + extent, v + 2), lit ? sun : straw);
        line(at(i, v), at(i, v + 2), lit ? honey : rust);
      }
    }
    line(at(run - 1, -3), at(run - 1, d + 3), lit ? honey : rust);
    line(at(run - 1, -3, -1), at(run - 1, d + 3, -1), lit ? ochre : darkWood);
    line(at(run, -3), at(run, d + 3), ink);
    for (let v = -2; v < d + 1; v += 4)
      line(at(run - 2, v), at(run - 1, v), bark);
    line(at(0, -3, -1), at(run, -3, -1), ink);
    line(at(0, -3), at(run, -3), lit ? ochre : rust);
    line(at(0, -3, 1), at(run, -3, 1), lit ? pale : straw);
    line(at(0, -3, 2), at(run, -3, 2), ink);
  }
  // Sunlit ridge cap and the binding ties.
  for (let i = -1; i <= 1; i++)
    line(p(mid, -4, peak + i), p(mid, d + 4, peak + i), i === 0 ? straw : ink);
  for (let v = -2; v < d + 4; v += 6)
    line(p(mid - 1, v, peak - 2), p(mid + 1, v, peak + 1), darkWood);
}

// Both floor plans meet the same gate, but each has its own frontage,
// roof line, door axis and working yard. The shed uses the lit side wall.
export function farmstead(capital: boolean, level: number) {
  const house = capital
    ? { x: -24, y: -3, w: 30, d: 32 }
    : { x: -10, y: -2, w: level >= 10 ? 23 : 20, d: level >= 8 ? 32 : 25 };
  const wing =
    !capital && level === LAST_BARN ? stoneLots(false, level).wing : undefined;
  const barn = wing
    ? { x: wing.x, y: wing.y, w: wing.left, d: wing.right }
    : { x: 47, y: -10, w: level >= 9 ? 20 : 16, d: 14 };
  const hay = {
    x: capital ? 37 : level >= 18 ? 27 : 33,
    y: capital ? 17 : level >= 18 ? 21 : 18,
    w: capital || level >= 18 ? 10 : 12,
    d: !capital && level >= 18 ? 10 : 16,
  };
  return { house, barn, hay };
}

type Plot = ReturnType<typeof farmstead>["house"];

// The thatch of a peasant hut has four gently convex hips, a very short
// ridge and rough straw ends hanging down over the timber lintel.
function hipRoof(b: Brush, p: Plan, w: number, d: number, h: number) {
  const { poly, line, dot } = b;
  const left = p(-3, d + 3, h - 2),
    front = p(-3, -3, h - 2),
    right = p(w + 3, -3, h - 2),
    back = p(w + 3, d + 3, h - 2);
  const mid = Math.floor(d / 2);
  const near = p(4, mid, h + 13),
    far = p(w - 4, mid, h + 13);
  poly([left, back, far, near], "#b96c2d");
  poly([back, right, far], "#9c4a28");
  function face(
    a: Point,
    e: Point,
    topA: Point,
    topB: Point,
    len: number,
    lit: boolean,
  ) {
    const ramp = lit
      ? ["#83402b", "#bf672e", "#df8a34", "#f5b445", "#ffcf69", "#ffe995"]
      : ["#64302a", "#934626", "#ba622b", "#d48032", "#ec9a37", "#fac453"];
    const at = (i: number, j: number): Point => {
      const t = i / len,
        v = j / 16;
      const along = (axis: 0 | 1) =>
        (1 - v) * (a[axis] * (1 - t) + e[axis] * t) +
        v * (topA[axis] * (1 - t) + topB[axis] * t);
      return [Math.round(along(0)), Math.round(along(1) - 8 * v * (1 - v))];
    };
    poly([a, e, topB, topA], ramp[2]);
    for (let i = 0; i < len; i += 2) {
      const seed = (i * 17 + len * 47) % 13;
      const low = seed % 2 === 0 ? -1 : 0;
      const next = Math.min(len, i + 2);
      const core = seed % 3 === 0 ? ramp[3] : ramp[4];
      const fringe = at(i, low);
      const edge = at(next, low);
      poly([fringe, edge, at(next, 6), at(i, 6)], ramp[2], ramp[2]);
      line(fringe, edge, ink);
      line(at(i, 1), at(next, 1), ramp[0]);
      line(at(i + 1, 1), at(i + 1, 4 + (seed % 3)), ramp[3]);
      line(at(i, 3), at(i, 6), ramp[1]);
      const tip = 3 + (seed % 3);
      poly([at(i, tip), at(next, tip), at(next, 12), at(i, 12)], core, core);
      line(at(i, tip), at(next, tip), ramp[2]);
      line(at(i, tip + 1), at(i, 8 + (seed % 4)), seed % 3 ? ramp[3] : ramp[5]);
      const seam = 9 + (seed % 2);
      poly(
        [at(i, seam), at(next, seam), at(next, 16), at(i, 16)],
        ramp[4],
        ramp[3],
      );
      line(at(i, seam + 1), at(i, 14), seed % 2 ? ramp[4] : ramp[5]);
      if (seed % 3 === 0) dot(at(i, 1), ramp[4], 1, 2);
    }
    for (const i of [0, len]) {
      for (let j = 0; j < 16; j++)
        line(at(i, j), at(i, j + 1), i === len && lit ? wood : ink);
    }
  }
  face(front, right, near, far, w + 6, false);
  face(left, front, near, near, d + 6, true);
  for (let j = -1; j < 3; j++)
    line(
      p(3, mid, h + 13 + j),
      p(w - 3, mid, h + 13 + j),
      [wood, ochre, pale, bark][j + 1],
    );
  for (let i = 5; i < w - 3; i += 4)
    line(p(i, mid - 1, h + 11), p(i, mid + 1, h + 15), wood);
}

// An earthen cottage with lime-coloured daub, a deeply shadowed doorway on
// the long eave side and a low splayed wooden step leading into the garden.
function croft(b: Brush, { x, y, w, d }: Plot, level: number) {
  const { poly, line, dot } = b;
  const p = corner(x, y, true),
    h = level >= 10 ? 22 : 20;
  const left = (i: number, z: number) => p(0, i, z),
    right = (i: number, z: number) => p(i, 0, z);
  for (const [span, lit] of [
    [d, true],
    [w, false],
  ] as const) {
    const a = lit ? left : right;
    poly(
      [a(0, 0), a(span, 0), a(span, h), a(0, h)],
      lit ? "#ffe9b7" : "#e7aa65",
    );
    for (const z of [1, 2, h - 4, h - 3, h - 2])
      line(
        a(0, z),
        a(span, z),
        z === 1 ? bark : z === 2 ? board : lit ? wood : darkWood,
      );
    for (const i of [0, span - 2]) {
      line(a(i, 0), a(i, h), bark);
      line(a(i + 1, 1), a(i + 1, h), lit ? board : wood);
      line(a(i + 2, 1), a(i + 2, h), bark);
    }
    line(a(span - 2, 9), a(span - 7, h - 4), darkWood);
    line(a(2, 10), a(6, h - 4), darkWood);
  }
  const stone = isStoneTown(level);
  if (stone && level >= 15) {
    facedWall(b, p, w, d, h - 3);
    for (const f of [left, right]) {
      line(f(1, 2), f(1, h - 4), "#8c6b59");
      for (const z of [6, 10, 14, 18]) {
        line(f(1, z), f(3, z), "#674447");
        line(f(1, z - 1), f(3, z - 1), "#fff0c3");
      }
    }
  }
  if (stone) stoneFoundation(b, p, w, d);
  const gate = 7;
  const entry: Plan = (u, v, z) => p(v, u, z);
  if (stone && level >= 14) farmDoor(b, entry, gate);
  else {
    // A rounded panelled plank door with no metal fittings.
    poly(
      [
        left(3, 1),
        left(11, 1),
        left(11, 12),
        left(9, 15),
        left(5, 15),
        left(3, 12),
      ],
      wood,
    );
    for (const i of [5, 7, 9]) line(left(i, 2), left(i, 13), darkWood);
    for (const z of [3, 11]) line(left(4, z), left(10, z), bark);
    dot(left(5, 7), pale, 2, 2);
  }
  const pane = (u: number, z: number) => right(Math.floor(w / 2) + u, z);
  poly([pane(-4, 6), pane(-4, 13), pane(4, 13), pane(4, 6)], ink);
  for (const s of [-1, 1]) {
    line(pane(s * 2, 7), pane(s * 2, 12), rust);
    line(pane(s, 7), pane(s, 11), honey);
    if (level >= 2) {
      poly(
        [pane(s * 4, 5), pane(s * 7, 5), pane(s * 7, 13), pane(s * 4, 13)],
        teal,
        bark,
      );
      line(pane(s * 5, 7), pane(s * 6, 7), jade);
      line(pane(s * 5, 11), pane(s * 6, 11), jade);
    }
  }
  line(pane(-5, 5), pane(5, 5), bark);
  if (level >= 2)
    for (let i = -4; i <= 4; i += 2) {
      dot(pane(i, 5), leaf, 3, 2);
      dot(pane(i, 6), i % 4 ? red : sun, 2, 2);
    }
  if (level < 8) {
    const small = (i: number, z: number) => left(18 + i, z);
    poly([small(-3, 6), small(-3, 13), small(3, 13), small(3, 6)], bark);
    for (const i of [-2, 1]) {
      line(small(i, 7), small(i, 12), board);
      line(small(i + 1, 7), small(i + 1, 11), honey);
    }
    line(small(-4, 5), small(4, 5), wood);
  }
  if (stone) stoneSteps(b, entry, gate, 6);
  else {
    const stairs = level >= 3 ? 3 : 1;
    if (level >= 3) {
      poly([p(0, 1, 1), p(0, 13, 1), p(-6, 13, 1), p(-6, 1, 1)], wood, bark);
    }
    for (let i = 0; i < stairs; i++) {
      const u = -2 * i,
        z = stairs - i,
        r = 4 + i;
      poly(
        [
          p(u, gate - r, z),
          p(u, gate + r, z),
          p(u - 2, gate + r, z),
          p(u - 2, gate - r, z),
        ],
        board,
        bark,
      );
      line(p(u - 1, gate - r, z), p(u - 1, gate + r, z), honey);
    }
  }
  if (level >= 3 && (!stone || level < 14)) {
    line(p(-4, 11, 4), p(-4, 13, 4), darkWood);
    for (const i of [2, 12]) {
      line(p(-4, i, 3), p(-4, i, 14), bark);
      line(p(-4, i + 1, 3), p(-4, i + 1, 14), board);
    }
    poly([p(0, 1, 16), p(0, 13, 16), p(-6, 13, 14), p(-6, 1, 14)], board);
    for (const i of [3, 6, 9, 12]) line(p(0, i, 16), p(-5, i, 14), wood);
    line(p(-6, 1, 15), p(-6, 13, 15), honey);
  }
  if (level >= 8) woodshed(b, p, stone);
  hipRoof(b, p, w, d, h);
  if (stone && level >= 13) cottageChimney(b, p, h);
  if (level >= 10) {
    // A projecting, open dormer, framed by a pair of small painted shutters.
    // The short shingled cap leaves the whole dark opening visible.
    const [u, v] = p(11, 5, h);
    const loft = corner(u, v, true);
    block(b, loft, 14, 6, 10, board, wood, honey, true);
    poly([loft(0, 0, 10), loft(7, 0, 18), loft(14, 0, 10)], cream, bark);
    poly(
      [
        loft(4, 0, 2),
        loft(4, 0, 10),
        loft(7, 0, 13),
        loft(10, 0, 10),
        loft(10, 0, 2),
      ],
      ink,
    );
    for (const i of [1, 11]) {
      poly(
        [loft(i, 0, 2), loft(i, 0, 9), loft(i + 2, 0, 9), loft(i + 2, 0, 2)],
        teal,
        bark,
      );
      line(loft(i, 0, 8), loft(i + 1, 0, 8), jade);
    }
    for (const i of [5, 8]) {
      line(loft(i, 0, 3), loft(i, 0, 9), wood);
      line(loft(i + 1, 0, 3), loft(i + 1, 0, 8), honey);
    }
    line(loft(2, -1, 2), loft(12, -1, 2), bark);
    line(loft(3, -1, 3), loft(11, -1, 3), pale);
    for (const dir of [1, -1]) {
      const eave = (i: number, j: number, z = 0) =>
        loft(7 + dir * i, j, 18 - i + z);
      poly(
        [eave(0, -1), eave(0, 8), eave(8, 8), eave(8, -1)],
        dir === 1 ? wood : board,
      );
      for (const j of [1, 4, 7])
        line(eave(1, j), eave(7, j), dir === 1 ? darkWood : honey);
      line(eave(0, -1), eave(8, -1), ink);
      line(eave(0, -1, 1), eave(8, -1, 1), wood);
    }
    line(loft(7, -2, 19), loft(7, 8, 19), bark);
  }
}

// The chief's hall is built of horizontal logs with proud corner joints.
// Its ridge runs perpendicular to the cottage ridge. A deep timber portico
// faces the fire and a carved king post ties the high gable together.
function greatHall(
  b: Brush,
  { x, y, w, d }: Plot,
  level: number,
  colour: string,
  joints?: TownJoints,
) {
  const { poly, line, dot } = b;
  const p = corner(x, y, true),
    mid = w / 2,
    h = level === 18 ? 44 : level >= 10 ? 31 : 26,
    peak = h + 24;
  const end = (u: number, z: number) => p(u, 0, z),
    side = (v: number, z: number) => p(0, v, z);
  for (const lit of [true, false]) {
    const a = lit ? side : end,
      span = lit ? d : w;
    poly([a(0, 0), a(span, 0), a(span, h), a(0, h)], lit ? wood : darkWood);
    for (let z = 1; z < h; z += 4) {
      line(a(0, z), a(span, z), bark);
      line(a(0, z + 2), a(span, z + 2), lit ? board : wood);
      line(a(1, z + 3), a(span - 1, z + 3), lit ? honey : board);
      const k = 4 + ((z * 7) % (span - 10));
      line(a(k, z + 1), a(k + 4, z + 1), lit ? board : wood);
    }
    for (const i of [1, span - 2]) {
      line(a(i, 0), a(i, h), ink);
      line(a(i + 1, 0), a(i + 1, h), lit ? board : wood);
      line(a(i + 2, 1), a(i + 2, h), bark);
    }
    for (let z = 1; z < h; z += 4) {
      const offset = z % 8 === 1 ? 0 : 1;
      const [tx, ty] = a(span + offset, z);
      dot([tx - 1, ty - 2], ink, 3, 4);
      dot([tx - 1, ty - 1], lit ? honey : board, 2, 2);
      dot([tx, ty - 1], wood);
    }
    for (const z of [1, 2, h - 3, h - 2, h - 1])
      line(
        a(0, z),
        a(span, z),
        z === 1 || z === h - 3 ? bark : lit ? board : wood,
      );
  }
  for (let z = 1; z < h; z += 4) {
    const shift = z % 8 === 1 ? -2 : 0;
    dot([x + shift, y - z - 2], ink, 4, 4);
    dot([x + shift + 1, y - z - 1], honey, 2, 2);
    dot([x + shift + 1, y - z], wood);
  }
  if (isStoneTown(level) && level >= 15) facedWall(b, p, w, d, h - 2);
  if (isStoneTown(level)) stoneFoundation(b, p, w, d);
  if (level === 18) raisedHall(b, p, w, d);
  for (const v of level >= 8 && level !== 18 ? [7] : [7, 22]) {
    poly(
      [
        side(v - 3, 7),
        side(v - 3, 18),
        side(v, 21),
        side(v + 3, 18),
        side(v + 3, 7),
      ],
      ink,
    );
    for (const i of [v - 2, v + 1]) {
      line(side(i, 8), side(i, 17), rust);
      line(side(i + 1, 8), side(i + 1, 16), honey);
    }
    line(side(v - 4, 7), side(v + 4, 7), bark);
    for (const i of [v - 5, v + 5]) {
      line(side(i, 3), side(i, Math.min(29, h - 2)), bark);
      line(side(i + 1, 3), side(i + 1, Math.min(29, h - 2)), board);
      line(side(i, 4), side(i, 6), honey);
    }
    if (level >= 2)
      for (const i of [v - 5, v + 4]) {
        line(side(i, 9), side(i, 17), colour);
        line(side(i + 1, 9), side(i + 1, 17), colour);
        line(side(i, 9), side(i + 1, 9), pale);
      }
  }
  // Twin timber doors inside a recessed arch.
  const carved = keepsTimberPlan(true, level) && level >= 14;
  const gate = carved ? 11 : 10;
  if (carved) hallPortal(b, p, gate);
  else {
    poly(
      [end(4, 2), end(4, 18), end(8, 22), end(14, 22), end(18, 18), end(18, 2)],
      bark,
    );
    for (let i = 5; i <= 17; i += 2) {
      line(end(i, 3), end(i, 20 - Math.max(0, Math.abs(i - gate) - 2)), wood);
      line(
        end(i + 1, 3),
        end(i + 1, 19 - Math.max(0, Math.abs(i - gate) - 2)),
        darkWood,
      );
    }
    for (const z of [7, 15]) line(end(5, z), end(17, z), bark);
    line(end(11, 2), end(11, 20), ink);
    for (const i of [8, 13]) dot(end(i, 11), honey, 2, 2);
  }
  poly(
    [end(22, 5), end(22, 22), end(28, 22), end(28, 5), end(25, 2)],
    colour,
    bark,
  );
  line(end(23, 20), end(27, 20), honey);
  line(end(25, 9), end(25, 17), pale);
  line(end(23, 12), end(27, 12), pale);
  // Exposed triangular framing and a small sunburst in the gable.
  poly(
    [end(0, h - 2), end(mid, peak), end(w, h - 2)],
    level >= 10 ? "#f5cb83" : "#e29245",
    bark,
  );
  for (let i = 4; i < w; i += 4) {
    line(
      end(i, h - 2),
      end(i, peak - Math.ceil(Math.abs(mid - i) * 1.5)),
      wood,
    );
  }
  for (const s of [-1, 1]) {
    line(end(mid, h - 2), end(mid + s * 9, h + 8), bark);
    line(end(mid, h - 1), end(mid + s * 9, h + 9), board);
  }
  line(end(mid, h - 2), end(mid, peak), bark);
  for (let i = -1; i <= 1; i++)
    line(end(0, h + i), end(w, h + i), i === 0 ? honey : bark);
  poly(
    [
      end(mid, h + 4),
      end(mid - 5, h + 9),
      end(mid, h + 15),
      end(mid + 5, h + 9),
    ],
    colour,
    bark,
  );
  line(end(mid, h + 6), end(mid, h + 13), pale);
  line(end(mid - 3, h + 9), end(mid + 3, h + 9), pale);
  // The light and dark planes of the roof meet over the central post.
  thatch(b, p, w, d, h, 24, true);
  for (const s of [-1, 1]) {
    const rake = (i: number, z = 0) =>
      p(mid + s * i, -4, peak - Math.floor(i * 1.5) + z);
    for (let k = -2; k <= 2; k++)
      line(
        rake(-3, k),
        rake(mid + 4, k),
        [ink, wood, honey, board, bark][k + 2],
      );
    for (const i of [4, 10, 16]) dot(rake(i), pale, 2, 2);
    const [ex, ey] = rake(-3);
    dot([ex - 1, ey - 3], bark, 3, 5);
    dot([ex, ey - 3], honey, 1, 3);
  }
  // Carved columns, a broad landing, and three receding steps.
  const radius = level >= 3 ? 9 : 7;
  const stairs = level >= 3 ? 3 : 2;
  if (isStoneTown(level)) stoneSteps(b, p, gate, radius);
  else
    for (let i = 0; i < stairs; i++) {
      const v = -2 * i,
        z = stairs - i;
      poly(
        [
          p(gate - radius, v, z),
          p(gate + radius, v, z),
          p(gate + radius, v - 2, z),
          p(gate - radius, v - 2, z),
        ],
        board,
        bark,
      );
      line(p(gate - radius, v - 1, z), p(gate + radius, v - 1, z), honey);
    }
  if (!carved) {
    const span = level >= 3 ? 5 : 3;
    for (const u of [gate - radius + 1, gate + radius - 1]) {
      const [sx, sy] = p(u, -span, stairs - 1);
      const pillar: Plan = (i, j, z = 0) =>
        p(u + i - 1, j - span - 1, z + stairs - 1);
      block(b, pillar, 3, 3, 20, board, board, darkWood, true);
      line([sx, sy - 2], [sx, sy - 18], honey);
      for (const z of [2, 17]) {
        line(pillar(0, 0, z), pillar(3, 0, z), bark);
        line(pillar(0, 0, z + 1), pillar(3, 0, z + 1), honey);
        line(pillar(0, 0, z), pillar(0, 3, z), wood);
      }
    }
    const front = span + 2;
    const roof = (u: number, v: number, z = 0) =>
      p(u, -v, 25 - Math.floor(v / 2) + z);
    poly(
      [roof(0, 0), roof(22, 0), roof(22, front), roof(0, front)],
      level >= 10 ? colour : wood,
    );
    for (let u = 2; u < 22; u += 4) {
      line(roof(u, 1), roof(u, front), bark);
      line(roof(u + 1, 1), roof(u + 1, front), level >= 10 ? pink : board);
    }
    line(roof(0, front), roof(22, front), ink);
    line(roof(0, front, 1), roof(22, front, 1), honey);
  }
  if (level >= 8 && level !== 18) woodshed(b, p, isStoneTown(level));
  if (level >= 10) {
    // A timber roof lantern is part of the council hall's second storey.
    const [sx, sy] = p(1, 21, h + 6);
    const upper = corner(sx, sy, false);
    block(b, upper, 14, 10, 13, board, honey, darkWood);
    poly([upper(0, 0, 13), upper(7, 0, 22), upper(14, 0, 13)], cream, bark);
    for (const i of [3, 8]) {
      poly(
        [
          upper(i, 0, 3),
          upper(i + 3, 0, 3),
          upper(i + 3, 0, 10),
          upper(i, 0, 10),
        ],
        bark,
      );
      line(upper(i + 1, 0, 4), upper(i + 1, 0, 9), honey);
    }
    line(upper(1, 0, 2), upper(13, 0, 2), wood);
    thatch(b, upper, 14, 10, 13, 10);
  }
  if (isStoneTown(level) && level >= 13) hallChimney(b, p, mid, peak);
  const mast = p(mid, d - 5, peak + 1);
  if (joints) joints.mast = mast;
  else pennant(b, mast, colour);
}

// A flush cart bay. The sill wraps only the side wall and the outer
// posts; the doors and loading apron meet below it at yard level.
function granary(
  b: Brush,
  p: Plan,
  w: number,
  d: number,
  h: number,
  level: number,
) {
  const { poly, line, dot } = b;
  const front = (u: number, z: number) => p(u, 0, z);
  const side = (v: number, z: number) => p(0, v, z);
  const wide = level === LAST_BARN,
    mid = w / 2,
    beam = h - 2,
    base = 4;
  const jamb = 3,
    top = beam - 1;
  // Old red pine boards stay on the cool side, matched to the remaining
  // red barn at rank 15. Two lighter braces sit under the oak eave.
  poly([side(0, base), side(d, base), side(d, h), side(0, h)], "#a54630");
  for (let i = 1; i < d; i += 3) {
    line(side(i, base + 1), side(i, beam), "#782b2a");
    line(side(i + 1, base + 1), side(i + 1, beam), "#d06337");
  }
  for (const z of [base, beam]) {
    line(side(0, z), side(d, z), ink);
    line(side(0, z + 1), side(d, z + 1), "#a25a31");
    line(side(0, z + 2), side(d, z + 2), bark);
  }
  stoneFoundation(b, p, w, d, base);
  for (const i of [1, d - 1]) {
    line(side(i - 1, base + 1), side(i - 1, h), bark);
    line(side(i, base + 1), side(i, h), wood);
    line(side(i + 1, base + 1), side(i + 1, h), ink);
  }
  const m = d / 2;
  if (wide) {
    // By the last harvest a pair of shutters is already in place where
    // the cottage will have its window. Leave its sill and posts visible.
    poly(
      [side(m - 3, 7), side(m + 3, 7), side(m + 3, 15), side(m - 3, 15)],
      ink,
    );
    for (const s of [-1, 1]) {
      line(side(m + s, 8), side(m + s, 14), honey);
      line(side(m + s * 2, 8), side(m + s * 2, 13), wood);
      for (const i of [4, 5])
        line(side(m + i * s, 7), side(m + i * s, 15), teal);
      for (const z of [9, 13])
        line(side(m + 4 * s, z), side(m + 5 * s, z), jade);
    }
    line(side(m - 5, 6), side(m + 5, 6), ink);
    line(side(m - 4, 7), side(m + 4, 7), board);
  } else {
    for (const s of [-1, 1]) {
      const foot = m + s * (m - 2),
        high = m + s * 2;
      line(side(foot, base + 2), side(high, beam - 1), bark);
      line(side(foot, base + 3), side(high, beam), "#e59444");
    }
    line(side(4, 9), side(10, 9), ink);
    line(side(4, 10), side(10, 10), ink);
    line(side(4, 8), side(10, 8), board);
    dot(side(7, 9), bark);
  }
  // Facing the afternoon sun, the heavy leaves hang from full-height
  // jambs. Each brace runs up from its outer foot to the middle rail.
  poly([front(0, base), front(w, base), front(w, h), front(0, h)], wood);
  poly(
    [
      front(jamb, 1),
      front(w - jamb, 1),
      front(w - jamb, top),
      front(jamb, top),
    ],
    "#964322",
  );
  for (let i = jamb + 1; i < w - jamb; i++) {
    const col = [wood, "#733520", "#bc6733"][(i - jamb) % 3];
    line(front(i, 2), front(i, top - 1), col);
  }
  for (const s of [-1, 1]) {
    const post = mid + s * (mid - 1),
      hinge = mid + s * (mid - 4);
    line(front(post - s, base + 1), front(post - s, h), darkWood);
    line(front(post, base + 1), front(post, h), board);
    line(front(post, base + 1), front(post - s, base + 1), bark);
    line(front(post, base + 2), front(post, base + 4), wood);
    line(front(post, beam - 6), front(post, beam - 3), "#ea9a52");
    dot(front(post, base + 5), bark);
    line(front(post + s, base + 1), front(post + s, h), ink);
    for (const z of [2, top - 2]) {
      line(front(hinge, z), front(mid + s, z), bark);
      line(front(hinge, z + 1), front(mid + s, z + 1), board);
    }
    line(front(hinge, 3), front(mid + s, top - 3), bark);
    line(front(hinge, 4), front(mid + s, top - 2), honey);
    dot(front(hinge, 3), ink);
    dot(front(hinge, top - 1), ink);
  }
  line(front(mid, 1), front(mid, top), ink);
  line(front(0, top), front(w, top), ink);
  line(front(0, top + 1), front(w, top + 1), honey);
  line(front(0, top + 2), front(w, top + 2), bark);
  line(front(mid - 2, 7), front(mid + 2, 7), bark);
  line(front(mid - 2, 8), front(mid + 2, 8), board);
  dot(front(mid, 8), pale);
  const reach = level === 16 ? 3 : 5;
  for (const [a, end] of [
    [jamb, mid],
    [mid, w - jamb],
  ]) {
    poly(
      [p(a, 0, 1), p(end, 0, 1), p(end, -reach, 0), p(a, -reach, 0)],
      "#d5b08a",
      "#805541",
    );
    line(p(a + 1, -1, 1), p(end - 1, -1, 1), "#ffebc5");
  }
  // The new roof already has its own shallow gable. Do not retain the
  // steeper king post or triangular wall of the old thatch above it.
  if (wide) {
    tileBarn(b, p, w, d, h, level, false, false);
    return p(mid, Math.floor(d / 2), h + mid);
  }
  const peak = h + Math.floor(mid * 1.5) + 1;
  poly([front(0, h), front(w, h), front(mid, peak)], "#f6c17c", bark);
  for (const s of [-1, 1]) {
    line(front(mid + s * 4, h), front(mid + s * 4, h + 7), bark);
    line(front(mid + s * 4, h + 4), front(mid + s * 8, h), wood);
  }
  line(front(mid, h + 6), front(mid, peak), darkWood);
  poly(
    [
      front(mid - 3, h),
      front(mid + 3, h),
      front(mid + 3, h + 6),
      front(mid - 3, h + 6),
    ],
    bark,
    ink,
  );
  for (let j = -2; j <= 2; j++)
    line(
      front(mid + j, h + 1),
      front(mid + j, h + 2 + (j % 2 === 0 ? 1 : 0)),
      j % 2 === 0 ? straw : ochre,
    );
  line(front(mid - 3, h), front(mid + 3, h), pale);
  thatch(b, p, w, d, h, peak - h, false);
  return p(mid, Math.floor(d / 2), peak);
}

type HouseKind = "cottage" | "hall" | "guest" | "barn";
function house(
  b: Brush,
  x: number,
  y: number,
  kind: HouseKind,
  level: number,
  colour: string,
  plot?: Plot,
  tower = false,
  joints?: TownJoints,
) {
  const { line, poly, dot } = b;
  const secondary = kind === "guest" || kind === "barn",
    flip = !plot && secondary,
    barn = kind === "barn",
    hall = kind === "hall";
  const rich = level >= 10 && !secondary;
  const w =
    plot?.w ?? (hall ? 28 : barn ? 20 : secondary ? 16 : rich ? 28 : 24);
  const d =
    plot?.d ??
    (hall
      ? 28
      : barn
        ? 18
        : secondary
          ? level === 1
            ? 14
            : 20
          : rich
            ? 26
            : level === 1
              ? 20
              : 24);
  const wider = (tower && level === 19) || (barn && level === LAST_BARN);
  const h = hall
    ? rich
      ? 26
      : 23
    : wider
      ? 21
      : secondary
        ? 19
        : rich
          ? 24
          : 21;
  const mid = w / 2,
    peak = h + Math.floor(mid * 1.5) + 1;
  const p = corner(x, y, flip);
  const shadow = corner(x + 2, y + 2, flip);
  if (!b.grounded)
    poly(
      [shadow(0, 0), shadow(w, 0), shadow(w, d), shadow(0, d)],
      grassShadow,
      grassShadow,
    );
  if (barn && plot && level >= 16 && level <= LAST_BARN)
    return granary(b, p, w, d, h, level);
  // Wall planks and oak posts. Mirrored buildings keep the same sunlight.
  for (const front of [true, false]) {
    const lit = front !== flip;
    const span = front ? w : d;
    const a = (u: number, z: number) => (front ? p(u, 0, z) : p(0, u, z));
    poly(
      [a(0, 0), a(span, 0), a(span, h), a(0, h)],
      barn ? (lit ? red : berry) : lit ? board : wood,
    );
    for (let z = 2; z < h; z += 4) {
      line(a(1, z), a(span - 1, z), lit ? wood : darkWood);
      line(
        a(2, z + 1),
        a(span - 2, z + 1),
        barn ? (lit ? pink : red) : lit ? honey : board,
      );
      const u = 3 + (z % (span - 6));
      line(a(u, z + 2), a(u + 2, z + 2), lit ? board : wood);
    }
    for (const u of [1, span - 1]) {
      line(a(u, 1), a(u, h), bark);
      line(
        a(u + (u === 1 ? 1 : -1), 1),
        a(u + (u === 1 ? 1 : -1), h),
        lit ? wood : darkWood,
      );
    }
    line(a(1, 1), a(span - 1, 1), bark);
    for (let i = 0; i < 3; i++)
      line(a(0, h - i), a(span, h - i), i === 0 ? ink : bark);
    if (rich) {
      const cross = h - 8;
      poly(
        [a(2, cross), a(span - 2, cross), a(span - 2, h), a(2, h)],
        lit ? cream : honey,
        bark,
      );
      for (let u = 2; u < span - 4; u += 6)
        line(a(u, cross), a(Math.min(span - 2, u + 6), h), darkWood);
      line(a(1, cross), a(span - 1, cross), bark);
    }
  }
  // Triangular gable with an open hayloft vent.
  poly(
    [p(0, 0, h - 2), p(w, 0, h - 2), p(mid, 0, peak)],
    flip ? wood : honey,
    bark,
  );
  line(p(mid, 0, h - 2), p(mid, 0, peak), darkWood);
  for (const u of [mid - 7, mid + 7])
    line(p(mid, 0, h + 6), p(u, 0, h - 1), wood);
  for (const u of [mid - 5, mid + 5])
    line(p(u, 0, h - 2), p(u, 0, peak - 7), wood);
  line(p(1, 0, h - 2), p(w - 1, 0, h - 2), bark);
  if (w >= 20) {
    poly(
      [
        p(mid - 2, 0, h),
        p(mid + 2, 0, h),
        p(mid + 2, 0, h + 4),
        p(mid, 0, h + 6),
        p(mid - 2, 0, h + 4),
      ],
      bark,
    );
    line(p(mid - 3, 0, h - 1), p(mid + 3, 0, h - 1), pale);
  }
  if ((barn || tower) && isStoneTown(level) && level >= 16)
    facedWall(b, p, w, d, h - 1);
  if ((barn || tower) && isStoneTown(level)) stoneFoundation(b, p, w, d);
  // Recessed plank doors with wooden braces.
  const door = mid;
  const tall = secondary ? 15 : 17;
  if (wider) lodgeEntry(b, p, mid);
  else {
    const half = barn ? door - 3 : rich || hall ? 6 : 4;
    poly(
      [
        p(door - half, 0),
        p(door + half, 0),
        p(door + half, 0, tall),
        p(door - half, 0, tall),
      ],
      flip ? darkWood : wood,
    );
    for (let i = door - half + 2; i < door + half; i += 3)
      line(p(i, 0, 1), p(i, 0, tall - 1), flip ? wood : darkWood);
    if (barn) {
      for (const dir of [-1, 1]) {
        line(p(door, 0, 1), p(door + dir * half, 0, tall), honey);
        line(p(door, 0, tall), p(door + dir * half, 0, 1), honey);
      }
      line(p(door, 0, 0), p(door, 0, tall), ink);
    } else {
      for (const z of [3, tall - 3])
        line(p(door - half + 1, 0, z), p(door + half - 1, 0, z), bark);
      dot(p(door - half + 2, 0, 6), b.grounded ? honey : pale, 2, 2);
    }
    if (b.grounded) {
      if (barn && level >= 16) stoneSteps(b, p, door, half + 1);
      else if (secondary || level < 3) {
        // A low timber sill and a plain wooden step directly on the path.
        const k = half + 1;
        poly(
          [
            p(door - k, 0, 1),
            p(door + k, 0, 1),
            p(door + k, -3, 1),
            p(door - k, -3, 1),
          ],
          (barn || tower) && isStoneTown(level) ? "#e5d0b1" : board,
          (barn || tower) && isStoneTown(level) ? "#655564" : bark,
        );
        line(
          p(door - k, -2, 1),
          p(door + k, -2, 1),
          (barn || tower) && isStoneTown(level) ? "#ffedc8" : honey,
        );
      }
      if (!barn) {
        line(p(door + half + 1, 0, 2), p(door + half + 1, 0, tall), bark);
        line(p(door - half - 1, 0, 2), p(door - half - 1, 0, tall), bark);
        line(
          p(door - half - 1, 0, tall + 1),
          p(door + half + 1, 0, tall + 1),
          bark,
        );
        line(
          p(door - half + 1, 0, tall - 2),
          p(door + half - 1, 0, tall - 2),
          board,
        );
        line(p(door - half + 1, 0, 1), p(door + half - 1, 0, 1), honey);
      }
    }
  }
  if (barn && level >= 16 && !wider) {
    for (const s of [-1, 1]) {
      const centre = s * 8 + door;
      for (let z = 3; z < 17; z += 4) {
        const a = p(centre - 1, 0, z),
          e = p(centre + 1, 0, z + 3);
        poly(
          [a, p(centre + 1, 0, z), e, p(centre - 1, 0, z + 3)],
          "#e5d0b1",
          "#8d6865",
        );
        line(p(centre - 1, 0, z + 2), p(centre + 1, 0, z + 2), "#fff0c3");
      }
    }
  }
  const sill = 5,
    top = secondary ? 12 : 14,
    side = d / 2;
  if ((!barn && level >= 2) || hall || wider) {
    poly(
      [
        p(0, side - 4, sill),
        p(0, side + 4, sill),
        p(0, side + 4, top),
        p(0, side - 4, top),
      ],
      ink,
    );
    if (b.grounded) {
      // A cloth curtain and a little warm light from the open shutters.
      for (const dir of [-1, 1]) {
        const v = side + 3 * dir;
        line(p(0, v, top - 1), p(0, v, sill + 1), rust);
        line(p(0, v - dir, sill + 2), p(0, v - dir, top - 2), board);
        line(p(0, v - dir, sill + 2), p(0, v - dir, top - 4), honey);
      }
      line(p(0, side, sill + 1), p(0, side, top), darkWood);
    }
    for (const dir of [-1, 1]) {
      const near = side + 4 * dir,
        far = near + dir * (d > 20 ? 4 : 3);
      poly(
        [p(0, near, sill), p(0, far, sill), p(0, far, top), p(0, near, top)],
        colour,
        bark,
      );
      for (const z of [sill + 2, top - 2])
        line(
          p(0, near, z),
          p(0, far, z),
          b.grounded ? (hall ? honey : jade) : hall ? pale : sky,
        );
    }
    line(p(0, side - 5, sill - 1), p(0, side + 5, sill - 1), bark);
    if (level >= 2)
      for (let i = -3; i <= 3; i += 2) {
        dot(p(0, side + i, sill), leaf, 3, 2);
        dot(p(0, side + i, sill + 2), i === 1 || i === -3 ? red : sun, 2, 2);
      }
  } else {
    for (const i of [3, d - 7]) line(p(0, i, 2), p(0, i + 4, h - 1), bark);
    if (b.grounded && !barn) {
      poly(
        [
          p(0, side - 3, 6),
          p(0, side + 3, 6),
          p(0, side + 3, 13),
          p(0, side - 3, 13),
        ],
        rust,
      );
      for (const offset of [-2, 1])
        line(p(0, side + offset, 8), p(0, side + offset, 11), honey);
      line(p(0, side, 6), p(0, side, 13), bark);
      line(p(0, side - 4, 5), p(0, side + 4, 5), board);
    }
  }
  thatch(b, p, w, d, h, peak - h, flip);
  if (tower) ridgeTower(b, p, mid, d, peak, joints);
  if (rich) {
    // A projecting hayloft changes the late silhouette while keeping the
    // building a single dwelling with straw roofing.
    const [dx, dy] = p(0, d - 8, h + 5);
    const dormer = corner(dx + (flip ? -1 : 1), dy, !flip);
    block(b, dormer, 10, 8, 10, honey, board, wood, !flip);
    poly([dormer(0, 0, 10), dormer(5, 0, 17), dormer(10, 0, 10)], honey, bark);
    poly(
      [dormer(3, 0, 3), dormer(3, 0, 10), dormer(7, 0, 10), dormer(7, 0, 3)],
      bark,
    );
    line(dormer(2, 0, 3), dormer(8, 0, 3), pale);
    thatch(b, dormer, 10, 8, 10, 8, !flip);
  }
  if (level >= 3 && !secondary) {
    // Stairs and a veranda run parallel to the façade.
    const porch = rich ? 11 : hall ? 9 : 7;
    for (let step = 0; step < 3; step++) {
      const height = 3 - step,
        v = -2 * step;
      poly(
        [
          p(door - porch, v, height),
          p(door + porch, v, height),
          p(door + porch, v - 2, height),
          p(door - porch, v - 2, height),
        ],
        board,
        bark,
      );
      line(
        p(door - porch, v - 1, height),
        p(door + porch, v - 1, height),
        honey,
      );
    }
    for (const u of [door - porch + 1, door + porch - 1]) {
      line(p(u, -4, 3), p(u, -4, tall + 1), ink);
      line(p(u + 1, -4, 3), p(u + 1, -4, tall + 1), board);
    }
    poly(
      [
        p(door - porch - 1, 0, tall + 3),
        p(door + porch + 1, 0, tall + 3),
        p(door + porch + 1, -6, tall),
        p(door - porch - 1, -6, tall),
      ],
      rich ? colour : wood,
    );
    line(p(door - porch, -5, tall + 1), p(door + porch, -5, tall + 1), honey);
    for (let u = door - porch + 3; u < door + porch; u += 4)
      line(p(u, 0, tall + 3), p(u, -5, tall + 1), darkWood);
  }
  return p(mid, Math.floor(d / 2), peak);
}

// The optional joints record the exact positions of moving parts for
// the map. Omitting them keeps the still artwork in menus and previews.
export interface TownJoints {
  mast?: Point;
  bell?: Point;
  details?: ((b: Brush, frame: number) => void)[];
}

/** Paint one settlement into the translated frame. */
export function paintIsoTown(
  c: CanvasRenderingContext2D,
  capital: boolean,
  level: number,
  colour: string,
  withYard = false,
  joints?: TownJoints,
) {
  if (isStoneTown(level) && !keepsTimberPlan(capital, level)) {
    const b = pixelBrush(c, true, joints?.details);
    const mast = paintPrecinct(b, corner, capital, level, colour);
    if (mast) {
      if (joints) joints.mast = mast;
      else pennant(b, mast, colour);
    }
    if (capital && level === 19) {
      const { x, y, left: w, right: d } = stoneLots(true, level).wing;
      house(b, x, y, "guest", level, teal, { x, y, w, d }, true, joints);
    }
    if (capital && level <= 20) tree(b, -77, 4, 7);
    if (!capital) {
      if (level <= LAST_HAY) {
        const { barn, hay } = farmstead(false, level);
        if (level === LAST_BARN) {
          const main = stoneLots(false, level).main;
          const p = corner(main.x, main.y, true);
          woodshed(b, (u, v, z) => p(u, v - 7, z), true);
          house(b, barn.x, barn.y, "barn", level, teal, barn, false, joints);
        }
        hayCrib(b, hay);
        fir(b, 77, 2);
      }
      if (!joints) pig(b, -34, 18, undefined, false);
    }
    return;
  }
  const b = pixelBrush(c, withYard || isStoneTown(level), joints?.details);
  if (withYard || isStoneTown(level)) {
    const { house: home, barn, hay } = farmstead(capital, level);
    if (capital) greatHall(b, home, level, colour, joints);
    else croft(b, home, level);
    if (capital || level >= 9) {
      house(
        b,
        barn.x,
        barn.y,
        !capital && level >= 9 ? "barn" : "guest",
        level,
        teal,
        barn,
        capital && level >= 7,
        joints,
      );
    }
    if (level >= 6 && (!capital || level < FOUNTAIN_START)) hayCrib(b, hay);
    if (capital) {
      if (level >= FOUNTAIN_START) fountain(b);
      else hearth(b, !!joints);
      if (level >= 17 && isStoneTown(level)) gateway(b, corner, colour);
      else {
        if (level >= 4) portal(b, colour, true);
        if (level >= 5) councilBench(b);
      }
    } else {
      if (level >= PIG_HOUSE) {
        hogHouse(b, corner);
        if (!joints) pig(b, -34, 18, undefined, false);
      } else if (!joints && level >= 5) pig(b, -35, 16);
      if (level === 7 || level === 8) well(b, 35, -15);
      if (!joints && level < PIG_HOUSE) tree(b, -72, -2, 11, true);
      if (level >= 4 && level < 6) {
        b.oval([56, 0], 4, 2, leafDark);
        flowers(b, 50, 5);
        flowers(b, 63, -2);
      } else if (level < 9) flowers(b, 62, -4);
    }
    if (level >= 11) {
      if (capital) tree(b, -77, 4, 7);
      if (capital && level === 18)
        animatedDetail(b, (brush, f) => flowerGarden(brush, corner, f));
      fir(b, 77, 2);
    }
    return;
  }
  courtyard(b, capital, level);
  if (capital) {
    const chief = house(b, -28, -5, "hall", level, colour);
    pennant(b, chief, colour);
    const guest = house(b, 42, -5, level >= 9 ? "barn" : "guest", level, teal);
    if (level >= 7) belfry(b, guest);
    hearth(b);
    if (level >= 4) portal(b, colour);
    if (level === 5) councilBench(b);
    if (level >= 6 && level < 9) sheaves(b, -43, 19);
    if (level >= 8) woodpile(b, 32, 23);
    if (level >= 11) {
      fir(b, -75, 4);
      tree(b, 77, 2, 8);
      flowers(b, -54, 13);
    }
  } else {
    house(b, 0, -1, "cottage", level, teal);
    if (level >= 11) {
      fir(b, -65, 3);
      tree(b, -45, 0, 9);
      flowers(b, -49, 12);
    } else tree(b, -50, 3, 12, true);
    if (level >= 9) house(b, 57, 10, "barn", level, teal);
    if (level >= 6 && level < 9) sheaves(b, 49, 6);
    else if (level >= 4 && level < 6) fence(b, 61, 7);
    else if (level < 4) flowers(b, 45, 2);
    if (level === 5 || level === 6) pig(b, 14, 24);
    else if (level === 7) well(b, 17, 28);
    else if (level >= 8) woodpile(b, 16, 25);
  }
}

// Pennants and the entry arch echo the selected house colour.
function pennant(b: Brush, [x, y]: Point, colour: string) {
  const { dot, poly } = b;
  y += 3;
  dot([x - 1, y - 22], ink, 3, 20);
  dot([x, y - 21], board, 1, 18);
  dot([x - 1, y - 23], honey, 2, 2);
  poly(
    [
      [x + 1, y - 21],
      [x + 8, y - 22],
      [x + 15, y - 20],
      [x + 22, y - 21],
      [x + 18, y - 15],
      [x + 22, y - 11],
      [x + 14, y - 10],
      [x + 8, y - 12],
      [x + 1, y - 11],
    ],
    colour,
  );
  poly(
    [
      [x + 7, y - 20],
      [x + 10, y - 17],
      [x + 7, y - 14],
      [x + 4, y - 17],
    ],
    cream,
    pale,
  );
  dot([x + 7, y - 18], colour, 1, 3);
}

function portal(b: Brush, colour: string, compact = false) {
  const { line, poly, dot } = b;
  const ground = corner(-2, 33);
  const p: Plan = (u, v, z = 0) => ground(u, v, compact && z > 0 ? z - 2 : z);
  for (const u of [18, 0]) {
    const [x, y] = p(u, 0);
    if (b.grounded) b.oval([x + 1, y], 5, 2, soil);
    const top = compact ? 16 : 18;
    block(b, corner(x, y), 3, 3, top);
    line([x - 2, y - top + 5], [x + (u === 0 ? -8 : 5), y - top + 1], bark);
  }
  poly([p(-4, 0, 18), p(24, 0, 18), p(24, 0, 20), p(-4, 0, 20)], wood);
  poly([p(-4, 0, 20), p(24, 0, 20), p(24, 5, 20), p(-4, 5, 20)], honey);
  line(p(-3, 1, 20), p(23, 1, 20), pale);
  poly(
    [p(5, 0, 20), p(16, 0, 20), p(16, 0, 13), p(10, 0, 8), p(5, 0, 13)],
    colour,
  );
  dot(p(11, 0, 16), pale, 3, 4);
}

function hearth(b: Brush, logsOnly = false) {
  const { oval, line, poly } = b;
  const f = (x: number, y: number): Point => [x + 11, y];
  oval(f(1, 0), 11, 5, soil);
  oval(f(0, 0), 9, 4, bark);
  for (const s of [-1, 1]) {
    for (let h = 0; h < 5; h++)
      line(
        f(-6 * s, 3 - h),
        f(6 * s, -3 - h),
        [ink, darkWood, wood, board, ink][h],
      );
    oval(f(-6 * s, 1), 2, 2, ink);
    oval(f(-6 * s, 1), 1, 1, honey);
  }
  if (logsOnly) return;
  poly(
    [
      f(-6, -4),
      f(-7, -8),
      f(-4, -14),
      f(-3, -10),
      f(1, -19),
      f(4, -11),
      f(6, -13),
      f(7, -7),
      f(4, -3),
      f(0, -2),
    ],
    red,
    bark,
  );
  poly(
    [
      f(-5, -5),
      f(-4, -10),
      f(-2, -8),
      f(1, -15),
      f(3, -7),
      f(5, -9),
      f(4, -4),
      f(0, -3),
    ],
    ochre,
    ochre,
  );
  poly([f(-3, -5), f(0, -11), f(2, -7), f(3, -5), f(0, -4)], sun, straw);
}

// The last 18 pixels of the house side form a new open bay. Set down the
// runners, fill from the back, then hang the near posts and sloping roof.
function woodshed(b: Brush, p: Plan, stone = false) {
  const { line, poly, dot, oval } = b;
  const near = 14,
    far = 31;
  // A deep, shaded boarded back separates the logs from the lit wall.
  poly([p(0, near), p(0, far), p(0, far, 17), p(0, near, 17)], bark);
  poly([p(0, near), p(0, far), p(-11, far), p(-11, near)], wood, bark);
  poly([p(-1, far), p(-11, far), p(-11, far, 11), p(-1, far, 17)], darkWood);
  poly([p(0, near), p(-11, near), p(-11, near, 13), p(0, near, 19)], wood);
  line(p(-11, near), p(0, near), ink);
  line(p(-11, near, -1), p(0, near, -1), bark);
  for (let z = 2; z < 12; z += 3) {
    line(p(-1, near, z), p(-10, near, z), bark);
    line(p(-2, near, z + 1), p(-10, near, z + 1), board);
  }
  for (const z of [1, 2])
    line(p(-11, near, z), p(-11, far, z), z === 1 ? ink : honey);
  if (stone)
    stoneFoundation(b, (i, j, z) => p(-11 + j, near + i, z), far - near, 11, 2);
  // Two regular courses of end grain on a raised timber sill.
  for (const z of [4, 8]) {
    for (const v of [18, 23, 28]) {
      const head = p(-10, v, z);
      const [x, y] = head;
      for (let i = -2; i <= 2; i++)
        line(
          p(-5, v, z + i),
          p(-10, v, z + i),
          [ink, bark, wood, board, bark][i + 2],
        );
      oval(head, 2, 2, ink);
      dot([x - 1, y - 1], honey, 3, 3);
      dot([x - 1, y - 1], pale, 2);
      dot([x - 1, y], pale);
      dot(head, z === 4 ? rust : wood);
    }
  }
  for (const [u, v, h] of [
    [0, near, 19],
    [-11, near, 14],
    [-11, far, 14],
  ]) {
    const [x, y] = p(u, v);
    dot([x - 1, y - h], ink, 3, h + 1);
    dot([x, y - h + 1], board, 1, h - 1);
    dot([x - 1, y - h + 1], honey, 1, h - 2);
    dot([x - 1, y - 2], darkWood, 2);
    dot([x - 1, y], bark, 3);
    dot([x - 1, y + 1], ink, 3);
  }
  line(p(-2, near, 13), p(-10, near, 5), ink);
  line(p(-2, near, 14), p(-10, near, 6), honey);
  // The flashing follows the ridge. Each board runs downhill from the wall
  // to the drip edge; the front beam sits in front of the upper log course.
  const roof = (u: number, v: number, z = 0) =>
    p(-u, v, 19 - Math.floor(u * 0.4) + z);
  poly([roof(0, 13), roof(0, 33), roof(13, 33), roof(13, 13)], board);
  for (let v = 14; v < 33; v += 4) {
    line(roof(1, v), roof(12, v), honey);
    line(roof(1, v + 2), roof(12, v + 2), wood);
  }
  line(roof(0, 13), roof(0, 33), bark);
  line(roof(12, 13), roof(12, 33), honey);
  line(roof(13, 13), roof(13, 33), wood);
  line(roof(13, 13, -1), roof(13, 33, -1), ink);
  line(roof(0, 13), roof(13, 13), ink);
  line(roof(0, 14), roof(13, 14), darkWood);
}

// A low, ventilated hay crib is built on a timber platform. It runs along
// the edge of the service yard, in front of the barn and clear of its door.
function hayCrib(b: Brush, { x, y, w, d }: Plot) {
  const { poly, line, dot } = b;
  const p = corner(x, y);
  block(b, p, w, d, 2, board, wood, darkWood);
  for (let i = 2; i < d; i += 4) line(p(1, i, 2), p(w - 1, i, 2), honey);
  function post(u: number, v: number, h: number) {
    const [sx, sy] = p(u, v);
    dot([sx - 1, sy - h], ink, 3, h + 1);
    dot([sx, sy - h + 1], wood, 1, h - 1);
    dot([sx - 1, sy - h + 1], board, 1, h - 1);
    dot([sx - 1, sy - h], honey, 2);
  }
  post(w, d, 10);
  for (const z of [4, 7]) {
    line(p(0, d, z), p(w, d, z), bark);
    line(p(w, 0, z), p(w, d, z), wood);
  }
  // An elongated windrow follows the long axis of the crib, with stepped
  // ends, a rounded crown, and strands falling down both visible faces.
  const l = (u: number, v: number, h: number) => p(u, v, h);
  poly(
    [
      l(1, 1, 2),
      l(w - 1, 1, 2),
      l(w - 1, 1, 8),
      l(w - 3, 1, 11),
      l(6, 1, 13),
      l(3, 1, 12),
      l(1, 1, 9),
    ],
    "#efae29",
    bark,
  );
  poly(
    [
      l(1, 1, 2),
      l(1, d - 1, 2),
      l(1, d - 1, 8),
      l(3, d - 1, 11),
      l(6, d - 1, 13),
      l(6, 1, 13),
      l(3, 1, 11),
      l(1, 1, 8),
    ],
    ochre,
    bark,
  );
  poly(
    [
      l(1, 1, 8),
      l(2, d - 1, 9),
      l(5, d - 1, 13),
      l(7, d - 2, 14),
      l(w - 2, d - 2, 11),
      l(w - 1, 1, 8),
      l(6, 1, 12),
    ],
    straw,
    "#b26422",
  );
  line(l(7, 2, 13), l(7, d - 2, 13), straw);
  for (let v = 2; v < d; v += 2) {
    const top = 13 + ((v / 2) % 2);
    line(l(7, v, top), l(w - 2, v, 10), pale);
    line(l(6, v, top), l(3, v, 10), v % 4 ? straw : pale);
    line(l(3, v, 10), l(1, v, 6), v % 4 ? straw : "#f4ab31");
    line(l(1, v, 6), l(1, v, 3), v % 4 ? ochre : honey);
  }
  for (let u = 2; u < w; u += 2) {
    line(l(6, 1, 12), l(u, 1, 7), u % 4 ? pale : straw);
    line(l(u, 1, 7), l(u, 1, 4), u % 4 ? straw : pale);
  }
  // The near boards hide the lower straw ends. Posts sit in front of both.
  for (const z of [2, 6]) {
    line(p(0, 0, z), p(w, 0, z), bark);
    line(p(0, 0, z + 1), p(w, 0, z + 1), honey);
    line(p(0, 0, z), p(0, d, z), ink);
    line(p(0, 0, z + 1), p(0, d, z + 1), board);
  }
  post(w, 0, 9);
  post(0, d, 9);
  post(0, 0, 9);
}

function woodpile(b: Brush, x: number, y: number) {
  const { line, oval } = b;
  b.poly(
    [
      [x - 11, y - 5],
      [x - 3, y - 9],
      [x + 14, y - 3],
      [x + 6, y + 2],
    ],
    grassShadow,
    grassShadow,
  );
  for (const [u, v] of [
    [-8, -6],
    [-2, -3],
    [4, 0],
    [-5, -10],
    [1, -7],
    [-2, -14],
  ]) {
    const l = x + u,
      r = y + v - 3;
    oval([l + 8, r - 4], 3, 3, ink);
    oval([l + 8, r - 4], 2, 2, darkWood);
    for (let i = 0; i < 7; i++)
      line(
        [l, r + i - 3],
        [l + 8, r + i - 7],
        [ink, board, wood, darkWood, darkWood, bark, ink][i],
      );
    oval([l, r], 3, 3, ink);
    oval([l, r], 2, 2, honey);
    oval([l, r], 1, 1, board);
    line([l - 1, r - 2], [l + 1, r - 2], pale);
  }
}

function sheaves(b: Brush, x: number, y: number) {
  const { oval, poly, line, dot } = b;
  oval([x + 1, y - 1], 12, 5, grassShadow);
  for (const [u, v] of [
    [0, -3],
    [-7, 1],
    [6, 2],
  ]) {
    const f = (a: number, h: number): Point => [x + u + a, y + v - h];
    poly(
      [
        f(-5, 1),
        f(-2, 6),
        f(-5, 11),
        f(-3, 10),
        f(-2, 14),
        f(0, 12),
        f(2, 15),
        f(3, 10),
        f(6, 12),
        f(2, 6),
        f(5, 1),
        f(0, -1),
      ],
      ochre,
      bark,
    );
    for (const i of [-3, 0, 3]) {
      line(f(Math.sign(i), 7), f(i, 11), straw);
      line(f(Math.sign(i), 5), f(i, 1), straw);
      dot(f(i - 1, 12), straw, 2, 3);
      dot(f(i - 1, 11), sun);
      dot(f(i, 9), pale);
    }
    line(f(-3, 7), f(3, 7), darkWood);
    line(f(-3, 6), f(3, 6), berry);
    line(f(-3, 5), f(3, 5), bark);
  }
}

// The spur from the hall ends beside a bench, parallel to the left fence.
// Its feet sit inside the front rail and clear of the two left-hand roads.
function councilBench({ line, poly, dot }: Brush) {
  const p = corner(-31, 20);
  poly([p(-1, -1), p(19, -1), p(19, 4), p(-1, 4)], "#946038", "#946038");
  for (const i of [16, 1]) {
    const [x, y] = p(i, 0);
    dot([x - 1, y - 4], ink, 3, 5);
    dot([x, y - 3], board, 1, 3);
    const [u, v] = p(i, 4);
    dot([u - 1, v - 9], ink, 3, 10);
    dot([u, v - 8], wood, 1, 8);
  }
  poly([p(0, 4, 7), p(18, 4, 7), p(18, 4, 9), p(0, 4, 9)], wood, bark);
  line(p(0, 4, 9), p(18, 4, 9), honey);
  poly([p(0, 0, 4), p(18, 0, 4), p(18, 4, 4), p(0, 4, 4)], board, ink);
  line(p(0, 1, 4), p(17, 1, 4), honey);
  line(p(0, 2, 4), p(17, 2, 4), wood);
  line(p(0, 0, 3), p(17, 0, 3), bark);
}

export function pig(
  b: Brush,
  x: number,
  y: number,
  pose?: { nod: number; twitch: number; wag: number; blink: boolean },
  groundShadow = true,
) {
  const { dot, oval, line, poly } = b;
  if (groundShadow) oval([x + 1, y], 11, 5, grassShadow);
  for (const u of [-5, 5]) {
    dot([x + u - 1, y - 5], ink, 4, 6);
    dot([x + u, y - 5], red, 2, 5);
  }
  const tail = y - 13 + (pose?.wag ?? 0);
  line([x + 8, y - 10], [x + 11, tail], berry);
  dot([x + 9, tail - 1], berry, 2, 1);
  oval([x + 1, y - 8], 10, 6, ink);
  oval([x + 1, y - 8], 9, 5, red);
  oval([x + 1, y - 9], 8, 4, pink);
  y += pose?.nod ?? 0;
  const ear = pose?.twitch ?? 0;
  oval([x - 5, y - 7], 6, 6, ink);
  oval([x - 5, y - 7], 5, 5, pink);
  poly(
    [
      [x - 10, y - 9],
      [x - 11 - ear, y - 14 + ear],
      [x - 7, y - 12],
    ],
    red,
  );
  poly(
    [
      [x - 3, y - 11],
      [x + 2 + ear, y - 13 + ear],
      [x, y - 8],
    ],
    red,
  );
  if (pose?.blink) dot([x - 6, y - 8], ink, 3);
  else dot([x - 5, y - 9], ink, 1, 2);
  oval([x - 9, y - 5], 4, 3, ink);
  oval([x - 9, y - 5], 3, 2, red);
  dot([x - 11, y - 5], bark);
  dot([x - 8, y - 5], bark);
}

function well(b: Brush, x: number, y: number) {
  const { line, oval, dot } = b;
  oval([x + 1, y], 11, 5, grassShadow);
  for (let j = 0; j < 7; j++)
    oval([x, y - 3 - j], 9, 4, j === 0 ? ink : j === 3 ? bark : wood);
  for (let i = -8; i <= 8; i += 3)
    line([x + i, y - 7], [x + i, y - Math.floor(Math.abs(i) / 4)], board);
  oval([x, y - 9], 9, 4, ink);
  oval([x, y - 9], 8, 3, honey);
  oval([x, y - 9], 6, 2, teal);
  dot([x - 4, y - 9], sky, 4);
  for (const i of [-7, 7]) {
    dot([x + i - 1, y - 20], ink, 3, 10);
    dot([x + i, y - 20], board, 1, 10);
  }
  line([x - 7, y - 16], [x + 7, y - 16], bark);
  line([x, y - 15], [x, y - 10], soil);
  thatch(b, corner(x, y - (b.grounded ? 15 : 18)), 8, 8, 0, 7);
}

// The tower is framed into the ridge itself. Its saddle follows the same
// 3:2 roof pitch on both sides of the house. The front notch leaves the last
// courses of the thatch and the end of the ridge visible below the tower.
function ridgeTower(
  b: Brush,
  house: Plan,
  mid: number,
  depth: number,
  peak: number,
  joints?: TownJoints,
) {
  const { line, dot, poly } = b;
  const w = 12,
    d = 8,
    deck = 5,
    ceiling = 22;
  const p: Plan = (u, v, z = 0) =>
    house(mid - w / 2 + u, (depth - d) / 2 + v, peak + z);
  const seat = (u: number, v: number, h = 0) =>
    p(u, v, h - Math.floor(Math.abs(w / 2 - u) * 1.5));
  poly(
    [seat(0, 0), seat(w / 2, 0), seat(w, 0), p(w, 0, deck), p(0, 0, deck)],
    board,
  );
  poly([seat(0, 0), seat(0, d), p(0, d, deck), p(0, 0, deck)], darkWood);
  for (let i = 2; i < w; i += 3) {
    line(seat(i, 0, 2), p(i, 0, deck - 1), wood);
    line(seat(i + 1, 0, 2), p(i + 1, 0, deck - 1), honey);
  }
  for (let j = 2; j < d; j += 3) {
    line(seat(0, j, 2), p(0, j, deck - 1), bark);
    line(seat(0, j + 1, 2), p(0, j + 1, deck - 1), wood);
  }
  // Oak curb and woven flashing where the timber meets the straw.
  for (const height of [0, 1, 2]) {
    for (const u of [0, w])
      line(
        seat(u, 0, height),
        seat(w / 2, 0, height),
        [ochre, ink, honey][height],
      );
    line(seat(0, 0, height), seat(0, d, height), [rust, ink, board][height]);
  }
  for (const [u, v] of [
    [0, 0],
    [w, 0],
    [0, d],
  ]) {
    line(seat(u, v, 1), p(u, v, deck), ink);
    line(
      seat(u + (u === 0 ? 1 : -1), v, 2),
      p(u + (u === 0 ? 1 : -1), v, deck),
      wood,
    );
  }
  const sill: Plan = (u, v, z = 0) => p(u - 1, v - 1, z + deck - 3);
  block(b, sill, w + 2, d + 2, 3, wood, board, darkWood);
  line(sill(0, 0, 2), sill(w + 2, 0, 2), honey);
  // A rear lattice keeps the silhouette of the hanging bell legible.
  poly([p(w, 0, deck), p(w, d, deck), p(w, d, ceiling), p(w, 0, ceiling)], ink);
  poly(
    [p(0, d, deck), p(w, d, deck), p(w, d, ceiling), p(0, d, ceiling)],
    bark,
  );
  line(p(0, d, deck), p(w, d, ceiling), wood);
  line(p(w, 0, deck), p(w, d, ceiling), darkWood);
  line(p(0, 0, ceiling - 1), p(w, 0, ceiling - 1), ink);
  const [x, y] = p(w / 2, 0, ceiling - 2);
  if (joints) joints.bell = [x, y];
  else {
    dot([x - 1, y], ink, 3, 4);
    dot([x, y], honey, 1, 3);
    poly(
      [
        [x - 4, y + 11],
        [x - 3, y + 9],
        [x - 2, y + 5],
        [x, y + 3],
        [x + 2, y + 5],
        [x + 3, y + 9],
        [x + 4, y + 11],
      ],
      ochre,
    );
    dot([x - 2, y + 7], pale, 2, 4);
    dot([x - 1, y + 5], sun, 1, 4);
    dot([x + 1, y + 6], rust, 1, 5);
    dot([x - 4, y + 10], straw, 9);
    dot([x - 4, y + 11], wood, 9);
    dot([x - 1, y + 12], bark, 3, 2);
    dot([x, y + 12], honey);
  }
  for (const [u, v] of [
    [w, 0],
    [0, d],
    [0, 0],
  ]) {
    const [sx, sy] = p(u, v, ceiling);
    dot([sx - 1, sy], ink, 3, ceiling - deck + 1);
    dot([sx, sy], board, 1, ceiling - deck);
    dot([sx - 1, sy + 3], honey, 1, ceiling - deck - 5);
  }
  line(p(0, 1, deck + 1), p(0, d - 1, ceiling - 1), wood);
  line(p(0, 1, deck + 2), p(0, d - 1, ceiling), board);
  for (const k of [0, 1, 2]) {
    line(
      p(-1, -1, ceiling - k),
      p(w + 1, -1, ceiling - k),
      [ink, board, bark][k],
    );
    line(
      p(-1, -1, ceiling - k),
      p(-1, d + 1, ceiling - k),
      [ink, wood, bark][k],
    );
  }
  // A small hipped cap rather than a second full gable.
  const crown = p(w / 2, d / 2, ceiling + 15);
  for (const lit of [true, false]) {
    const count = lit ? w + 4 : d + 4;
    const at = (i: number, z = 0) =>
      lit ? p(i - 2, -2, ceiling + z) : p(-2, i - 2, ceiling + z);
    poly([crown, at(0), at(count)], lit ? "#efaf50" : "#c26a31");
    for (let i = 1; i < count; i += 3) {
      line(crown, at(i, 1), lit ? "#ffdb86" : "#eb9f40");
      line(crown, at(i + 1, 1), lit ? "#e18d36" : "#9d472a");
    }
    line(crown, at(count), ink);
    line(at(0), at(count), ink);
    line(at(0, 1), at(count, 1), lit ? honey : wood);
  }
  line(crown, p(-2, -2, ceiling), bark);
  dot([crown[0] - 1, crown[1] - 3], ink, 3, 4);
  dot([crown[0], crown[1] - 3], honey, 1, 3);
}

function belfry(b: Brush, [x, y]: Point) {
  const { line, dot, poly } = b;
  block(b, corner(x, y + 5), 10, 10, 3);
  for (const u of [-7, 6]) {
    dot([x + u - 1, y - 14], ink, 3, 14);
    dot([x + u, y - 14], board, 1, 14);
  }
  // An all-wood bell-shaped resonator in the open frame.
  line([x - 7, y - 12], [x + 6, y - 12], bark);
  dot([x - 1, y - 11], bark, 2, 2);
  poly(
    [
      [x - 4, y - 3],
      [x - 3, y - 8],
      [x - 1, y - 10],
      [x + 1, y - 10],
      [x + 3, y - 8],
      [x + 4, y - 3],
    ],
    board,
  );
  line([x - 2, y - 7], [x - 2, y - 4], honey);
  line([x - 4, y - 4], [x + 4, y - 4], wood);
  dot([x - 1, y - 2], darkWood, 2, 2);
  thatch(b, corner(x, y - 14), 8, 8, 2, 7, true);
}

export function flowers(b: Brush, x: number, y: number) {
  const { oval, dot } = b;
  oval([x, y], 8, 3, leafDark);
  for (const [u, v] of [
    [-5, -2],
    [0, -4],
    [4, -2],
    [1, 0],
  ]) {
    oval([x + u, y + v], 3, 3, leaf);
    oval([x + u - 1, y + v - 1], 2, 2, spring);
    dot([x + u - 1, y + v - 2], u % 2 ? red : cream, 2, 2);
    dot([x + u, y + v - 3], straw);
  }
}

export function tree(
  b: Brush,
  x: number,
  y: number,
  r: number,
  apple = false,
  sway = 0,
) {
  const { line, oval, dot } = b;
  if (b.grounded && apple) oval([x + 1, y], 8, 3, grassShadow);
  else oval([x + 1, y], r, Math.floor(r / 2), grassShadow);
  const height = Math.floor(r * 1.4);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++)
      line(
        [x + s * 2, y - 4 - i],
        [x + s * 6, y - 10 - i],
        i === 0 ? ink : darkWood,
      );
  }
  dot([x - 2, y - height], ink, 5, height + 1);
  dot([x - 1, y - height], wood, 2, height);
  dot([x - 1, y - 6], board, 1, 5);
  for (const [a, h] of [
    [-5, 1],
    [5, 1],
    [0, 2],
    [4, -4],
    [-4, -3],
    [0, -8],
  ]) {
    const wind = h < -5 ? sway : h < 0 ? Math.sign(sway) : Math.trunc(sway / 2);
    const u = x + Math.round((a * r) / 10) + wind,
      v = y - height + Math.round((h * r) / 10),
      size = Math.round(r * 0.53);
    oval([u, v], size, size, leafDark);
    oval([u, v - 1], size - 1, size - 1, leaf);
    oval([u - 1, v - 2], size - 2, size - 2, spring);
    dot([u - 2, v - size + 1], lime, 3, 2);
    dot([u + 1, v - size + 1], lime, 2, 1);
    dot([u - 2, v + 2], leaf);
    dot([u - 3, v - 1], lime, 2, 1);
    dot([u - 3, v - size + 2], bud);
    dot([u + 2, v - 2], lime, 1, 2);
    if (apple && (a === -5 || a === 4 || (a === 0 && h === 2))) {
      oval([u + 1, v + 2], 2, 2, berry);
      dot([u, v + 1], red, 3, 2);
      dot([u, v + 1], pink);
    }
  }
}

function fir(b: Brush, x: number, y: number) {
  animatedDetail(b, (brush, frame) => firBranches(brush, x, y, frame));
}

function firBranches(b: Brush, x: number, y: number, frame: number) {
  const { dot, poly, line, oval } = b;
  oval([x + 1, y], 8, 4, grassShadow);
  dot([x - 2, y - 13], ink, 5, 14);
  dot([x - 1, y - 13], wood, 2, 13);
  for (let r = 10; r >= 4; r -= 2) {
    const h = y - 4 - (10 - r) * 4;
    const tip =
      r === 4 && ((frame >= 6 && frame <= 11) || (frame >= 16 && frame <= 19))
        ? x + 1
        : x;
    poly(
      [
        [tip, h - r - 9],
        [x - r, h - 4],
        [x - r + 3, h - 4],
        [x - 2, h],
        [x + 1, h - 2],
        [x + 4, h],
        [x + r, h - 5],
      ],
      leaf,
      leafDark,
    );
    poly(
      [
        [tip, h - r - 8],
        [x - r + 2, h - 5],
        [x - 3, h - 6],
        [x, h - 3],
      ],
      spring,
      spring,
    );
    line([tip - 1, h - r - 5], [x - 3, h - r], lime);
  }
}

function fence(b: Brush, x: number, y: number) {
  const p = corner(x, y);
  const length = b.grounded ? 14 : 24;
  for (const z of [4, 8]) {
    b.line(p(0, 0, z), p(length, 0, z), ink);
    b.line(p(0, 0, z + 1), p(length, 0, z + 1), board);
    b.line(p(0, 0, z + 2), p(length, 0, z + 2), honey);
  }
  for (const u of b.grounded ? [0, length] : [0, length / 2, length]) {
    const [dx, dy] = p(u, 0);
    block(b, corner(dx, dy), 3, 3, 11);
  }
  if (b.grounded) {
    for (const z of [4, 8]) {
      b.line(p(1, 0, z), p(length - 1, 0, z), bark);
      b.line(p(1, 0, z + 1), p(length - 1, 0, z + 1), board);
      b.line(p(1, 0, z + 2), p(length - 1, 0, z + 2), honey);
    }
    b.line(p(2, 0, 4), p(length - 2, 0, 8), darkWood);
  }
}

function courtyard(b: Brush, capital: boolean, level: number) {
  const { poly, line, dot } = b;
  // Before the lane is laid, a little extra packed earth reaches in front
  // of the doorstep. It anchors the yard below the apple tree's shadow.
  const x = capital ? -2 : 0,
    y = capital ? -5 : level < 3 ? -7 : -10,
    r = capital ? 56 : 36;
  const lozenge = (half: number, surface: string, border: string) => {
    const p = corner(x, y + half / 2);
    poly([p(0, 0), p(half, 0), p(half, half), p(0, half)], surface, border);
  };
  lozenge(r, dirt, soil);
  lozenge(r - 4, sand, dirt);
  for (const [a, z] of [
    [2, 9],
    [7, 10],
    [-5, 13],
    [15, 11],
    [-19, 2],
    [-16, 4],
    [12, 7],
    [-3, 6],
  ]) {
    dot([x + a, y + z], dirt, 2);
    dot([x + a - 1, y + z + 1], pale, 2);
  }
  if (level < 3 && !capital) {
    dot([-4, 6], dirt, 3);
    dot([0, 8], pale, 2);
    dot([-1, 11], soil, 3);
    return;
  }
  // Both axes advance in integer pairs; leave the last approach clear for
  // the scene's road connectors, which exist outside this sprite.
  const path: Point[] = capital
    ? [
        [-4, 25],
        [-20, 33],
      ]
    : [
        [-14, -3],
        [-24, 2],
        [0, 14],
        [-30, 29],
      ];
  for (let i = 1; i < path.length; i++) {
    const [u, v] = path[i - 1],
      [a, z] = path[i];
    for (let n = -4; n <= 4; n++)
      line(
        [u, v + n],
        [a, z + n],
        Math.abs(n) === 4 ? soil : Math.abs(n) === 3 ? dirt : sand,
      );
  }
}
