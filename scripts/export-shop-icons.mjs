// Each block in shop/*.txt is hand painted at one character per pixel.
// A plate lists only placement and palette changes, back to front.
// Run with Node 24. The 64px catalogue art and 28px status icon use hard alpha.
import { readFile, mkdir } from "node:fs/promises";
import { writeIcon } from "./grid-png.mjs";

const source = new URL("shop/", import.meta.url);
const output = new URL("../public/icons/shop/", import.meta.url);
await mkdir(output, { recursive: true });
const workshop = JSON.parse(
  await readFile(new URL("study-icons.json", import.meta.url), "utf8"),
);
const palette = {
  ...workshop.palette,
  U: "#ffffff",
  x: "#351334",
  F: "#f6aeff",
  M: "#226357",
  H: "#27907e",
  E: "#2dbea6",
  C: "#7cebc7",
  0: "#bdffde",
};
const parts = {};
for (const file of ["parts", "containers", "road", "gear"]) {
  const text = await readFile(new URL(file + ".txt", source), "utf8");
  for (const block of text.split("@").slice(1)) {
    const [id, ...rows] = block.trim().split(/\r?\n/);
    if (parts[id]) throw new Error("Duplicate " + id);
    for (const p of rows.join(""))
      if (p !== "." && !palette[p]) throw new Error(id + " unknown paint " + p);
    parts[id] = rows;
  }
}
async function plate(id, layers, size = 64) {
  const pixels = Array.from({ length: size }, () => Array(size).fill("."));
  for (const [part, x, y, tones = {}] of layers) {
    if (!parts[part]) throw new Error(id + " no part " + part);
    for (const [dy, row] of parts[part].entries()) {
      for (const [dx, pixel] of [...row].entries()) {
        if (pixel === ".") continue;
        if (
          x + dx < 1 ||
          x + dx >= size - 1 ||
          y + dy < 1 ||
          y + dy >= size - 1
        )
          throw new Error(id + " " + part + " clipped at " + [x + dx, y + dy]);
        pixels[y + dy][x + dx] = tones[pixel] ?? pixel;
      }
    }
  }
  await writeIcon(
    output,
    id,
    pixels.map((row) => row.join("")),
    palette,
  );
}

await plate("charge", [["charge", 1, 1]], 28);
await plate("handful", [
  ["shard", 12, 16],
  ["cutGem", 20, 10],
  ["gem", 33, 14],
  ["shard", 42, 16],
  ["spark", 8, 8],
  ["dot", 39, 6],
  ["gem", 8, 25],
  ["cutGem", 39, 24],
  ["gem", 27, 32],
  ["jewel", 18, 19],
  ["glint", 26, 20],
  ["glint", 45, 22],
  ["spark", 48, 10],
  ["chip", 3, 36],
  ["cutGem", 12, 33],
  ["gem", 34, 36],
  ["chip", 26, 43],
  ["splinter", 50, 39],
  ["dot", 7, 47],
  ["spark", 40, 47],
]);
await plate("pouch", [
  ["silk", 8, 15],
  ["shard", 13, 9],
  ["gem", 31, 8],
  ["cutGem", 18, 6],
  ["cutGem", 32, 12],
  ["jewel", 19, 11],
  ["fold", 12, 18],
  ["knot", 42, 20],
  ["filigree", 21, 34],
  ["pouchBadge", 25, 34],
  ["glint", 26, 9],
  ["spark", 4, 15],
  ["dot", 48, 8],
  ["gem", 39, 44],
  ["chip", 52, 48],
  ["splinter", 6, 46],
]);
await plate("chest", [
  ["chestLid", 7, 5],
  ["gem", 12, 18],
  ["cutGem", 18, 16],
  ["gem", 33, 17],
  ["chip", 9, 25],
  ["chip", 46, 24],
  ["gem", 13, 23],
  ["cutGem", 35, 21],
  ["jewel", 21, 17],
  ["chestFront", 7, 30],
  ["lock", 21, 29],
  ["spark", 3, 6],
  ["glint", 24, 19],
  ["glint", 48, 10],
  ["dot", 56, 18],
  ["chip", 3, 45],
  ["gem", 9, 46],
  ["gem", 40, 44],
  ["chip", 52, 48],
  ["splinter", 34, 51],
]);
await plate("vault", [
  ["vaultArch", 11, 8],
  ["pillar", 4, 12],
  ["pillar", 46, 12],
  ["crown", 20, 2],
  ["spark", 13, 6],
  ["glint", 33, 3],
  ["dot", 55, 8],
  ["shard", 20, 23],
  ["shard", 32, 19],
  ["cutGem", 27, 21],
  ["gem", 12, 29],
  ["gem", 37, 29],
  ["cutGem", 20, 29],
  ["jewel", 24, 27],
  ["chip", 10, 38],
  ["gem", 14, 36],
  ["plinth", 4, 44],
  ["chip", 5, 40],
  ["cutGem", 23, 37],
  ["gem", 31, 41],
  ["chip", 41, 41],
  ["gem", 8, 47],
  ["chip", 3, 51],
  ["chip", 21, 50],
  ["gem", 39, 49],
  ["chip", 51, 51],
  ["dot", 19, 25],
  ["glint", 29, 29],
  ["spark", 48, 33],
]);

const sea = { r: "E", t: "C", R: "H", X: "M" };
const cobalt = { r: "T", t: "A", R: "N", X: "K" };
await plate("first", [
  ["drawbar", 39, 23],
  ["pennant", 5, 4, sea],
  ["stack", 12, 20],
  ["stack", 21, 17],
  ["coin", 8, 22],
  ["cutGem", 30, 18],
  ["gem", 24, 23],
  ["cartBed", 4, 31],
  ["wheel", 7, 40],
  ["wheel", 29, 40],
  ["glint", 30, 21],
  ["dot", 51, 23],
  ["loose", 3, 52],
  ["gem", 40, 44],
  ["chip", 52, 50],
]);
await plate("firstPlus", [
  ["drawbar", 38, 28],
  ["pennant", 36, 2],
  ["canopy", 5, 10],
  ["stack", 9, 25],
  ["stack", 17, 27],
  ["coin", 13, 25],
  ["gem", 29, 24],
  ["chip", 40, 26],
  ["cartBed", 5, 33],
  ["wheel", 6, 43],
  ["wheel", 33, 43],
  ["loose", 4, 53],
  ["coin", 23, 45],
  ["gem", 42, 45],
  ["chip", 53, 51],
  ["glint", 35, 22],
  ["dot", 5, 15],
  ["spark", 50, 12],
]);
await plate("founder", [
  ["chestLid", 7, 9, cobalt],
  ["stack", 11, 20],
  ["stack", 20, 18],
  ["coin", 15, 21],
  ["jewel", 28, 16],
  ["chestFront", 7, 30, cobalt],
  ["lock", 21, 29],
  ["crown", 18, 2],
  ["spark", 5, 6],
  ["glint", 30, 18],
  ["dot", 56, 18],
  ["stack", 3, 34],
  ["coin", 13, 44],
  ["loose", 4, 54],
  ["gem", 41, 45],
  ["chip", 52, 49],
  ["splinter", 34, 51],
]);

const imperial = { ...cobalt, m: "h", c: "a", b: "d", k: "b" };
await plate("founderPlus", [
  ["drawbar", 39, 28],
  ["canopy", 5, 11, imperial],
  ["crown", 15, 2],
  ["stack", 10, 26],
  ["stack", 19, 25],
  ["coin", 14, 25],
  ["gem", 29, 24],
  ["chip", 40, 26],
  [
    "cartBed",
    5,
    34,
    { m: "T", c: "N", b: "K", k: "K", S: "y", B: "h", D: "a" },
  ],
  ["lock", 20, 33],
  ["wheel", 6, 44, imperial],
  ["wheel", 33, 44, imperial],
  ["loose", 3, 54],
  ["loose", 8, 53],
  ["coin", 22, 47],
  ["gem", 41, 46],
  ["chip", 52, 53],
  ["glint", 35, 22],
  ["spark", 4, 10],
  ["spark", 43, 4],
]);
await plate("handfulPlus", [
  ["pillow", 9, 36],
  ["brilliant", 13, 13],
  ["spark", 8, 12],
  ["glint", 22, 12],
  ["spark", 46, 15],
  ["dot", 38, 6],
  ["chip", 12, 33],
  ["chip", 44, 32],
  ["splinter", 36, 35],
  ["glint", 30, 19],
]);
await plate("pouchPlus", [
  ["caseBack", 11, 5],
  ["pouchBadge", 27, 11],
  ["gem", 10, 21],
  ["gem", 38, 22],
  ["jewel", 18, 18],
  ["cutGem", 33, 24],
  ["chip", 13, 29],
  ["caseFront", 10, 32],
  ["pouchBadge", 26, 38],
  ["spark", 7, 10],
  ["dot", 49, 7],
  ["glint", 23, 20],
  ["gem", 12, 48],
  ["chip", 5, 47],
  ["chip", 42, 50],
  ["splinter", 48, 46],
]);
await plate("level10", [
  ["point", 27, 3],
  ["standard", 16, 8],
  ["ten", 23, 15],
  ["stack", 8, 24],
  ["stack", 40, 22],
  ["stack", 4, 33],
  ["stack", 44, 34],
  ["medal", 17, 33],
  ["loose", 10, 52],
  ["loose", 39, 53],
  ["spark", 5, 13],
  ["spark", 48, 8],
  ["glint", 12, 28],
]);
await plate("level10Plus", [
  ["stack", 8, 22],
  ["stack", 12, 13],
  ["stack", 36, 13],
  ["stack", 40, 22],
  ["stack", 17, 25],
  ["stack", 30, 25],
  ["medal", 18, 15],
  ["crown", 19, 3, { x: "d", v: "a", p: "d", f: "h", g: "l", r: "l", R: "y" }],
  ["plinth", 4, 42, { N: "a", K: "d", T: "h" }],
  ["stack", 3, 30],
  ["stack", 45, 30],
  ["stack", 10, 34],
  ["stack", 38, 34],
  ["coin", 6, 45],
  ["coin", 46, 44],
  ["coin", 25, 42],
  ["loose", 17, 54],
  ["loose", 36, 54],
  ["glint", 20, 5, { j: "l" }],
  ["spark", 3, 9],
  ["spark", 47, 6],
  ["dot", 33, 40],
]);

await plate("starter1", [
  ["satchel", 9, 12],
  ["charge", 18, 16],
  ["hem", 20, 39],
  ["gem", 37, 39],
  ["chip", 10, 41],
  ["glint", 46, 38],
]);
await plate("starter1Plus", [
  ["silk", 8, 15, { C: "t", E: "r", H: "R", M: "X", Q: "k", 0: "e" }],
  ["gem", 26, 9],
  ["cutGem", 14, 12],
  ["gem", 33, 14],
  ["fold", 12, 18, { C: "t", E: "r", H: "R", M: "X", Q: "k", 0: "e" }],
  ["knot", 42, 20],
  ["charge", 16, 22],
  ["hem", 18, 46, { m: "r", c: "R", b: "X", w: "t" }],
  ["gem", 37, 44],
  ["chip", 52, 48],
  ["splinter", 6, 46],
  ["spark", 4, 12],
]);
await plate("starter2", [
  ["satchel", 11, 15, { c: "R", m: "r", w: "t", b: "X" }],
  ["toolroll", 5, 9, { m: "e", c: "w", b: "m", k: "c" }],
  ["toolroll", 41, 9],
  ["charge", 17, 11],
  ["hem", 19, 35],
  ["tab", 25, 36],
  ["gem", 38, 40],
  ["gem", 8, 42],
  ["chip", 50, 46],
  ["glint", 17, 41],
]);
await plate("starter3", [
  ["toolbox", 8, 9],
  ["inner", 10, 24],
  ["gem", 10, 21],
  ["cutGem", 38, 18],
  ["charge", 17, 6],
  ["boxFront", 8, 30],
  ["tab", 15, 31],
  ["tab", 38, 31],
  ["chip", 4, 41],
  ["gem", 9, 44],
  ["gem", 37, 43],
  ["chip", 49, 44],
  ["dot", 27, 49],
  ["spark", 47, 6],
]);
const goldTrim = {
  I: "u",
  B: "h",
  S: "y",
  D: "a",
  m: "A",
  c: "T",
  b: "N",
  k: "K",
  w: "I",
};
await plate("starter3Plus", [
  ["toolbox", 8, 7, goldTrim],
  ["inner", 10, 22],
  ["cutGem", 11, 15],
  ["gem", 34, 14],
  ["cutGem", 37, 19],
  ["gem", 16, 20],
  ["charge", 17, 4],
  ["boxFront", 8, 28, goldTrim],
  ["tab", 15, 29],
  ["tab", 38, 29],
  ["chip", 3, 44],
  ["gem", 8, 44],
  ["splinter", 21, 50],
  ["jewel", 33, 38],
  ["glint", 38, 41],
  ["dot", 8, 21],
  ["spark", 48, 6],
]);
await plate("starter4", [
  ["pack", 9, 15],
  ["bedroll", 13, 5],
  ["charge", 17, 12],
  ["hem", 22, 36],
  ["tab", 28, 39],
  ["chip", 4, 43],
  ["gem", 11, 44],
  ["gem", 38, 43],
  ["splinter", 50, 47],
  ["glint", 44, 42],
  ["dot", 8, 10],
]);
await plate("starter5", [
  ["pennant", 2, 3, cobalt],
  ["drawbar", 38, 29],
  ["inner", 9, 24],
  ["jewel", 10, 15],
  ["cutGem", 35, 16],
  ["charge", 16, 7],
  ["gem", 7, 24],
  ["gem", 37, 24],
  [
    "cartBed",
    5,
    31,
    { m: "C", c: "E", b: "H", k: "M", S: "y", B: "h", D: "a" },
  ],
  ["tab", 23, 32],
  ["wheel", 7, 42],
  ["wheel", 32, 42],
  ["chip", 4, 51],
  ["gem", 21, 46],
  ["gem", 41, 45],
  ["chip", 52, 50],
  ["spark", 44, 7],
]);
await plate("starter6", [
  ["malletLeft", 3, 4],
  ["mallet", 33, 4],
  ["toolbox", 8, 13, goldTrim],
  ["inner", 10, 26],
  ["cutGem", 9, 19],
  ["cutGem", 35, 19],
  ["gem", 14, 23],
  ["gem", 33, 22],
  ["charge", 16, 8],
  ["boxFront", 8, 32, { ...goldTrim, m: "r", c: "R", b: "X", k: "k", w: "t" }],
  ["tab", 14, 33],
  ["lock", 23, 31],
  ["tab", 40, 33],
  ["spark", 4, 14],
  ["glint", 42, 22],
  ["chip", 4, 46],
  ["gem", 10, 45],
  ["gem", 39, 43],
  ["chip", 51, 49],
  ["splinter", 33, 52],
]);

await plate("starter7", [
  ["toolroll", 5, 8, { m: "T", c: "N", b: "K", k: "o", w: "A", e: "I" }],
  ["toolroll", 40, 8, { m: "T", c: "N", b: "K", k: "o", w: "A", e: "I" }],
  ["shield", 11, 6],
  ["charge", 18, 9],
  ["pillow", 9, 40],
  ["gem", 8, 35],
  ["cutGem", 38, 32],
  ["gem", 31, 41],
  ["chip", 4, 47],
  ["gem", 11, 46],
  ["chip", 47, 48],
  ["spark", 3, 6],
  ["glint", 38, 8],
  ["dot", 58, 37],
]);
await plate("starter8", [
  ["ribbonL", 8, 38],
  ["ribbonR", 39, 38],
  ["wing", 2, 13],
  ["wingR", 44, 13],
  ["medallion", 11, 5],
  ["charge", 17, 11],
  ["spark", 4, 5],
  ["spark", 51, 35],
  ["dot", 51, 8],
  ["jewel", 18, 36],
  ["gem", 6, 40],
  ["gem", 40, 41],
  ["chip", 13, 50],
  ["chip", 43, 52],
  ["splinter", 26, 52],
  ["glint", 25, 40],
]);
await plate("starter9", [
  ["ribbonL", 5, 32],
  ["ribbonR", 40, 32],
  ["medallion", 11, 10, cobalt],
  ["wing", 2, 17],
  ["wingR", 44, 17],
  ["crown", 19, 2],
  ["charge", 18, 16],
  ["plinth", 4, 43],
  ["gem", 7, 31],
  ["gem", 40, 31],
  ["chip", 15, 37],
  ["chip", 41, 37],
  ["cutGem", 4, 40],
  ["cutGem", 42, 40],
  ["jewel", 18, 39],
  ["gem", 11, 48],
  ["gem", 39, 48],
  ["chip", 26, 54],
  ["spark", 5, 5],
  ["spark", 49, 7],
  ["glint", 26, 43],
  ["glint", 43, 32],
]);
