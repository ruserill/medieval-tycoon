import type { Ctx } from "./drawing";
import { corner, pixelBrush, reedBundles } from "./iso-town";

// One 96 × 48 plot, 2:1 dimetric. The anchor at the centre of the plot
// leaves all four road ends exposed. The gates face the lower-left lane.
const p = corner(3, 12);
const ink = "#38212c",
  bark = "#5d3229",
  oak = "#89402b",
  wood = "#a8552b",
  board = "#da8544",
  honey = "#fab661",
  light = "#ffe4a0";

export function paintFarm(c: Ctx) {
  const b = pixelBrush(c, true);
  const { dot, line, poly, oval } = b;
  const w = 28,
    d = 24,
    h = 22;
  const front = (u: number, z: number) => p(u, 0, z);
  const side = (v: number, z: number) => p(0, v, z);

  // The packed earth stops just outside the sill, where it meets the track.
  poly([p(-5, -4), p(30, -4), p(30, 26), p(-5, 26)], "#b67838", "#8c7132");
  poly([p(-2, -1), p(29, -1), p(29, 25), p(-2, 25)], bark);
  poly([p(0, 0), p(0, d), p(0, d, h), p(0, 0, h)], "#98362c");
  poly([p(0, 0), p(w, 0), p(w, 0, h), p(14, 0, 44), p(0, 0, h)], "#bd4833");

  // Clay-coloured siding, sunk into a dark timber frame.
  for (let i = 3; i < d; i += 4) {
    line(side(i, 2), side(i, h - 2), "#6c2d2c");
    line(side(i + 1, 2), side(i + 1, h - 2), "#bd4833");
  }
  for (const z of [1, 15, 20]) {
    line(side(0, z), side(d, z), bark);
    line(side(0, z + 1), side(d, z + 1), board);
  }
  for (const i of [1, 12, 23]) {
    line(side(i - 1, 0), side(i - 1, h), ink);
    line(side(i, 1), side(i, h), board);
    line(side(i + 1, 0), side(i + 1, h), bark);
  }
  for (const i of [2, 13]) {
    line(side(i, 2), side(i + 9, 15), bark);
    line(side(i, 3), side(i + 9, 16), wood);
  }
  for (const i of [0, 25]) {
    for (let j = 0; j < 4; j++)
      line(front(i + j, 0), front(i + j, h), [ink, honey, board, bark][j]);
  }
  // Twin braced doors. The two leaves share a single recessed surround.
  poly([front(4, 0), front(24, 0), front(24, 18), front(4, 18)], oak);
  for (let i = 5; i < 24; i += 3) {
    line(front(i, 1), front(i, 17), wood);
    line(front(i + 1, 1), front(i + 1, 17), bark);
  }
  for (const dir of [-1, 1]) {
    const a = 14 + dir,
      e = 14 + dir * 9;
    for (const z of [2, 16]) {
      line(front(a, z - 1), front(e, z - 1), bark);
      line(front(a, z), front(e, z), honey);
    }
    for (const z of [3, 15]) {
      line(front(a, z - 1), front(e, 17 - z), bark);
      line(front(a, z), front(e, 18 - z), honey);
    }
    dot(front(a, 9), light, 1, 2);
  }
  line(front(14, 1), front(14, 18), ink);
  for (const z of [0, 18, 19, 20])
    line(front(3, z), front(25, z), z === 19 ? light : bark);
  poly([p(3, 0, 1), p(25, 0, 1), p(25, -3), p(3, -3)], board, bark);
  line(p(4, -2, 1), p(24, -2, 1), honey);

  // An open hayloft and exposed ends of straw above its loading sill.
  for (const i of [6, 10, 14, 18, 22]) {
    line(front(i, 21), front(i, 42 - Math.floor(Math.abs(14 - i) * 1.5)), oak);
  }
  poly([front(9, 22), front(19, 22), front(19, 30), front(9, 30)], ink, bark);
  for (let i = 10; i < 19; i++) {
    line(
      front(i, 23),
      front(i, 24 + ((i * 5) % 3)),
      i % 2 ? "#ffcf4c" : "#ec9030",
    );
  }
  for (const z of [22, 30]) line(front(9, z), front(19, z), honey);
  for (const i of [9, 19]) line(front(i, 22), front(i, 30), board);
  reedBundles(b, p, w, d, 44, false);
  // One tied sheaf under the side eave, clear of the front threshold.
  oval([23, 6], 8, 3, "#906232");
  poly(
    [
      [17, 6],
      [20, 1],
      [17, -6],
      [19, -8],
      [22, -7],
      [23, -10],
      [25, -8],
      [29, -8],
      [26, 1],
      [29, 5],
      [24, 8],
    ],
    "#ec9030",
    bark,
  );
  for (let i = 0; i < 5; i++) {
    line([21 + i, 0], [18 + i * 2, -6 - (i % 3)], i % 2 ? "#ffcf4c" : light);
    line([21 + i, 2], [19 + 2 * i, 5 + (i % 2)], i % 2 ? "#ffcf4c" : "#be5727");
  }
  dot([20, 0], bark, 7, 2);
  dot([20, 0], honey, 4);
}
