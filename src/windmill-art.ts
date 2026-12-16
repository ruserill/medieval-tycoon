import type { Ctx, Point } from "./drawing";
import { corner, pixelBrush } from "./iso-town";
import { ink, shade, timber, weathered } from "./timber-art";

export const MILL_AXLE = { x: -7, y: -33 } as const;
export const MILL_SAIL_SIZE = 62;

// The still preview and the rotating layer share the same 62 × 62 rotor.
// A 3-4-5 triangle sets its rest angle. The four arms are exact quarter
// turns around the centre between pixels, including at the broken ends.
export function paintSails(c: Ctx, ruined = false) {
  const { dot, poly, line, oval } = pixelBrush(c);
  const a = ruined ? weathered : timber;
  for (let turn = 0; turn < 4; turn++) {
    function at(r: number, w = 0): Point {
      let x = Math.round((4 * r + 3 * w) / 5),
        y = Math.round((-3 * r + 4 * w) / 5);
      for (let k = 0; k < turn; k++) [x, y] = [-y - 1, x];
      return [x, y];
    }
    const length = ruined ? [11, 25, 17, 28][turn] : 28;
    if (!ruined || turn === 1 || turn === 3) {
      const fabric = ruined
        ? [
            at(8, 0),
            at(9, 5),
            at(13, 4),
            at(14, 7),
            at(19, 5),
            at(17, 2),
            at(length - 1, 4),
            at(length, 0),
          ]
        : [at(7, 0), at(10, 6), at(27, 7), at(28, 0)];
      poly(fabric, ruined ? "#b69c7d" : "#fff7d3", ink);
      for (let r = 12; r < length - 1; r += 4) {
        const extent = ruined ? (r === 16 ? 4 : 2) : 5;
        line(at(r, 1), at(r - 1, extent), ruined ? a.wood : a.board);
        line(at(r + 1, 1), at(r, extent - 1), ruined ? a.board : a.light);
      }
      if (!ruined) {
        line(at(10, 6), at(26, 7), shade);
        line(at(11, 5), at(26, 6), a.light);
        line(at(27, 6), at(28, 0), shade);
        line(at(7, 0), at(10, 6), ink);
      }
    }
    poly([at(0, -1), at(length, -1), at(length, 1), at(0, 1)], a.wood);
    line(at(1, 0), at(length - 1, 0), a.rim);
    line(at(3, -1), at(length, -1), ink);
    if (ruined && turn % 2 === 0)
      line(at(length + 2, 1), at(length, 1), a.deep);
  }
  oval([0, 0], 4, 4, ink);
  oval([0, 0], 3, 3, a.deep);
  oval([-1, -1], 2, 2, a.board);
  dot([-2, -2], a.light, 2);
  dot([0, 0], shade);
}

// The taper takes one pixel off each side every ten levels of height.
// Both versions retain the same sill, door and axle on the 96 × 48 plot.
export function paintWindmill(c: Ctx, ruined: boolean, still = true) {
  const a = ruined ? weathered : timber;
  const { line, poly, dot, oval } = pixelBrush(c);
  const p = corner(2, 11);
  const front = (u: number, z: number) => p(u, 0, z);
  const side = (u: number, z: number) => p(0, u, z);
  poly(
    [p(-4, -3), p(25, -3), p(25, 24), p(-4, 24)],
    ruined ? "#87533d" : "#ad6632",
    "#817038",
  );
  poly([p(-1, -1), p(23, -1), p(23, 23), p(-1, 23)], shade);
  for (const face of [front, side]) {
    const lit = face === front;
    const frame = lit ? a.rim : a.board;
    const plaster = ruined
      ? lit
        ? "#bf9771"
        : "#91705d"
      : lit
        ? "#fff0cd"
        : "#ebaf6a";
    poly([face(0, 0), face(22, 0), face(18, 44), face(0, 44)], plaster);
    // Boarding below the whitewashed upper storey and timber bracing.
    poly(
      [face(0, 0), face(22, 0), face(20, 18), face(0, 18)],
      lit ? a.board : a.wood,
    );
    for (let z = 1; z < 18; z += 4) {
      const w = z < 9 ? 21 : 20;
      line(face(1, z), face(w, z), lit ? a.wood : a.deep);
      line(face(1, z + 1), face(w, z + 1), frame);
    }
    for (const z of [1, 17, 34, 41]) {
      const w = 22 - Math.floor(z / 10);
      line(face(0, z), face(w, z), ink);
      line(face(0, z + 1), face(w, z + 1), a.wood);
      line(face(0, z + 2), face(w, z + 2), frame);
    }
    for (const i of [0, 1, 2]) {
      line(face(i, 0), face(i, 42), [ink, frame, a.deep][i]);
      line(face(22 - i, 0), face(18 - i, 42), [ink, frame, a.deep][i]);
    }
    for (const i of [0, 1]) {
      const tone = i ? a.wood : shade;
      line(face(2, 20 + i), face(17, 33 + i), tone);
      line(face(2, 33 + i), face(17, 20 + i), tone);
    }
  }

  // A narrow shuttered opening in the warm side of the frame.
  poly([side(6, 23), side(6, 31), side(13, 31), side(13, 23)], ink);
  for (const i of [7, 10]) {
    line(side(i, 24), side(i, 30), a.wood);
    if (!ruined) line(side(i + 1, 24), side(i + 1, 30), a.rim);
  }
  if (!ruined) {
    for (const i of [4, 14]) {
      line(side(i, 24), side(i, 30), a.course);
      line(side(i + 1, 24), side(i + 1, 30), a.roof);
      dot(side(i, 27), a.edge, 2);
    }
  }
  line(side(5, 22), side(14, 22), shade);
  line(side(5, 23), side(14, 23), a.rim);

  // The split oak door and threshold are on the miller's lane.
  poly(
    [
      front(5, 0),
      front(5, 12),
      front(8, 15),
      front(14, 15),
      front(17, 12),
      front(17, 0),
    ],
    ink,
  );
  for (let i = 6; i < 17; i++) {
    if (ruined && i >= 10) continue;
    line(
      front(i, 1),
      front(i, 14 - Math.max(0, Math.abs(i - 11) - 3)),
      i % 2 ? a.deep : a.wood,
    );
  }
  for (const z of [3, 11]) line(front(6, z), front(16, z), shade);
  if (ruined) {
    line(front(4, 4), front(18, 12), shade);
    line(front(4, 5), front(18, 13), a.rim);
  } else dot(front(8, 7), a.light, 2, 2);
  poly([p(4, 0, 1), p(18, 0, 1), p(18, -4), p(4, -4)], a.board, shade);
  line(p(5, -3, 1), p(17, -3, 1), a.rim);

  // Shallow bell-shaped cap with overlapping, staggered clay shingles.
  const peak = ruined ? -58 : -65;
  poly(
    [
      [-20, -44],
      [2, peak],
      [24, -44],
      [22, -40],
      [6, -35],
      [-3, -35],
      [-19, -40],
    ],
    a.dark,
  );
  for (let layer = 0; layer < (ruined ? 3 : 5); layer++) {
    const r = 22 - layer * 4,
      z = -43 - layer * 4;
    const at = (u: number, dy = 0): Point => [
      2 + u,
      z + dy + Math.round((r - Math.abs(u)) * 0.28),
    ];
    const top: Point = [2, peak];
    poly([at(-r), top, at(0)], a.roof, a.course);
    poly([at(0), top, at(r)], a.course, a.dark);
    line(at(-r), at(0), a.deep);
    line(at(0), at(r), a.dark);
    line(at(-r + 1, -1), at(0, -1), a.tile);
    line(at(0, -1), at(r - 1, -1), a.roof);
    line(at(-r + 2, -2), at(-Math.floor(r / 2), -2), a.edge);
    for (let u = -r + 5; u < r - 2; u += 6)
      line(at(u, -1), at(u - Math.sign(u), -3), u < 0 ? a.course : a.dark);
  }
  if (ruined) {
    // Gaps in the cap expose the snapped purlins and joists below.
    poly(
      [
        [-7, -55],
        [-3, -59],
        [7, -58],
        [11, -51],
        [6, -53],
        [3, -47],
        [0, -51],
      ],
      ink,
    );
    line([-5, -53], [5, -63], ink);
    line([-4, -53], [5, -62], a.board);
    line([10, -49], [1, -56], shade);
    line([9, -49], [1, -55], a.board);
    line([2, -53], [8, -56], a.rim);
    poly(
      [
        side(4, 4),
        side(6, 7),
        side(4, 9),
        side(11, 10),
        side(14, 13),
        side(19, 13),
        side(16, 8),
        side(18, 6),
        side(13, 6),
        side(10, 4),
      ],
      ink,
    );
    line(side(7, 6), side(14, 11), a.wood);
    line(side(8, 5), side(15, 10), a.board);
    line([18, 2], [24, -10], shade);
    line([19, 2], [25, -10], a.board);
    for (const [x, y] of [
      [15, 5],
      [21, 3],
      [24, 4],
    ]) {
      line([x - 3, y], [x + 3, y - 3], shade);
      line([x - 3, y - 1], [x + 3, y - 4], a.wood);
    }
  } else {
    oval([2, -65], 3, 3, ink);
    oval([2, -65], 2, 2, a.wood);
    dot([1, -66], a.light, 2, 2);
    // Tufts at the lee of the timber sill stay out of both road mouths.
    oval([24, 2], 7, 3, "#50622f");
    oval([24, 0], 6, 3, "#337e39");
    oval([22, -1], 4, 2, "#72ac33");
    for (const [x, y] of [
      [19, 0],
      [22, -3],
      [26, 0],
    ]) {
      dot([x, y], "#ffcf4c", 2, 2);
      dot([x, y], a.light);
    }
  }
  oval([MILL_AXLE.x, MILL_AXLE.y], 5, 5, ink);
  oval([MILL_AXLE.x, MILL_AXLE.y], 4, 4, a.deep);
  if (still) {
    c.save();
    c.translate(MILL_AXLE.x, MILL_AXLE.y);
    paintSails(c, ruined);
    c.restore();
  }
}
