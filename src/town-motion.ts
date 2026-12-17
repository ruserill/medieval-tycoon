import { FOUNTAIN_START, STONE_END, PIG_HOUSE, waterJets } from "./stone-town";
import type { Ctx, Point } from "./drawing";
import {
  corner,
  farmstead,
  paintIsoTown,
  pig,
  pixelBrush,
  tree,
  type TownJoints,
} from "./iso-town";
import { TOWN_GROUND, TOWN_HEIGHT, TOWN_WIDTH } from "./town-art";

export const TOWN_MOTION_FRAMES = 24;
export const TOWN_MOTION_MS = 125;

type Brush = ReturnType<typeof pixelBrush>;
const ink = "#38212c",
  bark = "#5d3229",
  board = "#da8544",
  honey = "#fab661",
  cream = "#fff0cd",
  pale = "#ffe080",
  straw = "#ffcf4c",
  light = "#fff6c1";

// The passing fold reaches the free edge several frames after it leaves
// the mast. The two tails lag independently. Keep the embroidered diamond
// in the flat portion of the cloth and follow the chosen house colour.
const folds = [
  [0, 0, 0],
  [1, 0, 0],
  [1, 1, 0],
  [0, 2, 1],
  [-1, 1, 2],
  [-1, 0, 2],
  [0, -1, 1],
  [0, -2, 0],
  [0, -2, -1],
  [0, -1, -2],
  [0, 0, -2],
  [0, 0, -1],
  [0, 0, 0],
  [1, 0, 1],
  [1, 1, 1],
  [0, 1, 2],
  [0, 1, 2],
  [-1, 0, 1],
  [-1, -1, 0],
  [0, -2, -1],
  [0, -1, -2],
  [0, 0, -2],
  [1, 0, -1],
  [0, 1, 0],
];
function banner(
  { dot, poly, line }: Brush,
  [x, ridge]: Point,
  colour: string,
  f: number,
) {
  const y = ridge + 3;
  dot([x - 1, y - 22], ink, 3, 20);
  dot([x, y - 21], board, 1, 18);
  dot([x - 1, y - 23], honey, 2, 2);
  const [a, b, tip] = folds[f];
  const end = 22 - (Math.abs(tip) === 2 ? 1 : 0);
  const q = (u: number, v: number): Point => [x + u, y + v];
  poly(
    [
      q(1, -21),
      q(8, -22 + a),
      q(15, -20 + b),
      q(end, -21 + tip),
      q(end - 4, -15 + tip),
      q(end, -11 + tip),
      q(14, -10 + b),
      q(8, -12 + a),
      q(1, -11),
    ],
    colour,
  );
  if (b < 0) line(q(12, -20), q(14, -19 + b), pale);
  if (tip > 0) line(q(16, -11 + b), q(end - 2, -12 + tip), bark);
  const cy = -17 + a;
  poly([q(7, cy - 3), q(10, cy), q(7, cy + 3), q(4, cy)], cream, pale);
  dot(q(7, cy - 1), colour, 1, 3);
}

// A short rising flame, then a smaller tongue splitting off to the left.
// Each pose shares a bed of coals, so the crossed logs never slide.
const tongues = [
  [1, 19, 14, 13, 11],
  [2, 17, 13, 12, 10],
  [3, 15, 12, 14, 9],
  [1, 17, 16, 11, 10],
  [-1, 20, 13, 12, 12],
  [-2, 18, 11, 14, 11],
  [0, 16, 14, 12, 9],
  [1, 18, 15, 10, 10],
];
function campfire({ poly, dot }: Brush, f: number) {
  const [dx, h, l, r, core] = tongues[f % tongues.length];
  const q = (x: number, y: number): Point => [11 + x, -y];
  poly(
    [
      q(-6, 4),
      q(-7, 8),
      q(-4, l),
      q(-3, 10),
      q(dx, h),
      q(4, 11),
      q(6, r),
      q(7, 7),
      q(4, 3),
      q(0, 2),
    ],
    "#ee5344",
    bark,
  );
  poly(
    [
      q(-5, 5),
      q(-4, l - 4),
      q(-2, 8),
      q(dx, h - 4),
      q(3, 7),
      q(5, r - 4),
      q(4, 4),
      q(0, 3),
    ],
    "#ec9030",
    "#ec9030",
  );
  poly(
    [q(-3, 5), q(Math.trunc(dx / 2), core), q(2, 7), q(3, 5), q(0, 4)],
    light,
    straw,
  );
  for (const [t, u] of [
    [f - 1, 2],
    [f - 7, -3],
    [f - 13, 1],
  ]) {
    if (t < 0 || t >= 10) continue;
    const px = u + [0, 1, 1, 2, 2, 3, 3, 2, 3, 4][t];
    dot(
      q(px, 15 + 2 * t),
      t < 4 ? light : t < 7 ? straw : "#eb8430",
      1,
      t < 5 ? 2 : 1,
    );
  }
}

// A fixed hinge, swinging bell body and a clapper that follows a beat
// later. The outermost pixels disappear behind the two vertical posts.
const toll = [
  0, 0, 0, 0, 0, 0, 1, 2, 2, 1, 0, -1, -2, -2, -1, 0, 1, 1, 0, -1, 0, 0, 0, 0,
];
const bell = [
  "...iii...",
  "...ioi...",
  "..ilooi..",
  "..ilori..",
  ".ialori..",
  ".ialorii.",
  ".iaaoroii",
  "yyyyyyyyy",
  "wwwwwwwww",
];
const brass: Record<string, string> = {
  i: ink,
  o: "#ec9030",
  l: light,
  a: pale,
  r: "#be5727",
  y: straw,
  w: "#a8552b",
};
function chime({ dot }: Brush, [x, y]: Point, f: number) {
  const turn = toll[f],
    hammer = toll[(f + toll.length - 1) % toll.length];
  dot([x - 1, y + 2], ink, 3, 2);
  dot([x, y + 2], honey);
  for (const [j, row] of bell.entries()) {
    const shift = Math.round((turn * j) / 8);
    for (let i = 0; i < row.length; i++) {
      const colour = brass[row[i]];
      const u = i - 4 + shift;
      if (!colour || Math.abs(u) > 4) continue;
      dot([x + u, y + 3 + j], colour);
    }
  }
  dot([x + hammer - 1, y + 12], bark, 3, 2);
  dot([x + hammer, y + 12], honey);
}

const gust = [
  0, 0, 1, 1, 2, 2, 1, 1, 0, 0, -1, -1, 0, 1, 1, 2, 1, 0, -1, -2, -2, -1, 0, 0,
];
const forage = [
  0, 0, 1, 2, 3, 3, 2, 3, 3, 2, 1, 0, -1, -2, -2, -1, 0, 1, 1, 0, 0, 0, 0, 0,
];
const tail = [0, -1, -1, 0, 1, 1, 0, 0, 0, 0, 0, 0];
function pasture(b: Brush, level: number, f: number) {
  const shelter = level >= PIG_HOUSE;
  if (!shelter) tree(b, -72, -2, 11, true, gust[f]);
  if (level >= 5)
    pig(
      b,
      shelter ? -34 : -35,
      shelter ? 18 : 16,
      {
        nod: forage[f],
        twitch: f === 13 || f === 15 ? 1 : f === 14 ? 2 : 0,
        wag: tail[f % tail.length],
        blink: f === 8 || f === 17,
      },
      !shelter,
    );
}

// A little robin, drawn at the same scale as the passing villagers.
// The rear toe stays at (5,8) in both perching frames. The head turns
// without shifting the body. Wing tips pass behind the thatch on landing.
const robin: Record<string, string> = {
  i: ink,
  d: "#714032",
  w: cream,
  r: "#e76031",
  y: straw,
  b: "#b37843",
};
const poses = [
  [
    "....iiii....",
    "...ibbbbi...",
    "...ibbiwyi..",
    "...irrrryy..",
    "..ibrrrri...",
    "iidbdwwi....",
    ".iiddwi.....",
    "...iii......",
    "...i.i......",
  ],
  [
    "...iiii.....",
    "..ibbbbi....",
    "..ibwibby...",
    "..irrrryy...",
    "..ibrrrri...",
    "iidbdwwi....",
    ".iiddwi.....",
    "...iii......",
    "...i.i......",
  ],
  [
    ".ii.........",
    ".ibi........",
    "..ibi.......",
    "..iddi.iii..",
    "..iddiibwiy.",
    "iiibbbrrryy.",
    ".iddbwrri...",
    "..iiiwwi....",
    ".....ii.....",
  ],
  [
    "............",
    "............",
    "............",
    "..ii...iii..",
    "iibbiiibwiy.",
    ".ibbdbrrryy.",
    "..iibbwri...",
    "...idbbi....",
    "....iii.....",
  ],
  [
    "............",
    "............",
    "............",
    ".......iii..",
    "iibbiiibwiy.",
    ".ibbdbrrryy.",
    "..iiddwri...",
    "...idbbi....",
    "...ibi......",
    "..ibi.......",
    "..ii........",
  ],
];
// The bird comes from behind the thatch, alights, looks back, hops along
// the ridge and exits behind the opposite slope.
const flight = [
  [-9, 12, 3],
  [-9, 7, 2],
  [-8, 2, 3],
  [-7, -1, 4],
  [-5, -4, 2],
  [-3, -5, 3],
  [-1, -4, 4],
  [0, -2, 2],
  [0, 0, 0],
  [0, 0, 0],
  [0, 0, 1],
  [0, 0, 1],
  [0, 0, 0],
  [2, -3, 0],
  [4, -2, 0],
  [4, -2, 0],
  [4, -2, 1],
  [4, -2, 0],
  [5, -4, 2],
  [7, -6, 3],
  [9, -5, 4],
  [11, -1, 2],
  [12, 3, 3],
  [13, 7, 4],
];
function roofBird({ dot }: Brush, level: number, f: number) {
  const { x, y, d } = farmstead(false, level).house;
  const [rx, ry] = corner(x, y, true)(
    7,
    Math.floor(d / 2),
    level >= 10 ? 37 : 35,
  );
  const [dx, dy, index] = flight[f];
  const grid = poses[index];
  for (let j = 0; j < grid.length; j++)
    for (let i = 0; i < grid[j].length; i++) {
      const colour = robin[grid[j][i]];
      if (colour) dot([rx + dx + i - 5, ry + dy + j - 8], colour);
    }
}

// A passing light inside the main window. The window follows the wider
// end wall at level ten. Keep the sill and flower box in front of it.
const glimmer = [
  0, 1, 2, 3, 3, 2, 1, 0, 1, 2, 2, 3, 4, 3, 2, 1, 0, 1, 3, 4, 4, 3, 2, 1,
];
function lamplight({ line }: Brush, level: number, f: number) {
  const { x, y, w } = farmstead(false, level).house;
  const p = corner(x, y, true);
  const mid = Math.floor(w / 2);
  const glow = glimmer[f];
  if (glow) {
    const u = f < 9 || f >= 17 ? mid - 1 : mid + 1;
    line(p(u, 0, 8), p(u, 0, 7 + glow), glow > 2 ? light : pale);
  }
  if (level >= 10 && glow >= 2) {
    const dormer = corner(...p(11, 5, 22), true);
    line(dormer(6, 0, 5), dormer(6, 0, 3 + glow), pale);
  }
}

interface Base extends TownJoints {
  image?: HTMLCanvasElement;
}
const bases = new Map<string, Base>();
// Only omit the moving parts from these backgrounds. Static town previews
// stay intact, and no part of the ground, gate or road is rasterized twice.
function foundation(c: Ctx, capital: boolean, level: number, colour: string) {
  const key = capital ? level + ":" + colour : String(level);
  const existing = bases.get(key);
  if (existing) return existing;
  const base: Base = {};
  if (typeof document !== "undefined") {
    const image = document.createElement("canvas");
    image.width = TOWN_WIDTH;
    image.height = TOWN_HEIGHT;
    const context = image.getContext("2d", { willReadFrequently: true })!;
    context.translate(TOWN_WIDTH / 2, TOWN_GROUND);
    paintIsoTown(context, capital, level, colour, true, base);
    base.image = image;
    if (bases.size >= 16) bases.delete(bases.keys().next().value!);
    bases.set(key, base);
  } else {
    paintIsoTown(c, capital, level, colour, true, base);
  }
  return base;
}

/** One replacement sprite, drawn into a clean, ground-centred canvas. */
export function paintTownMotion(
  c: Ctx,
  capital: boolean,
  level: number,
  colour: string,
  frame: number,
  withYard = true,
) {
  const f =
    ((Math.floor(frame) % TOWN_MOTION_FRAMES) + TOWN_MOTION_FRAMES) %
    TOWN_MOTION_FRAMES;
  if (!withYard || !f || level < 1 || level > STONE_END)
    return paintIsoTown(c, capital, level, colour, withYard);
  const b = pixelBrush(c, true);
  const behind = level <= 12 && !capital && (f <= 3 || f >= 21);
  if (behind) roofBird(b, level, f);
  const base = foundation(c, capital, level, colour);
  if (base.image) c.drawImage(base.image, -TOWN_WIDTH / 2, -TOWN_GROUND);
  if (capital) {
    if (base.mast) banner(b, base.mast, colour, f);
    if (level >= FOUNTAIN_START) waterJets(b, f);
    else campfire(b, f);
    if (base.bell) chime(b, base.bell, f);
  } else {
    pasture(b, level, f);
    if (level <= 17) lamplight(b, level, f);
    if (!behind && level <= 12) roofBird(b, level, f);
  }
}
