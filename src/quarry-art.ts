import type { Ctx, Point } from "./drawing";
import { corner, pixelBrush } from "./iso-town";
import { ink, shade, timber as oak } from "./timber-art";

const granite = {
  cleft: "#423443",
  deep: "#57495a",
  flank: "#766879",
  stone: "#988996",
  chalk: "#c5b9c3",
  lip: "#ebdccf",
  sun: "#fff1d9",
};
const weathered = {
  cleft: "#302938",
  deep: "#483e51",
  flank: "#5c5060",
  stone: "#766474",
  chalk: "#99888b",
  lip: "#beaa96",
  sun: "#dfc6a9",
};

// The same back ridge remains in place when the quarry is built.
function ridge(c: Ctx, palette: typeof granite) {
  const { poly, line } = pixelBrush(c);
  const { cleft, deep, flank, stone, chalk, lip } = palette;
  const face = (tone: string, ...p: Point[]) => poly(p, tone, tone);
  // Irregular roof of the original outcrop with a fissure down the back.
  poly(
    [
      [-29, -3],
      [-27, -15],
      [-23, -18],
      [-22, -24],
      [-14, -32],
      [-4, -35],
      [6, -30],
      [10, -20],
      [16, -13],
      [17, -3],
      [7, 4],
      [-14, 3],
    ],
    deep,
    cleft,
  );
  face(
    stone,
    [-22, -22],
    [-13, -30],
    [-5, -32],
    [3, -27],
    [1, -15],
    [-16, -11],
  );
  face(flank, [-9, -24], [4, -27], [6, -16], [-1, -10], [-11, -14]);
  face(chalk, [-22, -24], [-14, -31], [-5, -34], [4, -29], [-8, -24]);
  face(lip, [-22, -24], [-13, -31], [-6, -33], [-14, -29]);
  face(deep, [-11, -26], [-8, -27], [-7, -23], [-12, -18]);
  line([-11, -29], [-9, -27], stone);
  line([-18, -24], [-14, -22], lip);
  face(
    cleft,
    [-24, -16],
    [-16, -22],
    [-10, -19],
    [-5, -23],
    [5, -26],
    [9, -19],
    [14, -14],
    [4, -9],
  );
  face(flank, [3, -20], [7, -23], [12, -12], [5, -7], [-2, -11]);
  face(stone, [5, -22], [9, -16], [4, -14], [2, -16]);
}

// Three overlapping ledges, all low and broad beside the mountain spires.
// Use the same rock contours under the mist, with dormant, tawny grass.
export function paintKnoll(c: Ctx, dormant = false, variant = 0) {
  const b = pixelBrush(c);
  const { poly, line, dot, oval } = b;
  const palette = dormant ? weathered : granite;
  const { cleft, deep, flank, stone, chalk, lip, sun } = palette;
  const [shadow, bark, moss, grass, leaf, bud] = dormant
    ? ["#474158", "#564352", "#855e4e", "#a47753", "#c29362", "#f0bf75"]
    : ["#547535", "#405229", "#67882e", "#86b833", "#bade4d", "#eff67b"];
  const face = (tone: string, ...p: Point[]) => poly(p, tone, tone);

  oval([0, 2], 34, 12, shadow);
  face(
    bark,
    [-32, 1],
    [-26, -8],
    [-8, -14],
    [22, -9],
    [31, -3],
    [33, 2],
    [23, 8],
    [5, 15],
    [-10, 14],
    [-24, 8],
  );
  face(
    moss,
    [-32, 0],
    [-9, -11],
    [30, -3],
    [26, 6],
    [3, 14],
    [-11, 12],
    [-23, 7],
  );
  ridge(c, palette);

  // The farther shoulder leans away to the shaded side.
  poly(
    [
      [7, -20],
      [14, -22],
      [23, -19],
      [29, -10],
      [28, -2],
      [18, 4],
      [8, 1],
      [4, -9],
    ],
    deep,
    cleft,
  );
  face(stone, [8, -19], [14, -21], [22, -18], [26, -12], [15, -14]);
  face(chalk, [9, -19], [14, -21], [21, -18], [16, -17]);
  face(flank, [19, -14], [24, -15], [27, -10], [26, -5], [20, -1], [18, -8]);
  line([19, -13], [24, -14], stone);
  face(cleft, [9, -18], [17, -13], [19, -5], [11, -8]);
  line([24, -10], [22, -7], deep);
  line([19, -15], [21, -17], deep);
  line([21, -17], [23, -16], lip);

  // Split overhang below the ridge, cut into terraces after excavation.
  poly(
    [
      [-31, -2],
      [-29, -12],
      [-19, -19],
      [-9, -17],
      [-2, -21],
      [7, -18],
      [10, -12],
      [8, -3],
      [2, 4],
      [-14, 7],
      [-25, 3],
    ],
    deep,
    cleft,
  );
  face(flank, [-29, -3], [-27, -12], [-16, -16], [-6, -9], [-8, 2], [-17, 4]);
  face(
    stone,
    [-29, -4],
    [-27, -12],
    [-20, -15],
    [-15, -8],
    [-19, -2],
    [-20, 1],
  );
  face(chalk, [-28, -12], [-19, -18], [-10, -16], [-15, -10], [-21, -9]);
  face(lip, [-28, -12], [-19, -18], [-14, -17], [-19, -15], [-24, -12]);
  line([-25, -12], [-22, -11], sun);
  face(cleft, [-10, -16], [-6, -13], [-5, -8], [-8, -4], [-7, -10], [-12, -11]);
  face(flank, [-5, -16], [2, -16], [8, -13], [6, -5], [-3, 0]);
  face(stone, [-7, -16], [-2, -19], [5, -17], [7, -13], [0, -12]);
  face(chalk, [-8, -16], [-2, -20], [5, -17], [-2, -15]);
  line([-6, -16], [-2, -18], lip);
  line([-21, -5], [-16, -7], flank);
  line([-20, -4], [-17, -5], chalk);

  // A low folded slab forms the front toe. Chip its corners and break up
  // long facets with narrow veins in the same granite, never gold.
  poly(
    [
      [-17, 3],
      [-13, -5],
      [-6, -8],
      [2, -7],
      [6, -12],
      [14, -14],
      [20, -8],
      [21, -2],
      [17, 5],
      [6, 9],
      [0, 8],
      [-7, 10],
      [-14, 7],
    ],
    deep,
    cleft,
  );
  face(flank, [-14, 3], [-10, -3], [-2, -2], [-3, 5], [-8, 8], [-13, 6]);
  face(stone, [-16, 2], [-12, -4], [-7, -1], [-9, 6], [-14, 4]);
  face(chalk, [-13, -4], [-6, -7], [1, -6], [-4, -2], [-9, -2]);
  line([-13, -4], [-6, -7], lip);
  line([-12, -3], [-9, -3], sun);
  face(cleft, [-3, -2], [3, -7], [1, -1], [-3, 4], [-1, -1]);
  face(stone, [3, -6], [8, -11], [13, -7], [9, 0], [4, 3], [1, 1]);
  face(flank, [10, -5], [16, -8], [19, -4], [17, 1], [9, 6], [9, 1]);
  face(chalk, [4, -7], [7, -11], [14, -13], [17, -9], [11, -7], [8, -8]);
  line([6, -9], [13, -12], lip);
  line([13, -3], [16, -6], deep);
  line([6, 1], [8, -1], chalk);

  const chip = (x: number, y: number, r: number) => {
    const p = (u: number, z: number): Point => [
      x + Math.round((r * u) / 5),
      y - Math.round((r * z) / 5),
    ];
    poly(
      [p(-5, 0), p(-4, 5), p(0, 8), p(4, 6), p(5, 1), p(1, -2)],
      deep,
      cleft,
    );
    face(stone, p(-4, 1), p(-3, 4), p(0, 3), p(-1, 0));
    face(flank, p(1, 0), p(2, 4), p(3, 5), p(4, 1));
    face(chalk, p(-3, 5), p(0, 7), p(3, 5), p(0, 4));
    dot(p(-2, 5), lip, 2);
  };
  chip(-24, 4, 5);
  chip(-28, 3, 3);
  chip(23, 3, 6);
  chip(27, 4, 3);
  chip(4, 10, 5);
  chip(-2, 11, 3);

  // Moss overhangs the bright rock lip. Tufts mark the uphill direction.
  function mossPatch(x: number, y: number, w: number) {
    for (let i = 0; i < w; i++) {
      const delta = Math.floor(i / 2);
      const h = (i * 17 + w) % 4;
      dot([x + i, y - delta], bark, 1, h + 2);
      dot([x + i, y - delta], moss, 1, h + 1);
      dot([x + i, y - 1 - delta], grass, 1, h > 1 ? 3 : 2);
      if (i % 4 < 3) dot([x + i, y - 1 - delta], leaf);
    }
    dot([x + 2, y - 2], bud, 2);
  }
  mossPatch(-21, -24, 10);
  mossPatch(-27, -11, 13);
  mossPatch(7, -8, 7);
  for (const [x, y] of [[-25, -5], [-19, -10], [-12, -24], [9, -4], [11, -6]]) {
    dot([x, y], moss, 2, 1);
    dot([x, y - 1], leaf);
  }
  function tuft(x: number, y: number) {
    line([x - 3, y - 2], [x, y + 1], bark);
    line([x + 1, y + 1], [x + 3, y - 3], bark);
    dot([x, y - 4], grass, 2, 5);
    dot([x, y - 4], leaf, 1, 3);
    dot([x - 3, y - 3], leaf, 2, 2);
    dot([x + 2, y - 2], grass, 2, 2);
    dot([x + 3, y - 3], bud);
  }
  tuft(-19, -26);
  tuft(-22, -14);
  tuft(-31, 0);
  tuft(-16, 7);
  tuft(17, 7);
  tuft(30, 0);
  for (const [x, y] of [
    [-12, 9],
    [-10, 10],
    [9, 10],
    [13, 9],
    [23, 6],
    [-22, 6],
    [-31, 2],
  ]) {
    dot([x, y], grass, 3);
    dot([x, y - 1], leaf);
  }
  for (const [x, y] of variant
    ? [
        [14, 7],
        [-21, 6],
      ]
    : [
        [-14, 7],
        [-11, 8],
        [21, 6],
      ]) {
    dot([x, y - 3], bark, 1, 4);
    dot([x - 1, y - 4], dormant ? "#c9915d" : "#fff7cf", 3, 2);
    dot([x, y - 3], dormant ? "#f5c57f" : "#ff9937");
  }
}

// The low granite knoll retains its grey-violet shoulders. The quarry
// exposes a lighter, stepped face and a compact hoist over the cutting.
export function paintHillQuarry(c: Ctx, withLoad = true) {
  const { poly, dot, line, oval } = pixelBrush(c);
  const { cleft, deep, flank, stone, chalk, lip } = granite;
  const face = (tone: string, ...p: Point[]) => poly(p, tone, tone);

  // The foot of the cut breaks into an earthen apron along the road.
  oval([0, 1], 32, 12, "#567537");
  poly(
    [
      [-31, -2],
      [-16, -12],
      [14, -10],
      [31, -1],
      [25, 4],
      [12, 10],
      [3, 15],
      [-7, 14],
      [-24, 6],
    ],
    "#ae7544",
    "#774936",
  );
  face(
    "#d9a362",
    [-29, -2],
    [-12, -11],
    [13, -7],
    [28, -1],
    [11, 8],
    [3, 13],
    [-6, 12],
    [-22, 5],
  );
  face("#876041", [-26, 0], [-13, -10], [23, -2], [18, 6], [4, 9], [-14, 7]);
  for (const [x, y] of [
    [4, 11],
    [9, 9],
    [-11, 8],
    [-1, 11],
    [1, 8],
    [25, 2],
  ]) {
    dot([x, y], oak.deep, 3, 1);
    dot([x, y - 1], oak.light, 2, 1);
  }

  ridge(c, granite);
  // Clean pick marks in the lit face of each bench.
  for (const [x, y, w, h] of [
    [-5, -14, 16, 6],
    [-10, -5, 16, 7],
    [-14, 1, 13, 5],
  ]) {
    const p = corner(x, y);
    poly([p(0, 0), p(w, 0), p(w, 0, h), p(0, 0, h)], stone, deep);
    poly([p(0, 0), p(0, 4), p(0, 4, h), p(0, 0, h)], flank, deep);
    poly([p(0, 0, h), p(w, 0, h), p(w, 4, h), p(0, 4, h)], chalk, deep);
    line(p(w - 1, 0, h), p(1, 0, h), lip);
    for (let i = 3; i < w - 2; i += 5) {
      line(p(i, 0, h - 2), p(i, 0, 1), flank);
      dot(p(i + 1, 0, h - 2), chalk, 1, 2);
      dot(p(i - 1, 0, 1), flank, 2, 1);
    }
    line(p(0, 1, h - 1), p(0, 1, 1), stone);
    line(p(w - 3, 0, h), p(w - 5, 1, h), flank);
  }
  // Broken chips at the sides of the cutting.
  for (const [x, y, r] of [
    [-26, -3, 6],
    [-22, 2, 4],
    [-30, 0, 3],
    [8, -3, 5],
  ]) {
    const p = (u: number, z: number): Point => [
      x + Math.round((r * u) / 6),
      y - Math.round((r * z) / 6),
    ];
    poly(
      [p(-6, 1), p(-5, 7), p(0, 10), p(4, 8), p(6, 2), p(1, -2)],
      deep,
      cleft,
    );
    face(stone, p(-5, 2), p(-4, 7), p(1, 5), p(0, 0));
    face(flank, p(2, 0), p(2, 5), p(4, 6), p(5, 2));
    face(chalk, p(-4, 7), p(0, 9), p(4, 7), p(1, 5));
  }

  // A pair of finished blocks on wooden skids and a third in the sling.
  for (const v of [0, 5]) {
    const x = -9 + v,
      y = 12 - Math.floor(v / 2);
    line([x - 9, y - 4], [x, y], shade);
    line([x - 9, y - 5], [x, y - 1], oak.board);
  }
  block(c, -7, 10, 9, 7, 5);
  block(c, -7, 5, 9, 7, 5);

  // Split-braced oak post. The boom and ropes frame the pale suspended
  // block against the shadowed gap between the knoll and the windlass.
  function strut(a: Point, b: Point) {
    const [x, y] = a,
      [u, v] = b;
    for (const [i, tone] of [ink, oak.deep, oak.wood, oak.rim, shade].entries())
      line([x + i - 2, y], [u + i - 2, v], tone);
  }
  oval([16, 4], 10, 3, "#724630");
  strut([25, 1], [16, -19]);
  strut([9, 8], [15, -14]);
  strut([16, 5], [16, -40]);
  line([14, 5], [18, 5], ink);
  line([15, 4], [17, 4], oak.board);
  for (const z of [-20, -5]) {
    dot([13, z], shade, 7, 3);
    dot([14, z + 1], oak.rim, 4, 1);
  }
  strut([16, -18], [1, -40]);
  line([1, -42], [16, -21], oak.board);
  for (const [i, tone] of [
    ink,
    oak.deep,
    oak.wood,
    oak.board,
    oak.rim,
    ink,
  ].entries()) {
    line([-5, -42 - i], [23, -28 - i], tone);
  }
  line([-5, -47], [-5, -42], ink);
  dot([-4, -46], oak.board, 2, 4);
  line([23, -33], [23, -28], ink);
  line([0, -46], [16, -41], shade);
  line([0, -47], [16, -42], oak.rim);
  for (const [x, y] of [
    [0, -42],
    [16, -34],
  ]) {
    oval([x, y], 3, 3, ink);
    oval([x, y], 2, 2, oak.board);
    dot([x - 1, y - 1], oak.light);
    dot([x, y], shade);
  }
  if (withLoad) paintQuarryLoad(c, 0);

  // The open wheel stays legible at native size.
  const wheel = [
    "....ooooo....",
    "..ooLLLLLoo..",
    ".oLLwwbwwLLo.",
    ".oLw..b..wLo.",
    "oLw.w.b.w.wbo",
    "oLw..owo..wbo",
    "oLbbboyobbbbo",
    "omw..owo..wbo",
    "omw.w.b.w.wbo",
    ".omw..b..wbo.",
    ".ommwwbwwbbo.",
    "..oombbbboo..",
    "....ooooo....",
  ];
  const rim: Record<string, string> = {
    o: ink,
    L: oak.rim,
    w: oak.wood,
    b: shade,
    m: oak.board,
    y: oak.light,
  };
  wheel.forEach((row, v) => {
    for (let u = 0; u < row.length; u++)
      if (row[u] !== ".") dot([12 + u, -18 + v], rim[row[u]]);
  });
  for (const [x, y] of [
    [-26, 3],
    [24, 4],
    [11, 7],
    [-21, -22],
    [-13, -30],
  ]) {
    dot([x - 2, y - 1], "#366a36", 5, 2);
    dot([x - 1, y - 3], "#64942e", 2, 3);
    dot([x + 1, y - 2], "#aac942", 2, 1);
  }
}

function block(c: Ctx, x: number, y: number, w: number, d: number, h: number) {
  const { poly, line, dot } = pixelBrush(c);
  const { cleft, deep, flank, stone, chalk, lip, sun } = granite;
  const p = corner(x, y);
  poly([p(0, 0), p(w, 0), p(w, 0, h), p(0, 0, h)], chalk, cleft);
  poly([p(0, 0), p(0, d), p(0, d, h), p(0, 0, h)], flank, cleft);
  poly([p(0, 0, h), p(w, 0, h), p(w, d, h), p(0, d, h)], lip, deep);
  line(p(w - 1, 0, h), p(1, 0, h), sun);
  line(p(0, 1, h - 1), p(0, d - 1, h - 1), stone);
  line(p(w - 1, 0, 1), p(1, 0, 1), stone);
  dot(p(3, 0, 2), lip, 2);
}

export function paintQuarryLoad(c: Ctx, rise: number) {
  const { line, oval, dot } = pixelBrush(c);
  line([-1, -41], [-1, -26 - rise], ink);
  line([0, -41], [0, -26 - rise], oak.light);
  line([1, -41], [1, -26 - rise], shade);
  c.save();
  c.translate(0, -rise);
  oval([0, -26], 2, 2, shade);
  dot([0, -27], oak.rim);
  line([0, -25], [-5, -19], ink);
  line([0, -25], [5, -19], ink);
  line([-1, -25], [-6, -19], oak.rim);
  line([1, -25], [6, -19], oak.rim);
  block(c, 0, -11, 7, 7, 5);
  for (const x of [-5, 5]) {
    line([x, -19], [x, -13], ink);
    line([x + 1, -19], [x + 1, -13], oak.rim);
  }
  c.restore();
}
