import type { Ctx, Point } from "./drawing";
import { corner, pixelBrush } from "./iso-town";
import { ink, shade, timber as oak } from "./timber-art";

// The low granite knoll retains its grey-violet shoulders. The quarry
// exposes a lighter, stepped face and a compact hoist over the cutting.
export function paintHillQuarry(c: Ctx) {
  const { poly, dot, line, oval } = pixelBrush(c);
  const cleft = "#423443",
    deep = "#57495a",
    flank = "#766879",
    stone = "#988996",
    chalk = "#c5b9c3",
    lip = "#ebdccf",
    sun = "#fff1d9";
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
  function block(x: number, y: number, w: number, d: number, h: number) {
    const p = corner(x, y);
    poly([p(0, 0), p(w, 0), p(w, 0, h), p(0, 0, h)], chalk, cleft);
    poly([p(0, 0), p(0, d), p(0, d, h), p(0, 0, h)], flank, cleft);
    poly([p(0, 0, h), p(w, 0, h), p(w, d, h), p(0, d, h)], lip, deep);
    line(p(w - 1, 0, h), p(1, 0, h), sun);
    line(p(0, 1, h - 1), p(0, d - 1, h - 1), stone);
    line(p(w - 1, 0, 1), p(1, 0, 1), stone);
    dot(p(3, 0, 2), lip, 2);
  }
  for (const v of [0, 5]) {
    const x = -9 + v,
      y = 12 - Math.floor(v / 2);
    line([x - 9, y - 4], [x, y], shade);
    line([x - 9, y - 5], [x, y - 1], oak.board);
  }
  block(-7, 10, 9, 7, 5);
  block(-7, 5, 9, 7, 5);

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
  line([-1, -41], [-1, -26], ink);
  line([0, -41], [0, -26], oak.light);
  line([1, -41], [1, -26], shade);
  oval([0, -26], 2, 2, shade);
  dot([0, -27], oak.rim);
  line([0, -25], [-5, -19], ink);
  line([0, -25], [5, -19], ink);
  line([-1, -25], [-6, -19], oak.rim);
  line([1, -25], [6, -19], oak.rim);
  block(0, -11, 7, 7, 5);
  for (const x of [-5, 5]) {
    line([x, -19], [x, -13], ink);
    line([x + 1, -19], [x + 1, -13], oak.rim);
  }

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
