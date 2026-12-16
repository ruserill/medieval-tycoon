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

function pixelBrush(c: CanvasRenderingContext2D, grounded = false) {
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
  return { dot, line, poly, oval, grounded };
}

// A corner touches the ground at x,y. u runs back along the gable wall,
// v along the roof ridge. Flip the plan (never the light) for a facing door.
function corner(x: number, y: number, flip = false) {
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
function reedBundles(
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

type HouseKind = "cottage" | "hall" | "guest" | "barn";
function house(
  b: Brush,
  x: number,
  y: number,
  kind: HouseKind,
  level: number,
  colour: string,
) {
  const { line, poly, dot } = b;
  const flip = kind === "guest" || kind === "barn",
    barn = kind === "barn",
    hall = kind === "hall";
  const rich = level >= 10 && !flip;
  const w = hall ? 28 : barn ? 20 : flip ? 16 : rich ? 28 : 24;
  const d = hall
    ? 28
    : barn
      ? 18
      : flip
        ? level === 1
          ? 14
          : 20
        : rich
          ? 26
          : level === 1
            ? 20
            : 24;
  const h = hall ? (rich ? 26 : 23) : barn ? 19 : flip ? 19 : rich ? 24 : 21;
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
  // Recessed plank doors with wooden braces. No hinges, metal or glass.
  const half = barn ? mid - 3 : rich || hall ? 6 : 4,
    tall = flip ? 15 : 17;
  poly(
    [
      p(mid - half, 0),
      p(mid + half, 0),
      p(mid + half, 0, tall),
      p(mid - half, 0, tall),
    ],
    flip ? darkWood : wood,
  );
  for (let i = mid - half + 2; i < mid + half; i += 3)
    line(p(i, 0, 1), p(i, 0, tall - 1), flip ? wood : darkWood);
  if (barn) {
    for (const dir of [-1, 1]) {
      line(p(mid, 0, 1), p(mid + dir * half, 0, tall), honey);
      line(p(mid, 0, tall), p(mid + dir * half, 0, 1), honey);
    }
    line(p(mid, 0, 0), p(mid, 0, tall), ink);
  } else {
    for (const z of [3, tall - 3])
      line(p(mid - half + 1, 0, z), p(mid + half - 1, 0, z), bark);
    dot(p(mid - half + 2, 0, 6), b.grounded ? honey : pale, 2, 2);
  }
  if (b.grounded) {
    if (flip || level < 3) {
      // A low timber sill and a plain wooden step directly on the path.
      const k = half + 1;
      poly(
        [
          p(mid - k, 0, 1),
          p(mid + k, 0, 1),
          p(mid + k, -3, 1),
          p(mid - k, -3, 1),
        ],
        board,
        bark,
      );
      line(p(mid - k, -2, 1), p(mid + k, -2, 1), honey);
    }
    if (!barn) {
      line(p(mid + half + 1, 0, 2), p(mid + half + 1, 0, tall), bark);
      line(p(mid - half - 1, 0, 2), p(mid - half - 1, 0, tall), bark);
      line(
        p(mid - half - 1, 0, tall + 1),
        p(mid + half + 1, 0, tall + 1),
        bark,
      );
      line(
        p(mid - half + 1, 0, tall - 2),
        p(mid + half - 1, 0, tall - 2),
        board,
      );
      line(p(mid - half + 1, 0, 1), p(mid + half - 1, 0, 1), honey);
    }
  }
  const storeWood = b.grounded && level >= 8 && !flip;
  const sill = storeWood ? 10 : 5,
    top = flip ? 12 : storeWood ? 16 : 14,
    side = d / 2;
  if ((!barn && level >= 2) || hall) {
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
  if (rich) {
    // A projecting hayloft changes the late silhouette while keeping the
    // building a single dwelling with straw roofing.
    const [dx, dy] = p(0, d - 8, h + 5);
    const dormer = corner(dx + 1, dy, true);
    block(b, dormer, 10, 8, 10, honey, board, wood, true);
    poly([dormer(0, 0, 10), dormer(5, 0, 17), dormer(10, 0, 10)], honey, bark);
    poly(
      [dormer(3, 0, 3), dormer(3, 0, 10), dormer(7, 0, 10), dormer(7, 0, 3)],
      bark,
    );
    line(dormer(2, 0, 3), dormer(8, 0, 3), pale);
    thatch(b, dormer, 10, 8, 10, 8, true);
  }
  if (level >= 3 && !flip) {
    // Stairs and a veranda run parallel to the façade.
    const porch = rich ? 11 : hall ? 9 : 7;
    for (let step = 0; step < 3; step++) {
      const height = 3 - step,
        v = -2 * step;
      poly(
        [
          p(mid - porch, v, height),
          p(mid + porch, v, height),
          p(mid + porch, v - 2, height),
          p(mid - porch, v - 2, height),
        ],
        board,
        bark,
      );
      line(p(mid - porch, v - 1, height), p(mid + porch, v - 1, height), honey);
    }
    for (const u of [mid - porch + 1, mid + porch - 1]) {
      line(p(u, -4, 3), p(u, -4, tall + 1), ink);
      line(p(u + 1, -4, 3), p(u + 1, -4, tall + 1), board);
    }
    poly(
      [
        p(mid - porch - 1, 0, tall + 3),
        p(mid + porch + 1, 0, tall + 3),
        p(mid + porch + 1, -6, tall),
        p(mid - porch - 1, -6, tall),
      ],
      rich ? colour : wood,
    );
    line(p(mid - porch, -5, tall + 1), p(mid + porch, -5, tall + 1), honey);
    for (let u = mid - porch + 3; u < mid + porch; u += 4)
      line(p(u, 0, tall + 3), p(u, -5, tall + 1), darkWood);
  }
  if (storeWood) {
    // Set the stack farther along the elder's longer wall, clear of the arch.
    stackedFirewood(b, (u, v, z) => p(u, v + (hall ? 4 : 0), z));
  }
  return p(mid, Math.floor(d / 2), peak);
}

/** Paint one of the first eleven settlement ranks into the translated frame. */
export function paintIsoTown(
  c: CanvasRenderingContext2D,
  capital: boolean,
  level: number,
  colour: string,
  withYard = false,
) {
  const b = pixelBrush(c, withYard);
  if (!withYard) courtyard(b, capital, level);
  if (capital) {
    const chief = house(b, -28, -5, "hall", level, colour);
    pennant(b, chief, colour);
    const guest = house(b, 42, -5, level >= 9 ? "barn" : "guest", level, teal);
    if (level >= 7) belfry(b, guest);
    hearth(b);
    if (level >= 4) portal(b, colour);
    if (level === 5) chest(b, -45, 19);
    if (withYard && level >= 6) haystack(b, -43, 19);
    if (!withYard && level >= 6 && level < 9) sheaves(b, -43, 19);
    if (!withYard && level >= 8) woodpile(b, 32, 23);
    if (level >= 11) {
      fir(b, -75, 4);
      tree(b, 77, 2, 8);
      if (!withYard) flowers(b, -54, 13);
    }
  } else {
    house(b, 0, -1, "cottage", level, teal);
    if (level >= 11) {
      if (withYard) {
        fir(b, -75, 0);
        tree(b, -48, -14, 9);
      } else {
        fir(b, -65, 3);
        tree(b, -45, 0, 9);
        flowers(b, -49, 12);
      }
    } else tree(b, withYard ? -74 : -50, withYard ? 0 : 3, 12, true);
    if (level >= 9) house(b, 57, withYard ? 8 : 10, "barn", level, teal);
    if (withYard && level >= 6) haystack(b, 34, 21);
    else if (!withYard && level >= 6 && level < 9) sheaves(b, 49, 6);
    else if (level >= 4 && level < 6)
      fence(b, withYard ? 51 : 61, withYard ? -12 : 7);
    else if (level < 4) flowers(b, withYard ? 71 : 45, withYard ? 0 : 2);
    if (level === 5) chest(b, withYard ? -40 : 14, withYard ? 19 : 27);
    else if (level === 6) pig(b, withYard ? -40 : 14, withYard ? 20 : 24);
    else if (level === 7) well(b, withYard ? -39 : 17, withYard ? 22 : 28);
    else if (!withYard && level >= 8) woodpile(b, 16, 25);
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

function portal(b: Brush, colour: string) {
  const { line, poly, dot } = b;
  const p = corner(-2, 33);
  for (const u of [18, 0]) {
    const [x, y] = p(u, 0);
    block(b, corner(x, y), 3, 3, 18);
    line([x - 2, y - 13], [x + (u === 0 ? -8 : 5), y - 17], bark);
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

function hearth(b: Brush) {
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

// Store split billets across the right-hand wall, cut faces out. The same
// wall projection sets the sill, log ends and contact shadow, so the stack
// remains planted when the house gains a loft.
function stackedFirewood(b: Brush, p: Plan) {
  const { oval, line, poly, dot } = b;
  poly([p(0, 1), p(-8, 1), p(-8, 17), p(0, 17)], "#965928", "#995c2a");
  for (const [v, z] of [
    [14, 2],
    [10, 2],
    [6, 2],
    [2, 2],
    [12, 6],
    [8, 6],
    [4, 6],
  ]) {
    const end = p(-7, v, z);
    for (let i = -2; i <= 2; i++)
      line(
        p(0, v, z + i),
        p(-7, v, z + i),
        [ink, bark, wood, board, ink][i + 2],
      );
    line(p(-1, v, z + 1), p(-4, v, z + 1), honey);
    oval(end, 2, 2, ink);
    dot([end[0] - 1, end[1] - 1], honey, 3, 3);
    dot([end[0] - 1, end[1] - 1], pale, 2);
    dot(end, board);
  }
}

// A single rick of loose hay. Light tufts follow the slope of the heap;
// the short upright peg at the summit holds the straw against the wind.
function haystack(b: Brush, x: number, y: number) {
  const { oval, line, poly, dot } = b;
  const a = (u: number, z: number): Point => [x + u, y - z];
  oval(a(1, 0), 12, 5, "#708231");
  oval(a(0, 1), 11, 4, "#744c20");
  line(a(-1, 15), a(-1, 21), bark);
  line(a(0, 15), a(0, 20), board);
  poly(
    [
      a(-11, 1),
      a(-10, 6),
      a(-7, 12),
      a(-4, 15),
      a(-3, 18),
      a(0, 19),
      a(3, 17),
      a(5, 13),
      a(8, 10),
      a(10, 6),
      a(11, 1),
      a(8, -1),
      a(3, -2),
      a(-3, -2),
      a(-8, -1),
    ],
    "#d48125",
    "#694023",
  );
  poly(
    [
      a(-10, 2),
      a(-8, 8),
      a(-5, 13),
      a(-2, 17),
      a(1, 17),
      a(5, 12),
      a(8, 7),
      a(6, 5),
      a(8, 2),
      a(3, 0),
      a(-5, 0),
    ],
    "#eea529",
    "#eea529",
  );
  poly(
    [
      a(-9, 3),
      a(-7, 10),
      a(-2, 17),
      a(1, 17),
      a(4, 11),
      a(2, 9),
      a(5, 4),
      a(1, 2),
      a(-5, 1),
    ],
    straw,
    straw,
  );
  for (const [u, z] of [
    [-2, 16],
    [0, 17],
    [-4, 13],
    [1, 13],
    [-5, 10],
    [-2, 10],
    [3, 9],
    [-6, 7],
    [-2, 6],
    [2, 6],
    [5, 7],
    [-7, 4],
    [1, 4],
    [7, 4],
    [8, 8],
  ]) {
    const out = u + Math.sign(u);
    line(a(u, z), a(out, z - 3), u < 2 ? pale : straw);
    dot(a(u - 1, z - 2), u < 2 ? "#edac27" : ochre);
    if (u < 0) dot(a(u, z), sun);
  }
  for (const [u, z] of [
    [-10, 2],
    [-7, 1],
    [-3, 1],
    [0, 0],
    [4, 1],
    [7, 2],
    [9, 4],
  ]) {
    line(a(u, z), a(u + Math.sign(u), z - 2), u < 4 ? straw : ochre);
  }
  // The loose skirt overlaps a darker second layer. The tufts hang in
  // groups instead of converging on a mathematically smooth cone.
  for (const [u, z] of [
    [-8, 8],
    [-6, 7],
    [-4, 7],
    [-2, 6],
    [1, 6],
    [3, 7],
    [5, 7],
    [7, 8],
  ]) {
    const s = Math.sign(u);
    line(a(u, z), a(u + s, z - 3), u > 3 ? rust : "#d17c23");
    line(a(u - s, z + 4), a(u + s, z + 1), u < 2 ? pale : straw);
    dot(a(u, z - 1), ochre, 2);
    line(a(u, z + 2), a(u + s, z), u < 0 ? straw : "#efab2e");
  }
  for (const [u, z] of [
    [-5, 13],
    [-3, 14],
    [1, 15],
    [3, 13],
    [5, 11],
  ]) {
    line(a(u, z), a(u + Math.sign(u), z - 3), u < 1 ? "#efb22f" : "#cc7520");
    line(a(u - 1, z + 1), a(u + Math.sign(u) - 1, z - 2), u < 1 ? sun : pale);
  }
  line(a(-2, 17), a(-5, 20), ochre);
  line(a(0, 17), a(3, 19), straw);
  dot(a(-2, 17), sun, 3);
  dot(a(-2, 16), rust, 5);
  dot(a(-2, 16), ochre, 2);
  dot(a(-12, 0), ochre, 2);
  dot(a(7, -2), straw, 3);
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

function chest(b: Brush, x: number, y: number) {
  const { line, oval, dot } = b;
  const p = corner(x + 4, y);
  oval([x + 1, y - 2], 13, 6, grassShadow);
  block(b, p, 15, 8, 7, bark, wood, darkWood);
  for (const u of [2, 12]) line(p(u, 0, 1), p(u, 0, 7), straw);
  for (let z = 8; z < 13; z++)
    line(p(0, 8, z), p(15, 8, z), z === 8 || z === 12 ? ink : wood);
  line(p(0, 8, 11), p(15, 8, 11), honey);
  for (const [u, v] of [
    [11, 6],
    [8, 5],
    [6, 5],
    [4, 5],
    [11, 3],
    [8, 2],
    [5, 3],
    [3, 2],
    [7, 4],
    [1, 1],
    [-3, 0],
    [-6, 1],
    [-7, -1],
  ]) {
    const [cx, cy] = p(u, v, u > 0 ? 7 + Math.floor(v / 2) : 2);
    oval([cx, cy], 2, 2, rust);
    oval([cx, cy - 1], 2, 1, straw);
    dot([cx - 1, cy - 2], sun, 2, 1);
  }
  dot(p(8, 0, 6), straw, 3, 3);
}

function pig(b: Brush, x: number, y: number) {
  const { dot, oval, line, poly } = b;
  oval([x + 1, y], 11, 5, grassShadow);
  for (const u of [-5, 5]) {
    dot([x + u - 1, y - 5], ink, 4, 6);
    dot([x + u, y - 5], red, 2, 5);
  }
  line([x + 8, y - 10], [x + 11, y - 13], berry);
  dot([x + 9, y - 14], berry, 2, 1);
  oval([x + 1, y - 8], 10, 6, ink);
  oval([x + 1, y - 8], 9, 5, red);
  oval([x + 1, y - 9], 8, 4, pink);
  oval([x - 5, y - 7], 6, 6, ink);
  oval([x - 5, y - 7], 5, 5, pink);
  poly(
    [
      [x - 10, y - 9],
      [x - 11, y - 14],
      [x - 7, y - 12],
    ],
    red,
  );
  poly(
    [
      [x - 3, y - 11],
      [x + 2, y - 13],
      [x, y - 8],
    ],
    red,
  );
  dot([x - 5, y - 9], ink, 1, 2);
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
  thatch(b, corner(x, y - 18), 8, 8, 0, 7);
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

function flowers(b: Brush, x: number, y: number) {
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

function tree(b: Brush, x: number, y: number, r: number, apple = false) {
  const { line, oval, dot } = b;
  oval([x + 1, y], r, Math.floor(r / 2), grassShadow);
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
    const u = x + Math.round((a * r) / 10),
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
  const { dot, poly, line, oval } = b;
  oval([x + 1, y], 8, 4, grassShadow);
  dot([x - 2, y - 13], ink, 5, 14);
  dot([x - 1, y - 13], wood, 2, 13);
  for (let r = 10; r >= 4; r -= 2) {
    const h = y - 4 - (10 - r) * 4;
    poly(
      [
        [x, h - r - 9],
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
        [x, h - r - 8],
        [x - r + 2, h - 5],
        [x - 3, h - 6],
        [x, h - 3],
      ],
      spring,
      spring,
    );
    line([x - 1, h - r - 5], [x - 3, h - r], lime);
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
