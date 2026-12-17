// The workshop's hand-painted 28×28 grids use the palette of the toolbar.
// Run with Node 24, from anywhere. No browser, rasterizer or antialiasing.
import { readFile, mkdir } from "node:fs/promises";
import { writeIcon } from "./grid-png.mjs";

const source = new URL("study-icons.json", import.meta.url);
const folder = new URL("../public/icons/studies/", source);
const {
  canvas: [width, height],
  palette,
  frames,
} = JSON.parse(await readFile(source, "utf8"));
await mkdir(folder, { recursive: true });

for (const { name, rows } of frames) {
  if (rows.length !== height || rows.some((row) => row.length !== width))
    throw new Error(`Invalid dimensions for ${name}`);
  await writeIcon(folder, name, rows, palette);
}
