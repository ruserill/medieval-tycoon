import { clothColours } from "./heraldry";
import type { Banner } from "./world";
import type { Ctx, Point } from "./drawing";
import { corner, pixelBrush } from "./iso-town";
import { ink, shade, timber as oak } from "./timber-art";

const crack = "#433446",
  core = "#5b4b60",
  slate = "#776779",
  stone = "#9d8b98",
  lilac = "#c5b3b7",
  sun = "#f0ddc4";
const bronze = "#964020",
  orange = "#ef8415",
  gold = "#ffbf20",
  light = "#fff092";

const mast = -22,
  head = -52;
export function paintRoyalFlag(
  c: Ctx,
  fold?: (u: number) => number,
  banner: Banner = "amber",
) {
  const dye = clothColours(banner);
  const { dot, poly, line } = pixelBrush(c);
  const plane = (colour: string, ...points: Point[]) =>
    poly(points, colour, colour);
  const cloth = (u: number, v: number): Point => [
    mast - u,
    head + v + (fold?.(u) ?? 0),
  ];
  poly(
    [
      cloth(1, 2),
      cloth(5, 1),
      cloth(11, 3),
      cloth(18, 2),
      cloth(14, 8),
      cloth(18, 13),
      cloth(11, 14),
      cloth(6, 12),
      cloth(1, 13),
    ],
    dye.edge,
  );
  plane(
    dye.shade,
    cloth(2, 3),
    cloth(6, 2),
    cloth(11, 4),
    cloth(16, 3),
    cloth(13, 8),
    cloth(16, 12),
    cloth(10, 12),
    cloth(6, 11),
    cloth(2, 12),
  );
  plane(
    dye.cloth,
    cloth(2, 3),
    cloth(6, 2),
    cloth(10, 4),
    cloth(8, 9),
    cloth(5, 9),
    cloth(2, 11),
  );
  line(cloth(8, 4), cloth(10, 12), dye.crease);
  line(cloth(13, 4), cloth(16, 3), dye.light);
  line(cloth(3, 3), cloth(3, 11), gold);
  line(cloth(3, 3), cloth(6, 2), light);
  line(cloth(12, 12), cloth(15, 12), gold);
  plane(gold, cloth(5, 7), cloth(7, 4), cloth(10, 7), cloth(7, 10));
  line(cloth(5, 7), cloth(7, 4), light);
  dot(cloth(7, 7), light, 2);
}

// Ground contact (56,98), 96 × 48 dimetric tile. The tracks and porch
// share a floor grid. Each post sits below a load on the same axis.
export function paintRoyalMine(c: Ctx, banner: Banner = "amber") {
  const { dot, line, poly, oval } = pixelBrush(c);
  const plane = (colour: string, ...points: Point[]) =>
    poly(points, colour, colour);
  const p = corner(2, 9);
  oval([1, 0], 34, 12, "#5d7838");
  plane(
    "#765337",
    [-32, 1],
    [-28, -7],
    [5, -15],
    [29, -5],
    [27, 4],
    [12, 10],
    [5, 11],
    [-3, 14],
    [-16, 11],
    [-22, 6],
    [-29, 6],
  );
  plane(
    "#ac6c3e",
    [-29, 4],
    [-14, -3],
    [9, 0],
    [12, 7],
    [1, 12],
    [-6, 14],
    [-17, 10],
  );
  plane("#774334", [-26, 3], [-16, -4], [5, 6], [-6, 13]);
  line([-25, 7], [-15, 12], "#b87a42");
  line([-14, 12], [-8, 14], "#d0914f");
  line([0, 5], [6, 9], "#6d4234");
  // One split outcrop. The lower edge follows the excavated mouth
  // instead of putting a complete rock behind a flat false door.
  poly(
    [
      [-31, -2],
      [-29, -16],
      [-24, -22],
      [-21, -34],
      [-12, -41],
      [-6, -49],
      [4, -52],
      [12, -50],
      [19, -43],
      [21, -28],
      [29, -24],
      [32, -14],
      [31, -5],
      [25, 1],
      [16, 5],
      [6, 7],
      [4, -14],
      [-17, -25],
      [-22, -19],
      [-21, -2],
      [-27, 1],
    ],
    core,
    crack,
  );
  plane(
    slate,
    [-28, -7],
    [-27, -16],
    [-22, -23],
    [-20, -33],
    [-10, -41],
    [4, -42],
    [0, -35],
    [-8, -29],
    [-21, -21],
  );
  plane(
    stone,
    [-20, -33],
    [-11, -40],
    [-6, -48],
    [1, -44],
    [-1, -37],
    [-8, -31],
    [-15, -30],
  );
  plane(
    lilac,
    [-11, -41],
    [-5, -48],
    [4, -51],
    [11, -49],
    [15, -45],
    [7, -44],
    [0, -40],
  );
  plane(sun, [-9, -42], [-5, -48], [4, -51], [0, -48]);
  plane(
    slate,
    [1, -40],
    [8, -43],
    [16, -44],
    [9, -39],
    [5, -33],
    [-5, -27],
    [-4, -33],
  );
  plane(stone, [7, -38], [11, -42], [17, -43], [14, -39], [8, -36]);
  plane(crack, [5, -32], [8, -35], [15, -38], [10, -32], [8, -29], [9, -22]);
  plane(
    slate,
    [14, -32],
    [18, -39],
    [19, -31],
    [17, -27],
    [16, -21],
    [10, -20],
  );
  line([-7, -45], [-4, -43], stone);
  line([12, -46], [16, -44], lilac);
  line([3, -48], [6, -46], stone);
  plane(
    slate,
    [14, -32],
    [17, -36],
    [18, -34],
    [13, -30],
    [12, -27],
    [10, -28],
  );
  plane(stone, [15, -32], [18, -35], [18, -33], [14, -30]);
  line([15, -32], [18, -35], lilac);
  line([9, -27], [13, -29], core);
  line([18, -31], [19, -27], crack);
  // A continuous fissure over the crown. The lip is lit above it, the
  // body of ore narrows and disappears into the cut on the far side.
  plane(
    bronze,
    [-21, -28],
    [-18, -35],
    [-9, -39],
    [-5, -43],
    [3, -43],
    [7, -46],
    [13, -46],
    [19, -42],
    [17, -39],
    [12, -41],
    [6, -40],
    [3, -38],
    [-4, -38],
    [-8, -34],
    [-14, -33],
  );
  plane(
    orange,
    [-20, -31],
    [-17, -35],
    [-9, -38],
    [-5, -42],
    [3, -42],
    [7, -45],
    [13, -45],
    [18, -42],
    [18, -40],
    [12, -43],
    [8, -42],
    [4, -39],
    [-5, -39],
    [-8, -35],
    [-15, -34],
  );
  plane(
    gold,
    [-18, -33],
    [-13, -37],
    [-9, -37],
    [-5, -41],
    [3, -42],
    [7, -45],
    [13, -45],
    [17, -42],
    [10, -43],
    [5, -42],
    [2, -40],
    [-5, -40],
    [-9, -36],
    [-14, -35],
  );
  line([-17, -34], [-10, -37], light);
  line([-10, -37], [-5, -42], light);
  line([-5, -42], [2, -42], light);
  line([6, -44], [10, -45], light);
  line([-12, -36], [-14, -38], gold);
  line([-12, -36], [-14, -37], light);
  line([9, -43], [10, -39], gold);
  dot([10, -40], orange, 2);
  dot([-6, -42], "#fffde4", 3, 2);
  // Facets above the eaves and the shaded return at the right shoulder.
  plane(stone, [-19, -29], [-12, -32], [-7, -31], [-12, -27], [-17, -26]);
  plane(slate, [-17, -26], [-11, -27], [-7, -31], [-6, -28], [-11, -24]);
  plane(lilac, [-19, -30], [-12, -33], [-11, -32], [-16, -30]);
  plane(stone, [-28, -14], [-27, -19], [-23, -23], [-22, -17], [-25, -12]);
  plane(
    crack,
    [1, -27],
    [7, -31],
    [6, -24],
    [12, -26],
    [17, -22],
    [18, -13],
    [9, -5],
    [3, -2],
  );
  plane(
    core,
    [8, -15],
    [13, -22],
    [15, -26],
    [23, -27],
    [29, -23],
    [32, -13],
    [30, -4],
    [20, 3],
    [11, 4],
  );
  plane(
    slate,
    [11, -13],
    [15, -24],
    [26, -20],
    [28, -12],
    [24, -9],
    [21, -2],
    [14, 2],
  );
  plane(stone, [12, -13], [16, -25], [25, -23], [20, -17], [19, -12]);
  plane(
    lilac,
    [15, -24],
    [18, -27],
    [23, -27],
    [29, -23],
    [24, -21],
    [20, -21],
  );
  line([16, -25], [19, -27], sun);
  line([28, -23], [32, -14], crack);
  line([23, -28], [29, -24], crack);
  line([20, -27], [23, -27], sun);
  plane(core, [21, -10], [24, -15], [28, -11], [29, -5], [24, 0]);
  plane(slate, [26, -11], [29, -15], [30, -10], [26, -7]);
  line([26, -11], [29, -14], stone);
  plane(crack, [23, -10], [25, -16], [29, -17], [28, -12], [25, -8]);
  plane(
    bronze,
    [12, -10],
    [15, -17],
    [20, -20],
    [22, -23],
    [26, -24],
    [30, -20],
    [31, -14],
    [28, -16],
    [24, -19],
    [21, -16],
    [17, -15],
  );
  plane(
    orange,
    [13, -11],
    [15, -17],
    [21, -20],
    [23, -23],
    [26, -23],
    [30, -20],
    [30, -17],
    [25, -21],
    [20, -17],
    [17, -16],
  );
  plane(
    gold,
    [15, -15],
    [17, -18],
    [21, -19],
    [24, -23],
    [26, -23],
    [30, -19],
    [25, -21],
    [20, -18],
  );
  line([15, -17], [20, -19], light);
  line([21, -20], [24, -23], light);
  dot([24, -23], light, 3);
  line([18, -18], [17, -21], gold);
  // Recessed gallery. The opening and the receding cut share the same
  // floor as the sleepers. Amber light comes from inside the return.
  const f = (u: number, z: number) => p(u, 0, z);
  poly([f(0, 0), f(24, 0), f(24, 21), f(0, 21)], "#1f1826");
  plane("#4e2e30", f(23, 0), f(23, 20), p(23, 7, 17), p(23, 7));
  plane("#815032", f(22, 0), f(22, 7), p(22, 7, 11), p(22, 7));
  plane("#4d2927", p(19, 5), p(19, 5, 14), p(8, 5, 14), p(8, 5));
  plane("#1b1323", p(17, 5), p(17, 5, 12), p(9, 5, 12), p(9, 5));
  plane("#44272b", f(2, 0), f(23, 0), p(23, 7), p(7, 7));
  plane("#6a3b2e", f(3, 0), f(16, 0), p(15, 6), p(9, 6));
  line(p(17, 4, 10), p(17, 4, 1), oak.wood);
  dot(p(18, 4, 9), orange, 3, 5);
  dot(p(18, 4, 8), light, 2, 3);
  line(p(19, 4, 11), p(16, 4, 11), oak.wood);
  // Wooden sleepers are flush with the ground. Their exposed ends
  // catch more light than the section beneath the overhang.
  for (const v of [-10, -6, -2, 2, 6]) {
    line(p(4, v), p(19, v), v < 0 ? shade : ink);
    line(p(4, v, 1), p(19, v, 1), v < 0 ? oak.wood : shade);
  }
  for (const u of [7, 17]) {
    line(p(u, -11), p(u, 7), ink);
    line(p(u, -11, 1), p(u, 7, 1), oak.wood);
    line(p(u, -11, 2), p(u, -1, 2), oak.rim);
    line(p(u, -10, 1), p(u, -2, 1), oak.board);
    line(p(u, 0, 2), p(u, 7, 2), oak.board);
  }
  // Sawn oak tunnel lining with a jointed post on each jamb. Above
  // this a short triangular roof runs into the rough edge at v=10.
  poly([p(0, 0), p(0, 11), p(0, 11, 20), p(0, 0, 20)], oak.deep);
  for (const z of [1, 6, 11, 16]) {
    line(p(0, 0, z), p(0, 11, z), shade);
    line(p(0, 0, z + 1), p(0, 10, z + 1), oak.wood);
  }
  for (const u of [-1, 21]) {
    const j = u < 0 ? 1 : -1;
    poly([f(u, 0), f(u + 4, 0), f(u + 4, 20), f(u, 20)], oak.board);
    plane(shade, f(u, 0), p(u, 3), p(u, 3, 20), f(u, 20));
    line(p(u, 1, 1), p(u, 1, 16), oak.wood);
    line(f(u + 3, 1), f(u + 3, 18), oak.rim);
    line(f(u + 1, 1), f(u + 1, 17), oak.wood);
    line(f(u + 2, 1), f(u + 2, 5), oak.rim);
    const v = u < 0 ? 2 : 22;
    for (const [i, tone] of [
      shade,
      oak.wood,
      oak.board,
      oak.rim,
      ink,
    ].entries()) {
      line(f(v, 12 + i), f(v + 5 * j, 17 + i), tone);
    }
  }
  poly([f(-1, 17), f(25, 17), f(25, 22), f(-1, 22)], oak.board);
  line(f(-1, 21), f(25, 21), oak.rim);
  line(f(0, 18), f(24, 18), oak.wood);
  for (const u of [2, 22]) dot(f(u, 20), shade, 2, 2);
  poly([f(-1, 22), f(25, 22), f(12, 34)], "#125854");
  plane("#13847a", f(1, 23), f(23, 23), f(12, 32));
  for (const u of [6, 12, 18])
    line(f(u, 23), f(u, 33 - Math.abs(12 - u)), "#125854");
  for (const [j, tone] of [bronze, gold, light].entries()) {
    line(f(7, 24 + j), f(12, 28 + j), tone);
    line(f(12, 28 + j), f(17, 24 + j), tone);
  }
  const roof = (u: number, v: number, z = 0) =>
    p(u, v, 35 - Math.abs(12 - u) + z);
  poly([roof(12, -2), roof(12, 10), roof(-3, 10), roof(-3, -2)], oak.wood);
  for (const u of [0, 4, 8, 12]) {
    line(roof(u, -2), roof(u, 10), shade);
    line(roof(u - 1, -1), roof(u - 1, 9), oak.board);
  }
  line(roof(6, -1), roof(6, 2), oak.deep);
  line(roof(2, 3), roof(2, 8), oak.deep);
  line(roof(10, 6), roof(10, 9), oak.board);
  line(roof(12, 9), roof(-3, 9), shade);
  line(roof(-3, -2), roof(-3, 10), ink);
  line(roof(-3, -2, -1), roof(-3, 10, -1), shade);
  line(roof(-3, -2, -2), roof(-3, 10, -2), ink);
  // The tenon stands in a bored oak beam. Its lower edge is hidden
  // by the verge board, and the cloth clears the face of the outcrop.
  const foot = -24;
  dot([mast - 1, head], ink, 3, foot - head + 1);
  line([mast, head], [mast, foot], oak.board);
  line([mast, head + 3], [mast, head + 12], oak.rim);
  dot([mast - 1, head - 1], shade, 3, 3);
  dot([mast - 1, head], gold, 3, 1);
  dot([mast - 1, head - 1], light, 2);
  for (const z of [foot - 6, foot - 4]) {
    dot([mast - 2, z], shade, 5, 2);
    dot([mast - 1, z], oak.rim, 3);
    dot([mast - 1, z], oak.light);
  }
  paintRoyalFlag(c, undefined, banner);
  for (const dir of [-1, 1]) {
    for (const [i, tone] of [ink, shade, oak.board, oak.rim, ink].entries()) {
      line(roof(12, -2, i - 2), roof(12 + dir * 15, -2, i - 2), tone);
    }
  }
  line(roof(12, -2, 2), roof(12, 10, 2), ink);
  line(roof(12, -1, 1), roof(12, 10, 1), oak.rim);
  // A rocky lip casts a cut shadow over the back of the roof boards.
  plane(
    core,
    [1, -35],
    [9, -30],
    [13, -25],
    [14, -18],
    [11, -17],
    [9, -20],
    [7, -25],
    [3, -30],
  );
  plane(slate, [2, -35], [8, -35], [7, -29], [5, -28], [3, -31]);
  line([4, -33], [7, -34], stone);
  line([7, -25], [11, -18], crack);
  line([3, -32], [7, -25], crack);
  // Short, broken toe of host rock in front of the side wall.
  poly(
    [
      [7, 6],
      [9, -4],
      [13, -8],
      [20, -9],
      [25, -6],
      [27, 0],
      [23, 4],
      [16, 7],
    ],
    core,
    crack,
  );
  plane(stone, [9, -3], [14, -7], [19, -8], [23, -6], [16, -3], [12, -3]);
  plane(slate, [8, 5], [10, -3], [15, -2], [16, 6]);
  line([11, -5], [14, -7], lilac);
  plane(core, [18, -3], [24, -5], [25, 0], [20, 5], [16, 6]);
  plane(slate, [18, 0], [21, -2], [24, -3], [23, 1], [19, 4]);
  line([10, -2], [11, 1], stone);
  line([16, -3], [15, 2], crack);
  line([15, 2], [13, 4], crack);
  line([21, -7], [24, -4], lilac);
  line([22, -3], [26, -5], crack);
  plane(gold, [13, -4], [17, -6], [20, -5], [17, -4], [15, -2]);
  line([14, -4], [17, -6], light);
  poly(
    [
      [-32, 2],
      [-30, -6],
      [-26, -10],
      [-21, -9],
      [-18, -5],
      [-19, 1],
      [-24, 4],
    ],
    core,
    crack,
  );
  plane(stone, [-30, -5], [-26, -9], [-22, -8], [-19, -5], [-24, -3]);
  plane(slate, [-30, -4], [-24, -3], [-25, 3], [-31, 1]);
  line([-29, -6], [-26, -9], lilac);
  line([-30, -3], [-26, -1], stone);
  line([-25, 0], [-26, 3], core);
  line([-24, -3], [-22, -6], slate);
  line([-22, -6], [-20, -5], stone);
  line([-27, -8], [-24, -8], lilac);
  line([-24, -18], [-22, -21], lilac);
  line([3, 9], [7, 7], shade);
  dot([1, 10], oak.rim, 2);
  dot([7, 9], oak.board, 2);
  dot([-30, 3], stone, 2);
  dot([-30, 4], core, 2);
}
