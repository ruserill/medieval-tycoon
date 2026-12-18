import { isStoneTown } from "../stone-town";
import { getTile, type State, type Tile } from "../world";

export const stoneFloor = (iso: boolean, level: number) =>
  iso && isStoneTown(level) && level >= 17;

// Offsets to the eight approach cells in courtyardRoads order, measured
// from the centre of a 2×2 lot in 48-unit ground coordinates.
const centres = [
  [-24, -72], [24, -72], [72, -24], [72, 24],
  [24, 72], [-24, 72], [-72, 24], [-72, -24],
];

export function pavedGates(s: State, mid: Pick<Tile, "x" | "y">, gates: number) {
  let paved = 0;
  for (const [i, [u, v]] of centres.entries()) {
    if (!(gates & (1 << i))) continue;
    const near: (Tile & { paved?: boolean }) | undefined =
      getTile(s, mid.x + u / 48, mid.y + v / 48);
    if (near?.revealed && near.paved && (near.building === "road" || near.building === "bridge"))
      paved |= 1 << i;
  }
  return paved;
}

function tone(x: number, y: number) {
  let n = Math.imul(x, 73856093) ^ Math.imul(y, 19349663);
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
  const tint = (n ^ (n >>> 16)) & 255;
  return tint > 185 ? "#e4c49d" : tint > 100 ? "#dec199" : "#ebcfa7";
}
const joint = "#b49376", bevel = "#f5dba5";
const wrap = (n: number) => n - 96 * Math.floor(n / 96);

// D01's approved threshold. Repeat the 96-unit course across the first
// stones, then return to the courtyard's 15×9 bond under the gate shadow.
export function gateInk(bit: number, x: number, y: number, inset: number, d: number) {
  const [a, b] = centres[bit];
  const u = y + 0.5 + (x + 0.5) / 2 - a;
  const v = y + 0.5 - (x + 0.5) / 2 - b;
  const side = Math.abs(a) === 72 ? v : u;
  const distance = Math.abs(side);
  if ((inset < 2.1 || (inset < 6 && d <= -2.4)) && distance <= 9.5) {
    if (distance > 8.2) return "#834a2c";
    if (distance > 7.1) return side < 0 ? "#dda454" : "#c89443";
    const run = wrap(2 * v - 0.5);
    const row = Math.floor((run * 10) / 96);
    const block = wrap(2 * u - 1.5 + (row & 1 ? 7 : 0));
    if (run < Math.ceil((row * 96) / 10) + 2 || block % 16 < 2) return joint;
    if (run >= Math.ceil(((row + 1) * 96) / 10) - 2) return bevel;
    return tone(4 + Math.floor(block / 16), row + 13);
  }
  if (d > -2.4) return d <= -1 ? "#dda454" : d < -0.4 ? "#c89443" : "#834a2c";
  const run = 2 * y - x + 192;
  const row = Math.floor(run / 9);
  const block = x + 2 * y + 192 + (row & 1 ? 7 : 0);
  if (run % 9 < 2 || block % 15 < 2) return joint;
  return run % 9 >= 7 ? bevel : tone(Math.floor(block / 15), row);
}
