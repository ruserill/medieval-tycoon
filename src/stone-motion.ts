// The flue, panes and water move on top of the existing drawing. Every pose
// is baked into the same 24-frame sheet used by the town player on the map.
import type { Point } from "./drawing";
import { corner, farmstead, type pixelBrush } from "./iso-town";
import { FOUNTAIN_START, stoneLots } from "./stone-town";

type Brush = ReturnType<typeof pixelBrush>;
type Pane = (x: number, z: number) => Point;

// A single curl. Steps are measured from the mouth, with the bottom pixel
// of the first seven poses still touching the fire-blackened opening.
// The dense shadow rises out of the stem and the last edge frays in two.
const smokeColour: Record<string, string> = {
  s: "#a89a9c",
  m: "#c6b8ae",
  l: "#e1d5c6",
  w: "#f7edd6",
};
type Curl = [number, number, ...string[]];
const curl: Curl[] = [
  [-1, 0, "ms"],
  [-1, -1, "lm", "ms"],
  [-1, -2, "ll", "lms", ".s"],
  [-1, -3, ".ll", "llms", "lms", ".m"],
  [-1, -4, "..ll", ".wllm", "llmms", "lms", ".m"],
  [-1, -5, "..lll", ".wlllm", ".llmms", "lmms", ".ms", ".m"],
  [0, -6, "..lll", ".wlllm", "wllmms", "llmms", "lmms", "ms", "m"],
  [0, -7, "...lll", "..wlllm", ".wllmms", ".llmms", "llmms", "lms", "mm"],
  [1, -8, "...lll", "..wwllm", ".wllmmm", ".llmms", "llmms", "lmm", "m"],
  [2, -9, "...lll", "..wwllm", ".wllmmm", "wllmmm", "llmms", "lm", "m"],
  [3, -10, "...llll", "..wwlllm", ".wllmmm", "wllmm", "llmm", "lm"],
  [4, -11, "...llll", "..wwlllm", ".wlllmm", "wllmm", "llm", "lm"],
  [5, -11, "....lll", "..wwlllm", ".wlllm", "wllmm", "ll", "l"],
  [6, -12, "....lll", "...wlllm", "..lllm", "wllm", "ll"],
  [7, -12, ".....ll", "...wlllm", "..lll", "wll", "l"],
  [8, -13, ".....ll", "...wlll", "...ll", "wl"],
  [9, -13, "....wll", "...ll", "wl"],
  [10, -14, "....wl", "...ll"],
  [11, -14, "....l", "...l"],
];
// There are only eight clear rows between the mouth and the cloth on
// the thatched hall. A low eddy bends sideways before reaching the flag.
const eddy: Curl[] = [
  [0, -5, "...lll", "..wlllm", ".wllmms", "llmms", "lms", "m"],
  [0, -6, "....lll", "..wwlllm", ".wllmms", "llmms", "lms", "mm"],
  [1, -6, "....lll", "..wwlllm", ".wllmmm", "llmm", "lm"],
  [2, -6, "....lll", "..wwlllm", ".wllmmm", "llmm", "lm"],
  [3, -7, "....lll", "..wwlllm", ".wlllmm", "llmm", "lm"],
  [4, -7, "....lll", "..wwlllm", ".wllmm", "llmm", "l"],
  [5, -7, "....lll", "..wwlllm", ".wllmm", "llm"],
  [6, -7, "....lll", "..wwlll", ".wllm", "ll"],
  [7, -7, "....ll", "..wwlll", ".lll", "ll"],
  [8, -7, "....ll", "...wll", ".lll"],
  [9, -7, "....ll", "...wl", ".l"],
  [10, -7, "....ll", "...l"],
  [11, -7, "...l"],
];
// The live reserve sign reaches seven pixels below the idle sign.
// Let a plume of warm air flatten in the breeze before it reaches either.
function smoke({ dot }: Brush, [x, y]: Point, t: number, rise = 14) {
  const pose = rise === 7 && t >= 6 ? eddy[t - 6] : curl[t];
  if (!pose) return;
  const [dx, top, ...rows] = pose;
  const dy = Math.max(-rise, top);
  rows.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      const colour = smokeColour[row[i]];
      if (colour) dot([x + dx + i, y + dy + j], colour);
    }
  });
}

// A candle is carried past the window. It first lights the facing edge of
// the far pane and disappears behind the upright before entering the near
// pane. The highlights are confined to the painted warm glass.
const wick = [1, 2, 3, 4, 4, 3, 2, 1];
function lamplit({ dot }: Brush, p: Pane, f: number, span: number) {
  for (const [pane, lag] of [
    [0, 0],
    [1, 6],
  ]) {
    const h = wick[f - lag];
    if (!h) continue;
    const z = Math.floor((span - h) / 2);
    dot(p(pane, z + h - 1), h < 3 ? "#ffcd76" : "#ffe392", 1, h);
    if (h === 4) dot(p(pane, z + 2), "#fff5c3", 1, 2);
  }
}

// A passing shadow under the crossbar, then a short amber reflection.
// Positions are on the inside face of the frame. The upright at x=0
// is deliberately missing. Keep both the sill and its box in front.
const walk = [-4, -3, -2, -2, -1, 0, 1, 2, 2, 3, 4];
function passWindow({ dot }: Brush, p: Pane, t: number, tall = false) {
  const centre = walk[t];
  if (centre === undefined) return;
  for (const u of [2, 1, -1, -2]) {
    const offset = centre + u;
    if (offset > 2 || offset < -2) continue;
    const warm = u > 0;
    const height = tall ? 5 : 3;
    const body = Math.abs(offset) <= 1;
    const col = body
      ? warm
        ? "#b97746"
        : "#3e7880"
      : warm
        ? "#e6ae66"
        : "#68a7a4";
    const h = body ? height : height - 2;
    dot(p(u, h - 1), col, 1, h);
    if (offset === 0) dot(p(u, h - 1), warm ? "#8f5643" : "#36606b", 1, 2);
    if (offset === -2) dot(p(u, h), warm ? "#fff3b7" : "#9bdfd3");
  }
}

// A second much smaller light, visible only in the yellow panes of the
// side house. The lodge has a flower box below this opening at level 20.
function sideLight({ dot }: Brush, p: Pane, t: number) {
  const size = [1, 2, 2, 2, 2, 2, 1][t];
  if (!size) return;
  if (t <= 4) dot(p(1, size - 1), t === 2 ? "#fff3b7" : "#ffd16a", 1, size);
  if (t >= 2) dot(p(2, size - 1), t === 4 ? "#fff3b7" : "#ffd16a", 1, size);
}

// The impact line stays attached to each jet. A low ripple travels
// across the three unobstructed rows in the foreground of the pool.
function ripples({ dot }: Brush, f: number) {
  for (const s of [-1, 1]) {
    const t = (f + (s === 1 ? 4 : 0)) % 8;
    const x = 18 + s * 6;
    if (t <= 2) {
      dot([x - 1, 14], t === 1 ? "#ccf9ee" : "#85dedf", 3);
      if (t === 1) dot([x, 13], "#8ed9dd");
    }
    if (t >= 2 && t <= 5) {
      dot([x - s - 1, 15], t === 3 ? "#bef5ec" : "#78d6da", 3);
      if (t < 5) dot([x - 2 * s, 14], "#339fbf");
    }
    if (t >= 5 && t <= 6) dot([x - 3 * s - 1, 16], "#79d7de", t === 5 ? 3 : 2);
  }
}

export function paintStoneMotion(
  b: Brush,
  capital: boolean,
  level: number,
  f: number,
) {
  if (capital && level >= FOUNTAIN_START) ripples(b, f);
  if (capital && level <= 18) {
    const { house } = farmstead(true, level);
    const p = corner(house.x, house.y, true);
    const height = level === 18 ? 44 : 31;
    if (level >= 13) smoke(b, p(8, 11, height + 33), f - 2, 7);
    const loft = corner(...p(1, 21, height + 6));
    lamplit(b, (j, z) => loft(j ? 4 : 9, 0, 4 + z), f - 1, 6);
    lamplit(b, (j, z) => p(0, j ? 6 : 9, 9 + z), f - 9, 8);
    return;
  }
  if (!capital && level <= 17) {
    const { house } = farmstead(false, level);
    const p = corner(house.x, house.y, true);
    if (level >= 13) smoke(b, p(2, 18, 43), f - 2, 11);
    const loft = corner(...p(11, 5, 22), true);
    lamplit(b, (j, z) => loft(j ? 9 : 6, 0, 4 + z), f - 2, 5);
    lamplit(b, (j, z) => p(j ? 12 : 10, 0, 7 + z), f - 10, 5);
    return;
  }
  const { main, wing } = stoneLots(capital, level);
  const p = corner(main.x, main.y, !capital);
  const q = corner(wing.x, wing.y);
  if (level >= (capital ? 20 : 19))
    sideLight(b, (u, z) => q(0, wing.right / 2 + u, 8 + z), f - 9);
  if (capital) {
    // The keep has no flue. The new lodge gains a hearth at level 21.
    if (level >= 21) smoke(b, q(6, 13, 45), f - 4);
    passWindow(b, (u, z) => p(25 + u, 0, 34 + z), f - 2, true);
    passWindow(b, (u, z) => p(9 + u, 0, 34 + z), f - 13, true);
  } else {
    smoke(b, p(8, 23, level === 18 ? 43 : 56), f - 1, level === 18 ? 7 : 8);
    if (level >= 20) smoke(b, q(6, 13, 35), f - 5);
    if (level === 18) {
      lamplit(b, (j, z) => q(0, j ? 9 : 7, 8 + z), f - 10, 7);
    } else {
      passWindow(b, (u, z) => p(0, 25 + u, 8 + z), f - 2);
      passWindow(b, (u, z) => p(0, 9 + u, 8 + z), f - 13);
    }
  }
}
