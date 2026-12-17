// Hand-painted panorama for the return card. Run node scripts/homecoming.mjs [--check].
// Wide postcard 224×80 for portrait windows. In compact landscape windows the same
// scene is restaged on 144×144, with the hero above row 96 for a centred 3:2 crop.
import { readFile } from "node:fs/promises";
import { writeIcon } from "./grid-png.mjs";

const source = (name) => readFile(new URL(name, import.meta.url), "utf8");
const { palette } = JSON.parse(await source("study-icons.json"));
const chart = (keys, colors) => Object.fromEntries([...keys].map((k, i) => [k, "#" + colors.split(" ")[i]]));
const sky = chart(
  "0123456789abcfH!",
  "5fbcea 7cd1f6 98dff8 abebf4 c5edf1 dff4e3 fff5ce ffe1ab ffc088 f79675 ffe58f ffee9a fff6b9 fffbdb ffffeb ffffff",
);
const ridges = chart(
  "123456789abcfghijknp",
  "9c92b6 caa0ac f4b79b 827da6 6a799f 6786a8 75a2b3 458297 36828e 408d7a 65a475 96bd61 538157 38754d 3e644d 769648 dcd84e 949346 7b9b48 b8cc55",
);
const leaves = chart(
  "0123456789ab",
  "123f43 195543 1e7146 39893d 599f36 84ba38 accf39 d1e745 f6f366 c79b39 573527 2c3941",
);
const soil = chart(
  "0123456789ba",
  "8d5427 b87835 dc9041 f4b856 ffd577 ffe69b fff3bd dbb750 b4d137 dce344 759233 4a782d",
);
const stream = chart(
  "0123456789ab",
  "2e6591 228cc5 21afdb 46d2e8 89ebf0 cff3e1 fffac6 ffe784 ffffef 5b8485 93b980 cfe595",
);
let land = Array.from({ length: 80 }, () => Array(224).fill(null));

function ink(x, y, paint) {
  if (x < 0 || x >= land[0].length || y < 0 || y >= land.length) return;
  if (!paint) throw Error(`Invalid colour at ${x},${y}`);
  land[y][x] = paint;
}
function row(x1, x2, y, col) {
  for (let x = x1; x <= x2; x++) ink(x, y, col);
}
function band(pal, rows) {
  for (const [color, y, x1, x2, y2 = y] of rows) for (let n = y; n <= y2; n++) row(x1, x2, n, pal[color]);
}
// Keep the stamps for groups we want to move between layouts.
const bridge = [],
  village = [],
  traveller = [];
let layer;
function place(stamps, dx, dy) {
  for (const [x, y, ...args] of stamps) draw(x + dx, y + dy, ...args);
}
function draw(x, y, grid, pal = palette, flip = false) {
  layer?.push([x, y, grid, pal, flip]);
  const rows = typeof grid === "string" ? grid.trim().split("\n") : grid;
  const w = Math.max(...rows.map((r) => r.length));
  for (const [dy, r] of rows.entries())
    for (const [dx, c] of [...r].entries()) if (c !== ".") ink(x + (flip ? w - 1 - dx : dx), y + dy, pal[c]);
}
function border(pal, col, y, left, widths) {
  for (const [i, w] of widths.entries()) row(left - w, left + w, y + i, pal[col]);
}

// Sky, bands of reflected sunlight, edges of clouds and swallows.
for (const [color, top, bottom] of [
  [0, 0, 3],
  [1, 4, 8],
  [2, 9, 13],
  [3, 14, 17],
  [4, 18, 21],
  [5, 22, 25],
  [6, 26, 34],
])
  band(sky, [[color, top, 0, 223, bottom]]);
border(sky, 4, 0, 109, [10, 13, 16, 19, 21, 23, 25, 27, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38]);
border(
  sky,
  5,
  0,
  109,
  [3, 7, 10, 12, 15, 17, 18, 20, 21, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35],
);
border(
  sky,
  6,
  3,
  109,
  [4, 8, 11, 13, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 24, 25, 26, 26, 27, 27, 28, 28, 28, 28],
);
border(
  sky,
  "a",
  6,
  109,
  [5, 8, 10, 12, 13, 14, 15, 16, 17, 17, 18, 18, 19, 19, 19, 19, 19, 19, 19, 19, 19, 19, 19, 19],
);
border(
  sky,
  "b",
  8,
  109,
  [4, 7, 9, 10, 11, 12, 13, 14, 14, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15],
);
border(sky, "c", 10, 109, [4, 6, 8, 9, 10, 11, 12, 12, 13, 13, 13, 13, 13, 13, 13, 13, 13, 12, 12, 11, 10]);
border(sky, "H", 12, 109, [3, 5, 6, 7, 8, 9, 9, 10, 10, 10, 10, 10, 10, 10, 9, 9, 8, 7, 6, 5, 3]);
band(sky, [
  [4, 7, 72, 86],
  [5, 8, 79, 91],
  [4, 5, 131, 150],
  [5, 6, 127, 144],
  [6, 9, 82, 92],
  ["c", 13, 86, 99],
  ["a", 14, 124, 145],
  ["f", 14, 122, 137],
  ["f", 20, 63, 94],
  [7, 22, 70, 97],
  ["c", 24, 90, 104],
  [7, 25, 63, 87],
  [7, 27, 133, 173],
  [8, 29, 124, 191],
  [7, 31, 42, 99],
]);
const cloud = `
......................HHHHHH
....................HHHHHHHHH
..................HHHHHHHHHHHH
.................HHHHHHHHHHHHHHH.......HHHHH
.............HHHHHHHHHHHHHHHHHHHHH...HHHHHHHHH
...........HHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHH
......HHHHHHHHHHHffffHHHHHHHHHHHHHHHHHHHHHHHHHHHHf
.....HHHHHHHHHffffffHHHHHHHHHHHHHHHHHHHHHHHHHHHHffff
...fffHHHHHHfffffffffffffffffffffffHHHHHHHHHffffffffffff
..ffffffffffffff777fffffffffffffffffffffffffffffff77ffffffff
fffffffff7777777777777fffffffff77777777777777777777777ffffff
....ff7777777778887777777777777777777777..777788888
...........88888888888888877777777777
.......7777777777..8888888888888888888888
..........................7777777777777777777777
`;
draw(3, 3, cloud, sky);
draw(145, 1, cloud, sky, true);
draw(196, 6, cloud, sky);
draw(32, 10, cloud, sky);
draw(130, 16, cloud, sky);
band(sky, [
  [6, 7, 0, 18],
  [6, 9, 49, 67],
  [7, 11, 0, 20],
  [7, 13, 186, 223],
  [6, 13, 63, 77],
  [6, 16, 128, 168],
  [7, 18, 121, 161],
  [7, 19, 38, 53],
  [6, 18, 75, 92],
  [8, 22, 52, 70],
  [8, 25, 142, 184],
  [7, 26, 118, 142],
]);
draw(77, 8, "44....44\n..4.44\n...4", ridges);
draw(86, 5, "44..44\n..44", ridges);
draw(70, 6, "4..4\n.44", ridges);
draw(124, 13, "44..44\n..44", ridges);

// A layered horizon, laid out peak by peak. Coordinates are expressed
// as horizontal runs ending at x, rising to y.
function skyline(pal, col, points, bottom) {
  let x = 0;
  for (const [end, top] of points) {
    band(pal, [[col, top, x, end, bottom]]);
    x = end + 1;
  }
}
skyline(
  ridges,
  2,
  [
    [22, 14],
    [56, 20],
    [60, 17],
    [62, 16],
    [66, 14],
    [68, 16],
    [71, 18],
    [73, 19],
    [76, 21],
    [78, 22],
    [80, 21],
    [83, 20],
    [85, 21],
    [87, 22],
    [90, 24],
    [93, 26],
    [96, 27],
    [98, 28],
    [101, 29],
    [104, 31],
    [115, 32],
    [120, 30],
    [124, 28],
    [126, 27],
    [129, 25],
    [131, 24],
    [134, 22],
    [136, 21],
    [139, 19],
    [143, 18],
    [158, 16],
    [164, 17],
    [169, 16],
    [171, 15],
    [173, 13],
    [176, 12],
    [178, 13],
    [180, 15],
    [183, 16],
    [184, 18],
    [189, 16],
    [197, 13],
    [204, 14],
    [223, 16],
  ],
  35,
);
draw(
  61,
  14,
  `...33
..33333
.333.33
33.1..333
3.111..3.3
.11111
11111`,
  ridges,
);
draw(
  171,
  12,
  `...33
..33333
.333.33
33.1..333
3.111..3.3
.11111
11111`,
  ridges,
  true,
);
skyline(
  ridges,
  4,
  [
    [12, 14],
    [14, 15],
    [17, 17],
    [19, 19],
    [22, 20],
    [24, 21],
    [27, 19],
    [29, 17],
    [30, 15],
    [33, 14],
    [36, 12],
    [38, 10],
    [40, 9],
    [42, 10],
    [43, 11],
    [45, 13],
    [47, 15],
    [49, 16],
    [50, 17],
    [53, 20],
    [55, 21],
    [57, 22],
    [59, 21],
    [61, 22],
    [64, 24],
    [65, 25],
    [69, 26],
    [72, 27],
    [74, 28],
    [76, 27],
    [78, 26],
    [80, 27],
    [84, 29],
    [87, 30],
    [90, 31],
    [96, 33],
    [107, 36],
    [121, 36],
    [128, 33],
    [131, 31],
    [135, 29],
    [147, 26],
    [150, 24],
    [153, 23],
    [156, 20],
    [157, 19],
    [159, 17],
    [162, 16],
    [166, 19],
    [171, 23],
    [177, 22],
    [182, 20],
    [190, 18],
    [194, 15],
    [198, 12],
    [201, 9],
    [206, 8],
    [212, 12],
    [223, 16],
  ],
  37,
);
draw(
  30,
  9,
  `.........22
........2222
......22222222
....22..2233222
..22...223332.22
.2...4223332.22.22
....44233322..2..2222
.555422232224422...222
555542222244442224...222
555442224444444224444..22
5544224455544444244444
5544245555445444444444
5444455554455544444444
4445555544555555444444`,
  ridges,
);
draw(
  152,
  16,
  `.......222
......22222
.....2332222
...223332.222
..223332244.22
.22332244444.22
2232224445444
22224445555444
224445555555444
24455555555544444`,
  ridges,
);
skyline(
  ridges,
  6,
  [
    [17, 20],
    [28, 22],
    [37, 25],
    [39, 24],
    [41, 22],
    [42, 21],
    [46, 20],
    [49, 22],
    [51, 23],
    [54, 25],
    [57, 26],
    [67, 27],
    [71, 29],
    [75, 30],
    [89, 32],
    [98, 34],
    [125, 36],
    [135, 32],
    [165, 28],
    [174, 24],
    [186, 21],
    [209, 20],
    [213, 18],
    [223, 17],
  ],
  39,
);
const skylinePines = `
.............1.........
..1..........1......1..
..1.......1.111.....1..
.111...1..1.111..1.111.
.111.1.1.1111111.1.111.
11111111111111111111111
11111111111111111111111
11111111111111111111111
11111111111111111111111
11111111111111111111111
11111111111111111111111
11111111111111111111111`;
for (const [x, y, t] of [
  [0, 18, 8],
  [22, 22, 8],
  [44, 23, 8],
  [65, 26, 9],
  [87, 30, "a"],
  [111, 30, "a"],
  [133, 27, 9],
  [155, 24, 8],
  [177, 23, 8],
  [199, 19, 8],
  [215, 19, 8],
])
  draw(x, y, skylinePines, { 1: ridges[t] });
skyline(
  ridges,
  "b",
  [
    [19, 27],
    [35, 29],
    [49, 30],
    [70, 32],
    [80, 33],
    [90, 34],
    [115, 35],
    [126, 34],
    [146, 32],
    [177, 29],
    [197, 28],
    [223, 25],
  ],
  43,
);
skyline(
  ridges,
  "p",
  [
    [28, 31],
    [38, 32],
    [50, 33],
    [61, 34],
    [78, 35],
    [92, 36],
    [106, 37],
    [128, 36],
    [145, 35],
    [167, 33],
    [188, 31],
    [223, 30],
  ],
  79,
);

// River, pastures and footpath. The mirrored light stays beneath the sun.
const reach = [
  [109, 117],
  [106, 113],
  [103, 109],
  [102, 111],
  [103, 118],
  [108, 124],
  [113, 127],
  [115, 128],
  [111, 127],
  [106, 124],
  [103, 121],
  [99, 118],
  [98, 117],
  [97, 116],
  [96, 115],
  [96, 115],
  [96, 115],
  [97, 116],
  [98, 117],
  [99, 118],
  [100, 119],
  [101, 121],
  [102, 123],
  [104, 126],
  [105, 128],
  [107, 131],
  [109, 134],
  [110, 136],
  [111, 138],
  [111, 140],
  [110, 141],
  [108, 141],
  [106, 140],
  [103, 139],
  [100, 138],
  [97, 136],
  [94, 134],
  [91, 132],
  [88, 130],
  [85, 128],
  [82, 126],
  [80, 124],
  [78, 122],
  [77, 121],
  [76, 120],
];
band(leaves, [
  [5, 36, 0, 66, 79],
  [6, 37, 48, 73, 69],
  [6, 39, 69, 88, 65],
  [6, 41, 84, 100, 65],
  [6, 43, 98, 148, 65],
  [6, 38, 127, 223, 56],
  [5, 35, 135, 223, 38],
  [5, 46, 142, 223, 79],
  [5, 52, 124, 151, 79],
  [5, 60, 106, 223, 79],
  [5, 64, 70, 111, 79],
  [4, 65, 194, 223, 79],
  [4, 70, 146, 193, 79],
  [4, 73, 135, 151, 79],
  [4, 76, 122, 151, 79],
  [7, 41, 78, 94],
  [7, 44, 88, 111],
  [7, 46, 92, 102],
  [7, 42, 128, 134],
  [7, 60, 129, 152],
  [6, 61, 136, 157, 62],
  [6, 60, 154, 166],
  [6, 59, 157, 170],
  [6, 65, 151, 167, 66],
  [6, 64, 167, 171],
  [6, 69, 147, 155],
  [6, 71, 142, 149],
]);
for (const [i, [a, b]] of reach.entries()) {
  const y = 35 + i;
  row(a - 2, b + 2, y, soil[i < 8 ? 9 : "b"]);
  row(a - 1, b + 1, y, stream[i < 8 ? "b" : 9]);
  row(a, b, y, stream[i < 9 ? 4 : i < 15 ? 3 : 2]);
}
band(stream, [
  [6, 35, 109, 115],
  [7, 36, 108, 112],
  [8, 37, 104, 108],
  [7, 38, 105, 109],
  [6, 39, 105, 115],
  [6, 40, 111, 116],
  [7, 41, 114, 122],
  [5, 42, 118, 123],
  [6, 43, 112, 118],
  [5, 44, 108, 116],
  [6, 45, 104, 112],
  [5, 46, 106, 113],
  [7, 47, 105, 110],
  [0, 54, 99, 117, 55],
  [1, 55, 100, 119],
  [0, 56, 101, 120],
  [0, 57, 102, 122],
  [1, 58, 104, 125],
  [1, 59, 106, 127],
  [1, 60, 108, 120],
  [1, 61, 110, 115],
  [3, 60, 122, 130],
  [3, 61, 118, 133],
  [3, 62, 115, 132],
  [3, 63, 115, 127],
  [3, 64, 114, 124],
  [3, 65, 113, 122],
  [3, 66, 109, 121],
  [3, 67, 108, 116],
  [3, 68, 107, 117],
  [4, 60, 124, 128],
  [5, 61, 118, 123],
  [5, 63, 114, 119],
  [6, 64, 117, 121],
  [5, 65, 112, 119],
  [8, 64, 114, 116],
  [6, 66, 112, 114],
  [6, 67, 109, 111],
  [5, 68, 106, 114],
  [6, 69, 105, 112],
  [6, 70, 107, 115],
  [1, 64, 135, 138],
  [1, 65, 132, 139],
  [1, 66, 137, 139],
  [1, 67, 126, 138],
  [1, 68, 132, 137],
  [4, 63, 129, 132],
  [4, 65, 124, 126],
  [4, 66, 128, 131],
  [4, 67, 117, 124],
  [5, 69, 121, 125],
  [4, 70, 121, 134],
  [4, 72, 97, 102],
  [3, 72, 107, 118],
  [4, 75, 92, 102],
  [1, 78, 109, 120],
]);
const horizon = land.slice(0, 43).map((r) => r.slice(58, 202));
const path = [
  [171, 178],
  [169, 182],
  [165, 185],
  [160, 182],
  [158, 179],
  [153, 175],
  [147, 170],
  [139, 163],
  [131, 156],
  [129, 149],
  [129, 142],
  [132, 137],
];
const lane = [
  [87, 92],
  [82, 93],
  [74, 94],
  [68, 96],
  [63, 97],
  [59, 98],
  [53, 96],
  [45, 92],
  [39, 88],
  [30, 84],
  [18, 82],
  [10, 78],
  [7, 75],
  [4, 72],
  [0, 67],
  [0, 63],
  [0, 59],
  [0, 54],
  [0, 49],
  [0, 47],
  [0, 43],
  [0, 39],
  [0, 35],
  [0, 30],
  [0, 27],
  [0, 23],
  [0, 21],
  [0, 20],
  [0, 19],
  [0, 18],
];
for (const [runs, top] of [
  [path, 46],
  [lane, 50],
]) {
  for (const [i, [l, r]] of runs.entries()) {
    row(l - 2, r + 2, i + top, soil[2]);
    row(l - 1, r + 1, i + top, soil[i % 3 === 0 ? 7 : 3]);
    row(l, r, i + top, soil[i < 9 ? 5 : 4]);
  }
}
band(soil, [
  [4, 48, 173, 180],
  [6, 51, 162, 165],
  [3, 52, 162, 165],
  [4, 53, 145, 152],
  [6, 54, 139, 145],
  [3, 55, 134, 137],
  [3, 57, 85, 91],
  [4, 56, 85, 87],
  [2, 60, 80, 83],
  [5, 60, 68, 71],
  [3, 63, 66, 70],
  [5, 64, 51, 57],
  [5, 66, 60, 65],
  [5, 67, 49, 59],
  [3, 68, 46, 53],
]);
layer = bridge;
draw(
  86,
  45,
  `
...............bbbbbbbbbbbbbbb
...........bbbbmwwwwwwwwwwwwwmbbbb
.......bbbbwmwmmccccbcccbccbcmmwmwbbbb
...bbbbywwccbycbbeeebeeebeeebbcbyccwwybbbb
bbbywwcccbeeebeeeeeewweewweeebeeeebcccwwybbb
cmwccbeewwwwwwmwwwmwwwwmmwwwwmwwwwwwweebccwmc
bcebwwwwmmwwmwwmwwmmwmwmmwwwmmwwwmwwwwwwbecb
wwwmmwcwmwmwcwmwwmwcwwmmwcwmmwcwmwmwcwmwmwww
mmmwmwmwmwccccbbbbbbbbbbbbbbbbbccccwmwmwmwmmm
bcccmwbbbbwwwhwwwwwwwwwwwwwwwwwhwwwbbbbwmcccb
mwmmbbwhwwmmmommmmmmmmmmmmmmmmmommmwwwhbbmmwm
cbmmcbmomccbcobkkkkkkkkkkkkkkkbobcccmomcbmmcb
oocccmboobbbbooooooooooooooooooobbbboobmcccoo
..obbbbooooooo.................ooooooobbbbo
...okkooo...........................oookko
....ooo...............................ooo`,
);
const post = `
.ooo
owymo
ocmco
.obbo
.omco
.ocbo
.obbo
.oko`;
for (const [x, y] of [
  [86, 48],
  [96, 45],
  [116, 45],
  [126, 48],
])
  draw(x, y, post);
draw(
  85,
  50,
  `
...............kkkkkkkkkkkkkkkkkk
.........kkkkkkwmmmmmmmwmmmmmmmmwkkkkkk
....kkkkkwmmwwmccccccbccbcccbccccmwwmmwkkkkk
kkkkwmmwwbkkbkkokk.cccccccccc.kkokkbkkbwwmmwkkk
wmmmmbkkko....kook............kook....okkkbmmmm
bkkko....o....kkokkkkkkkkkkkkkkokk....o....okkk
....o....o......oooooooooooooooo......o....o
....o....okkkkkko..............okkkkkko....o
....okkkko............................okkkko`,
);
for (const [x, y] of [
  [85, 51],
  [97, 48],
  [115, 48],
  [127, 51],
])
  draw(x, y, post);

// Mill with linen sails, cottage with a tiled south roof.
layer = village;
const town = {
  ...palette,
  ...chart("0123456789A", "5f3533 8b4030 c25927 f78436 ffc960 ffeb9c fffbdb 7d3030 d84225 ff7342 ab7652"),
};
const shadow = `
...444433333333333333333333333333444444
.444433332222222222222222222222223333344
44444333333222222222222222222233333444444
....44444444333333333333333333344444
..............444444444444`;
draw(133, 41, shadow, leaves);
draw(159, 47, shadow, leaves);
draw(
  135,
  15,
  `
.......00
......0370
.......00
......0780
......09870
.....0199870
....019889870
...01998998870
..0798878887770
.019887887777770
.034433333211110
..0100000000010
..0145555144490
..0146665144440
..0160605150040
..0160605150040
..0155555154440
..0156665144440
.014555555144440
.011111111111110
.015544444144440
.014556655144340
.015660005144440
.015603330144440
.016502220144040
01465032201440410
01565032201440410
01455012201433410
01111011101111110
.000000000000000`,
  town,
);
const vane = `
..00
.0540
056640
.056640
..056640
...056640
....056640
.....05400
......00.0
.........00
..........00
`;
for (const [x, y, flip, rev] of [
  [130, 13, false, false],
  [143, 13, true, false],
  [130, 26, false, true],
  [143, 26, true, true],
]) {
  const v = vane.trim().split("\n");
  draw(x, y, rev ? v.reverse() : v, town, flip);
}
draw(140, 22, ".000.\n05430\n04210\n03210\n.000.", town);
draw(
  165,
  11,
  `
......................66
.....................6666
.................6666555
..............666555
............6655
............55
..........00000
..........04320
..........01210
..........04210
..........04210
......00000000000000000000
.....0544433333444333443320
....058988888788888879888870
....089988777888887888777770
...05803777777777777788888870
...089098888888888888878888870
..0583019888888788877777777770
..09244078877777777778888888870
.0536554088888888888888887888870
.0926665408877778877777777777770
053655665407777777888887888888870
0926600665408888888888888888888870
0266500566540778877777777777777770
.066500566610344444444444444443320
.01111111111000000000000000000000
.0155444544101111111111111111110
.0166555565104554554145545541440
.0166000555104000004140000041440
.0150132055104846404144846401440
.0150322056104858404144858401440
.0160322056104846404144846401440
.0160242056104000004140000041440
.0160222056104554554145545541440
.0140222055101122111112211111110
.011011101110AA1AAA1A11AA1AA1AA0
..00000000000000000000000000000`,
  town,
);
const shrub = `
....444554
...566776554..4
..45676676555455
.2456546655656654
.3444555456545554
233445334544554445
234333444344344342
.2234323334333332
..22223332222221
....11111111111`;
for (const [x, y] of [
  [125, 39],
  [150, 36],
  [151, 39],
  [190, 38],
  [185, 42],
  [196, 43],
])
  draw(x, y, shrub, leaves);
const flower = `
..i
.iyi
..i.6
4.3.5
.432`;
const blooms = { ...leaves, i: "#fff9df", y: "#ffa11f" };
for (const [x, y] of [
  [151, 42],
  [161, 42],
  [157, 44],
  [186, 45],
  [192, 46],
  [197, 45],
])
  draw(x, y, flower, blooms);
layer = null;
const pine = `
.......1
......161
......152
.....15632
....1665322
...155655322
.....13322
....1566532
...166665432
..16655554312
.1553433343212
...144444221
...166555541
..16675546532
.1655555544322
155534453332121
..13432332121
..155445441211
.1666555544322
156655445433222
254334332333211
.2332322222111
...22211111
......aa9
......aa9`;
draw(195, 21, pine, leaves);
draw(205, 14, pine, leaves, true);
draw(214, 17, pine, leaves);
draw(209, 24, pine, leaves, true);
draw(0, 20, pine, leaves);
draw(11, 19, pine, leaves, true);
draw(22, 27, pine, leaves);
draw(52, 26, pine, leaves);
draw(4, 23, pine, leaves);
// Oak clusters at each side frame the skyline.
const bough = `
......4554.4
.....57777766
...45677888764
..4556777767654.34
..56676566665556654
.4676665555556667654
.5665566655554566643
.5545566555454455443
35444455543344344434
34435334443333433323
.334333433323333222
.233323333223232122
..2222232222211111
...1122221111111
.....1111`;
for (const [x, y] of [
  [-2, 7],
  [-13, 14],
  [8, 14],
  [-4, 19],
  [15, 26],
  [4, 28],
  [-9, 31],
  [4, 39],
  [-8, 44],
  [205, 24],
  [216, 30],
  [200, 34],
  [211, 40],
  [202, 46],
  [216, 48],
])
  draw(x, y, bough, leaves, x > 150);

// Cast shadows on the road and meadow.
layer = traveller;
draw(
  15,
  61,
  `
...1111111111111111111111111111111111111111111
.111100000000000000000000000000000000000000000111
11111000000000000000000000000000000000000011111111111
.111111111111111111111111111111111111111111111111
....222222222222222222222222222222222222222
.......22222222222222222222222222222
`,
  soil,
);
draw(
  61,
  62,
  `
......11111111111111111111111111111111
.111110000000111111111111100000011111
111111111111111111111111111111111111
..22222222222222222222222222`,
  soil,
);
const parts = {};
for (const path of ["road", "parts"]) {
  for (const block of (await source("shop/" + path + ".txt")).split("@").slice(1)) {
    const [name, ...rows] = block.trim().split(/\r?\n/);
    parts[name] = rows;
  }
}
band(palette, [
  ["b", 53, 19, 51],
  ["k", 54, 23, 48],
  ["o", 55, 22, 47],
]);
// A handcart with freshly cut logs and a tied sheaf.
const timber = `
...oooooooooooo
..ommwwwwwwwmcco
.owmccmmmcccccbo
owwmmoccbbccbbbo
owumoocccmcccbbo
owwmuocccbbcbbbo
omumoocbbbbbbbko
.owmocbbbbbbkoo
..ooooooooooo`;
draw(37, 34, timber);
draw(43, 34, timber);
draw(40, 28, timber);
draw(
  15,
  20,
  `
...............oo....o
..........o...oyo...ouo
.........oho.olyo..ohyo
.....oo..ouyolylooohyyo..oo
....omoooluholhyoohhyo..oho
....olhohyhoylhyohhyooohyyo
.....omlohhohhyoyhyohyhyao..o
..oo.ooyohyoyhyyhyohyhyadoohyo
..omholyohyoyhyyhyohhyadohhyyo
...omhoyyhyoyyyyyoyhyadohyaoo
....ohmyyyhayyyyayyyaohhyao
.....oayyhyayhyayhyadohydo
......odayhhyhhyayaayyydo
........odyyhayayyyayado
.........ocmmmmmmwwmco
........ombbbbbcbbbbo
........obmwwwwwwmco
........ooobbbbbbbbo
..........ommymymmo
.........owyyhyhyhmo
........omyyhhyyyhymo
.......owmyhyhyyhyhmo
......ommyyyyhyhyaayyo
......oooooooooooooooo`,
);
draw(14, 37, parts.cartBed);
draw(17, 48, parts.wheel);
draw(
  54,
  49,
  `
..........ooo
......oooowmco
..oooowmwmccbooo
oowmwmccboowmwmmo
omccboooo..oocco
oooo`,
);
draw(40, 48, parts.wheel);
const man = {
  ...palette,
  g: palette.h,
  j: palette.l,
  ...chart("0123456789U", "d2854a f6b067 ffdb90 fff1bd 32426a 315481 278fa1 5fc8bf 79362d 5a2a27 ffffff"),
};
draw(
  60,
  26,
  `
.............ooooooo
............owhhlhlyo
...........oluhyyhhyao
..........ouhyhyhhyyyyo
..........olyhyyyhayayo
.........oXrrrtttrrRRRo
.........orRRRRRRXXXRRo
........oomyhhhyhyhhhyyoo
......oowllluuuuluhhhhhhhoo
....oollhhhyyyyymmmmmmyyyyyyo
....ommmyyyyydao888000000bbo
.....oooddddo8988800000000o
........oooob8888812222oo1o
............o98888012222o2o
...........o808881123322o22o
...........o8180901tt122211o
..........oo808809022298990o
........oro9ooo9988022111o
.....ooooro909ooooo888800o
....orrrrrrooXXrrrooooooo
...orRXXXRrrrRXXRRro
...oXo...oXXRrrrrXoo
..oo.......ooXXoo676o
...........o7776ow766o
..........o776665bc66o
.........o7656655bc65o
........o765o6545c654oo
......o32222o5554cc4o11o
......o2110oo4kkkkkkoy0o
.......ooo..oyowwccbyoo
...........o665555554o
...........o554444444o
..........o444o999o444o
.........okbboo...obcco
.........ocbko.....obbo
........okbbo......okbbooo
.......obbboo.......obbbbbo
.......ooooo........ooooooo`,
  man,
);
draw(19, 22, parts.glint, man);
draw(44, 23, parts.spark, man);
draw(52, 30, parts.glint, man);

layer = null;

// Honey-coloured field and a split-rail fence.
const grain = `
..l...u
..yh..h..l
l.hy.hal.h
hlyylyyh.y
yylyayyhyla
yynylyayayh
yyayalhayay
aayayayaaay
acadanaadyc
ccaaaaaaadc`;
for (const [x, y] of [
  [185, 47],
  [176, 50],
  [166, 52],
  [176, 53],
  [186, 50],
  [195, 47],
  [204, 49],
  [155, 55],
  [164, 56],
  [174, 55],
  [182, 53],
  [190, 53],
  [199, 53],
  [209, 54],
])
  draw(x, y, grain, { ...palette, n: palette.h });
const rail = `
..........ccc
.....cccmmmmb
cccmmmmmbbbbb
mmmbbbbbbo
bbbbo.....ccc
o....cccmmmmb
cccmmmmmbbbbb
mmmbbbbbbo
bbbbo`;
const upright = `
.kk
kwmk
kmck
kbck
kcck
kcbk
kcbk
kcbk
kbbk
kkko`;
for (const [x, y] of [
  [147, 61],
  [160, 59],
  [173, 57],
  [186, 55],
  [199, 53],
])
  draw(x, y, rail);
for (const [x, y] of [
  [146, 61],
  [159, 59],
  [172, 57],
  [185, 55],
  [198, 53],
  [209, 51],
])
  draw(x, y, upright);
draw(
  125,
  58,
  `
..4.5
4.55561....56
.344361..453
..34363..33
.1222333331
..1211111`,
  leaves,
);
const grass = `
..7
6.67..6
.465.6
..456.
...4`;
for (const [x, y] of [
  [91, 38],
  [136, 46],
  [144, 45],
  [93, 58],
  [98, 62],
  [76, 66],
  [88, 63],
  [57, 66],
  [129, 59],
  [145, 56],
  [166, 51],
  [67, 65],
  [3, 57],
  [8, 56],
])
  draw(x, y, grass, leaves);
for (const [p, x, y] of [
  [bough, -11, 53],
  [shrub, 2, 61],
  [bough, 207, 52],
  [bough, 215, 56],
  [bough, 194, 61],
  [shrub, 177, 62],
  [bough, 164, 66],
  [shrub, 144, 65],
  [bough, 130, 68],
  [bough, 92, 75],
  [shrub, 113, 73],
  [shrub, 66, 71],
  [bough, 51, 71],
  [shrub, 34, 72],
  [bough, 23, 70],
  [shrub, 12, 71],
  [bough, -3, 66],
  [shrub, 4, 70],
  [bough, 206, 64],
  [shrub, 196, 71],
  [bough, 182, 70],
  [bough, 156, 73],
])
  draw(x, y, p, leaves, x > 150);
const daisy = { ...blooms, i: "#fff7b2", y: "#ff8f2f" };
const rose = { ...blooms, i: "#ff7392", y: "#ffd85a" };
for (const [x, y, swatch] of [
  [2, 54, daisy],
  [6, 59, rose],
  [11, 61, blooms],
  [42, 72, rose],
  [55, 71, daisy],
  [31, 71, blooms],
  [17, 74, blooms],
  [215, 61, daisy],
  [218, 64, rose],
  [201, 64, daisy],
  [185, 61, blooms],
  [180, 64, daisy],
  [135, 69, rose],
  [157, 69, blooms],
  [141, 67, blooms],
  [170, 68, rose],
  [176, 67, blooms],
  [210, 67, blooms],
])
  draw(x, y, flower, swatch);

// Each local ramp describes material-specific inks. Intern identical colours
// once so the finished postcard only needs one compact indexed palette.
async function save(name) {
  const tokens = new Map();
  const pixels = land.map((line, y) =>
    line
      .map((color, x) => {
        if (!color) throw Error("Hole at " + x + "," + y);
        if (!tokens.has(color)) tokens.set(color, String.fromCharCode(256 + tokens.size));
        return tokens.get(color);
      })
      .join(""),
  );
  await writeIcon(
    new URL("../public/art/", import.meta.url),
    name,
    pixels,
    Object.fromEntries([...tokens].map(([color, k]) => [k, color])),
  );
}
await save("homecoming");

// The compact composition needs more sky and a longer bend in the river.
// The horizon is unchanged, with the sun still reflected in the water.
land = Array.from({ length: 144 }, () => Array(144).fill(leaves[5]));
band({ d: "#368cd9", m: "#43a2e3", l: "#50afe8" }, [
  ["d", 0, 0, 143, 4],
  ["m", 5, 0, 143, 9],
  ["l", 10, 0, 143, 16],
]);
for (const [y, line] of horizon.entries()) land[y + 17] = line;
draw(-25, 7, cloud, sky);
draw(103, 3, cloud, sky, true);
draw(48, 6, "44..44\n..44", ridges);
draw(42, 10, "4..4\n.44", ridges);
band(sky, [
  [1, 12, 53, 94],
  [2, 13, 57, 79],
  [1, 17, 7, 38],
  [2, 18, 16, 30],
  [3, 15, 96, 134],
  [4, 16, 101, 141],
]);
band(leaves, [
  [6, 60, 8, 105, 79],
  [7, 62, 13, 68],
  [7, 65, 57, 87],
  [6, 66, 117, 129, 99],
  [6, 71, 121, 139, 92],
  [4, 89, 116, 143, 143],
  [4, 100, 0, 118, 143],
  [3, 123, 0, 143, 143],
]);
const bend = [
  [57, 75],
  [60, 79],
  [66, 83],
  [71, 88],
  [76, 93],
  [81, 98],
  [85, 104],
  [89, 109],
  [92, 112],
  [94, 114],
  [94, 114],
  [93, 113],
  [92, 112],
  [91, 111],
  [90, 110],
  [90, 110],
  [91, 111],
  [92, 112],
  [93, 113],
  [94, 114],
  [95, 115],
  [96, 116],
  [97, 118],
  [98, 119],
  [99, 120],
  [100, 122],
  [100, 123],
  [99, 122],
  [98, 121],
  [96, 120],
  [94, 119],
  [91, 117],
  [88, 115],
  [85, 113],
  [81, 110],
  [77, 107],
  [72, 104],
  [67, 100],
  [61, 96],
  [55, 91],
  [49, 85],
  [43, 80],
  [38, 76],
  [34, 73],
  [31, 71],
  [29, 70],
  [28, 70],
  [28, 71],
  [29, 73],
  [31, 76],
  [34, 79],
  [38, 84],
  [43, 90],
  [49, 97],
  [56, 105],
  [64, 113],
  [72, 121],
  [80, 129],
  [88, 137],
  [96, 146],
];
for (const [i, [l, r]] of bend.entries()) {
  const y = i + 60;
  row(l - 2, r + 2, y, soil["b"]);
  row(l - 1, r + 1, y, stream[9]);
  row(l, r, y, stream[i < 5 ? 4 : i < 18 ? 3 : 2]);
}
band(stream, [
  [5, 60, 60, 66],
  [6, 61, 64, 69],
  [5, 62, 67, 75],
  [6, 63, 76, 80],
  [5, 64, 84, 86],
  [6, 65, 88, 92],
  [4, 67, 93, 105],
  [1, 80, 97, 114, 83],
  [0, 83, 99, 116, 85],
  [1, 86, 101, 119],
  [1, 87, 104, 121],
  [1, 88, 108, 119],
  [3, 88, 98, 106],
  [3, 89, 96, 108],
  [4, 90, 94, 105],
  [5, 91, 92, 101],
  [4, 92, 91, 100],
  [5, 93, 90, 96],
  [6, 94, 86, 92],
  [5, 95, 80, 90],
  [4, 96, 75, 87],
  [4, 97, 70, 83],
  [6, 98, 66, 73],
  [4, 99, 65, 82],
  [3, 100, 57, 73],
  [3, 101, 51, 65],
  [4, 102, 40, 58],
  [3, 103, 41, 46],
  [4, 105, 35, 48],
  [3, 106, 38, 61],
  [1, 96, 96, 102],
  [1, 97, 89, 98],
  [1, 99, 87, 91],
  [3, 93, 104, 111],
  [4, 93, 102, 104],
  [4, 91, 111, 114],
  [5, 102, 66, 72],
  [1, 104, 59, 68],
  [3, 110, 62, 70],
  [4, 111, 58, 77],
]);
// The trail loops around the water and meets both ends of the bridge.
const uphill = [
  [117, 120],
  [113, 124],
  [109, 127],
  [108, 126],
  [108, 125],
  [109, 125],
  [111, 127],
  [114, 130],
  [117, 132],
  [120, 134],
  [121, 136],
  [122, 136],
  [123, 134],
  [124, 132],
  [125, 129],
];
for (const [runs, top, dx] of [
  [uphill, 63, 0],
  [lane, 77, -5],
]) {
  for (const [i, [a, b]] of runs.entries()) {
    row(a + dx - 2, b + dx + 2, top + i, soil[2]);
    row(a + dx - 1, b + dx + 1, top + i, soil[3]);
    row(a + dx, b + dx, top + i, soil[i < 8 ? 5 : 4]);
  }
}
band(soil, [
  [3, 69, 117, 121],
  [6, 72, 124, 129],
  [3, 73, 118, 122],
  [4, 73, 128, 131],
  [3, 87, 76, 82],
  [2, 91, 73, 77],
  [3, 93, 35, 40],
  [5, 96, 45, 49],
  [5, 97, 30, 39],
  [3, 99, 18, 25],
]);
draw(136, 29, pine, leaves, true);
place(village, -57, 15);
place(bridge, -2, 27);
for (const [x, y] of [
  [-2, 28],
  [7, 34],
  [15, 39],
  [24, 41],
  [4, 43],
])
  draw(x, y, pine, leaves);
for (const [x, y] of [
  [-5, 25],
  [-7, 39],
  [2, 43],
  [6, 49],
  [-6, 53],
  [-9, 68],
  [132, 50],
  [136, 56],
])
  draw(x, y, bough, leaves, x > 72);
for (const [x, y] of [
  [129, 75],
  [137, 76],
  [126, 81],
  [133, 84],
])
  draw(x, y, grain, { ...palette, n: palette.h });
draw(122, 89, rail);
draw(135, 87, rail);
draw(121, 89, upright);
draw(134, 87, upright);
band(palette, [
  ["b", 81, 12, 44],
  ["k", 82, 16, 41],
  ["o", 83, 15, 40],
]);
place(traveller, -7, 28);
for (const [x, y] of [
  [84, 67],
  [96, 60],
  [83, 88],
  [127, 97],
  [105, 93],
  [61, 95],
  [78, 92],
  [110, 98],
  [44, 98],
  [48, 60],
])
  draw(x, y, grass, leaves);
for (const [x, y] of [
  [-9, 79],
  [-8, 88],
  [1, 95],
  [14, 100],
  [27, 103],
  [11, 106],
  [127, 96],
  [111, 98],
  [99, 103],
  [81, 106],
  [65, 109],
  [43, 111],
  [34, 110],
  [0, 115],
  [17, 114],
  [51, 117],
  [75, 117],
  [94, 114],
  [109, 111],
  [123, 109],
])
  draw(x, y, bough, leaves, x > 72);
const shade = {
  ...leaves,
  2: "#103641",
  3: "#164e3e",
  4: "#1e6339",
  5: "#308045",
  6: "#50903d",
  7: "#659d46",
  8: "#79aa47",
};
for (const [x, y] of [
  [-4, 120],
  [9, 124],
  [22, 120],
  [33, 123],
  [49, 122],
  [64, 126],
  [74, 127],
  [88, 122],
  [103, 120],
  [117, 117],
  [132, 114],
  [121, 124],
  [134, 123],
])
  draw(x, y, shrub, leaves, x > 72);
for (const [x, y] of [
  [-8, 120],
  [2, 127],
  [14, 129],
  [28, 132],
  [41, 130],
  [56, 129],
  [71, 134],
  [85, 131],
  [96, 127],
  [111, 129],
  [123, 125],
  [137, 119],
  [134, 130],
  [113, 135],
  [91, 136],
  [48, 134],
  [36, 138],
  [0, 133],
  [-9, 131],
  [15, 136],
])
  draw(x, y, bough, shade, x > 72);
for (const [x, y, swatch] of [
  [4, 91, daisy],
  [14, 99, rose],
  [24, 102, blooms],
  [42, 102, daisy],
  [60, 109, blooms],
  [121, 96, blooms],
  [135, 93, rose],
  [102, 103, daisy],
  [95, 106, blooms],
  [80, 107, rose],
  [7, 113, rose],
  [31, 116, blooms],
  [133, 115, daisy],
  [60, 130, blooms],
  [29, 132, rose],
  [95, 132, blooms],
  [9, 124, daisy],
  [123, 134, rose],
  [117, 130, daisy],
  [136, 126, blooms],
  [22, 125, blooms],
  [65, 135, daisy],
  [98, 138, rose],
])
  draw(x, y, flower, swatch);

for (const [x, y] of [
  [-5, 133],
  [7, 135],
  [30, 137],
  [70, 138],
  [102, 138],
  [128, 132],
])
  draw(x, y, shrub, shade, x > 72);
for (const [x, y, swatch] of [
  [78, 56, daisy],
  [80, 57, blooms],
  [90, 59, blooms],
  [5, 137, rose],
  [11, 127, blooms],
  [16, 130, daisy],
  [131, 133, rose],
  [137, 136, daisy],
  [65, 135, blooms],
])
  draw(x, y, flower, swatch);

await save("homecoming-square");
