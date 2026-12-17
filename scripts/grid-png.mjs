// Lossless indexed PNG encoder for the hand-authored icon grids.
import { readFile, writeFile } from "node:fs/promises";
import { crc32, deflateSync } from "node:zlib";

function u32(number) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(number);
  return b;
}

function chunk(name, data) {
  const body = Buffer.concat([Buffer.from(name), data]);
  return Buffer.concat([u32(data.length), body, u32(crc32(body))]);
}

export async function writeIcon(folder, name, rows, palette) {
  const width = rows[0].length,
    height = rows.length;
  if (rows.some((row) => row.length !== width))
    throw new Error(`Invalid dimensions for ${name}`);
  const pixels = rows.join("");
  const swatches = [".", ...new Set(pixels.replaceAll(".", ""))];
  if (swatches.length < 2 || swatches.length > 256)
    throw new Error(`Invalid indexed palette size for ${name}`);
  const colors = swatches.map((key) => {
    const color = key === "." ? "#000000" : palette[key];
    if (!/^#[a-f0-9]{6}$/i.test(color))
      throw new Error(`Invalid paint ${key} in ${name}`);
    return Buffer.from(color.slice(1), "hex");
  });
  const scanlines = rows.map((row) =>
    Buffer.from([0, ...[...row].map((key) => swatches.indexOf(key))]),
  );
  const png = indexedPng(
    width,
    height,
    colors,
    Buffer.from([0]),
    Buffer.concat(scanlines),
  );
  const path = new URL(`${name}.png`, folder);
  if (process.argv.includes("--check")) {
    if (!(await readFile(path)).equals(png))
      throw new Error(`Outdated icon: ${name}`);
  } else {
    await writeFile(path, png);
  }
}

export function indexedPng(width, height, colors, alpha, pixels) {
  return Buffer.concat([
    Buffer.from("89504e470d0a1a0a", "hex"),
    chunk(
      "IHDR",
      Buffer.concat([u32(width), u32(height), Buffer.from([8, 3, 0, 0, 0])]),
    ),
    chunk("PLTE", Buffer.concat(colors)),
    chunk("tRNS", alpha),
    chunk("IDAT", deflateSync(pixels, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}
