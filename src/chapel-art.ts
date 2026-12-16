import type { Ctx, Point } from "./drawing";
import { corner, pixelBrush } from "./iso-town";

// The hall occupies one 96 × 48 plot. Its front corner is twelve pixels
// below the centre, so a walk down the steps follows the street axis.
const p = corner(0, 12);
const ink = "#38212c",
  shade = "#5d3229";
const timber = {
  deep: "#783628",
  wood: "#a95730",
  board: "#d68847",
  rim: "#f6b766",
  light: "#ffe4a0",
  roof: "#bd4833",
  course: "#8f302e",
  tile: "#ea6a36",
  edge: "#ff9850",
  dark: "#632634",
};
const weathered = {
  deep: "#56383a",
  wood: "#835345",
  board: "#ab795e",
  rim: "#cc9a70",
  light: "#e7c592",
  roof: "#89403d",
  course: "#652f36",
  tile: "#a85943",
  edge: "#cd8152",
  dark: "#472435",
};

export function paintChapel(c: Ctx, ruined: boolean) {
  const b = pixelBrush(c);
  const { dot, line, poly } = b;
  const a = ruined ? weathered : timber;
  // The footprint, steps and window openings survive the collapse.
  poly([p(-3, -3), p(31, -3), p(31, 26), p(-3, 26)], "#99552e", "#8c7132");
  poly([p(-1, -1), p(29, -1), p(29, 25), p(-1, 25)], shade);
  poly([p(0, 0), p(28, 0), p(28, 0, 20), p(0, 0, 20)], a.board);
  poly([p(0, 0), p(0, 24), p(0, 24, 20), p(0, 12, 34), p(0, 0, 20)], a.wood);
  for (let h = 2; h < 20; h += 4) {
    line(p(0, 0, h), p(28, 0, h), a.wood);
    line(p(0, 0, h + 1), p(28, 0, h + 1), a.rim);
    line(p(0, 0, h), p(0, 24, h), a.deep);
    line(p(0, 0, h + 1), p(0, 24, h + 1), a.board);
  }
  for (const u of [0, 27]) {
    poly([p(u, 0), p(u + 2, 0), p(u + 2, 0, 18), p(u, 0, 18)], a.wood, shade);
    line(p(u + 1, 0, 2), p(u + 1, 0, 17), a.rim);
  }
  for (const v of [0, 22]) {
    poly([p(0, v), p(0, v + 2), p(0, v + 2, 19), p(0, v, 19)], a.wood);
    line(p(0, v + 1, 2), p(0, v + 1, 17), a.board);
  }
  for (const u of [6, 14, 22]) {
    const [x, y] = p(u, 0, 5);
    poly(
      [
        [x - 2, y - 1],
        [x - 2, y - 8],
        [x, y - 10],
        [x + 2, y - 7],
        [x + 2, y + 1],
      ],
      ink,
      shade,
    );
    if (!ruined) {
      dot([x - 1, y - 7], "#ec8a30", 2, 6);
      dot([x, y - 6], "#ffcf52", 2, 5);
      dot([x, y - 4], "#fff4a8", 1, 3);
    } else if (u === 6) {
      line([x - 2, y - 6], [x + 2, y - 2], a.board);
    }
    line([x - 3, y], [x + 2, y + 2], a.deep);
    line([x - 3, y - 1], [x + 2, y + 1], a.rim);
  }
  // Arched wooden entrance, narrow double leaves and a two-step stoop.
  const gate = (inset: number, colour: string) => {
    const v = 6 + inset,
      top = 17 - inset;
    poly(
      [
        p(0, v, 1),
        p(0, v, 11),
        p(0, v + 2, top - 2),
        p(0, 12, top),
        p(0, 22 - v, top - 2),
        p(0, 24 - v, 11),
        p(0, 24 - v, 1),
      ],
      colour,
    );
  };
  gate(0, a.rim);
  gate(2, ink);
  for (let v = 9; v < 16; v++) {
    if (ruined && v > 11) continue;
    line(
      p(0, v, 1),
      p(0, v, 12 - Math.abs(12 - v)),
      v === 12 ? ink : v % 2 ? a.deep : a.wood,
    );
  }
  if (ruined) {
    line(p(0, 7, 10), p(0, 17, 3), shade);
    line(p(0, 7, 11), p(0, 17, 4), a.rim);
  } else {
    dot(p(0, 10, 5), a.light);
    dot(p(0, 14, 5), a.light);
  }
  for (const step of [0, 1]) {
    const v = 5 - step,
      x = -4 - step * 3;
    poly(
      [p(x, v), p(x + 3, v, 2), p(x + 3, 24 - v, 2), p(x, 24 - v)],
      a.board,
      shade,
    );
    line(p(x + 1, v + 1, 1), p(x + 1, 23 - v, 1), a.rim);
    line(p(x + 2, v + 1, 1), p(x + 2, 23 - v, 1), a.wood);
  }
  // Front gable. The round opening is cut through the timber.
  poly([p(0, 0, 19), p(0, 12, 34), p(0, 24, 19)], a.board, shade);
  line(p(0, 1, 18), p(0, 23, 18), a.deep);
  line(p(0, 2, 19), p(0, 22, 19), a.rim);
  const [ox, oy] = p(0, 14, 23);
  b.oval([ox, oy], 4, 4, a.wood);
  b.oval([ox, oy], 3, 3, ink);
  dot([ox, oy - 2], ruined ? a.board : a.light, 1, 5);
  dot([ox - 2, oy], ruined ? a.board : a.light, 5);

  // The roof is split by the tower feet. Its front slope meets both
  // posts at z = 26, and the back of the gable rises to the ridge at 34.
  const shingle = (u: number, v: number) => p(u, v, 22 + v);
  const lip = shingle(-2, -2),
    peak = shingle(-2, 12),
    far = p(-2, 26, 20);
  poly([shingle(30, -2), lip, peak, shingle(30, 12)], a.roof);
  line(shingle(30, -1), shingle(30, 12), a.edge);
  for (let i = 0; i < 4; i++) {
    const v = -1 + 3 * i;
    line(shingle(29, v), shingle(-1, v), a.course);
    line(shingle(28, v + 1), shingle(0, v + 1), a.tile);
    for (let u = 2 + (i % 2) * 3; u < 29; u += 6) {
      line(shingle(u, v), shingle(u, v + 2), a.course);
      if ((u + i) % 4)
        line(shingle(u + 1, v + 1), shingle(u + 2, v + 1), a.edge);
    }
  }
  line(shingle(29, 11), shingle(-2, 11), a.edge);
  line(shingle(30, 12), peak, shade);
  line(shingle(29, 13), shingle(-1, 13), a.rim);
  for (const [h, colour] of [
    [17, ink],
    [18, a.deep],
    [19, a.rim],
    [20, a.edge],
  ] as const) {
    line(p(30, -2, h), p(-2, -2, h), colour);
  }

  // The belfry's lower walls wrap around the ridge. Its arched sockets
  // have a dark interior so the terrain can never show through the bell.
  function band(z: number, light: string, dark: string) {
    line(p(6, 4, z), p(22, 4, z), light);
    line(p(6, 4, z), p(6, 20, z), dark);
  }
  poly([p(22, 4, 26), p(6, 4, 26), p(6, 4, 40), p(22, 4, 40)], a.board);
  poly(
    [p(6, 4, 26), p(6, 12, 34), p(6, 20, 26), p(6, 20, 40), p(6, 4, 40)],
    a.wood,
  );
  for (const h of [28, 31, 34, 37]) {
    line(p(21, 4, h), p(7, 4, h), a.wood);
    line(p(21, 4, h + 1), p(7, 4, h + 1), a.rim);
    if (h >= 34) line(p(6, 5, h), p(6, 19, h), a.deep);
  }
  for (const u of [6, 21]) {
    line(p(u + 1, 4, 26), p(u + 1, 4, 39), shade);
    line(p(u, 4, 26), p(u, 4, 39), a.deep);
  }
  line(p(8, 4, 28), p(20, 4, 37), shade);
  line(p(8, 4, 29), p(20, 4, 38), a.light);
  line(p(6, 5, 28), p(6, 5, 39), a.rim);
  line(p(6, 19, 27), p(6, 19, 39), a.deep);
  band(38, shade, ink);
  band(39, a.rim, a.board);
  band(40, a.light, a.rim);
  if (!ruined) {
    poly(
      [
        p(22, 4, 40),
        p(6, 4, 40),
        p(6, 20, 40),
        p(6, 20, 58),
        p(6, 4, 58),
        p(22, 4, 58),
      ],
      ink,
    );
    for (const [u, v] of [
      [22, 4],
      [6, 4],
      [6, 20],
    ]) {
      const [x, y] = p(u, v, 58);
      dot([x - 1, y], ink, 4, 19);
      dot([x, y], a.wood, 2, 18);
      dot([x, y], a.rim, 1, 17);
      dot([x - 1, y + 4], a.deep, 4);
      dot([x - 1, y + 5], a.board, 4);
      dot([x, y + 16], a.deep, 2, 2);
    }
    for (const u of [11, 16]) {
      line(p(u, 4, 42), p(u, 4, 56), a.wood);
      line(p(u + 1, 4, 42), p(u + 1, 4, 56), a.rim);
    }
    // Clapper and flared rim stay separated from the lower rail at 1×.
    dot([6, -52], a.board, 1, 4);
    dot([6, -40], "#ffbb3c", 2, 1);
    poly(
      [
        [2, -42],
        [4, -45],
        [4, -48],
        [6, -49],
        [8, -48],
        [9, -45],
        [11, -42],
      ],
      "#f99225",
      "#bd5723",
    );
    dot([5, -47], "#ffe274", 2, 5);
    dot([4, -45], "#fff4c0", 1, 3);
    dot([2, -42], "#ffde70", 9);
    dot([3, -41], "#be5526", 7);
    band(55, a.wood, a.deep);
    band(56, a.rim, a.board);
    band(57, shade, ink);
    // A tall timber cap, its two eaves following the same 2:1 axes.
    const tip: Point = [-2, -75];
    const left = p(24, 2, 58),
      front = p(4, 2, 58),
      right = p(4, 22, 58);
    poly([left, front, tip], a.roof);
    poly([front, right, tip], a.course);
    for (let i = 1; i <= 4; i++) {
      const w = 4 * i,
        y = -75 + 5 * i;
      line([-2 - w, y - w / 2], [-2, y], a.course);
      line([-2 - w, y - w / 2 + 1], [-2, y + 1], a.tile);
      line([-2, y], [w - 2, y - w / 2], a.dark);
      if (i > 1) dot([-w, y - w / 2 + 2], a.edge, 2);
    }
    line(left, tip, a.tile);
    line([-3, -49], tip, a.edge);
    line(front, tip, a.dark);
    line(left, front, a.rim);
    line(front, right, a.board);
    line([-22, -58], [-2, -48], shade);
    line([-2, -48], [18, -58], ink);
    line([-22, -57], [-2, -47], a.wood);
    line([-2, -47], [18, -57], a.deep);
    line([-22, -56], [-2, -46], ink);
    line([-2, -46], [18, -56], ink);
  } else {
    // Tall broken uprights and two sloping planks of the former cap.
    poly(
      [
        p(22, 4, 40),
        p(6, 4, 40),
        p(6, 20, 40),
        [12, -45],
        [-7, -50],
        [-17, -44],
      ],
      ink,
    );
    line([-17, -44], [-5, -38], a.wood);
    line([-8, -36], [1, -42], a.wood);
    for (const [u, v, h] of [
      [22, 4, 44],
      [6, 20, 49],
      [6, 4, 43],
    ]) {
      const [x, y] = p(u, v, h);
      dot([x - 1, y], ink, 4, h - 39);
      dot([x, y - 1], a.rim, 2, h - 39);
    }
    poly(
      [
        [-19, -45],
        [-6, -52],
        [9, -48],
        [16, -43],
        [8, -42],
        [5, -38],
        [-3, -39],
      ],
      a.course,
    );
    line([-16, -45], [-6, -52], a.tile);
    line([-6, -52], [12, -44], a.board);
    line([-6, -52], [-2, -39], a.tile);
    line([-10, -47], [-6, -40], a.tile);
    line([-2, -49], [1, -42], a.wood);
  }
  const cross = (x: number, y: number, lean: number) => {
    for (let j = 0; j <= 13; j++) {
      const left = x + Math.round((j * lean) / 13);
      dot([left - 1, y - j], ink, 4);
      if (j < 13) {
        dot([left, y - j], a.board, 2);
        dot([left, y - j], a.light);
      }
    }
    for (let j = -6; j <= 6; j++) {
      const top = y - 10 + Math.round((j * lean) / 13);
      dot([x + lean + j, top], ink, 1, 4);
      if (Math.abs(j) < 6) {
        dot([x + lean + j, top + 1], a.light);
        dot([x + lean + j, top + 2], a.board);
      }
    }
    dot([x + lean, y - 10], a.rim, 2, 4);
  };
  if (ruined) cross(-6, -51, -4);
  else cross(-2, -74, 0);

  // Front bargeboards cover the intersection with the belfry.
  for (const [offset, colour] of [
    [3, ink],
    [2, a.deep],
    [1, a.rim],
    [0, shade],
  ] as const) {
    const shift = ([x, y]: Point): Point => [x, y + offset];
    line(shift(lip), shift(peak), colour);
    line(shift(peak), shift(far), colour);
  }
  line(peak, shingle(6, 12), a.dark);
  line(shingle(-2, 13), shingle(6, 13), a.edge);
  if (ruined) {
    poly(
      [
        [-27, -20],
        [-22, -26],
        [-18, -23],
        [-15, -24],
        [-15, -19],
        [-9, -17],
        [-12, -14],
        [-16, -12],
        [-24, -16],
      ],
      ink,
    );
    line([-24, -17], [-20, -24], a.wood);
    line([-23, -17], [-19, -24], a.rim);
    line([-18, -13], [-14, -19], a.wood);
    line([-12, -14], [-8, -18], a.rim);
    line([-24, -17], [-19, -14], a.deep);
    line([-15, -21], [-9, -18], a.tile);
    line([-23, -9], [-8, -5], a.deep);
    line([-23, -10], [-8, -6], a.rim);
    // Snapped corner post exposes the roof framing.
    line([18, -23], [28, -27], shade);
    line([18, -24], [28, -28], a.rim);
    line([18, -25], [26, -28], a.wood);
  }

  // Small clumps of wild thyme reach the sill on the abandoned walls.
  function herbs(x: number, y: number, flowers = false) {
    dot([x - 4, y], "#5c7935", 9);
    dot([x - 2, y - 2], "#28603b", 6, 2);
    dot([x - 3, y - 3], "#44863b", 4, 2);
    dot([x + 2, y - 4], "#609d38", 2, 3);
    dot([x - 3, y - 4], "#8fbd3f", 2, 2);
    dot([x + 1, y - 2], "#bad94a", 2);
    if (flowers) {
      dot([x, y - 5], "#fff7ca", 2, 2);
      dot([x + 1, y - 4], "#ffaf33");
      dot([x + 4, y - 4], "#fff7ca", 2);
    }
  }
  herbs(-27, 1, !ruined);
  herbs(-22, 4);
  herbs(24, 2, !ruined);
  if (ruined) {
    herbs(-4, 12);
    herbs(-8, 10);
    herbs(16, 12);
    for (const [x, y] of [
      [-25, -6],
      [-24, -2],
      [-29, -8],
      [-29, -13],
      [19, -13],
      [20, -9],
      [21, -5],
    ]) {
      dot([x, y], "#3d6332", 3, 5);
      dot([x - 1, y + 1], "#618431", 3, 2);
      dot([x + 1, y], "#a4ac37", 2, 2);
    }
  }
}
