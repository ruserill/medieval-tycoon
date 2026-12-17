import type { Ctx, Point } from "./drawing";
import { corner, pixelBrush } from "./iso-town";
import { ink, shade, timber as a, weathered } from "./timber-art";

// One outcrop for all four states. Only the toe of the seam is quarried
// away when timber supports go in. The two high shoulders stay in place.
export function paintSeam(
  c: Ctx,
  state: "vein" | "mine" | "ruin" | "abandoned",
) {
  const b = pixelBrush(c);
  const { dot, poly, line, oval } = b;
  const buried = state === "ruin";
  const [cut, deep, side, rock, day, rim] = buried
    ? ["#3e3642", "#564955", "#6d6067", "#877879", "#a5968a", "#c9b698"]
    : ["#423443", "#57495a", "#766879", "#988996", "#b8abba", "#e1cfbe"];
  const [amber, ore, gold, sun] = buried
    ? ["#76462d", "#a15e33", "#d99b4c", "#f2ca78"]
    : ["#8b422c", "#e88716", "#ffbf24", "#fff093"];
  const face = (colour: string, ...points: Point[]) =>
    poly(points, colour, colour);
  const seam = (...points: Point[]) => {
    for (let i = 1; i < points.length; i++) {
      const [x, y] = points[i - 1],
        [u, v] = points[i];
      for (const [offset, tone] of [
        amber,
        ore,
        gold,
        i % 2 ? sun : gold,
      ].entries()) {
        line([x, y - offset], [u, v - offset], tone);
      }
    }
  };
  function stone(x: number, y: number, r: number) {
    const p = (u: number, z: number): Point => [
      x + Math.round((r * u) / 10),
      y - Math.round((r * z) / 10),
    ];
    poly(
      [p(-10, 1), p(-8, 9), p(-2, 14), p(5, 14), p(10, 9), p(10, 1), p(1, -3)],
      deep,
      cut,
    );
    face(rock, p(-9, 2), p(-7, 8), p(0, 6), p(-1, -1));
    face(side, p(1, -1), p(2, 6), p(9, 8), p(8, 2));
    face(day, p(-7, 9), p(-2, 13), p(4, 13), p(8, 9), p(0, 6));
    line(p(-7, 9), p(-1, 13), rim);
  }
  // The valley hill and the ore outcrop have similar heights. The right
  // shoulder catches less light than the ridge leading into the adit.
  oval([1, 0], 33, 11, buried ? "#4c4040" : "#64803b");
  oval([1, 1], 29, 10, deep);
  stone(18, -6, 12);
  seam([11, -19], [19, -16], [24, -18], [27, -12]);
  line([19, -17], [20, -20], sun);
  face(
    cut,
    [-26, -5],
    [-25, -18],
    [-18, -23],
    [-15, -33],
    [-6, -40],
    [6, -40],
    [14, -34],
    [17, -17],
    [22, -10],
    [17, 0],
    [4, 9],
    [-18, 3],
  );
  face(
    deep,
    [-24, -6],
    [-23, -17],
    [-16, -22],
    [-13, -31],
    [-5, -38],
    [5, -38],
    [12, -33],
    [15, -15],
    [19, -10],
    [15, 0],
    [3, 7],
    [-16, 2],
  );
  face(
    rock,
    [-23, -8],
    [-22, -16],
    [-16, -22],
    [-13, -30],
    [-5, -28],
    [-1, -23],
    [-5, -15],
    [-1, -10],
    [-5, 2],
    [-16, 0],
  );
  face(
    side,
    [0, -24],
    [9, -29],
    [13, -32],
    [14, -18],
    [17, -12],
    [14, -4],
    [6, 0],
    [0, -9],
    [-3, -15],
  );
  face(day, [-14, -31], [-5, -39], [5, -39], [12, -33], [6, -29], [-1, -26]);
  face(rim, [-13, -31], [-6, -38], [3, -38], [-3, -36]);
  face(
    day,
    [-20, -17],
    [-16, -21],
    [-13, -29],
    [-9, -27],
    [-14, -23],
    [-14, -20],
  );
  line([-7, -36], [-2, -33], rock);
  line([-2, -33], [-2, -28], side);
  // A chipped cap overhangs the entrance. Stepped planes and a thin
  // underside shadow leave a recess for the lintel.
  face(
    deep,
    [-13, -28],
    [-5, -31],
    [2, -27],
    [8, -29],
    [6, -24],
    [-1, -21],
    [-9, -23],
  );
  face(rock, [-12, -30], [-6, -34], [0, -30], [4, -30], [1, -26], [-6, -25]);
  face(day, [-13, -30], [-6, -35], [0, -30], [-8, -29]);
  face(day, [-12, -27], [-6, -26], [-3, -22], [-7, -21], [-13, -25]);
  face(side, [-7, -25], [-3, -22], [-4, -18], [-10, -22]);
  face(deep, [-1, -21], [4, -22], [5, -16], [1, -13], [-5, -18]);
  face(rock, [5, -22], [10, -26], [13, -24], [13, -21], [8, -19]);
  face(deep, [8, -19], [14, -22], [13, -16], [15, -14], [10, -10]);
  face(side, [9, -18], [12, -19], [11, -13]);
  line([-11, -27], [-7, -26], rim);
  line([5, -22], [10, -25], day);
  line([10, -28], [12, -30], cut);
  line([2, -22], [3, -24], cut);
  line([-5, -18], [-2, -16], cut);
  seam(
    [-15, -22],
    [-12, -26],
    [-7, -30],
    [-4, -30],
    [1, -33],
    [5, -32],
    [8, -35],
    [12, -32],
  );
  line([-6, -32], [-8, -35], ore);
  line([-5, -32], [-7, -35], sun);
  line([5, -31], [6, -29], gold);
  dot([-13, -26], sun, 2, 2);
  dot([1, -35], sun, 3, 2);
  stone(22, -2, 9);
  stone(12, 3, 8);
  seam([9, -4], [12, -8], [17, -8], [21, -10], [24, -6]);
  stone(-23, -2, 8);

  if (state === "mine" || state === "abandoned") {
    const p = corner(2, 8);
    const front = (u: number, z: number) => p(u, 0, z);
    // Recessed tunnel: a shadowed return wall and a second pair of posts
    // inside the rock, lit only at the mouth.
    poly(
      [
        front(0, 0),
        front(22, 0),
        front(22, 18),
        front(18, 23),
        front(4, 23),
        front(0, 18),
      ],
      "#211929",
      cut,
    );
    face(deep, front(22, 0), front(22, 18), p(22, 6, 16), p(22, 6));
    poly([p(0, 0), p(22, 0), p(22, 7), p(0, 7)], "#71402c", shade);
    for (const u of [4, 17]) {
      line(p(u, 3), p(u, 3, 14), shade);
      line(p(u, 4), p(u, 4, 14), a.deep);
    }
    line(p(5, 3, 14), p(17, 3, 14), a.wood);
    if (state === "abandoned") {
      // The right-hand prop gave way. Keep a section of the original
      // lintel in its socket and settle the broken end on the scree.
      const timber = weathered;
      for (const [i, tone] of [
        ink,
        timber.deep,
        timber.rim,
        timber.board,
        ink,
      ].entries()) {
        line(front(19 + i, 0), front(19 + i, 18), tone);
        line(front(i - 1, 0), front(i - 1, 7 + (i % 3)), tone);
      }
      for (const [i, tone] of [
        ink,
        timber.deep,
        timber.board,
        timber.light,
        ink,
      ].entries()) {
        const joint = front(11 + (i % 2), 14 + i);
        line(front(24, 18 + i), joint, tone);
        line(joint, front(-1, 5 + i), tone);
      }
      dot(front(21, 20), ink, 2, 2);
      for (const v of [-7, -2, 2]) line(p(5, v), p(16, v + 1), timber.wood);
      for (const u of [6, 15]) {
        line(p(u, -8), p(u, 4), shade);
        line(p(u, -8, 1), p(u, 4, 1), timber.board);
      }
      stone(-19, 2, 5);
      stone(-7, 6, 6);
      stone(0, 7, 5);
      stone(-11, 9, 3);
      stone(4, 10, 3);

      // Empty wagon, one end resting on the ground, one wheel off its axle.
      const wagon = corner(16, 11);
      const q = (u: number, v: number, z: number) =>
        wagon(u, v, z + Math.floor(v / 4));
      oval([16, 7], 11, 3, "#75503d");
      poly([q(0, 0, 1), q(10, 0, 1), q(11, 0, 8), q(0, 0, 8)], timber.board);
      poly([q(0, 0, 1), q(0, 10, 1), q(0, 11, 8), q(0, 0, 8)], timber.wood);
      poly([q(0, 0, 8), q(11, 0, 8), q(11, 11, 8), q(0, 11, 8)], timber.dark);
      for (const z of [4, 7]) {
        line(q(1, 0, z), q(10, 0, z), timber.rim);
        line(q(0, 1, z), q(0, 10, z), timber.board);
      }
      line(q(10, 1, 8), q(10, 10, 8), timber.rim);
      line(q(1, 10, 8), q(9, 10, 8), timber.board);
      const axle = q(-1, 9, 0);
      oval(axle, 3, 3, ink);
      oval(axle, 2, 2, timber.wood);
      dot(axle, timber.rim, 1, 2);
      oval([11, 12], 4, 2, ink);
      oval([11, 11], 3, 1, timber.board);
      dot([10, 11], timber.dark, 2);
      // A few tufts at the foot of the rock and between the rotten timbers.
      for (const [x, y] of [
        [-25, 2],
        [-16, 6],
        [1, -14],
        [4, -15],
        [25, 4],
      ]) {
        dot([x - 2, y], "#40512c", 5, 2);
        dot([x - 2, y - 2], "#699332", 2, 3);
        dot([x + 1, y - 1], "#90b537", 2, 2);
        dot([x, y - 3], "#c0d34d");
      }
      return;
    }
    for (const u of [1, 21]) {
      for (const [i, tone] of [ink, a.deep, a.rim, a.board, shade].entries()) {
        line(front(u + i - 2, 0), front(u + i - 2, 19), tone);
      }
      const strut = u === 1 ? 6 : -6;
      for (let i = 0; i < 3; i++)
        line(
          front(u, 11 + i),
          front(u + strut, 17 + i),
          [shade, a.wood, a.rim][i],
        );
    }
    for (const [i, tone] of [ink, a.deep, a.board, a.rim, ink].entries()) {
      line(front(-2, 18 + i), front(24, 18 + i), tone);
    }
    for (const u of [1, 21]) dot(front(u, 20), shade, 2, 2);
    // The wooden runners continue out of the mine onto the road.
    for (const v of [-7, -3, 1]) line(p(4, v), p(17, v), a.wood);
    for (const u of [6, 15]) {
      line(p(u, -9), p(u, 5), shade);
      line(p(u, -9, 1), p(u, 5, 1), a.board);
    }
    stone(-23, 2, 5);
    stone(3, 10, 4);
    // A small ore wagon parked along the right wall, clear of the track.
    const q = corner(16, 10);
    oval([15, 6], 10, 3, "#775339");
    poly([q(0, 0, 3), q(9, 0, 3), q(10, 0, 10), q(0, 0, 10)], a.board);
    poly([q(0, 0, 3), q(0, 10, 3), q(0, 11, 10), q(0, 0, 10)], a.wood);
    poly([q(0, 0, 10), q(10, 0, 10), q(10, 11, 10), q(0, 11, 10)], shade);
    for (const z of [6, 9]) {
      line(q(1, 0, z), q(9, 0, z), a.rim);
      line(q(0, 1, z), q(0, 10, z), a.board);
    }
    line(q(0, 0, 4), q(0, 10, 4), shade);
    for (const v of [1, 9]) {
      const axle = q(-1, v, 2);
      oval(axle, 3, 3, ink);
      oval(axle, 2, 2, a.wood);
      dot(axle, a.rim, 1, 2);
    }
    for (const [x, y] of [
      [11, -5],
      [18, -6],
      [14, -8],
      [15, -4],
      [21, -7],
    ]) {
      oval([x, y], 3, 2, amber);
      oval([x, y - 1], 2, 2, gold);
      dot([x + 1, y], ore, 2);
      dot([x - 1, y - 2], sun, 2);
    }
  } else {
    stone(-8, 3, 13);
    stone(-19, 4, 6);
    stone(2, 9, 6);
    seam([-18, -5], [-13, -7], [-6, -5], [-3, 2], [4, 6]);
    for (const [x, y] of [
      [-21, 4],
      [-14, 6],
      [9, 9],
      [24, 3],
    ]) {
      oval([x, y], 3, 2, amber);
      oval([x - 1, y - 1], 2, 2, gold);
      dot([x - 2, y - 2], sun, 2);
    }
  }
}
