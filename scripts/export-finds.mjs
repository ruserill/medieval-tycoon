// Native map art for treasure and lost landmarks. All plots use (48,56)
// as the world centre. A dot leaves the underlying layer untouched.
// Run node scripts/export-finds.mjs [--check].
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { writeIcon } from "./grid-png.mjs";

const output = new URL("../public/art/finds/", import.meta.url);
if (!process.argv.includes("--check")) await mkdir(output, { recursive: true });
const tones = (keys, colors) => Object.fromEntries(colors.split(" ").map((v, i) => [keys[i], "#" + v]));
const palette = {
  ...tones("okdbwh", "38212c 502b2b 783628 a95730 d68847 f6b766"),
  ...tones("efjlnp", "472435 56383a 835345 ab795e cc9a70 e7c592"),
  ...tones("0123456", "342b3a 514255 706079 928295 b3a5b1 d6c5c1 ffe3bd"),
  ...tones("ABCDEF", "573029 a35221 dc8026 ffbb35 ffe768 fff7ce"),
  ...tones("rstuv", "35512c 4d712b 6c9c30 93c639 d8e959"),
  ...tones("RXYZG", "6b2630 a73731 e05732 ff8647 ffbd73"),
  ...tones("PVWJS", "153a5c 1a6f9d 3caacc 88e7f3 e5ffff"),
};
const sheet = new Map();
function start() {
  const rows = Array.from({ length: 80 }, () => Array(96).fill("."));
  const stamp = (x, y, grid, flip = false) => {
    const lines = grid.trim().split("\n");
    const w = Math.max(...lines.map((line) => line.length));
    for (const [dy, line] of lines.entries())
      for (const [dx, k] of [...line].entries())
        if (k !== ".") {
          const u = x + (flip ? w - dx - 1 : dx),
            v = y + dy;
          if (u < 0 || u >= 96 || v < 0 || v >= 80) throw Error(`Clipped paint at ${u},${v}`);
          rows[v][u] = k;
        }
  };
  const save = (name, colors = {}) => {
    sheet.set(name, { rows, inks: { ...palette, ...colors } });
    return writeIcon(
      output,
      name,
      rows.map((r) => r.join("")),
      { ...palette, ...colors },
    );
  };
  return { stamp, save };
}
const shade = `
.......sssssssssssssssssssssss
...sssssssrrrrrrrrrrrrrrrrrrrssss
.sssrrrrrrrrrrrrrrrrrrrrrrrrrrrssss
ssrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrssss
..ssrrrrrrrrrrrrrrrrrrrrrrrrrrrrrss
....sssrrrrrrrrrrrrrrrrrrrrrrrsss
.......sssssssssssssssssssss`;
const leaf = `
.v..v
.uvtu.v
.sttut
..rss
..rr`;
const shine = `
...E
...F
..EFE
EFFSFFE
..EFE
...F
...E`;
const glint = `
..F
..E
FEFEF
..E
..F`;

// The closed and opened coffers share their base and hardware.
// Both sides are laid on a 2:1 grid. The lower corner is (44,64),
// the back hinge runs from (30,46) to (52,35), the lock sits on u=11.
function coffer({ stamp }, kind) {
  const panel = (x, y, texture, bend = [], left = false) => {
    for (const [j, line] of texture.trim().split("\n").entries()) {
      if (line.length !== (left ? 15 : 23))
        throw Error("Coffer row " + j + " has " + line.length + " pixels: " + line);
      for (const [u, t] of [...line].entries()) {
        const dx = u + (bend[j] ?? 0);
        if (t !== ".") stamp(x + (left ? -dx : dx), y + j - Math.floor(dx / 2), t);
      }
    }
  };
  stamp(
    28,
    48,
    `
......................sssssss
....................ssssrrrrrss
..................ssrrrrrrrrrrrss
................ssrrrrrrrrrrrrrrrss
..............ssrrrrrrrrrrrrrrrrrrrss
............ssrrrrrrrrrrrrrrrrrrrrrrrss
..........ssrrrrrrrrrrrrrrrrrrrrrrrrrrsss
........ssrrrrrrrrrrrrrrrrrrrrrrrrrrrrrss
......ssrrrrrrrrrrrrrrrrrrrrrrrrrrrrrss
....ssrrrrrrrrrrrrrrrrrrrrrrrrrrrrrss
.sssrrrrrrrrrrrrrrrrrrrrrrrrrrrrrss
sssrrrrrrrrrrrrrrrrrrrrrrrrrrrrss
..ssrrrrrrrrrrrrrrrrrrrrrrrrrss
....ssrrrrrrrrrrrrrrrrrrrrrss
......ssrrrrrrrrrrrrrrrrrss
........ssrrrrrrrrrrrrrss
..........ssrrrrrrrrrss
............ssrrrrrss
..............sssss`,
  );
  if (kind === "chest-open") {
    // The lid swings back from its two hinges. The raised side cheeks
    // meet the long wooden inner panel underneath its metal binding.
    panel(
      28,
      32,
      `
ooooooooooooooooooooooo
oFEEEEEEEFEDDDEEEEEEECo
oEDDDDDDCEDDCDCDDDDDCCo
oECkkkkkBCBkkBBkkkkkBCo
oECkwwwwbdbbbbbbbwbkBCo
oECkbbbbbdbbddddbbbkBCo
oECkkkkkkkkkkkkkkkkkBCo
oECkwwwwwwwbbwbwbwbkBCo
oECkbbbbbdbbdddddbbkBCo
oECkkkkkkkkkkkkkkkkkBCo
oECkwwwwwbbbbwwbbbbkBCo
oECkbbbbbbdbbbdbbbbkBCo
oECkkkkkkkkkkkkkkkkkBCo
oECCDDDDDDDDDDDDDDCCBCo
ooooFEooookkkkkooooCEoo`,
      [0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2],
    );
    stamp(
      24,
      32,
      `
....oooo
...oFEDo
..oEDCCo
.oEDDbCo
.oEDwbCo
oEChwbCo
oDCbwbCo
oDCbwbCo
oDCbwbBCo
oDCbwbBCo
oECbwbBCo
.oEDbbBCo
..oEDbBCo
...oEDCCo
....oooo`,
    );
    panel(
      30,
      46,
      `
oFEECDEEEEEEEEEECDEEDDo
oEDDBBBBBBBBBBBBBBBBCCo
oECkkkkkkkkkkkkkkkkkBCo
oECkkdddkddkkkkddkkkBCo
oECkdddddddddddddddkBCo
oECkdddddddddddddddkBCo
oECkkdddkddkkkkddkkkBCo
oECkkkkkkkkkkkkkkkkkBCo
oECkooooooooookkkkkkBCo
oECkooooooooookkkkkkBCo
oECkooooooooookkkkkkBCo
oECkooooooooookkkkkkBCo
oECkooooooooookkkkkkBCo
oECkooooooooookkkkkkBCo
oFEEDDDDDDDDDDDDDDDDDCo`,
      [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14],
    );
  } else {
    // The near end of the arched lid, then its continuous barrel.
    stamp(
      30,
      41,
      `
....oooooo
..ooFEEDDDoo
.oFEDCCBBCDDo
oEDChhwwbbBCDo
oDCwhwwwwbbBDo
oDCwhbbwbdbBCo
oEDwwhhhhwbBCo
.oEDbbbbdwbBCo
...oEDwwbbwbCo
.....oEDhhwwCo
.......oEDbbCo
.........oEDCo
...........oDo`,
    );
    panel(
      34,
      41,
      `
ooooooooooooooooooooooo
oFEECttttttttttttCEEDCo
oFEDBhhhhhhhhhhhhBDEEDo
oEEDBwwwwhhwwwwwwBDEEDo
oEDDBbbbbbbbbbbbbBDDDCo
oEDCBddddddddddddBCDDCo
oEDCBhhwwwwwhhwwwBCDDCo
oEFCBwwwwwbwwwwwwBCEDCo
oEDCBbbbbbbbdbbbbBCDDCo
oDCCBddddddddddddBCCDCo
oDCCBwwwwwwwwwwwwBCCBCo
oDCCBwwbbwwwwbbbbBCCBCo
oDCCBbbbbbbbbbbbbBCCBCo
oDCCBddddddddddddBCCBCo
oDCCBbbwwwwbbwwwwBCCBCo
oDCBBbbbbbbbbbbbbBBCBCo
oBCBBddddddddddddBBCBBo
ooooooooooooooooooooooo`,
      [0, 1, 2, 4, 5, 6, 7, 8, 8, 9, 9, 9, 10, 10, 10, 10, 10, 10],
    );
    stamp(
      55,
      30,
      `
.oooo
.oFEEo
..EDDCo
....CBBo`,
    );
    stamp(
      33,
      41,
      `
.oo
.FEE
.FDE`,
    );
  }
  panel(
    44,
    53,
    `
oFEEDDDDDDDDDCo
oEEDCwwwwwhhhbo
oDCCBwwhhwwwbbo
oDCCBbbbbbbbbbo
oBCBBdddddddddo
oDCCBhhhhhhhwho
oDECBwwbbwwwwbo
oDCCBbbbbbdbbbo
oDCCBbbbbbbdbbo
oBCCAkkkkkkkkko
oEDDDDDDDDDDDCo
ooooooooooooooo`,
    [],
    true,
  );
  panel(
    44,
    53,
    `
oEDDDDDDDDDDDDDDDDDDDCo
oDCCBwwwwwwwwwwwwBCCBCo
oDCEBbbwwwwwbbbbbBECCCo
oDCCBbbbbbbbbbbbbBCCBCo
oBCBBkkkkkkkkkkkkBBCBBo
oDCCBwwwwwwwwwwwwBCCBCo
oDCCBbbbbbbbbbbbbBCCBCo
oDCCBbbbbbbbbbbbbBCCBCo
oBCEBddddddddddddBECBCo
oBCBBkkkkkkkkkkkkBBCBBo
oCDDDDDDDDDDDDDDDDDCCBo
ooooooooooooooooooooooo`,
  );
  stamp(
    52,
    kind === "chest-open" ? 47 : 44,
    kind === "chest" || kind === "chest-open"
      ? `
...ooo
.ooFECoo
oFEDDCBo
oFEooCBo
oEDooCBo
oDCoBCo
.oCCBo
..oo`
      : `
....oo
..ooFEo
.oEEXDCo
oFEZYXCo
oEZYXRCo
oDYXRCo
.oCCBo
..oo`,
  );
  if (kind === "chest-rare") {
    stamp(31, 35, glint);
    stamp(61, 25, shine);
  }
  if (kind === "chest-royal") {
    stamp(
      38,
      29,
      `
......oo....o
.....oFEo..oFo
.....oEEDooECo
.o..oDEEDDECo
oFooEDDDDDDC
oECoDDZZDDCo
.oDDDEXXDCo
.oDEEDDDCo
..oEFEDCo
..oDCCBo
...oCBo
....oo`,
    );
    stamp(51, 32, "o");
    stamp(24, 38, shine);
    stamp(61, 26, shine);
    stamp(68, 43, glint);
  }
}
for (const kind of ["chest", "chest-rare", "chest-royal", "chest-open"]) {
  const tile = start();
  coffer(tile, kind);
  const inlay =
    kind === "chest-rare"
      ? tones("kdbwhtRXYZG", "2d294b 343b79 335baa 3d96ce 79ddf9 c7ffff 801728 d82542 fb5851 ffa443 fff6be")
      : kind === "chest-royal"
        ? tones("kdbwhtRXYZG", "491d45 7a2054 b32147 e64242 ff7353 ffaf68 4b1778 742ade af62ff e695ff fde0ff")
        : {};
  await tile.save(kind, { t: "#ffe4a0", ...inlay });
}
// A bound oak strongbox, seen by the three lugs around its keyhole.
{
  const { stamp, save } = start();
  stamp(29, 55, shade);
  stamp(
    33,
    34,
    `
...............oooo
.............oo6654oo
...........oo65445544oo
.........oo654330154443oo
.......oo6543303432144443oo
.....oo65433034343321444433oo
...oo654330343343332114433332o
.oo65433034433333214455433222o
o65543323443333214455433221o0o
o3655553443332144554332210310o
o2333655543214455433221034300o
o2311336654445543322103432101o
o2353313365544332210343210131o
o2134533133654321034321013321o
o4011345331330103432101332110o
o2310134533130343210133211000o
o2353101345320321013321102321o
o2334531013420101332110232100o
o201134531012013321102321000o
o1331134531120321102321000o
o24333113453201102321000o
.oo4453311342012321000o
...oo344533120321000o
.....oo33453201000o
.......oo3332010o
.........oo020o
...........ooo`,
  );
  stamp(
    48,
    44,
    `
....ooo
..ooFDCo
.oFEEDCo
oFECBCBo
oECokBCo
oECooBCo
oDCoBCAo
oCCoBCAo
.oCCBBo
..oBBo
...oo`,
  );
  stamp(39, 36, glint);
  await save("safe", tones("0123456", "192635 263d58 355e78 53839f 75a8bd a6ced7 f7f7dc"));
}
// A broken seal, three strokes of ink and a dog-eared corner.
{
  const { stamp, save } = start();
  stamp(31, 53, shade);
  stamp(
    34,
    39,
    `
.................ooooo
...............ooFFttto
.............ooFFttnnpho
...........ooFFttnntFtho
.........ooFFttnntFthhbo
.......ooFFttnntFthhhbo
.....ooFFttnntFtthhboo
...ooFFttnntFttthhwbo
.ooFFttnntFttjjthhwo
oFFttnntFttjjtttthhwo
oFtthhttttjjttnttthhwo
ottwbhhhttFttnnttthhwo
.owboohhhttnnnttjjthhwo
..oo..ohhhttttjjttthhwo
.......ohhhttjjtthtthhwo
........ohhhttththhntthhbo
.........ohhhttthhhhtthhbo
..........ohhhttthtnthhhbo
...........ohhhttttthhboo
............ohhhtthhboo
.............ohhhbooo
..............obo
...............o`,
  );
  stamp(
    50,
    53,
    `
..RRR
.RZZYX
RGZYXXR
RZXXRXR
.RXXRR
.RXRRX
RXYR.X
RR..RX
....R`,
  );
  stamp(56, 36, glint);
  await save("ruins-page", { t: "#ffe7a7", j: "#985038", h: "#efbf72", w: "#ba673a" });
}

// Chips, cut stones, beams and fallen masonry. A unit is a single
// screen pixel in the 96×48 grid used by the adjacent houses.
const pebble = `
..112
.25442
143332
132111
.111`;
const stones = `
..111......11
.14531...14432
1443321.253332
.232111.132221
..111....1111`;
const block = `
......0000
....00565400
..00554444430
.055544434320
.034444332220
.033332122110
.03233122210
..001312101
....00000`;
const chipped = `
......000
....0055400
..0065544440
.054454333320
0533343322220
0333332122110
023232212100
0132122100
..000000`;
const slab = `
..........000
........0054400
......00554444400
....00554434443330
..0055443443333220
.05544344333222110
04444433322221100
033333222211100
.003322211100
...0021100
.....000`;
const beam = `
..................ee
...............eeepjee
.............eepnnjjfe
...........eepnnjjffee
.........eepnnljjfjee
.......eepnnljjfjee
.....eepnnljjfjee
...eepnnljjfjee
.eepnnljjfjee
epplljjfjee
enjjjfjee
efjjfjee
.effee
..ee`;
const snap = `
...............e
.............en.e
...........epnljf
.........eenllffe
.......eepnllfee
.....eeplljfee
....enlljfee
..eenljfee
..epnljfee
.enljfee
.ejfee
..ee`;
const short = `
.eee
enpne
ellfee
efllfe
ejljfe
epljfe
enfjfe
enljfe
ejljfe
ejfjfe
epljfe
enljfe
epljfe
enljfe
ejljfe
eeffee
.eee`;
const wheel = `
....oooooo
..oodwwwwdo
.ohhbddbbhwo
ohbdbboowbwoo
owdbwbodbbdbo
obobbdbbbobdo
oboodwdbdoodo
owddwhwdodbdo
owbbdbdbbwbdo
obddbbobwwbdo
.owwbboobdbo
..odbwwbbbo
...oodddoo
.....ooo`;
const tiles = `
...........eeeee
.........eeZYXXRe
.......eeZYXRRXe
.....eeZYXRRXRe
...eeGXXRRYXRRRe
.eeZYXRRYYXRRXXRe
eZYXRRZYXRRYYXRe
eYXRZZYXRZYXXRe
.eRZYXXRRYYXRe
..eYYXRRYXRe
...eRRXXXRe
....eeeeee`;
const mound = `
..........sssssssssssrrrrrrsssss
.....sssssrrrrrrrrrkkkkkkkkrrrrrsssss
...ssrrrrrrkkkkkkkkkkkkkkkkkkkkkrrrrrss
.ssrrrrkkkkkkkkkkkkkkkkkkkkkkkkkkkrrrrsss
ssrrrrkkkkkkkkkkkkkkkkkkkkkkkkkkkkkrrrrrss
.ssssrrrrrkkkkkkkkkkkkkkkkkkkkkkrrrrrrsss
....ssssrrrrrrrrrrkkkkrrrrrrrrrrrrrsss
.......ssssssssssssrrrrrrrrssssss`;
const moss = `
...v
.uvu..v
uvutvuu
tuttrt
.rts.s
.r.r
...s
...r`;
const shade2 = `
....sssssssss
.sssrrrrrrrrrsss
ssrrrrrrrrrrrrsss
..ssrrrrrrrrrss
.....sssssss`;
const fragment = `
..0000
.064430
.03554200
.0134555400
.00123344430
.02431133430
.04333211100
.05343332110
.03223333110
.00112221330
.05421110330
.04433331110
.01322333110
.00113222120
..0000112110
......000000`;
const placeParts = (stamp, parts) => {
  for (const [grid, x, y, flip] of parts) stamp(x, y, grid, flip);
};
{
  const { stamp, save } = start();
  placeParts(stamp, [
    [shade, 30, 54],
    [pebble, 54, 49],
    [stones, 37, 48],
    [snap, 43, 43],
    [beam, 32, 49, true],
    [beam, 38, 47],
    [block, 50, 53],
    [pebble, 45, 58],
    [leaf, 29, 53],
    [leaf, 58, 56],
  ]);
  await save("rubble-1");
}
{
  const { stamp, save } = start();
  placeParts(stamp, [
    [mound, 26, 54],
    [shade2, 23, 52],
    [shade2, 55, 53],
    [snap, 45, 39],
    [beam, 29, 45, true],
    [slab, 43, 44],
    [chipped, 35, 48],
    [wheel, 26, 45],
    [beam, 44, 47],
    [snap, 35, 49, true],
    [block, 54, 51],
    [stones, 42, 58],
    [pebble, 60, 55],
    [leaf, 24, 52],
    [leaf, 60, 50],
  ]);
  await save("rubble-2");
}
{
  const { stamp, save } = start();
  placeParts(stamp, [
    [mound, 27, 54],
    [shade2, 20, 52],
    [shade2, 57, 51],
    [shade2, 41, 59],
    [short, 38, 34],
    [beam, 31, 37, true],
    [fragment, 47, 38, true],
    [slab, 53, 46],
    [chipped, 25, 48],
    [beam, 21, 45],
    [tiles, 35, 40],
    [tiles, 32, 45],
    [snap, 42, 41, true],
    [beam, 41, 48],
    [block, 53, 52],
    [slab, 34, 53, true],
    [pebble, 29, 55],
    [stones, 47, 59],
    [moss, 54, 42],
    [leaf, 23, 50],
    [leaf, 39, 56],
    [leaf, 62, 54],
  ]);
  await save("rubble-3");
}
const column = `
.....00
...00540
..05544000
.0544455430
.0335433320
.0133332210
..03223210
..01001210
..04432220
..03432210
..03312120
..02412210
..01111110
..04333220
..03413220
..02312210
..03312120
..01111110
.0654333220
054444333220
033433322110
.0123312210
.0421111230
.0344433220
.0133332110
..01122110
....0000`;
{
  const { stamp, save } = start();
  placeParts(stamp, [
    [mound, 28, 53],
    [shade2, 16, 51],
    [shade2, 60, 51],
    [shade2, 37, 61],
    [fragment, 44, 35],
    [fragment, 58, 37, true],
    [beam, 41, 38],
    [slab, 34, 41],
    [column, 27, 30],
    [chipped, 44, 46],
    [block, 58, 45],
    [beam, 31, 46, true],
    [slab, 19, 44],
    [tiles, 50, 46],
    [beam, 40, 47],
    [chipped, 57, 52],
    [block, 29, 53],
    [slab, 36, 55, true],
    [stones, 50, 59],
    [pebble, 66, 50],
    [moss, 30, 32],
    [moss, 58, 39],
    [leaf, 40, 58],
    [leaf, 22, 50],
    [leaf, 65, 56],
  ]);
  await save("rubble-4");
}

// Wall grids run from the front corner to the left or right rear corner.
// Keep mortar courses and crosspieces on the 2:1 axes of a restored house.
function wall(stamp, x, y, side, art) {
  const rows = art.trim().split("\n");
  for (const [j, row] of rows.entries()) {
    for (const [u, t] of [...row].entries()) {
      if (t !== ".") stamp(x + side * u, y + j - Math.floor(u / 2), t);
    }
  }
}
// A torn roof follows the eave, one 2:1 run at a time.
function roof(stamp, x, y, art) {
  for (const [j, line] of art.trim().split("\n").entries()) {
    const shift = Math.floor(j / 2);
    for (const [i, t] of [...line].entries())
      if (t !== ".") stamp(x + i + shift, y + j - Math.floor((i + shift) / 2), t);
  }
}
const thatch = `
eeeeeeeeeeeeeeeeee
ennnnnnppppnnnnllle
eljnlnljnnljlnlljjfe
enjjlljjnlljjlnljjf
enljlljjnlljjlllfjjfe
epnlnnjlnnljlnnlfllfe
enljlljjlljjjlljfljf
enljllllnljfllljfljfe
eljljlffllfjnnnffjfe
efjfffjfffffffjfljf
ejjljjlffffeefjflfe
enljnnljjlnnjlllfe
enljnnljjlljllfllf
elljlllfejlff..flf
elljnljf.ff....ffe
ejljnljf.f.....ff
ejlllljf
efljllff
efjfjlf
efjfflf
efjffl
.fff.f`;
const guildRoof = `
eeeeeeeeeeeeeeeeeeeeee
eZGGGZZZZZZZZZYZZZZYYXe
eXXXXRXXXXRXXXRXXRXXRRe
eYXRRXYXXRYXXRYXXRXRRe
eXXRRXXXXRXXXRXXRXXRRe
eRRRRRRRRRRRRRRRRRRRe
eZZYGZZZYZYZZZYXZYYXe
eYXRXYYRXYYXRYRXXYRRe
eXXRXXXRXXRXXRXXXRe
eXRXXXXRXXRXRXXRRRe
eRRRRRRRRRRRRRRRRe
eZZGYZYZZZXYZZZYXe
eYYRYYRXYYXXRRXXe
eXXRXXRRXRXXRYXe
eXXRXXRXXRXRRXXe
eRRRRRRRRee.RRRe
eZYZZZYXe...ee
eYXRYYXe
eXXRXXe
eXXXXXe
eRRRRe
effffe`;
const gable = `
............ee
..........eenne
.........epnlje
........epnljf
.......enljfe
......enljfe.e
.....enllfeeef
....enljfffnjfe....e
...enljffjfljfe...en
..enljfjjjjljfe...ep
.enllfjjjffljfe..enl
enljffffjjfljfeeenlj
pljnppnpppnpppnnplje
nljejjjfjffljffffjje
lljeljjjjjfljfppplje
fjfejjjfffeljfjjjlje
ljjenjjfffeljflljljf
ljjeljffffeljflljljf
ljfeljjfffeljfjffljf
ljjeljjfffeljflljljf
ljjeljjfffeljflljljf
ljjeljjfffeljfjffljf
fjfeljjfffeljflljljf
ljjeljjfffeljfjjjljf
ljjeljjfffeljfjjfljf
jjjenjjfffeljfjffljf
fjfefjffffefjffffjfe
eeeffffffeeeeeefeeee`;
const truss = `
......................e
.............e.......en
............ene.....enf
......e....enlje...enpf
.....ep...enlffje.enllf
....enf..enlje.jlljljf
...enpf.enlje...ejffjfe
..enljfenljf.....efljfe
.enlljfnljf...e..ejljfe
enljfjnljf...ene.eljffe
npjffnljf...enljeejljfe
nnnnlljlpnnnnpllllnnnfe
jffjffjjjffjjljjljffjfe
lljjjjjenllllljlllpljfe
jjjjjfleffffjjfeeeeljfe
fffffjjejjljjjfeeeeljfe
jlllljfejjljjjfeeeeljfe
jjjjjjfejjljjjfeeeeljfe
fffjjjffjjlnnnnnnnnljfe
ljjjfffejjljjjjjljjjjfe
ffjffjfejjljjjjjljfffje
jfffffffjjjjjjjjjjjjffe
ffeeeeeeeeeeeeeeeeeeeee`;
const ivy = `
..v.u
.vutuv.v
urttuttu
.tsrsrr
.rts.r
..ru.t
..rt.s
...s.r
...r`;
const brickStack = `
....000
..0065400
00554444300
05400113320
04351222220
05334544110
03443332220
01222111110
04333132210
03322121110
01111111110
04433322220
03323122210
01222111110
04333132210
03322121110
01111111110
04433322220
03323122210
01222111110
04333132210
03322121110
01111111110`;
{
  const { stamp, save } = start();
  placeParts(stamp, [
    [mound, 26, 52],
    [shade2, 18, 53],
    [shade2, 52, 55],
    [shade2, 51, 48],
    [shade2, 36, 60],
    [short, 44, 21],
    [brickStack, 49, 21],
    [beam, 32, 34],
    [chipped, 42, 38],
    [fragment, 24, 39],
    [slab, 43, 43],
  ]);
  wall(
    stamp,
    43,
    37,
    -1,
    `
jfffjjjjjjjjjjj
fffjjjjjjjjjjjj
fffffffffffjjjj
eeeeeeeeeeeeeee`,
  );
  wall(stamp, 42, 36, 1, truss);
  wall(stamp, 42, 35, -1, gable);
  stamp(40, 47, short);
  roof(stamp, 28, 28, thatch);
  placeParts(stamp, [
    [beam, 43, 48],
    [chipped, 49, 53],
    [block, 21, 50],
    [slab, 36, 57, true],
    [pebble, 54, 60],
    [stones, 57, 51],
    [ivy, 24, 39],
    [leaf, 29, 56],
    [leaf, 61, 49],
    [leaf, 41, 61],
  ]);
  await save("ruin-small");
}
const marketWall = `
...............00
..............0330
..........00..0430....00
...0.....053004320...0530
..0500..0443333210..043310
.0455400543322211000432220
04544333321111111333333210
04333111110444444332111110
02322012210333311111123320
01111112210111122433343210
04443331110433332211111110
03332111310232211122222210
01221002210011111433211110
01110000000433333321113210
03410000000322211111111110
04310000000433102221122210
01210000000332113332211110
01110000000111144432112310
04310000000433333211111110
03310000000311111223112210
01210000000233211143222210
01110000000122112321111110
04210000000332111332333210
01110000000111111111111110
00000000000000000000000000`;
const upper = `
..........eee
.........enlle
........enllnje
.......enljjjlje
......enljjjjnlje
.....enljllljjnlje
....enljllfffjjnlje
...enljllffeeefjnlje.e
..enljjjfffefeffjnlfenjjf
.enlnnnnnnnnnnnnlllnnnlnje
elllfjjjjjjjjjjjljjjjjjjfe
enljepppnnnjjppnjnnpnnplje
enljenfffjnnjfffjnljffenje
enljelfeejnpjfeejnlfffelje
enljenffejnpjfeejnlfffelnf
enljenfffjnpjfffjplfffellf
enljennnnnnnnpppnnnnllnlje
ennnnnnnnnnnnnnnnnnllnllle
ejjjjjjjjjjjjjjjjjjjjjjffe
eeeeeeeeeeeeeeeeeeeeeeeeee`;
{
  const { stamp, save } = start();
  placeParts(stamp, [
    [mound, 21, 53],
    [mound, 34, 52],
    [shade2, 42, 61],
    [fragment, 20, 37],
    [brickStack, 49, 3],
    [short, 54, 18],
    [snap, 47, 20],
    [block, 24, 44],
    [slab, 27, 42],
  ]);
  wall(
    stamp,
    47,
    35,
    -1,
    `
ejjjjjjjjjjjjjjjjjjjjjjje
efffffffffffffffffffffffe
ejlllljllllljjjllllllljle
efffffjffffffffjjffjffffe
e33333333333333333333331e
e22222322233221222232221e
e11111111111111111111111e
e33332233322232333223321e
e33322233222333223322321e
e22222122211222211122221e
e11111111111111111111111e`,
  );
  wall(stamp, 47, 40, -1, marketWall);
  wall(stamp, 47, 41, 1, marketWall);
  wall(stamp, 47, 22, -1, upper);
  wall(stamp, 47, 30, 1, truss);
  stamp(50, 27, short);
  roof(stamp, 34, 17, guildRoof);
  stamp(44, 30, short);
  stamp(
    46,
    45,
    `
ellf
jlf
jlf
jlf
jlf
jlf
jlf
jlf
jlf
jlf`,
  );
  placeParts(stamp, [
    [beam, 51, 40, true],
    [fragment, 58, 43],
    [tiles, 52, 48],
    [slab, 21, 53, true],
    [chipped, 38, 56],
    [block, 53, 56],
    [stones, 60, 55],
    [pebble, 42, 64],
    [ivy, 24, 24],
    [ivy, 58, 38],
    [moss, 23, 48],
    [leaf, 26, 56],
    [leaf, 58, 60],
    [leaf, 67, 51],
  ]);
  await save("ruin-medium", { X: "#994237", Y: "#ac5140", Z: "#d87c4a" });
}

// A breach in the outer wall reveals a dark, empty portcullis.
const towerSide = `
0555400.....055540
0433330.....044330
0422230.....033320
032223000000022220
054444444444444430
033333333333333320
011111111111111110
.0332221333322120
.0221111111111110
.0534333211333210
.0333222311333210
.0111111111111110
.0432233330012210
.0322223300012210
.0111111300011110
.0333321300013210
.0222221300012210
.0111111300011110
.0432233300013210
.0322223300012210
.0111111300011110
.0433332333322210
.0322222222213310
.0111111111111110
.0534432123343210
.0333322122222210
.0111111111111110
.0433322333313310
.0322221332212210
.0111111111111110
.0433331123333310
.0222221113222210
.0111111111111110
.0534331322233210
.0333231322233210
.0111111111111110
.0333333323333310
.0111111111111110
.0000000000000000`;
const fortGate = `
......................000..00
..........00......0..054434330
.........0540...054005433332200
...00..054430000544333221111110
..05400544333333322111111332210
.054444332221111111223331333210
0533331111111111111111111111110
0433221123444455555444321133320
0111110234455566666544433211110
0433213544511554445511544331120
0322235543211123332111234432110
0111255421100111111100123453210
0432354321000000000000012444310
03324533100eeeeeeeeeee0013344310
0112544100eeeeeeeeeeeee001444310
0431111100eeeeeeeeeeeee001111110
0333444100eeeeeeeeeeeee001444310
0114333100eeeeeeeeeeeee001333210
0433322100eeeeeeeeeeeee001332210
0331111100eeeeeeeeeeeee001111110
0113444100eeeeeeeeeeeee001444310
0434333100eeeeeeeeeeeee001333210
0333322100eeeeeeeeeeeee001332210
0111111100eeeeeeeeeeeee001111110
0433444100eeeeeeeeeeeee001444310
0334333100eeeeeeeeeeeee001333210
0113322100eeeeeeeeeeeee001332210
0431111100eeeeeeeeeeeee001111110
0333433100eeeeeeeeeeeee001344310
0113322100eeeeeeeeeeeee001332210
00000000000000000000000000000000`;
const pennant = `
.eee
enpne..eeee
.eleeooZYYYRee
.eleZZYXXRYYXRee
.eleYYXXXRRYXXRReee
.eleXXRXXRRRXXXXR
.eleXXRXXRGXXXXe
.eleXRRXXGGXXRe
.eleYRXXRGGXXRRe
.eleZRXRXXRRXXXXeee
.eleYReeRRReeRRXXXe
.eleRe..ee...eeee
.ele
.ele
.ele
.ele
.ele`;
{
  const { stamp, save } = start();
  placeParts(stamp, [
    [mound, 19, 51],
    [mound, 33, 52],
    [shade2, 16, 50],
    [shade2, 60, 54],
    [shade2, 38, 61],
    [fragment, 49, 26],
    [slab, 62, 38],
    [fragment, 54, 34],
    [brickStack, 62, 21],
    [beam, 42, 26],
    [column, 68, 31],
  ]);
  stamp(
    14,
    8,
    `
.............00000000
.........000033332211000
.......00443322111111233000
.....004332211000000001133300
....04332110011eeeeeee00111100
..00432100111111111eeee0000000
.043210011eeeeeeeeeeeee00123300
.013111eeeeeeeeeeeeee1233221120
..0122211111111111111111332210
....001111111111111111111100
......00111111111111111100
........0011111111111100
..........001111111100
............00111100
..............0000`,
  );
  wall(stamp, 29, 19, 1, towerSide);
  const sunward = towerSide.replace(/[234]/g, (x) => ({ 2: "3", 3: "4", 4: "5" })[x]);
  wall(stamp, 29, 19, -1, sunward);
  stamp(
    28,
    24,
    `
440
110
430
330
110
430
330
110
430
330
110
430
330
110
430
330
110
430
330
110
430
330
110
430
330
110
430
330
110
430
330
110`,
  );
  stamp(21, 3, pennant);
  wall(stamp, 39, 35, 1, fortGate);
  wall(
    stamp,
    49,
    46,
    1,
    `
....00000
..00fffef00
.0efjffefje0
0fffffffffff0
0fejfejfejfe0
0fejfejfejfe0
0fejfejfejfe0
0fffffffffff0
0fejfeefeefe0
0fejfee...fe0
0fejf.....fe0
.feef.....fe0
..ef......ef0
..........ef0
...........f0`,
  );
  wall(stamp, 39, 39, -1, fragment);
  wall(stamp, 39, 49, -1, fragment);
  placeParts(stamp, [
    [slab, 16, 44],
    [fragment, 24, 44],
    [block, 20, 51],
    [beam, 26, 47, true],
    [slab, 31, 56, true],
    [chipped, 39, 58],
    [stones, 52, 59],
    [fragment, 64, 39, true],
    [snap, 60, 42],
    [block, 65, 48],
    [chipped, 58, 51],
    [moss, 40, 36],
    [moss, 66, 33],
    [ivy, 21, 24],
    [ivy, 32, 43],
    [ivy, 27, 51],
    [ivy, 62, 46],
    [leaf, 15, 48],
    [leaf, 31, 59],
    [leaf, 53, 60],
    [leaf, 69, 55],
  ]);
  await save("ruin-large");
}

// The failed axle leaves a wheel on the verge. The merchant wagon
// retains its torn indigo canopy, two brass bands and a gilded belt.
const fallenWheel = `
.....eeeeeeeee
...eehwwbwwwwwbee
.eehlbfffbbfffbljfe
enbjefbbfffbbffjjnfe
eheefffflwwllffffeje
ellowbbwwhwwwbbbbble
ejbeefblfjjjflfffebe
efjblffejbbeeffllbfe
.eeflnnbbbbbnlljfee
...eeejjjjjjjfeee
......eeeeeeeee`;
const cartWheel = `
.......oooooo
.....oohtwhwbo
....ohwbdddbwbo
...ohbdkowokdhbo
..owbwwokwoowddo
..ohbdwbkwoobwbo
.ohboobwbwowbodo
.owbooodbwwbdodo
.owbwbbwhhwboodo
.obdddwhthwbbbdo
.oboodbbwwbdddbo
.owbobwkwwbboobo
.owbdwokwbwbkbo
..obwbowdwbddbo
..ohwdbwkkdbwo
...obwwdbbwwo
....oobbbboo
......oooo`;
const splintered = `
...ee...................e
..enf.........e.......ene
.enlj.....e..enle...eenjf
enllj....ene.enllleenlljf
fjjffe..epljeljjfjlffffff
epnnlljjlnnllnnnnlljpnnle
elfjjjjjeffjffjjjfffjjjle
ellljlllenllllnnljlllnnle
efjjjjjjejffffjjfffjjjjfe
elljnlllenljlllljljlnllle
efffffffefffffffffffffjee
eeeeeeeeeeeeeeeeeeeeeeeee`;
const cartEnd = `
ee............ee
ene..........ene
enlee......eeple
ejlle.....enllje
efffje.eeenljffe
enlnnleenpnpllje
effffffeffffjjfe
elnjlljennnlnjle
effffjjefffffffe
elllllllnnnnnlle
effffffffffffffe
eeeeeeeeeeeeeeee`;
const cask = `
....eeeeee
..eephhhnpee
.ehppnlljpene
elpeeeeeffple
effbbbbbbfffe
eppnlljjlljfe
epnlffjfljfje
enlljjljljffe
enljfjfjljffe
ef111111111fe
epljljljjjjfe
enlljfljlffje
.ellljljfffe
..effffffee
....eeee`;
const sack = `
...ookkko
...ohhbbo
....obdo
...ohhwbo
..othwwbbo
.ohhhwwbbbo
owhhhwwwbbbo
owhwwwwbbdbo
owhbbwbdbbdo
.owbbbbdddo
..oodddddo
....oooo`;
const tarp = `
..........ooooo
.........oFFEEDoo
.......ooFDSJWEBCo
......oFECJSJWVECCo
.....oFECJSJWWVPEDCo
....oFECJJSJWWVPPDCo
...oFECSJJWWWWVPPBDo
..oFEDJSJWWWWVVPPBCo
.oFECJJJWWWWVVVVPPBo
oFECJJSJWWVVVVVPPCCo
oECSSJJWWVVVPPPPPCBo
oEDJJWWVVVPPPVVPPCBo
oECSJWWVVPPVVVVPPBBo
oDCJWVPVPPVVVVPVPBBo
oDCWVVPPVVVPPVPPPDBo
oBDWVPVVVPPPVPVPPCCo
oBDWVVPVPPVVPVPPPCCo
oDCWWVVPPVVVPP..PCCo
oCCVVVPPVVPP....PBBo
oCCVVP.VVP......PBBo
oCBPP..PP........BCo
oCB....P..........Bo`;
const watch = `
..oooo
.oFEEDo
oEDFCDCo
oDCCECCo
.oCDCCo
..oBBo
...oo`;
for (const kind of ["wreck-cart", "wreck-caravan"]) {
  const { stamp, save } = start();
  const deluxe = kind === "wreck-caravan";
  const x = deluxe ? 40 : 42,
    y = deluxe ? 45 : 47;
  placeParts(stamp, [
    [mound, 23, 52],
    [shade2, 53, 52],
    [shade2, 19, 53],
    [shade2, 40, 59],
    [wheel, 25, 40],
    [wheel, 50, 33],
    [beam, 39, 39],
    [beam, 47, 44],
    [beam, 33, 45, true],
  ]);
  wall(stamp, x - 15, y - 7, 1, splintered);
  wall(stamp, x + 24, y - 12, -1, cartEnd);
  placeParts(stamp, [
    [beam, 32, 36, true],
    [snap, 43, 35, true],
    [sack, 34, 32],
    [cask, 44, 28],
  ]);
  wall(stamp, x, y, -1, cartEnd);
  wall(stamp, x, y, 1, splintered);
  if (deluxe) {
    stamp(25, 33, short);
    stamp(39, 23, short);
    stamp(57, 18, short);
    stamp(39, 36, short);
    stamp(
      26,
      21,
      `
......oooooo
....ooFEEEEDoo
...oFECBBBCDDDo
..oFECo...oBDDo
.oFECo.....oBDo
.oEDCo....oBBDo
oEDCo.....oDCBo
oDCCo....oDCCBo
oDCCo....oDCCBo
oDCCo....oBCCBo
oDCCo....oBCCBo
oBBB......oBCBo`,
    );
    stamp(37, 13, tarp);
    roof(
      stamp,
      31,
      20,
      `
ooooooooooooooooooooooooo
oFEEESSSSJJJJJJSJJJSJEDDo
oFEECSJJSJJJJJJJWWWWJEDDo
oEDDCJJJJJWWWWJJWWWWWEDCo
oECDCJJWWWWJJWWWWWWVVDDCo
oEDDCJJWWVVWWWWVVVVVVDDCo
oDDDCJWWVVWWVVVVVVVVVDCCo
oDCCBWWVVWWVVVVVVPPPPDCCo
oDCBBWWVVVVPVVPPPPPPPBBCo
oDCCBVVVVPVVPVPPVPPPPBBCo
oDCBBVVPPVVPVPPPVPPP.BBCo
oDCCBVPVVPPP.PPP.PPP.BBCo
oDCCBVVPPVP..PP..PP...BCo
oCCCBVPP..P...P..P....BCo
oCCCBPP...P............Co
oCCCBP.................Bo`,
    );
    wall(
      stamp,
      x,
      y + 2,
      1,
      `
oFEEDDDDDDDDDDDDDDDDDDDCo
oCCBBBBBBBBBBBBBBBBBBBBBo
oEDDDDDDCCCCDDDDDCCCCDDCo`,
    );
    stamp(26, 35, watch);
    stamp(
      43,
      27,
      `
..WWVVP..PVPPVVVVPB
.JWWVP...VPPVVVPP.B
.JJWP....PPVVVPP..B
.WWVP....PVVVP....B
.WVP....PVVPP.....B
.WVP....PVP.......B
.WVP....VP
.WVP....P
.VP
.VP
.P`,
    );
    stamp(
      29,
      25,
      `
..oVPP
..oVVPP
.oJJVPP
.oJJWVP
oJWVPP
oJWVPP
oVVPP
oVVPP
oVPP
oVP
oV`,
    );
  } else {
    stamp(39, 42, beam, true);
    stamp(56, 44, snap, true);
  }
  stamp(deluxe ? 43 : 48, deluxe ? 45 : 44, cartWheel);
  stamp(20, 51, fallenWheel);
  stamp(24, 46, snap, true);
  stamp(
    21,
    51,
    `
...........ee
.......eeeeple
...eeeepllljfee
eeenlljfffee
enllllffee
effffee`,
  );
  if (deluxe) {
    stamp(54, 48, sack);
    stamp(
      61,
      56,
      `
...BBBB
.BBFEEDB
BFFEDDCB
BEDBBCCB
.BDDCBB
..BBB`,
    );
    stamp(62, 52, glint);
  } else {
    stamp(64, 53, pebble);
    stamp(36, 58, stones);
  }
  placeParts(stamp, [
    [leaf, 19, 51],
    [leaf, 29, 59],
    [leaf, 62, 47],
  ]);
  await save(kind, deluxe ? tones("PVWJS", "302855 403e82 5068ad 7994d8 b2cdff") : {});
}

// At the waterline the green contact shadow becomes a blue reflection,
// broken up by a few whitecaps. Nothing underneath replaces the river.
const ripple = `
.....WWWJJJ
..JJJSSSJWWVV
PVVVWWWVVP
..PPPPPPP`;
const foam = `
....JJ
.SSSSJWWVV
WWWVVP
..PP`;
const wet = `
.........................WWWWWWW
.....................WWWWVVVVVVVVV
...................WWVVVVVVPPPPVVVV
.................VVVVVVPPPPPPPPPVVVV
..............WWVVPPPPPPPPPPPPVVVWWW
............WWVPPPPPPPPPPPPPPVVWJJJJ
..........WWVPPPPPPPPPPPPPPVVWWJJJ
........WWVPPPPPPPPPPPPPPVVWW
......WVVPPPPPPPPPPPPVVWW
....WWVPPPPPPPPPPPPVVWWW
..WWVPPPPPPPPPPPPVVWWW
.WWVPPPPPPPPPPPVVWWJJJS
WWVVPPPPPPPPVVWWWJJ
.WWVVVVVVVVWWWW
...WWWWWWWWW`;
const skiff = `
......................................ee
....................................eepne
..................................eehnljf
...............................eeehnnlje
............................eeehnnljljfe
.........................eeehnnljjffeje
.......................eehnljjffjjeenfe
.....................eehnljjfjjjffeelff
...................eehnljjffjjffeenljfe
.................eehnljjfffjjfeenllfjfe
...............eehnljjeefffeenllfjljjfe
.............eehnljjffnlfeenllfjljjjfe
...........eehnljjffeenlnnllfjjjffljfe
.........eehnljjffjffeenllfjljffllffe
.......eehnljjffjjfeenllfjjjfflljffe
.....eehnljjffjjfeenllfjjjfflljfffe
...eehnljjfffjfeenllfjjjfflljjffee
.eehnljfffjjfeenllfjjjffllljfee
ehnlljffjffeenllfjjjfflljffee
elnppnljjeenllfjjjfflljffee
.elfjlnnnnllfjjjfflljffee
.eljffjjljjffjfflljffee
..efjlfjjffffflljffee
...efjllljjjlljffee
....eejjjjjjjffee
......eeeeeeeee`;
{
  const { stamp, save } = start();
  stamp(31, 48, wet);
  stamp(27, 37, skiff);
  stamp(
    37,
    49,
    `
eee
ennee
.enpnee
..eenpnee
....eenpnee
......eennee
........eejje
..........ee`,
  );
  stamp(
    46,
    45,
    `
ee
ennee
.eennee
...eenfee
.....eejf
.......ee`,
  );
  stamp(
    25,
    49,
    `
ee
ehnee
ejlnnee
.eeflnnee
...eeflnne
.....eejfe
.......ee`,
  );
  stamp(49, 56, snap);
  stamp(
    50,
    45,
    `
.....ee
....ele
...eeje
..eefje
.efjjje
.ejfffe
..efee
...ee`,
  );
  stamp(
    55,
    46,
    `
.JJJ
.JWW
.eJWV
.eePV
..eeV
..ee`,
  );
  placeParts(stamp, [
    [foam, 26, 58],
    [ripple, 35, 62],
    [foam, 51, 59],
    [foam, 59, 49],
    [ripple, 47, 63],
  ]);
  await save("wreck-boat");
}
const prow = `
............oooo
...........ohwtho
...........owbbwo
............oddho
..........oohhwo
........oohhwwbo
......oohhwwbbbo
....oohhwwbbddbo
..oohhwwbbddbwbo
.ohtwwbbddbwbbdo
.ohwbbddbwbbddbo
ohwbddbwbbddbwbo
owddbwbbddbwbbdo
oddbwbbddbwbbdo
owwbbddbwbbddbo
owbddbwbbddboo
odbwbbddbwboo
owbbddbwboo
obddbwboo
obwbbbo
obboo
ooo`;
const sail = `
...........eee
........eeenpeeeee
.....eeenpppnnnnjjjeeeee
..eeenpppppppnnnnnnnnnllleeeee
eenpppptttthhhGGGGhhhhnnhhhllje
ejppptttttthhZZZYGGGGGhhhhnnlle
.ellppttttthhZZYXXYZZZGGhhhnnne
..elppttttthhZYXRXXYZZGGhhhnne
..ellpttttthZYGGRYXXYZGGhhnnle
..ellppttthZGZYYRXXRYZGGhnnle
..ellppppthZGZXRXXXRYZGhhnnle
.ellpppppthZYYRXYYXRYZGhhhnle
.elpppppthZGZYRXXXXRYGGhhnnle
.elpppppthZYYXRXXXXRYGhhhnle
elpppppthZYYXXRXXXR..Ghhhnle
elllppphhZYXRRXXXR...hhhnnle
ejlppphhZYXRRYXXR....hhlnnle
.elppphZYXRRXYYR....hhlnlle
.elpphZYXRRXXYYR...hhljlle
.elplhYXRReRYXR...hlnjflle
.ejllhYRRe.YXRZ..lnjjfe..e
..elljRRe..XRRGlnljjfe
..efffRe...RR..ljffe
...efee....e...lffe
....ee.........fee
...............ee`;
const spar = `
...ee
..ewbo
..ejbo
..ehoe
..ewbo
..ewbo
..ejbo
..ewbo
..enbo
..ewbo
..enbo
..ewbo
..ewbo
..ewbo
..ewbo
..ewbo
..enbo
..ewbo
..enbo
..enbo
..enbo
..ewbo
..ewbo
..enbo
..enbo
..ewbo
..ewbo
..ewbo
..ewbo
..enbo
..enbo
..enbo
..ewbo
..ewbo
..ejbo
..ejbo
..ejbo
..ejbo
..ejbo
..ejbo
..ejbo
..ejbo
..ejbo
..eeee`;
{
  const { stamp, save } = start();
  stamp(21, 51, wet);
  stamp(39, 44, wet);
  stamp(24, 36, skiff);
  stamp(54, 24, prow);
  stamp(36, 9, spar);
  stamp(43, 25, short);
  stamp(47, 30, short);
  stamp(26, 35, beam);
  stamp(48, 33, cask);
  stamp(23, 39, cask);
  stamp(50, 41, sack);
  stamp(22, 16, sail);
  stamp(
    36,
    51,
    `
.................ee
...............eehw
....ee.......eehnlj
....el....eeehnljjf
...elnleeenlnljjfff
.eellnlnlljljffjjee
enlljljljjjffllee
elfjjjffjjjlljffe
ejjjffjjlljffee
ejfljjlljffee
.ejjljjffee
..eeeeeee`,
  );
  wall(
    stamp,
    36,
    53,
    -1,
    `
oooooo......ooo
ohhwwhboooohhwo
owwwbbhhwwwwbbo
oddddbbddddbbbo
obbbwbbwwbbwwbo
owbbbdbbbbbbbbo
oddbbbdddddddbo
owwwbbwwwwbwbo
obbbbbbbbbboo
oddddddddoo
ooooooooo`,
  );
  wall(
    stamp,
    36,
    53,
    1,
    `
oEEDCo.................oEDBooeeeee
oDCCBo.....ooooooo..ooohwbhwhwhwoo
oCCCBo...oohhhhhhboohwwbbwhhhhwwbo
oDCCBoooohwwbbwwwbbbbbdddbbbbbbbdo
oBCBBwwwwwbbddbbbbdddbbbbdddwwbdoo
oDCCBbbbbddbbwwbbwwwwhwwwhwwbbboo
oDCCBddddbbbbbbbbbbbbbbbbbbdbooo
oCCCBoobddbbddbbbbddbddddddoo
oBCBBo...owwwwwwwwwwwwwboo
oDCBo.....obbbbbbbbbbbbbo
oooo.......oooooooooooo`,
  );
  stamp(21, 46, snap, true);
  stamp(39, 48, beam);
  stamp(
    49,
    48,
    `
...n..n
..nl..el
..ef..ef
.ef...ef
.e....f
.WW..V
.JJWWV
..WVV
..PP`,
  );
  stamp(
    34,
    8,
    `
.....ee
....ewe
.eeeeee
eYZYXXee
eYXXXXXReee
eYXRRRXYXXRe
eXRReeeXXXXRe
eRRRe..eeRRe
eRee.....ee
ee`,
  );
  placeParts(stamp, [
    [foam, 16, 56],
    [ripple, 24, 61],
    [foam, 34, 64],
    [ripple, 52, 55],
    [foam, 62, 47],
    [foam, 45, 60],
    [ripple, 58, 50],
  ]);
  await save("wreck-ship", { t: "#ffedba" });
}

// Carved sandstone on an older slate foundation. The two visible faces
// share one vertical arris and the same two-to-one step as the map.
{
  const { stamp, save } = start();
  stamp(27,53,shade);
  stamp(35,58,shade);
  function step(x,y,r,h,top,l,rgt,edge="0") {
    for(let i=0;i<r;i++){
      const len = 2+4*Math.min(i,r-i-1);
      const left = x-len/2;
      if(i>=r/2){
        for(let j=1;j<=h;j++)
          stamp(left,y+i+j, edge + (j===h ? edge : l).repeat(len/2 - 1) +
            (j===h ? edge : rgt).repeat(len/2 - 1) + edge);
      }
    }
    for(let i=0;i<r;i++){
      const len=2+4*Math.min(i,r-i-1);
      stamp(x-len/2,y+i,edge+top.repeat(len-2)+edge);
    }
  }
  step(48,44,22,4,"5","3","2");
  step(48,42,18,4,"4","3","1");
  step(48,41,14,4,"5","4","2");
  stamp(46,45,"65\n4");
  stamp(37,54,"3\n2");
  stamp(43,57,".3\n.2");
  stamp(56,58,"1\n2\n1");
  stamp(38,10,`
.........00
........0DE0
.......0DFEC0
......0DFEDCC0
.....0FEEDDCCC0
....0FFEEECCCCC0
...0GFEEDGGCCBBB0
...0GGDCCAAABBBB0
...05GBBAAAABB210
...05E5CCB3222110
...05544542221110
...06454452231110
...06555442222110
...0655p542221210
...06555542221110
...0655B542212110
...065BCB42212110
...065BEB42212210
...05BEFEB2211210
...05BDED42222110
...065BD542121110
...0655B542221110
...06545542221110
...06455442212110
...06555442211110
...05554542222110
...06445442222110
..0055435422122100
..0GEE545422222GG0
..0BBGEE55221CCCB0
..0CCCBBGGBCCBBBA0
..0555CCBBAAAAB220
..064555CCB2222110
..0655554422211210
..0545545422112110
.005654444222111100
.045455554222111210
.055544554232322210
.005555554332221100
...00555543221100
.....0055432100
.......005200
.........00`);
  stamp(26,51,leaf);
  stamp(58,58,leaf);
  stamp(34,58,leaf);
  stamp(52,65,".vu..t\n.trturs\n..srss");
  stamp(57,43,"..ur\n.vtt.uu\n.vuthur\n.trstrs\n..rssr\n...st");
  await save("monument");
}

// The whole map uses one small download, independent of the number of sites.
// The standalone files remain available for illustrated dialogs.
const frames = [...sheet.keys()].filter(k=>!["chest-open","safe"].includes(k)).sort();
// Append C15 so existing frame indices stay stable across releases.
{
  const { rows, inks } = JSON.parse(await readFile(new URL("./chest-raft.json", import.meta.url), "utf8"));
  const tile = start();
  tile.stamp(0, 0, rows.join("\n"));
  await tile.save("chest-raft", inks);
  frames.push("chest-raft");
}
const swatches = {};
const byColor = new Map();
const atlas = Array.from({length:80*Math.ceil(frames.length/4)},()=>Array(96*4).fill("."));
for(const [i,name] of frames.entries()) {
  const {rows,inks}=sheet.get(name);
  for(const [y,row] of rows.entries())for(const [x,k] of row.entries()) {
    if(k===".")continue;
    const hex=inks[k];
    if(!byColor.has(hex)){
      const code=String.fromCharCode(256+byColor.size);
      swatches[code]=hex;
      byColor.set(hex,code);
    }
    atlas[Math.floor(i/4)*80+y][i%4*96+x]=byColor.get(hex);
  }
}
await writeIcon(output,"sites",atlas.map(r=>r.join("")),swatches);
const index=new URL("../src/find-frames.json",import.meta.url);
const json=JSON.stringify(frames,null,2)+"\n";
if (process.argv.includes("--check")) {
  if(await readFile(index,"utf8")!==json)throw Error("Outdated finds frame index");
} else await writeFile(index,json);
