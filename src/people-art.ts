import { staticSheet } from "./static-texture";
import type Phaser from "phaser";
import { PRIEST_OUTFIT } from "./traffic";
import type { Ctx } from "./drawing";
import type { Resource } from "./world";
import { nearest } from "./pixel-sprites";
import { ink, shade, timber } from "./timber-art";

export const PEOPLE_SHEET = "valley-people";
export const PERSON_WIDTH = 18;
export const PERSON_HEIGHT = 26;
export const PERSON_GROUND = 22;
export const WALK_FRAMES = 8;

// Views use the same compass as deliveryAt. Roads point NE/SE. Mirror
// those two views at the call site for NW/SW, keeping the foot pivot.
export const personFrame = (outfit: number, view: number, phase: number) =>
  String((2 * outfit + (view === 3 ? 1 : 0)) * WALK_FRAMES + phase);

const common = {
  o: ink,
  b: shade,
  l: timber.wood,
  m: timber.rim,
  f: "#ffe8a5",
  y: "#ffbf37",
  h: "#824329",
  j: "#c06630",
  s: "#dc8252",
  p: "#ffbd78",
  P: "#ffdc9c",
  D: "#6e263b",
  C: "#c4383f",
  L: "#ff7451",
  u: "#16505b",
  t: "#277e83",
  T: "#74ceaa",
};
type Palette = typeof common;
const settlers: Palette[] = [
  common,
  {
    ...common,
    h: "#a64823",
    j: "#f18032",
    D: "#795049",
    C: "#eebd8a",
    L: "#fff4d9",
    u: "#792d4a",
    t: "#c54059",
    T: "#fa7984",
  },
  {
    ...common,
    h: "#492d33",
    j: "#915039",
    s: "#bb663f",
    p: "#ee9a5d",
    P: "#ffc67a",
    D: "#164c3f",
    C: "#328348",
    L: "#8cbf47",
    u: "#8b3929",
    t: "#d96127",
    T: "#ffbd5b",
  },
  {
    ...common,
    h: "#954623",
    j: "#f98c3f",
    D: "#30345c",
    C: "#38639c",
    L: "#5bafc8",
    u: "#284f36",
    t: "#418239",
    T: "#98c152",
  },
  {
    ...common,
    h: "#756064",
    j: "#bfa58e",
    D: "#542434",
    C: "#7d372e",
    L: "#a94c37",
    u: "#541f32",
    t: "#782539",
    T: "#aa4550",
    f: "#fff1bd",
    m: "#e5ae58",
  },
];
type Grid = readonly string[];
export function stamp(
  c: Ctx,
  palette: Record<string, string>,
  x: number,
  y: number,
  grid: Grid,
) {
  grid.forEach((row, dy) => {
    for (let i = 0; i < row.length; i++) {
      const key = row[i];
      if (key === ".") continue;
      c.fillStyle = palette[key];
      c.fillRect(x + i, y + dy, 1, 1);
    }
  });
}

// North, north-east, east, south-east, south. The cheek, ear and both
// eyes move around the head as the wagon turns. The crown overlaps the
// top three rows and the chin sits in front of the collar.
const heads = [
  [
    "...oooo...",
    ".oojjhho..",
    "ojjjhhhho.",
    "ojhhhhhhho",
    "ohjjhjjhho",
    "obhjhjhhbo",
    ".obhhbhbo.",
    "..obbbbo..",
  ],
  [
    "...oooo...",
    ".oojjhho..",
    "ojjjhhhho.",
    "ojhhhhhsho",
    "ohjjhhhspo",
    "ohhhhhsppo",
    ".obhhhbso.",
    "..obbbbo..",
  ],
  [
    "...oooo...",
    ".oojjhho..",
    "ojjjhhhho.",
    "ojhhhhsppo",
    "ohhhsppPpo",
    "ohpshppopo",
    ".ohhsppppo",
    "..obbssso.",
  ],
  [
    "...oooo...",
    ".oojjhho..",
    "ojjjhhhho.",
    "ojhhsspppo",
    "ohhsppPPpo",
    "ohppoppopo",
    ".ohspppppo",
    "..osssppo.",
    "...obboo..",
  ],
  [
    "...oooo...",
    ".oojjhho..",
    "ojjhhhhho.",
    "ojhsssssho",
    "ohppPPPpho",
    "ohoppppoho",
    ".osppppso.",
    "..osppso..",
    "...obbo...",
  ],
];
const beret = [
  "...ooooooo..",
  ".ooLLLCCCCo.",
  "oLLLCCCCCCDo",
  "oLCCCCCDDDDo",
  "oCCDDDDDDoo.",
  ".oyyffyyyo..",
  "..ooooooo...",
];
const bonnet = [
  "...ooooo...",
  ".ooLLLLCoo.",
  "oLLLLLCCCDo",
  "oLLLCCLLLDo",
  "oLLCCLoooo.",
  "oLCCLo.....",
  "oCCDo......",
  ".oDo.......",
  "..o........",
];
const hood = [
  "....oooooo..",
  "..ooLLLCCCo.",
  ".oLLLCCCCDDo",
  "oLCCCooooooo",
  "oCCCo.......",
  "oCCDo.......",
  "oCCDo.......",
  ".oCDo.......",
  ".oCCDo......",
  "..oCCDo.....",
  "...oCCDDoo..",
  "...oooooo...",
];
const cap = [
  "....oooo...",
  "..ooLLCCoo.",
  ".oLLLCCCCCo",
  ".oLCCCCCCDo",
  ".oCCCCDDDDo",
  "oyyyyffyyyo",
  ".ooooooooo.",
];
const straw = [
  ".....ooooo.....",
  "....offfyyo....",
  "...ofyyyyymo...",
  "...oymmmmllo...",
  "..obbbbbbbbbo..",
  ".ofyyyyyyyyymo.",
  "oyymmmmmmmmmllo",
  ".ooooooooooooo.",
];

const tunic = [
  [
    "..oooo..",
    ".oTTtuo.",
    "oTTtttuo",
    "oTtttuuo",
    "obbbbbbo",
    "oTttttuo",
    ".ouuuuo.",
    "..oooo..",
  ],
  [
    "..oooo..",
    ".oTTtuo.",
    "oTTtttuo",
    "oTtttuuo",
    "obbbbbbo",
    "oTttttuo",
    ".ouuuuo.",
    "..oooo..",
  ],
  [
    "..oooo..",
    ".oTTtuo.",
    "oTttttuo",
    "oTtttuuo",
    "obbbbbbo",
    "oTttttuo",
    ".ouuuuo.",
    "..oooo..",
  ],
  [
    "..oooo..",
    ".oTffyo.",
    "oTTtmfuo",
    "oTtttmuo",
    "obbbbbyo",
    "oTttttuo",
    ".ouuuuo.",
    "..oooo..",
  ],
  [
    "..oooo..",
    ".oTffTo.",
    "oTTyftuo",
    "oTttmuuo",
    "obbfybbo",
    "oTttttuo",
    ".ouuuuo.",
    "..oooo..",
  ],
];
// The planted boot travels from contact through passing to toe-off. Its
// partner lifts clear of the road before taking the next half-step.
const strides = [
  ["..oo..oo...", ".obo..obo..", ".obo..obo..", "obbo...ollo", "ooo....oooo"],
  ["..oo..oo...", ".obo..obo..", ".obo..obo..", ".ooo..ollo.", "......oooo."],
  ["...oo.oo...", "..obooobo..", "..olloobo..", "..ooo.oblo.", "......oooo."],
  ["...oo.oo...", "...obobo...", "...obobo...", "...olloo...", "...oooo...."],
  ["..oo..oo...", ".obo..obo..", ".olo..obo..", "ollo...obbo", "ooo....oooo"],
  ["..oo..oo...", ".obo..obo..", ".obo..obo..", "..ollo.ooo.", "..oooo....."],
  ["...oo.oo...", "...obooobo.", "...oboollo.", "...oblooo..", "...ooo....."],
  ["...oo.oo...", "...obobo...", "...oboo....", "...oblo....", "...oooo...."],
];
// The two steps project to nearly the same column at a head-on turn.
const endOn = [
  ["..oo..oo...", "..olooobo..", "..olooobo..", "..ollooo...", "..oooo....."],
  ["..oo..oo...", "..olooobo..", "..oloobo...", "..ollooo...", "..oooo....."],
  ["..oo..oo...", "..oloobo...", "..oloooo...", "..ollo.....", "..oooo....."],
  ["..oo..oo...", "..olooobo..", "..olooobo..", "..ollooo...", "..oooo....."],
];
const arms = [
  ["oTTo", "oTtto", ".ouuoo", "..oppPo", "...ooo"],
  ["oTTo", "oTto", "otuo", "opPo", ".oo."],
  [".oTTo", ".oTto", "otuo.", "opPo.", "ooo.."],
  ["..oTTo", ".oTtuo", "otuo..", "opPo..", "ooo..."],
];
const porters: Record<Resource, Palette> = {
  food: { ...settlers[1], u: "#87331f", t: "#b54328", T: "#ff9653" },
  wood: { ...settlers[2], u: "#174036", t: "#32834e", T: "#91c349" },
  gold: { ...settlers[3], u: "#293857", t: "#325d95", T: "#71b5df" },
};

// A ring of grey hair around the tonsure leaves the head uncovered. The
// stole and its embroidered cross move with the chest rather than the feet.
const friarHeads = [
  [
    "...ooooo...",
    "..oPPPPpo..",
    ".oPPPPppso.",
    "ojjpppppsho",
    "ojfjjjjjhho",
    "ojjjjhhhsso",
    "ohjjhhhsspo",
    ".ohhhhhsjo.",
    "..ohhhjjo..",
    "...ooooo...",
  ],
  [
    "...ooooo...",
    "..oPPPppo..",
    ".oPPPPppso.",
    "ojjpppppsho",
    "ojfjjjjjhho",
    "ojjhssppppo",
    "ohjppoppopo",
    ".osjppppjo.",
    "..ohjjjfjo.",
    "...ohjjjo..",
    "....ooo....",
  ],
] as const;
const priestSleeves = [
  ["oTTo..", "oTtto.", ".ottto", ".ouuuo", "..opPo", "...oo."],
  ["oTTo.", "oTtto", "ottuo", "ouuuo", ".opPo", "..oo."],
  [".oTTo", ".oTto", "ottuo", "ouuuo", "opPo.", ".oo.."],
  ["..oTTo", ".oTtto", "oTttuo", "ouuuo.", "opPo..", ".oo..."],
] as const;

function priest(
  clothes: (x: number, y: number, rows: Grid) => void,
  back: boolean,
  sleeve: number,
) {
  if (sleeve > 1) clothes(3, -9, ["oTo.", "otto", "ouuo", "opPo", ".oo."]);
  clothes(-6, -12, [
    "...oooooo....",
    "..oTTtttuo...",
    "..oTttttuuo..",
    "..oTttttuuo..",
    "..oTtttutuo..",
    "..otttutuuo..",
    ".oTtttuttuuo.",
    ".oTtttuttuuo.",
    ".otttutttuuo.",
    "oTtttutttuuuo",
    ".ooooooooooo.",
  ]);
  if (back) {
    clothes(-4, -11, [
      ".omffffmo",
      "ommmfffmo",
      ".ommmmmu.",
      "..oCuCo..",
      "...ouo...",
    ]);
    clothes(-2, -8, ["..m..", ".mfm.", "..f..", "..m.."]);
  } else {
    clothes(-2, -11, [
      "ffuuum",
      "mffumm",
      ".mfffm",
      ".mfbfm",
      ".mbbbm",
      ".mfbfm",
      ".mfbfm",
      ".mfffm",
      ".mm.mm",
    ]);
  }
  clothes(-5 - Math.max(0, sleeve - 1), -10, priestSleeves[sleeve]);
  clothes(-5, -20, friarHeads[back ? 0 : 1]);
}

export function paintPerson(
  c: Ctx,
  outfit: number | Resource,
  view: number,
  frame: number,
) {
  const carrier = typeof outfit !== "number";
  const variant = carrier
    ? outfit === "food"
      ? 1
      : outfit === "wood"
        ? 2
        : 3
    : outfit;
  const pal = carrier ? porters[outfit] : settlers[outfit];
  const bob = [0, 0, -1, -1, 0, 0, -1, -1][frame];
  const part = (x: number, y: number, rows: Grid) => stamp(c, pal, x, y, rows);
  const clothes = (x: number, y: number, rows: Grid) => part(x, y + bob, rows);
  const sleeve = [0, 1, 2, 3, 3, 2, 1, 0][frame];
  const back = view < 2,
    facing = view === 0 || view === 4;
  if (!carrier) {
    c.fillStyle = "#65311d5c";
    c.fillRect(-6, -1, 12, 2);
    c.fillRect(-4, 1, 8, 1);
  }
  if (facing) {
    const step = endOn[frame % 4];
    part(
      -5,
      -5,
      frame < 4 ? step : step.map((row) => row.split("").reverse().join("")),
    );
  } else part(-5, -5, strides[frame]);
  if (outfit === PRIEST_OUTFIT) return priest(clothes, back, sleeve);
  if (!carrier && sleeve > 1) clothes(3, -9, ["oTo", "oto", "opPo", ".oo"]);
  clothes(-4, -11, tunic[view]);
  if (!carrier) {
    if (variant === 0) {
      // A leather satchel with a brass catch.
      clothes(-6, -10, [
        "..ooll",
        "oommlb",
        "ollllo",
        "obfybo",
        "obllbo",
        ".oooo.",
      ]);
    }
    if (variant === 1) {
      clothes(-5, -7, [
        ".ottttttuo",
        "oTttttttuuo",
        "ottuttttuuo",
        ".ooooooooo.",
      ]);
      if (!back) clothes(0, -8, ["fffm", "ffmm", "ffmm", "mmmb"]);
    }
    if (variant === 2 && back)
      clothes(-3, -8, ["ootto", "ombbo", "olllo", "obllo", ".ooo."]);
    clothes(-4 - Math.max(0, sleeve - 1), -10, arms[sleeve]);
  } else {
    // Hands stay at the same height as the shafts even when the head bobs.
    if (view === 0 || view === 4) {
      for (const x of [-5, 2])
        part(x, -10, ["oTo", "oto", "ouo", "opo", "ooo"]);
    } else if (back) part(-1, -10, ["oTto", "ottoo", ".obppo", "..ooo"]);
    else part(-4, -10, ["oTTo", "oTTtto", ".uTTttou", "..oupPPpo", "...ooooo"]);
  }
  clothes(-5, -17, heads[view]);
  if (variant === 0) {
    clothes(-6, -20, beret);
    clothes(-6, -20, ["ofoo", "oymo", ".oyo"]);
  } else if (variant === 1) {
    if (carrier) clothes(-7, -21, straw);
    else {
      clothes(-6, -20, bonnet);
      clothes(-5, -13, ["oho", "ojho", ".oho", ".oyo", "..o."]);
      if (back) clothes(-3, -16, ["CCCLL", "CCCDL", "CDDDC", "DDDo."]);
    }
  } else if (variant === 2) {
    clothes(back ? -6 : -7, -20, hood);
    if (back)
      clothes(-3, -17, [
        "LLCCCC",
        "LCCCDD",
        "CCCCDD",
        "CCCDDo",
        "CCDDo.",
        "DDoo..",
      ]);
    if (view === 4) clothes(3, -17, ["Do", "Co", "Do", "Do", "Do", "o."]);
  } else {
    clothes(-5, -20, cap);
    if (!back)
      clothes(view === 4 ? -4 : -2, -11, [
        "ohjppjo",
        ".ohjjo.",
        "..oho..",
        "...o...",
      ]);
    if (carrier && !back)
      clothes(view === 4 ? -2 : 1, -18, [".oo.", "oyyo", "offo", ".oo."]);
  }
}
export function makePeopleSheet(scene: Phaser.Scene) {
  if (scene.textures.exists(PEOPLE_SHEET)) return;
  const w = PERSON_WIDTH,
    h = PERSON_HEIGHT;
  const sheet = staticSheet(
    scene.textures,
    PEOPLE_SHEET,
    w,
    h,
    WALK_FRAMES,
    2 * settlers.length,
    (c) => {
      for (let outfit = 0; outfit < settlers.length; outfit++)
        for (const view of [1, 3]) {
          for (let frame = 0; frame < WALK_FRAMES; frame++) {
            const index = personFrame(outfit, view, frame),
              x = w * frame,
              y = h * Math.floor(Number(index) / WALK_FRAMES);
            c.setTransform(1, 0, 0, 1, x + w / 2, y + PERSON_GROUND);
            paintPerson(c, outfit, view, frame);
          }
        }
      c.resetTransform();
    },
  );
  sheet.setFilter(nearest);
}
