import { staticSheet } from "./static-texture";
import type Phaser from "phaser";
import type { Resource } from "./world";
import type { Ctx } from "./drawing";
import { nearest } from "./pixel-sprites";
import { paintPerson, stamp, WALK_FRAMES } from "./people-art";
import { ink, shade, timber } from "./timber-art";

// Each row contains eight working poses, followed by the same trip home.
// Five views plus a horizontal flip cover the approach to every corner.
const loads: Resource[] = ["food", "wood", "gold"];
export const CART_SHEET = "valley-carts";
export const CART_WIDTH = 48;
export const CART_HEIGHT = 44;
export const CART_GROUND = 30;
const views = 5;

export const cartFrame = (
  cargo: Resource,
  loaded: boolean,
  view: number,
  frame: number,
) =>
  String(
    ((loads.indexOf(cargo) * views + view) * 2 + (loaded ? 0 : 1)) *
      WALK_FRAMES +
      frame,
  );

const oak = {
  o: ink,
  b: shade,
  p: "#e49154",
  P: "#ffd99c",
  d: timber.deep,
  w: timber.wood,
  l: timber.board,
  m: timber.rim,
  f: timber.light,
  r: "#b4521c",
  a: "#ec8918",
  y: "#ffcf37",
  h: "#fff68b",
  s: "#ffffec",
};
const axle = [
  "..ooooo..",
  ".omllwbo.",
  "omobbbobo",
  "olbbbbbwo",
  "olbbbbbwo",
  "owbbbbbwo",
  "owobbbodo",
  ".owwwdbo.",
  "..ooooo..",
];
// Four spoke positions, twice per stride. A pair of diametrically opposed
// spokes repeat after half a turn, just over 13 pixels of travel.
const spokes = [
  ["..l..", "..l..", "lllll", "..l..", "..l.."],
  ["...l.", "ll.l.", "..l..", ".l.ll", ".l..."],
  ["l...l", ".l.l.", "..l..", ".l.l.", "l...l"],
  [".l...", ".l.ll", "..l..", "ll.l.", "...l."],
];
const slanted = [
  "....oooo.",
  "..oommmlo",
  ".ombbbblo",
  "omobbbblo",
  "olbbbbbwo",
  "olbbbbooo",
  "owbbbboo.",
  "owwwboo..",
  ".ooooo...",
];
const slantedSpokes = [
  ["..l..", "..lll", "..l..", "lll..", "..l.."],
  ["...l.", "..l..", "lllll", "..l..", ".l..."],
  ["....l", "...l.", "..l..", ".l...", "l...."],
  [".l...", "..lll", "..l..", "lll..", "...l."],
];
const bed = [
  "..........oo..........",
  "........oommoo........",
  "......oommwwmmoo......",
  "....oommwwbbwwmmoo....",
  "..oommwwbbwwbbwwmmoo..",
  "oommwwbbwwbbwwbbwwmmoo",
  "olwwbbwwbbwwbbwwbbwwlo",
  ".obwwwbbwwbbwwbbwwwbo.",
  "..oobbwwbbwwbbwwbboo..",
  "....oobbwwbbwwbboo....",
  "......oobbwwbboo......",
  "........oobboo........",
];
const rails = [
  "ommo..............ommo",
  "ollmmo..........ommwwo",
  "owwllmmo......ommwwddo",
  "olmwwllmmo..ommwwddwwo",
  "owllmwwllmommwwddwddbo",
  "obwwllmwlmoowddwwdddbo",
  ".oobwwllmlobdwwdddboo.",
  "...oobwwllobwdddboo...",
  ".....oobwlobddboo.....",
  ".......oobobboo.......",
  ".........oooo.........",
];
const sideBed = [
  ".ooooooooooooooooo.",
  "ommmmmmmmmmmmmmmmmo",
  "olbbbbbbbbbbbbbbbwo",
  "olwwbwwbwwbwwbwwwwo",
  "olllbllbllbllblllwo",
  "olwwbwwbwwbwwbwwwwo",
];
const sideRails = [
  "omommmmmmmmmmmmmomo",
  "ololllllllllllllolo",
  "owowwwwwwwwwwwwwowo",
  "olommmmmmmmmmmmmolo",
  "ololllllllllllllolo",
  "obobbbbbbbbbbbbbobo",
  ".ooooooooooooooooo.",
];
const endBed = [
  ".oooooooooooo.",
  "ommmmmmmmmmmmo",
  "olbbbbbbbbbbwo",
  "olwwwwwwwwwwwo",
  "olbbbbbbbbbbwo",
  "olllllllllllwo",
  "olbbbbbbbbbbwo",
  "olwwwwwwwwwwwo",
];
const endRails = [
  "omommmmmmmmomo",
  "olollllllllolo",
  "owowwwwwwwwowo",
  "olollllllllolo",
  "obowwwwwwwwobo",
  "oooooooooooooo",
];

const sheaf = [
  "...r..r.",
  ".r.hy.yr",
  "ryrhyhya",
  "hyyhyaya",
  "ryhyayar",
  ".ayyayr.",
  ".rayar..",
  "..bbb...",
  "..fyyo..",
  ".ryyyao.",
];
const coin = [
  "..ryyyyyr",
  ".rhhhhhyro",
  "ryyyyyyrro",
  "raaaaaarr.",
  "orrrrrro..",
];
const endGrain = [".bbb.", "bmffb", "bflmb", "blmlb", ".bbb."];
const log = [
  "..........bbb",
  "........bbmlbo",
  "......bbmlwwbo",
  "....bbmlwwwbo.",
  "..bbmlwwwbo...",
  "bbmlwwwbo.....",
  "blwwwbo.......",
  "bwwbo.........",
  ".bb...........",
];

function flipped(rows: string[]) {
  return rows.map((row) => row.split("").reverse().join(""));
}
const otherWheel = flipped(slanted),
  otherSpokes = slantedSpokes.map(flipped),
  otherLog = flipped(log);

export function paintCart(
  c: Ctx,
  cargo: Resource,
  loaded: boolean,
  view: number,
  frame: number,
) {
  const front = view > 2;
  const end = view === 0 || view === 4;
  const side = view === 2;
  const x = end ? 0 : side ? 5 : 4,
    y = end ? (front ? 3 : -3) : side ? 0 : front ? 2 : -2;
  const at = (u: number, v: number, grid: string[]) =>
    stamp(c, oak, x + u, y + v, grid);
  const px = end ? 0 : side ? -13 : -11,
    py = end ? (front ? -7 : 7) : side ? 0 : front ? -5 : 5;
  c.fillStyle = "#63351d61";
  c.fillRect(px - 5, py - 1, 10, 2);
  c.fillRect(px - 4, py + 1, 8, 1);
  c.fillRect(x - 9, y - 2, 18, 4);
  c.fillRect(x - 6, y - 3, 12, 7);
  function wheel(far: boolean) {
    const shift = far ? -1 : 1;
    const u = end ? shift * 7 : side ? 0 : (front ? -5 : 5) * shift;
    const v = (end ? 0 : side ? 4 : 3) * shift - 4;
    if (end) {
      at(u - 1, v - 4, [
        ".o.",
        "owo",
        "omo",
        "olo",
        "obo",
        "owo",
        "odo",
        "obo",
        ".o.",
      ]);
      return;
    }
    const phase = frame % 4;
    at(u - 4, v - 4, side ? axle : front ? otherWheel : slanted);
    at(
      u - 2,
      v - 2,
      side ? spokes[phase] : (front ? otherSpokes : slantedSpokes)[phase],
    );
    at(u - 1, v - 1, [".b.", "byb", ".b."]);
  }
  function porter() {
    c.save();
    c.translate(px, py);
    paintPerson(c, cargo, view, frame);
    c.restore();
  }
  function barrow() {
    wheel(true);
    // Both shafts run under the driver's palms, never through the apron.
    if (side) {
      for (const v of [-10, -7]) at(-14, v, ["ommmmmmmo", "obbbbbbbo"]);
    } else if (!end) {
      if (front) {
        at(-14, -14, [
          "ommo.....",
          "oblmmo...",
          "..oblmmo.",
          "....oblmo",
          "......obo",
        ]);
        at(-11, -17, [
          "ommo.....",
          "oblmmo...",
          "..oblmmo.",
          "....oblmo",
          "......obo",
        ]);
      } else {
        at(-13, -5, [
          "......ommo",
          "....ommlbo",
          "..ommlbo..",
          "ommlbo....",
          "obbo......",
        ]);
        at(-10, -2, [
          "......ommo",
          "....ommlbo",
          "..ommlbo..",
          "ommlbo....",
          "obbo......",
        ]);
      }
    }
    if (end) at(-7, -14, endBed);
    else if (side) at(-9, -13, sideBed);
    else at(-11, -15, bed);
    if (loaded) {
      if (cargo === "food") {
        for (const [u, v] of [
          [-5, -21],
          [1, -19],
          [-9, -17],
          [-2, -16],
        ])
          at(u, v + (end && front ? 3 : 0), sheaf);
      } else if (cargo === "wood") {
        if (end) {
          for (const [u, v] of [
            [-6, -15],
            [-1, -15],
            [3, -14],
            [-3, -19],
            [1, -18],
          ])
            at(u, v, endGrain);
        } else if (side) {
          for (const [u, v] of [
            [-7, -11],
            [-8, -15],
            [-6, -19],
          ]) {
            at(u, v, [
              "obbbbbbbbbbbbo",
              "ommmmllllllloo",
              "ollllllllllwbo",
              "obbbbbbbbbbbbo",
            ]);
            at(u + 10, v, endGrain);
          }
        } else {
          for (const [u, v] of [
            [-10, -15],
            [-5, -12],
            [-8, -18],
          ]) {
            at(u, v, front ? otherLog : log);
            at(u + (front ? 9 : 0), v + 4, endGrain);
          }
        }
      } else {
        at(-8, -14, coin);
        at(-1, -12, coin);
        at(-4, -17, coin);
        at(
          1,
          -19,
          frame < 3
            ? ["..s..", ".shs.", "shshs", ".shs.", "..s.."]
            : frame < 5
              ? [".s.", "shs", ".s."]
              : ["s"],
        );
      }
    }
    if (end) at(-7, -7, endRails);
    else if (side) at(-9, -8, sideRails);
    else at(-11, -10, rails);
    wheel(false);
  }
  if (front || side) {
    porter();
    barrow();
  } else {
    barrow();
    porter();
  }
  if (front && !end) at(-13, -15, [".bb.", "opPo", ".bb."]);
  if (view === 1) at(-12, -2, [".bb.", "opPo", ".bb."]);
  if (side) at(-15, -8, [".bb.", "opPo", ".bb."]);
}

export function makeCartSheet(scene: Phaser.Scene) {
  if (scene.textures.exists(CART_SHEET)) return;
  const w = CART_WIDTH,
    h = CART_HEIGHT;
  const sheet = staticSheet(
    scene.textures,
    CART_SHEET,
    w,
    h,
    2 * WALK_FRAMES,
    loads.length * views,
    (c) => {
      for (const cargo of loads)
        for (let view = 0; view < views; view++) {
          for (const loaded of [true, false])
            for (let frame = 0; frame < WALK_FRAMES; frame++) {
              const index = cartFrame(cargo, loaded, view, frame);
              const x = (Number(index) % (2 * WALK_FRAMES)) * w,
                y = Math.floor(Number(index) / (2 * WALK_FRAMES)) * h;
              c.setTransform(1, 0, 0, 1, x + w / 2, y + CART_GROUND);
              paintCart(c, cargo, loaded, view, frame);
            }
        }
      c.resetTransform();
    },
  );
  sheet.setFilter(nearest);
}
