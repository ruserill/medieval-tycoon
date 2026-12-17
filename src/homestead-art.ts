import { clothColours } from "./heraldry";
import type { Banner } from "./world";
import type { Ctx, Point } from "./drawing";
import { corner, flowers, pixelBrush, reedBundles, tree } from "./iso-town";
import { ink, shade, timber as a } from "./timber-art";

type Brush = ReturnType<typeof pixelBrush>;
type Plan = ReturnType<typeof corner>;

// Thin oak frames shared by the roofed well and the two open workshops.
// Points are measured from the front corner of each 2:1 floor plan.
function post(b: Brush, [x, y]: Point, height: number) {
  b.dot([x - 2, y - height], ink, 5, height + 1);
  b.dot([x - 1, y - height + 1], a.wood, 3, height - 1);
  b.dot([x - 1, y - height + 1], a.rim, 1, height - 1);
  b.dot([x + 1, y - 3], a.deep, 1, 3);
}

function boards(b: Brush, p: Plan, w: number, d: number, z: number) {
  const { line, poly } = b;
  const mid = w / 2;
  for (const s of [1, -1]) {
    const lit = s > 0;
    const at = (u: number, v: number, h = 0) =>
      p(mid + u * s, v, z + mid - u + h);
    const run = mid + 2;
    poly(
      [at(0, -2), at(0, d + 2), at(run, d + 2), at(run, -2)],
      lit ? a.board : a.wood,
    );
    for (let i = 1; i < run; i += 4) {
      line(at(i, -1), at(i, d + 1), lit ? a.wood : shade);
      line(at(i + 1, -1), at(i + 1, d + 1), lit ? a.rim : a.board);
      const notch = 2 + ((i * 5) % (d - 6));
      line(at(i + 2, notch), at(i + 2, notch + 3), lit ? a.board : a.deep);
      for (let v = 3 + (i % 3) * 3; v < d + 1; v += 11)
        line(at(i, v), at(Math.min(i + 3, run), v), lit ? a.wood : shade);
    }
    for (const i of [0, run]) {
      line(at(i, -2), at(i, d + 2), ink);
      line(at(i, -2, 1), at(i, d + 2, 1), lit ? a.light : a.board);
    }
    line(at(0, d + 2), at(run, d + 2), shade);
    for (const h of [-2, -1, 0, 1]) {
      line(at(0, -2, h), at(run, -2, h), [ink, a.wood, a.rim, ink][h + 2]);
    }
  }
  line(p(mid, -3, z + mid), p(mid, d + 3, z + mid), a.rim);
  line(p(mid, -3, z + mid + 1), p(mid, d + 3, z + mid + 1), ink);
}

export function paintHouse(c: Ctx) {
  const b = pixelBrush(c, true);
  const { line, dot, poly } = b;
  const p = corner(-3, 10);
  const w = 22,
    d = 21;
  const front = (u: number, z: number) => p(u, 0, z),
    side = (u: number, z: number) => p(0, u, z);
  tree(b, 24, -3, 9);
  poly(
    [p(-3, -3), p(w + 2, -3), p(w + 2, d + 1), p(-3, d + 1)],
    "#ab693c",
    "#8c7132",
  );
  for (const f of [front, side]) {
    const lit = f === front;
    const last = lit ? w : d;
    poly(
      [f(0, 0), f(last, 0), f(last, 20), f(0, 20)],
      lit ? "#ffe9b7" : "#e7aa65",
    );
    for (const z of [1, 15, 18]) {
      line(f(1, z), f(last - 1, z), shade);
      line(f(1, z + 1), f(last - 1, z + 1), lit ? a.board : a.wood);
    }
    for (const i of [0, last - 2]) {
      line(f(i, 0), f(i, 19), shade);
      line(f(i + 1, 0), f(i + 1, 19), lit ? a.board : a.wood);
      line(f(i + 2, 0), f(i + 2, 19), shade);
    }
    line(f(3, 10), f(8, 15), a.deep);
    line(f(last - 3, 10), f(last - 8, 15), a.deep);
  }
  // Loft vent, simple recessed door and two shallow oak steps.
  poly([front(0, 18), front(11, 37), front(w, 18)], a.board, shade);
  poly(
    [front(8, 21), front(8, 25), front(11, 28), front(14, 25), front(14, 21)],
    shade,
  );
  line(front(11, 22), front(11, 26), a.rim);
  line(front(7, 21), front(15, 21), a.light);
  poly([front(6, 1), front(6, 14), front(16, 14), front(16, 1)], a.wood);
  for (const i of [7, 10, 13]) {
    line(front(i, 2), front(i, 13), a.board);
    line(front(i + 1, 2), front(i + 1, 13), a.deep);
  }
  for (const z of [3, 12]) line(front(7, z), front(15, z), shade);
  dot(front(8, 8), a.light, 2, 2);
  for (const h of [1, 2]) {
    const v = -8 + 3 * h;
    poly(
      [p(4, v, h), p(18, v, h), p(18, v + 3, h), p(4, v + 3, h)],
      a.board,
      shade,
    );
    line(p(5, v + 1, h), p(17, v + 1, h), a.rim);
  }
  // Green shutters and a narrow, planted sill face the sunny lane.
  poly([side(6, 5), side(6, 14), side(14, 14), side(14, 5)], ink);
  for (const i of [7, 11]) {
    line(side(i, 6), side(i, 13), a.wood);
    line(side(i + 1, 6), side(i + 1, 13), a.rim);
    line(side(i + 2, 6), side(i + 2, 10), a.light);
  }
  for (const i of [3, 14]) {
    poly(
      [side(i, 5), side(i, 14), side(i + 3, 14), side(i + 3, 5)],
      "#296a70",
      shade,
    );
    line(side(i + 1, 7), side(i + 2, 7), "#51b895");
    line(side(i + 1, 12), side(i + 2, 12), "#51b895");
  }
  line(side(4, 4), side(16, 4), shade);
  line(side(4, 5), side(16, 5), a.rim);
  for (let i = 5; i <= 14; i += 2) {
    dot(side(i, 7), "#337e39", 3, 2);
    dot(side(i, 8), i % 4 === 1 ? "#ee5344" : a.light, 2, 2);
  }
  reedBundles(b, p, w, d, 37, false);
  flowers(b, 22, 6);
}

export function paintWell(c: Ctx, lift = 0) {
  const b = pixelBrush(c, true);
  const { line, dot, oval } = b;
  oval([1, 1], 22, 9, "#64803b");
  oval([0, 1], 19, 8, "#95582f");
  // An open, water-filled barrel with curved hoops and vertical staves.
  for (let z = 0; z <= 10; z++) oval([0, -z], 16, 7, z === 0 ? ink : a.wood);
  for (let x = -15; x <= 15; x += 3) {
    const y = Math.round(7 * Math.sqrt(1 - (x / 16) ** 2));
    dot([x, y - 11], a.deep, 1, 11);
    dot([x + 1, y - 11], x < 1 ? a.rim : a.board, 1, 10);
  }
  for (const z of [2, 8]) {
    for (let x = -16; x <= 16; x++) {
      const y = Math.round(7 * Math.sqrt(1 - (x / 16) ** 2));
      dot([x, y - z], shade);
      dot([x, y - z - 1], x < 1 ? a.board : a.deep);
    }
  }
  oval([0, -11], 16, 7, ink);
  oval([0, -11], 15, 6, a.rim);
  oval([0, -11], 12, 5, shade);
  oval([0, -10], 11, 4, "#236888");
  oval([-1, -9], 9, 3, "#39b8cf");
  dot([-7, -10], "#c6f4df", 4);
  dot([-5, -8], "#88e5d6", 4);
  for (const x of [-14, 14]) post(b, [x, -4], 30);
  dot([-17, -23], ink, 36, 4);
  dot([-16, -22], a.board, 35, 2);
  dot([-16, -22], a.rim, 32);
  for (const x of [-3, -1, 1, 3]) {
    dot([x, -24], a.deep, 2, 6);
    dot([x, -24], a.rim, 1, 5);
  }
  const ropeEnd = lift ? -11 - lift : -9;
  if (ropeEnd >= -18) line([0, -18], [0, ropeEnd], shade);
  if (ropeEnd > -18) line([1, -18], [1, ropeEnd - 1], a.board);
  const angle = (lift * Math.PI) / 9;
  const x = 18 + Math.round(5 * Math.sin(angle));
  const y = -22 + Math.round(7 * Math.cos(angle));
  line([19, -22], [x + 1, y], ink);
  line([18, -22], [x, y], a.board);
  dot([x - 1, y - 1], shade, 6, 3);
  dot([x, y - 1], a.rim, 4);
  boards(b, corner(0, -22), 18, 18, 5);
  flowers(b, -21, 4);
}

export function paintLumber(c: Ctx) {
  const b = pixelBrush(c, true);
  const { poly, line, oval, dot } = b;
  const p = corner(2, 12);
  poly([p(-2, -3), p(30, -3), p(30, 26), p(-2, 26)], "#a46a37", "#826831");
  poly([p(0, 0), p(27, 0), p(27, 24), p(0, 24)], shade);
  for (const v of [22, 12, 1]) {
    post(b, p(26, v), 23);
    line(p(26, v, 7), p(26, v + 8, 19), a.board);
  }
  post(b, p(1, 22), 23);
  for (const z of [5, 17]) {
    line(p(1, 22, z), p(25, 22, z), a.board);
    line(p(1, 22, z - 1), p(25, 22, z - 1), shade);
  }
  // Six horizontal logs. Their growth rings are visible at the open end.
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 3 - row; i++) {
      const u = 21 - 8 * i - row * 4,
        z = 4 + row * 6;
      const end = p(u, -2, z),
        back = p(u, 19, z);
      const [x, y] = end,
        [r, t] = back;
      poly(
        [
          [x - 2, y - 3],
          [r - 2, t - 3],
          [r + 3, t - 2],
          [r + 3, t + 2],
          [x + 2, y + 3],
        ],
        a.wood,
      );
      line([x - 2, y - 2], [r - 2, t - 2], a.rim);
      line([x, y], [r, t], a.board);
      line([x + 2, y + 1], [r + 2, t + 1], a.deep);
      oval(end, 4, 4, ink);
      oval(end, 3, 3, a.rim);
      oval([x, y], 2, 2, a.board);
      dot([x - 1, y - 1], a.light, 2, 2);
    }
  }
  post(b, p(0, 0), 23);
  for (const v of [2, 20]) {
    line(p(0, v, 14), p(0, 11, 22), shade);
    line(p(0, v, 15), p(0, 11, 23), a.board);
  }
  for (const z of [20, 21, 22]) {
    line(p(0, 0, z), p(0, 22, z), [ink, a.wood, a.board][z - 20]);
    line(p(0, 0, z), p(26, 0, z), [ink, a.board, a.rim][z - 20]);
  }
  poly([p(0, 0, 23), p(13, 0, 36), p(26, 0, 23)], a.deep);
  for (const u of [4, 10, 16, 22]) {
    line(p(u, 0, 24), p(u, 0, 23 + Math.min(u, 26 - u)), a.wood);
    line(p(u + 1, 0, 24), p(u + 1, 0, 23 + Math.min(u, 26 - u)), a.board);
  }
  line(p(13, 0, 24), p(13, 0, 34), shade);
  line(p(1, 0, 23), p(25, 0, 23), a.rim);
  boards(b, p, 26, 22, 24);
  // A low workbench by the open side, clear of the stack and lane.
  const table = corner(15, 12);
  poly(
    [table(-1, -1), table(-1, 15), table(7, 15), table(7, -1)],
    "#64803b",
    "#64803b",
  );
  for (const [u, v] of [
    [0, 0],
    [6, 0],
    [0, 13],
  ]) {
    line(table(u - 1, v), table(u - 1, v, 6), shade);
    line(table(u, v), table(u, v, 6), shade);
    line(table(u + 1, v, 1), table(u + 1, v, 6), a.board);
  }
  poly(
    [table(0, 0, 7), table(0, 14, 7), table(6, 14, 7), table(6, 0, 7)],
    a.board,
  );
  line(table(1, 1, 7), table(1, 13, 7), a.rim);
  line(table(4, 1, 7), table(4, 13, 7), a.deep);
  line(table(4, 1, 8), table(4, 10, 8), a.light);
}

export function paintTower(c: Ctx, scout = false, banner: Banner = "amber") {
  const b = pixelBrush(c, true);
  const { dot, poly, line, oval } = b;
  const p = corner(1, 9);
  oval([2, 0], 24, 9, "#64803b");
  // Four open supports, with a braced rear frame visible past the ladder.
  post(b, p(18, 18), 28);
  for (const s of [-1, 1]) {
    const [x, y] = s === 1 ? p(0, 18) : p(18, 0);
    post(b, [x, y], 28);
    for (const z of [0, 1, 2]) {
      line([1, -7 - z], [x, -20 - z], [ink, a.wood, a.board][z]);
      line([1, -20 - z], [x, -6 - z], [ink, a.deep, a.rim][z]);
    }
  }
  post(b, p(0, 0), 27);
  const front = (u: number, z: number) => p(u, 0, z),
    side = (u: number, z: number) => p(0, u, z);
  for (const f of [front, side]) {
    const lit = f === front;
    poly([f(-2, 25), f(20, 25), f(20, 29), f(-2, 29)], lit ? a.board : a.deep);
    line(f(-2, 28), f(20, 28), lit ? a.light : a.rim);
  }
  oval([-16, 8], 8, 3, "#64803b");
  const ladder = (u: number, z: number) =>
    p(u, -1 - Math.floor((26 - z) / 3), z);
  for (const u of [4, 13]) {
    for (let i = 0; i < 3; i++)
      line(ladder(u + i, 0), ladder(u + i, 27), [ink, a.board, shade][i]);
  }
  for (let z = 2; z < 27; z += 4) {
    line(ladder(5, z), ladder(14, z), shade);
    line(ladder(5, z + 1), ladder(14, z + 1), a.rim);
  }
  // The roof rests on the balcony, leaving the view through the lookout open.
  poly([p(-2, -2, 29), p(20, -2, 29), p(20, 20, 29), p(-2, 20, 29)], a.wood);
  post(b, p(18, 18, 29), 22);
  for (const f of [front, side]) {
    post(b, f(18, 29), 22);
    for (const i of [1, 5, 9, 13, 17]) {
      line(f(i, 29), f(i, 36), shade);
      line(f(i + 1, 29), f(i + 1, 36), f === front ? a.rim : a.board);
    }
    for (const z of [35, 36, 37])
      line(f(-1, z), f(19, z), [ink, a.board, a.rim][z - 35]);
    line(f(1, 43), f(6, 48), shade);
    line(f(17, 43), f(12, 48), shade);
  }
  post(b, p(0, 0, 29), 23);
  if (scout) {
    dot([-11, -38], ink, 8, 9);
    dot([-10, -33], "#296a70", 6, 4);
    dot([-10, -37], a.rim, 6, 5);
    dot([-9, -36], ink, 1, 2);
    dot([-6, -36], ink, 1, 2);
    dot([-12, -39], a.course, 10, 2);
    dot([-10, -41], a.edge, 6, 2);
  }
  // Red roof courses follow the 2:1 rim of the square platform.
  c.save();
  c.translate(0, -4);
  for (const s of [-1, 1]) {
    const at = (u: number, z = 0): Point => [
      1 + s * u,
      -34 - Math.floor(u / 2) - z,
    ];
    const peak: Point = [1, -64];
    poly([at(0), at(24), peak], s === -1 ? a.roof : a.course);
    for (const z of [0, 1, 2, 3])
      line(at(0, z), at(24, z), [ink, shade, a.rim, ink][z]);
    for (let z = 4; z < 30; z += 5) {
      const r = Math.floor(24 - 0.8 * z);
      line(at(0, z), at(r, z), s === -1 ? a.course : a.dark);
      line(at(1, z + 1), at(r - 1, z + 1), s === -1 ? a.tile : a.roof);
      for (let u = 4 + (z % 2) * 3; u < r; u += 6)
        line(at(u, z + 1), at(u - 2, z + 4), s === -1 ? a.course : a.dark);
    }
    line(at(24), peak, ink);
    line(at(20, 3), [1, -63], s === -1 ? a.edge : a.roof);
  }
  dot([0, -75], ink, 3, 14);
  dot([1, -75], a.rim, 1, 14);
  c.restore();
  paintTowerFlag(c, undefined, banner);
  flowers(b, 20, 5);
}

export function paintTowerFlag(
  c: Ctx,
  fold?: (u: number) => number,
  banner: Banner = "amber",
) {
  const dye = clothColours(banner);
  const { dot, poly, line } = pixelBrush(c);
  c.save();
  c.translate(0, -4);
  const flag = (x: number, y: number): Point => [x, y + (fold?.(x - 2) ?? 0)];
  poly(
    [
      flag(2, -74),
      flag(8, -74),
      flag(13, -71),
      flag(21, -71),
      flag(17, -67),
      flag(20, -63),
      flag(11, -64),
      flag(7, -67),
      flag(2, -67),
    ],
    dye.cloth,
  );
  line(flag(3, -73), flag(7, -73), dye.light);
  line(flag(7, -73), flag(13, -70), dye.shade);
  line(flag(11, -65), flag(15, -65), dye.crease);
  dot([3, -72], a.light, 2, 4);
  c.restore();
}

export function paintLantern(c: Ctx, swing = 0, glow = 0) {
  const b = pixelBrush(c, true);
  const { poly, line, oval, dot } = b;
  oval([-4, 3], 13, 4, "#64803b");
  oval([11, 1], 9, 3, "#64803b");
  post(b, [-9, 5], 40);
  // Pegged bracket and rope suspension.
  for (let i = 0; i < 4; i++) {
    const tone = [ink, a.wood, a.rim, shade][i];
    line([-9, -18 - i], [4, -34 - i], tone);
    line([-12, -29 - i], [14, -42 - i], tone);
  }
  dot([-12, -1], shade, 7, 3);
  dot([-12, -1], a.rim, 7);
  dot([-10, -34], a.light, 3);
  line([10, -39], [10 + swing, -31], shade);
  line([9, -39], [9 + swing, -31], shade);
  line([9, -39], [9 + swing, -32], a.board);
  c.save();
  c.translate(swing, 0);
  // Warm light under a steep clay cap.
  const p = corner(10, -11);
  for (const f of [
    (i: number, z: number) => p(i, 0, z),
    (i: number, z: number) => p(0, i, z),
  ]) {
    poly([f(0, 0), f(8, 0), f(8, 13), f(0, 13)], "#f47c24");
    for (let i = 2; i <= 6; i++) {
      line(
        f(i, 3),
        f(i, 10),
        glow < 0 ? "#ffae25" : glow > 0 ? "#ffdc67" : "#ffca38",
      );
      if (i < 6) line(f(i, 5 - glow), f(i, 8 + glow), "#fff5b4");
    }
    for (const z of [1, 11]) line(f(1, z), f(8, z), shade);
  }
  poly(
    [
      [0, -28],
      [10, -34],
      [20, -28],
      [10, -23],
    ],
    a.roof,
  );
  poly(
    [
      [0, -28],
      [10, -34],
      [10, -23],
    ],
    a.tile,
    shade,
  );
  line([3, -28], [9, -32], a.light);
  line([2, -28], [10, -24], a.rim);
  line([11, -24], [17, -27], a.tile);
  dot([9, -35], a.board, 3, 2);
  dot([9, -12], a.wood, 2, 4);
  c.restore();
  flowers(b, -15, 6);
  for (const [x, y] of [
    [4, 4],
    [12, 3],
    [8, 6],
  ]) {
    dot([x, y], "#86ac39", 3);
    dot([x + 1, y - 1], a.light);
  }
}

export function paintGarden(c: Ctx, breeze?: (x: number, y: number) => number) {
  const b = pixelBrush(c, true);
  const { line, poly, dot, oval } = b;
  const p = corner(0, 13);
  poly([p(-2, -2), p(27, -2), p(27, 27), p(-2, 27)], "#64803b", "#64803b");
  poly([p(0, 0), p(24, 0), p(24, 24), p(0, 24)], shade);
  function rails(back: boolean) {
    const edge = back ? 24 : 0;
    for (const f of [
      (u: number, z: number) => p(u, edge, z),
      (u: number, z: number) => p(edge, u, z),
    ]) {
      for (const z of [1, 4]) {
        line(f(0, z), f(24, z), shade);
        line(f(0, z + 1), f(24, z + 1), a.board);
      }
      for (let u = 0; u <= 24; u += 6) {
        const [x, y] = f(u, 0);
        dot([x - 1, y - 7], shade, 3, 8);
        dot([x, y - 7], a.rim, 1, 7);
        dot([x - 1, y - 7], a.board, 2);
      }
    }
  }
  rails(true);
  for (let u = 21; u >= 3; u -= 6) {
    for (let v = 21; v >= 3; v -= 6) {
      const [x, y] = p(u, v);
      const h = 8 + ((u * 5 + v * 7) % 5) + (u + v > 21 ? 3 : 0);
      oval([x, y - 3], 5, 4, "#174c35");
      oval([x - 1, y - 5], 4, 3, "#337e39");
      dot([x - 4, y - 8], "#72ac33", 3, 2);
      dot([x + 1, y - 7], "#b2d53e", 3, 2);
      const top = x + (breeze?.(x, y) ?? 0);
      line([x, y - 4], [top, y - h], "#72ac33");
      const [petal, light] = [
        ["#ef5d49", "#ffac79"],
        ["#ffbd33", "#fff093"],
        ["#fff0cd", "#fff7da"],
        ["#cf3f65", "#ff98a7"],
      ][((u - 3) / 6 + (2 * (v - 3)) / 6) % 4];
      dot([top - 2, y - h - 1], petal, 5, 3);
      dot([top - 1, y - h - 2], petal, 3, 5);
      dot([top - 2, y - h - 1], light, 2, 2);
      dot([top, y - h], "#af552c");
    }
  }
  rails(false);
}
