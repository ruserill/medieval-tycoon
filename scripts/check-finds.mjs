// Render the original game painters at their own world anchor, without
// recropping them into a common slot. Run with node scripts/check-finds.mjs.
import { chromium } from "playwright";
import { createServer } from "vite";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const out = process.env.OUT ?? "test-results/finds";
await mkdir(out, { recursive: true });
const server = process.env.ART_URL
  ? undefined
  : await createServer({ server: { host: "127.0.0.1", port: 0, hmr: false } });
await server?.listen();
const url = process.env.ART_URL ?? server.resolvedUrls.local[0];
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
});
try {
  const p = await browser.newPage();
  await p.goto(new URL("?gallery=stone&level=12", url).href);
  const data = await p.evaluate(async () => {
    const { countryTextures } = await import("/src/countryside-art.ts");
    const { paintLandTextures } = await import("/src/pixel-terrain.ts");
    const art = new Map();
    function canvas(w, h) {
      const el = document.createElement("canvas");
      el.width = w;
      el.height = h;
      const c = el.getContext("2d");
      c.imageSmoothingEnabled = false;
      return c;
    }
    function texture(name, w, h, draw) {
      const pen = canvas(w, h);
      draw(pen);
      art.set(name, { image: pen.canvas, cx: w / 2, cy: h === 119 ? 98 : 26 });
    }
    countryTextures(texture);
    paintLandTextures(texture);
    const placements = [
      [48, 112, "house"],
      [144, 112, "ruin-small"],
      [240, 112, "ruin-medium"],
      [336, 112, "ruin-large"],
      [432, 112, "ruined-chapel"],
      [624, 112, "well"],
      [96, 232, "rubble-1"],
      [192, 232, "rubble-2"],
      [288, 232, "rubble-3"],
      [384, 232, "rubble-4"],
      [576, 232, "wreck-ship"],
      [48, 352, "monument"],
      [144, 352, "wreck-cart"],
      [240, 352, "wreck-caravan"],
      [336, 352, "abandoned"],
      [432, 352, "windmill"],
      [624, 352, "mine"],
      [96, 472, "safe"],
      [192, 472, "chest"],
      [288, 472, "chest-rare"],
      [384, 472, "chest-royal"],
      [480, 472, "wreck-boat"],
      [48, 592, "well"],
      [144, 592, "chest-open"],
      [240, 592, "chapel"],
      [336, 592, "house"],
      [432, 592, "well"],
      [624, 592, "house"],
    ];
    const listing = [
      ...new Set(placements.map((a) => a[2]).concat(["vein"])),
    ];
    await Promise.all(
      listing
        .filter((k) => !art.has(k))
        .map(async (key) => {
          const image = new Image();
          image.src = "/art/finds/" + key + ".png";
          await image.decode();
          if (image.width !== 96 || image.height !== 80)
            throw Error(key + " anchor changed");
          art.set(key, { image, cx: 48, cy: 56 });
        }),
    );
    const bounds = {};
    for (const key of listing) {
      const { image, cx, cy } = art.get(key);
      const { width: w, height: h } = image;
      const pen = canvas(w, h);
      pen.drawImage(image, 0, 0);
      const px = pen.getImageData(0, 0, w, h).data;
      let top = h,
        left = w,
        bottom = 0,
        right = 0;
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          if (!px[4 * (y * w + x) + 3]) continue;
          top = Math.min(y, top);
          bottom = Math.max(y, bottom);
          left = Math.min(x, left);
          right = Math.max(x, right);
        }
      if (!top || !left || right >= w - 1 || bottom >= h - 1 || bottom <= top)
        throw Error(
          key + " touches an image edge, " + [top, left, bottom, right, w, h],
        );
      bounds[key] = {
        top: top - cy,
        bottom: bottom - cy,
        left: left - cx,
        right: right - cx,
      };
    }
    const paper = canvas(672, 636);
    function board(c, water) {
      for (let j = -6; j <= 25; j++)
        for (let i = -1; i <= 8; i++) {
          const x = 48 + 96 * i + 48 * (Math.abs(j) % 2),
            y = 112 + 24 * j;
          const tile =
            water && x === [528, 576, 528, 480][(j + 8) % 4]
              ? "water"
              : "grass" + ((i * 3 + j + 32) % 4);
          c.drawImage(art.get(tile).image, x - 50, y - 26);
        }
    }
    function place(c, x, y, k) {
      const a = art.get(k),
        b = bounds[k];
      if (
        x + b.left < 3 ||
        x + b.right >= c.canvas.width - 3 ||
        y + b.top < 3 ||
        y + b.bottom >= c.canvas.height - 3
      )
        throw Error("Object clipped: " + k);
      c.drawImage(a.image, x - a.cx, y - a.cy);
    }
    board(paper, true);
    for (const [x, y, k] of placements) place(paper, x, y, k);
    const mines = canvas(288, 96);
    mines.translate(0, -48);
    board(mines, false);
    mines.resetTransform();
    ["vein", "abandoned", "mine"].forEach((id, i) =>
      place(mines, 48 + i * 96, 64, id),
    );
    function scale(pen, z) {
      const d = canvas(pen.canvas.width * z, pen.canvas.height * z);
      d.drawImage(pen.canvas, 0, 0, d.canvas.width, d.canvas.height);
      return d.canvas.toDataURL();
    }
    return {
      bounds,
      frames: {
        "finds-field": scale(paper, 1),
        "finds-field-2x": scale(paper, 2),
        "mine-states": scale(mines, 3),
      },
    };
  });
  for (const [name, base64] of Object.entries(data.frames))
    await writeFile(
      resolve(out, name + ".png"),
      Buffer.from(base64.split(",")[1], "base64"),
    );
  console.log(data.bounds);
} finally {
  await browser.close();
  await server?.close();
}
