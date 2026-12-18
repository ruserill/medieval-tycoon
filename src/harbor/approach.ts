import { pixelBrush, corner } from "../iso-town";
import type { Ctx } from "../drawing";
export function paintPath(c: Ctx) {
  // The short bend belongs to the land tile: the road arrives along its
  // centre line and turns toward the open side of the workshop.
  const { poly, line } = pixelBrush(c, true);
  const r = corner(0, 24);
  poly([r(24, 15), r(24, 33), r(6, 23), r(6, 4)], "#f2bd6d", "#834a2c");
  line(r(24, 17), r(24, 31), "#f2bd6d");
  line(r(23, 16), r(7, 6), "#ca893c");
  line(r(23, 32), r(7, 22), "#ca893c");
  line(r(16, 17), r(12, 14), "#ffdf91");
}
