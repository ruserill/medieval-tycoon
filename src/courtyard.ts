import { gateInk, stoneFloor } from "./paving/gates";
import { staticTexture } from "./static-texture";
import {
  keepsTimberPlan,
  PIG_HOUSE,
  LAST_HAY,
  GARDEN_START,
  FOUNTAIN_START,
  EAST_BED,
  STONE_END,
  isStoneTown,
  stoneLots,
} from "./stone-town";
import { farmstead } from "./iso-town";
import type Phaser from "phaser";
import { TOWN_GROUND, TOWN_HEIGHT, TOWN_WIDTH } from "./town-art";
import { nearest } from "./pixel-sprites";
import { ROAD_RADIUS, roadInk } from "./pixel-terrain";

type Ctx = CanvasRenderingContext2D;
type Point = [number, number];
// Pairs of gates facing each corner of the 2×2 lot, in courtyardRoads order.
const BACK = (1 << 7) | (1 << 0);
const RIGHT = (1 << 1) | (1 << 2);
const LEFT = (1 << 5) | (1 << 6);
type Stamp = (
  x: number,
  y: number,
  ink: string,
  w?: number,
  h?: number,
) => void;

// Each half-step along the ground axes advances exactly one row. This is
// the union of the four 96 × 48 diamonds, with no central seam or gutter.
const half = (y: number) => 96 - 2 * Math.abs(y + 0.5);

function fleck(x: number, y: number) {
  let n = Math.imul(x, 73856093) ^ Math.imul(y, 19349663);
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
  return (n ^ (n >>> 16)) & 255;
}

function meadow(dot: Stamp, pedestal: boolean) {
  if (pedestal) {
    // A three-pixel cut earth edge fits below the feet in the shared frame.
    for (let i = 0; i < 48; i++) {
      const y = 48 - i;
      for (const side of [-1, 1]) {
        const x = side < 0 ? -2 * i - 1 : 2 * i - 1;
        dot(x, y, "#573629", 2, 3);
        dot(x, y, side < 0 ? "#ba6941" : "#914831", 2, 2);
        if (fleck(x, y) > 120) dot(x, y, side < 0 ? "#ed9951" : "#b95d32", 2);
      }
    }
  }
  for (let y = -48; y < 48; y++) {
    const r = half(y);
    dot(-r, y, y < 0 ? "#d0e96b" : "#547d2d", r * 2);
    if (r > 2) dot(-r + 2, y, y < 0 ? "#a8d84c" : "#77ad38", 2 * r - 4);
    if (r < 5) continue;
    dot(-r + 4, y, "#93c944", 2 * r - 8);
    for (let x = -r + 5; x < r - 6; x += 2) {
      const seed = fleck(x, y);
      if (seed < 16)
        dot(x, y, seed < 8 ? "#83b838" : "#b0d746", 2 + (seed % 3));
      if (seed === 22 && y > -42 && y < 42 && Math.abs(x) < r - 8) {
        dot(x, y, "#6a9c2a", 4);
        dot(x, y - 2, "#bde85a", 1, 2);
        dot(x + 2, y - 1, "#d4ec6f", 1, 2);
      }
    }
  }
}

// A patch of packed earth is formed by the union of a handful of round
// footprints. The distance is measured on the ground, before foreshortening.
function lanes(
  dot: Stamp,
  capital: boolean,
  level: number,
  iso: boolean,
  roads: number,
  stoneGates: number,
) {
  const edge = new Float32Array(192 * 96).fill(Infinity);
  function patch(cx: number, cy: number, radius: number) {
    const extent = radius + 3;
    for (
      let y = Math.max(-48, cy - Math.ceil(extent / 2));
      y <= Math.min(47, cy + Math.ceil(extent / 2));
      y++
    ) {
      const r = half(y) - 3;
      for (
        let x = Math.max(cx - extent, -r);
        x <= Math.min(cx + extent, r - 1);
        x++
      ) {
        const d = Math.hypot(x - cx, 2 * (y - cy)) - radius;
        const i = (y + 48) * 192 + x + 96;
        if (d < edge[i]) edge[i] = d;
      }
    }
  }
  function trail(width: number, ...stops: Point[]) {
    for (let i = 1; i < stops.length; i++) {
      const [x, y] = stops[i - 1],
        [u, v] = stops[i];
      const steps = Math.max(1, Math.ceil(Math.hypot(x - u, 2 * (y - v)) / 4));
      for (let j = 0; j <= steps; j++)
        patch(
          x + Math.round(((u - x) * j) / steps),
          y + Math.round(((v - y) * j) / steps),
          width,
        );
    }
  }
  if (iso && isStoneTown(level) && !keepsTimberPlan(capital, level)) {
    // Meet both doorsteps with one fork. The central apron is left open.
    const { main, wing } = stoneLots(capital, level);
    const hub: Point = [5, 11];
    patch(...hub, capital ? 20 : 14);
    const door: Point = [
      main.x + main.right / 2,
      main.y - Math.floor(main.right / 4),
    ];
    const side: Point = [
      wing.x - wing.left / 2,
      wing.y - Math.floor(wing.left / 4),
    ];
    trail(capital ? 11 : 9, [-24, 35], [-9, 27], hub, door);
    trail(capital ? 9 : 7, hub, [20, 6], side);
    trail(6, hub, [18, 4]);
  } else if (iso && (level <= 11 || keepsTimberPlan(capital, level))) {
    const { house: home, barn, hay } = farmstead(capital, level);
    if (capital) {
      // A broad parade ground, with the two gables facing the common hearth.
      patch(-3, -7, 44);
      patch(-23, -4, 34);
      patch(19, -4, 37);
      patch(barn.x, -9, 24);
      trail(14, [-17, -6], [2, 11], [-3, 21], [-24, 35]);
      if (level >= 5) trail(7, [-18, 1], [-28, 11], [-43, 17]);
      if (level >= 8) patch(home.x - 30, -6, 17);
    } else {
      // Follow the long eave, bend around the flower bed, then meet the gate.
      patch(home.x, -4, 21);
      patch(-28, -7, 15);
      trail(
        level >= 3 ? 7 : 5,
        [-20, -6],
        [-29, 3],
        [-25, 9],
        [-6, 14],
        [-4, 22],
        [-13, 30],
        [-24, 35],
      );
      if (level >= 5) trail(5, [-29, 3], [-32, 10], [-35, 14]);
      if (level === 7 || level === 8) trail(5, [31, 2], [36, -3], [35, -14]);
      if (level >= 4) trail(5, [-8, 14], [7, 11], [19, 4], [32, 2], [43, 5]);
      if (level >= 8) patch(home.x - 30, -6, 17);
      if (level >= 9) {
        patch(barn.x, -9, 19);
        trail(8, [28, 5], [34, -3], [36, -11]);
      }
    }
    if (level >= 6 && (!capital || level < FOUNTAIN_START)) {
      patch(hay.x + 1, hay.y - 7, 22);
      trail(7, [23, 5], [hay.x, hay.y - 6]);
    }
  } else if (capital) {
    patch(-5, -2, 40);
    patch(-32, -7, 34);
    patch(36, -8, 30);
    patch(20, 1, 29);
    trail(
      10,
      [-44, -11],
      [-53, -6],
      [-37, 2],
      [5, 4],
      [33, 2],
      [55, -4],
      [50, -9],
    );
    if (iso) trail(10, [4, 7], [-2, 18], [-2, 24], [-24, 35]);
    else trail(10, [4, 7], [0, 26], [-22, 36]);
    if (level > 4) trail(7, [-21, 9], [-38, 17]);
    if (!iso && level >= 8) trail(7, [17, 10], [30, 18]);
  } else {
    patch(0, -10, 35);
    patch(-14, -4, 23);
    patch(12, -2, 22);
    if (iso)
      trail(
        level >= 3 ? 8 : 6,
        [-13, -7],
        [-24, -1],
        [-20, 4],
        [-5, 12],
        [-4, 22],
        [-13, 30],
        [-24, 35],
      );
    else trail(6, [-14, 0], [-13, 13], [-17, 26], [-23, 35]);
    if (iso && level >= 5 && level < 8)
      trail(7, [-11, 10], [-24, 14], [-37, 18]);
    else if (!iso && level >= 5) patch(14, 18, 14);
    if (iso && level >= 6) trail(7, [-8, 10], [16, 10], [32, 14], [36, 19]);
    else if (level >= 4)
      trail(
        6,
        [-8, 10],
        [15, 11],
        [32, 5],
        [level >= 6 && level < 9 ? 70 : 45, 3],
      );
    if (level >= 9) trail(8, [32, 5], [47, 11], [60, 8], [66, 5]);
  }
  // Follow the walls and merge into the existing soil before applying
  // any edging. Even when two approaches meet, there is only one outline.
  if (roads) {
    const width = capital ? 12 : 9;
    if (roads & (1 << 0)) trail(width, [24, -36], [13, -30], [9, -24]);
    if (roads & (1 << 7)) trail(width, [-24, -36], [-11, -29], [9, -24]);
    if (roads & BACK) trail(width, [9, -24], [13, -15], [13, -6], [18, 4]);
    if (roads & (1 << 1)) trail(width, [72, -12], [56, -4], [47, 0]);
    if (roads & (1 << 2)) trail(width, [72, 12], [56, 4], [47, 0]);
    if (roads & RIGHT) trail(width, [47, 0], [32, 1], [18, 4]);
    if (!capital && roads & (BACK | RIGHT))
      trail(7, [18, 4], [7, 11], [-8, 14], [-15, 12]);
    if (roads & (1 << 3))
      trail(width, [24, 36], [11, 29], [2, 21], iso ? [-5, 18] : [-13, 17]);
    if (roads & (1 << 4))
      trail(width, [-24, 36], [-12, 30], iso ? [-4, 21] : [-15, 21]);
    if (roads & (1 << 5)) trail(width, [-72, 12], [-56, 4], [-47, 1]);
    if (roads & (1 << 6)) trail(width, [-72, -12], [-56, -4], [-47, 1]);
    if (roads & LEFT) trail(width, [-47, 1], [-29, 3], [-18, -2]);
  }
  const paved = stoneFloor(iso, level);
  for (let y = -48; y < 48; y++)
    for (let x = -half(y); x < half(y); x++) {
      const dist = edge[(y + 48) * 192 + x + 96];
      if (dist > 2 && !roads) continue;
      const k = fleck(x >> 1, y);
      let d = dist + ((k & 7) - 4) * 0.35;
      // Inverse 2:1 projection at the pixel centre. The two entrances
      // along each edge sit 24 units either side of the midpoint.
      const ax = Math.abs(x + 0.5) / 2,
        ay = Math.abs(y + 0.5);
      const inset = 48 - ax - ay;
      const offset = Math.abs(Math.abs(ax - ay) - 24);
      if (roads && inset < 12 && offset < 15) {
        const outer = ax > ay ? 1 : 0;
        const bit =
          y < 0 ? (x < 0 ? 7 - outer : outer) : x < 0 ? 4 + outer : 3 - outer;
        if (roads & (1 << bit)) {
          // Keep the street pixel-perfect for the shared edge, then taper
          // into the irregular path: its distance field is √2 times larger.
          const blend = Math.max(0, (inset - 2) / 10);
          const rim = (offset - ROAD_RADIUS) * Math.SQRT2;
          d = rim + (Math.min(d, 5) - rim) * blend;
          if (d > 0) continue;
          if (paved && (stoneGates & (1 << bit))) {
            dot(x, y, gateInk(bit, x, y, inset, d));
            continue;
          }
          if (inset < 2 || (k & 15) > blend * 16) {
            dot(x, y, roadInk(ROAD_RADIUS + d / Math.SQRT2));
            continue;
          }
        }
      }
      if (d > 0) continue;
      // Paving ends a few steps inside the green. Keep all eight road
      // thresholds intact, right down to their shoulders.
      if (paved && inset > 7 && d < -2.4 && Math.abs(x) < 60) {
        const a = x + 2 * y + 192,
          b = 2 * y - x + 192;
        const row = Math.floor(b / 9);
        const block = a + (row & 1 ? 7 : 0);
        const tone = fleck(Math.floor(block / 15), row);
        if (d < -5 || tone > 119) {
          const colour =
            b % 9 < 2 || block % 15 < 2
              ? "#b49376"
              : b % 9 >= 7
                ? "#f5dba5"
                : tone > 185
                  ? "#e4c49d"
                  : tone > 100
                    ? "#dec199"
                    : "#ebcfa7";
          dot(x, y, colour);
          continue;
        }
      }
      const grain = fleck(x, y);
      const ink =
        d > -0.9
          ? "#9c8b32"
          : d > -2.4
            ? "#c89443"
            : d > -4
              ? "#dda454"
              : grain < 5
                ? "#f5cb78"
                : grain > 249
                  ? "#d79a4d"
                  : "#ecb761";
      dot(x, y, ink);
    }
  for (const [x, y] of [
    [-21, 0],
    [-15, 5],
    [-8, 9],
    [0, 8],
    [-14, 30],
    [-17, 32],
    [17, 0],
    [22, 4],
  ]) {
    dot(x, y, "#ce8e45", 3);
    dot(x - 1, y - 1, "#ffd585", 3);
  }
}

// Contact shadows follow the exact front corner and both rear wall axes.
// Rows are dithered between tones, so the resulting tile stays fully opaque.
function footing(dot: Stamp, x: number, y: number, w: number, d: number) {
  for (let j = y - Math.ceil((w + d) / 2); j <= y + 5; j++) {
    const r = half(j) - 4;
    for (let i = Math.max(x - w - 3, -r); i < Math.min(x + d + 6, r); i++) {
      const u = y - j + (x - i) / 2,
        v = y - j - (x - i) / 2;
      const dist = Math.max(-u - 1, -v, u - w, v - d);
      const shade = dist + ((fleck(i, j) % 4) - 2) * 0.34;
      if (shade < 3.6)
        dot(
          i,
          j,
          shade < 0.5
            ? "#743e29"
            : shade < 1.6
              ? "#98582f"
              : shade < 2.6
                ? "#b37437"
                : "#d7984b",
        );
    }
  }
}

function flowers(dot: Stamp, x: number, y: number) {
  dot(x - 2, y, "#4f822c", 6);
  dot(x - 1, y - 1, "#65902e", 4);
  dot(x, y - 3, "#37692a", 1, 3);
  dot(x - 1, y - 4, "#fff8c6", 3, 2);
  dot(x, y - 3, "#ef9833");
  dot(x + 3, y - 2, "#d5e75f", 1, 2);
}

function enclosure(
  dot: Stamp,
  entrances: number,
  stone: boolean,
  tall = false,
) {
  function side(
    horizontal: number,
    front: boolean,
    inner: number,
    outer: number,
  ) {
    const lit = front === horizontal < 0;
    const step = (x: number, z: number, ink: string, width = 1, height = 1) => {
      const y =
        (front ? 1 : -1) * (46 - Math.floor((x + Math.floor(width / 2)) / 2));
      // One extra course of masonry on the keep's perimeter.
      const rise = tall && z >= 4 ? 2 : 0;
      const extra = rise && z - height < 4 ? 2 : 0;
      dot(
        horizontal > 0 ? x : -x - width,
        y - z - rise,
        ink,
        width,
        height + extra,
      );
    };
    function rails(start: number, end: number) {
      if (stone) {
        // No wider than the oak fence. Cool return faces and long pale
        // capstones keep the border distinct from the paved footpath.
        for (let x = start; x < end; x += 2) {
          step(x, 0, "#53752b", 2);
          step(x, 1, "#493640", 2);
          step(x, 4, lit ? "#d3c2b4" : "#978b94", 2, 3);
          if (tall) {
            step(x, 3, lit ? "#b29380" : "#716371", 2);
            if ((x - start) % 8 === 0)
              step(x, 3, lit ? "#b29380" : "#716371", 1, 2);
          }
          step(x, 5, lit ? "#87757a" : "#604d58", 2);
          step(x, 6, lit ? "#fff1cd" : "#e3d5c0", 2);
          step(x, 7, "#65505a", 2);
          if ((x - start) % 8 === 4)
            step(x, 4, lit ? "#998380" : "#695a67", 1, 3);
          if ((x - start) % 12 === 0) step(x, 6, "#a39594");
        }
        for (const x of [start, end]) {
          if (end - start < 8 && x !== 0 && x !== 92) continue;
          step(x - 2, 8, "#493640", 4, 9);
          step(x - 1, 7, lit ? "#d3c2b4" : "#978b94", 2, 6);
          step(x - 1, 4, "#65505a", 2);
          step(x - 2, 8, "#fff1cd", 3);
        }
        return;
      }
      for (let x = start; x < end; x += 2) {
        step(x, 0, "#53752b", 2);
        step(x, 2, "#693921", 2);
        step(x, 3, lit ? "#d28b44" : "#ba6c36", 2);
        step(x, 4, "#693921", 2);
        step(x, 5, lit ? "#eba453" : "#c37933", 2);
      }
      const spans = Math.max(1, Math.round((end - start) / 12));
      for (let i = 0; i <= spans; i++) {
        const x = start + 2 * Math.round(((end - start) * i) / (2 * spans));
        if (end - start < 8 && x !== 0 && x !== 92) continue;
        step(x - 1, 6, "#502b23", 3, 7);
        step(x, 5, lit ? "#d67c37" : "#a5532a", 1, 5);
        step(x - 1, 6, "#ffcf83", 2);
        step(x - 1, 5, "#b76532");
        step(x, 1, "#8d4829");
      }
    }
    // A gate has room for the 19-unit road and both end posts. The
    // shadow-side post projects six pixels into a lane on screen.
    let start = 0;
    for (const [bit, at] of [
      [inner, 22],
      [outer, 70],
    ]) {
      if (!(entrances & (1 << bit))) continue;
      rails(start, at - (front ? 18 : 12));
      start = at + (front ? 12 : 18);
    }
    rails(start, 92);
  }
  side(1, false, 0, 1);
  side(-1, false, 7, 6);
  side(1, true, 3, 2);
  side(-1, true, 4, 5);
}

export function paintCourtyard(
  c: Ctx,
  capital: boolean,
  level: number,
  iso = true,
  pedestal = true,
  roads = 0,
  stoneGates = 0,
) {
  const dot: Stamp = (x, y, ink, w = 1, h = 1) => {
    c.fillStyle = ink;
    c.fillRect(x, y, w, h);
  };
  const soft = (
    x: number,
    y: number,
    rx: number,
    ry: number,
    colour: string,
  ) => {
    for (let j = -ry; j <= ry; j++) {
      const w = Math.round(rx * Math.sqrt(1 - (j / (ry + 0.35)) ** 2));
      dot(x - w, y + j, colour, w * 2 + 1);
    }
  };
  meadow(dot, pedestal);
  lanes(dot, capital, level, iso, roads, stoneGates);
  if (iso && capital && isStoneTown(level) && level >= FOUNTAIN_START)
    soft(19, 18, 13, 6, "#786245");
  if (iso && isStoneTown(level) && !keepsTimberPlan(capital, level)) {
    // All cast shadows belong to the ground plane. Composite structures,
    // the fence and moving characters only after the floor is complete.
    if (capital) {
      footing(dot, -51, 9, 16, 8);
      soft(-34, 28, 5, 2, "#93613b");
      soft(-7, 41, 5, 2, "#93613b");
    } else {
      footing(dot, -73, 1, 9, 13);
      if (level >= GARDEN_START) footing(dot, 25, 23, 14, 16);
      if (level <= LAST_HAY) {
        if (level === 18) footing(dot, -34, 1, 17, 11);
        const { hay } = farmstead(false, level);
        footing(dot, hay.x, hay.y, hay.w, hay.d);
      }
      soft(-33, 18, 10, 4, "#64803b");
    }
    if (capital && level === STONE_END) {
      const { x, y, w, d } = EAST_BED;
      for (let u = 0; u <= w; u++)
        for (let v = 0; v <= d; v++)
          dot(x + v - u + 1, y + 1 - Math.floor((u + v) / 2), "#6e7636", 2);
    }
    for (const { x, y, left, right } of Object.values(
      stoneLots(capital, level),
    ))
      footing(dot, x, y, left, right);
    if (
      !capital &&
      level > LAST_HAY &&
      level < GARDEN_START &&
      !(roads & (1 << 3))
    )
      flowers(dot, 27, 21);
    if (!capital && !(roads & LEFT)) flowers(dot, -52, 9);
  } else if (level <= 11 || keepsTimberPlan(capital, level)) {
    if (iso) {
      const { house: home, barn, hay } = farmstead(capital, level);
      footing(dot, home.x, home.y, home.d, home.w);
      if (capital && level === 18) footing(dot, -51, 9, 16, 8);
      else if (level >= 8) footing(dot, home.x - 25, home.y - 1, 17, 11);
      if (capital || level >= 9) footing(dot, barn.x, barn.y, barn.w, barn.d);
      if (level >= 6 && (!capital || level < FOUNTAIN_START))
        footing(dot, hay.x, hay.y, hay.w, hay.d);
      if (capital && level < 8 && !(roads & LEFT)) flowers(dot, -68, 2);
      if (capital && level < 11 && !(roads & RIGHT)) flowers(dot, 70, 2);
      if (!capital) {
        if (level >= PIG_HOUSE) {
          footing(dot, -73, 1, 9, 13);
          soft(-33, 18, 10, 4, "#64803b");
        }
        if (!(roads & LEFT)) flowers(dot, -42, 6);
        if (!(roads & (1 << 3))) flowers(dot, 10, 20);
        if (level < 6) flowers(dot, 32, 14);
      }
    } else {
      if (capital && level < 11 && !(roads & LEFT)) flowers(dot, -69, 5);
      if (capital && level < 9 && !(roads & RIGHT)) flowers(dot, 65, 6);
      if (!capital && level < 5 && !(roads & (1 << 3))) flowers(dot, 15, 21);
    }
  }
  // The foot gate stays open, but only a real street widens its approach.
  if (level >= 9)
    enclosure(
      dot,
      roads | (1 << 4),
      iso && isStoneTown(level) && level >= 21,
      iso && isStoneTown(level) && capital && level >= 21,
    );
}

export function courtyardTexture(
  scene: Phaser.Scene,
  capital: boolean,
  level: number,
  iso: boolean,
  foreground?: string,
  roads = 0,
  stoneGates = 0,
) {
  const rank = iso && isStoneTown(level) ? level : Math.min(12, level);
  const mask = roads & 255;
  const paved = stoneFloor(iso, level) ? mask & stoneGates : 0;
  const suffix = (mask ? "-" + mask : "") + (paved ? "-p" + paved : "");
  const key = foreground
    ? `town-yard-${foreground}${suffix}`
    : `yard-${capital ? "capital" : "village"}-${iso ? "iso" : "classic"}-${rank}${suffix}`;
  if (!scene.textures.exists(key)) {
    const tex = staticTexture(scene.textures, key, TOWN_WIDTH, TOWN_HEIGHT, (c) => {
      c.imageSmoothingEnabled = false;
      c.translate(TOWN_WIDTH / 2, TOWN_GROUND);
      paintCourtyard(c, capital, level, iso, !!foreground, mask, paved);
      if (foreground)
        c.drawImage(
          scene.textures.get(foreground).getSourceImage() as HTMLCanvasElement,
          -TOWN_WIDTH / 2,
          -TOWN_GROUND,
          TOWN_WIDTH,
          TOWN_HEIGHT,
        );
    });
    tex.setFilter(nearest);
  }
  return key;
}
