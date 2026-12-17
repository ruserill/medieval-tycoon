// Bake exactly the poses drawn by the game artists. The client loads just
// the visible designs, without doing hundreds of paints/uploads per second.
import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { chromium } from "playwright";
import { createServer } from "vite";
import { indexedPng } from "./grid-png.mjs";

const check = process.argv.includes("--check");
const output = new URL("../src/poses/", import.meta.url);
if (!check) await mkdir(output, { recursive: true });
async function emit(name, data) {
  const path = new URL(name, output);
  if (!check) return writeFile(path, data);
  assert(
    (await readFile(path)).equals(Buffer.from(data)),
    `Stale file ${name}, run npm run art:motion`,
  );
}

const server = await createServer({
  server: { host: "127.0.0.1", port: 0, hmr: false },
  logLevel: "error",
});
let browser;
try {
  await server.listen();
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
    args: ["--no-sandbox", "--disable-webgl"],
  });
  const page = await browser.newPage();
  const url = server.resolvedUrls.local[0];
  await page.route(url, (route) =>
    route.fulfill({
      contentType: "text/html",
      body: '<!doctype html><meta charset="utf-8"><body></body>',
    }),
  );
  await page.goto(url);
  const catalog = {};
  let count = 0,
    total = 0;
  await page.exposeFunction(
    "publish",
    async (key, meta, src, colors, alpha, pixels) => {
      const { w, h } = meta;
      const png = src
        ? Buffer.from(src.split(",")[1], "base64")
        : indexedPng(
            w * 4,
            h * 6,
            colors.map((c) => Buffer.from(c)),
            Buffer.from(alpha),
            Buffer.from(pixels, "base64"),
          );
      await emit(key + ".png", png);
      catalog[key] = meta;
      total += png.length;
      count += 24;
    },
  );
  await page.exposeFunction("publishAtlas", async ({ index, url, count }) => {
    const img = Buffer.from(url.split(",")[1], "base64");
    await emit("../detail-map.png", img);
    await emit("../detail-map.json", JSON.stringify(index) + "\n");
    console.log(`${count} map details, ${(img.length / 1024).toFixed(1)} KiB`);
  });
  await page.evaluate(async () => {
    const [
      { makeTextures, singleManorTexture },
      { makeBiomeTextures },
      { BANNERS },
      { TOWN_WIDTH, TOWN_HEIGHT, TOWN_GROUND },
      { paintTownMotion, TOWN_MOTION_FRAMES },
      { buildingMotionKeys, paintBuildingMotion },
    ] = await Promise.all([
      import("/src/art.ts"),
      import("/src/biome-art.ts"),
      import("/src/world.ts"),
      import("/src/town-art.ts"),
      import("/src/town-motion.ts"),
      import("/src/building-motion.ts"),
    ]);
    if (TOWN_MOTION_FRAMES !== 24)
      throw Error("Set sheet columns/rows for the new cycle");
    const canvas = (w, h) => {
      const el = document.createElement("canvas");
      el.width = w;
      el.height = h;
      return el;
    };
    const textures = new Map();
    for (const atlas of ["valley", "settlements"]) {
      const img = new Image();
      img.src = "/art/" + atlas + ".png";
      await img.decode();
      textures.set(
        atlas === "valley" ? "valley-sprites" : "settlement-sprites",
        img,
      );
    }
    const { detailAtlas } = await import("/scripts/detail-atlas.mjs");
    const details = detailAtlas(textures);
    const scene = {
      textures: {
        exists: (key) => textures.has(key),
        get: (key) => ({ getSourceImage: () => textures.get(key) }),
        createCanvas(key, w, h) {
          const el = canvas(w, h);
          textures.set(key, el);
          return {
            context: details.watch(
              el.getContext("2d", { willReadFrequently: true }),
            ),
            setFilter() {},
            refresh() {},
            add() {},
          };
        },
      },
    };
    makeTextures(scene);
    // Single-cell capitals are only drawn on demand in old saves. Include
    // every miniature size when collecting the source crops for the atlas.
    for (let level = 1; level <= 9; level++)
      singleManorTexture(scene, { level, banner: "amber" });
    (await import("/src/craft-art.ts")).makeCraftTextures(scene);
    makeBiomeTextures(scene);
    await window.publishAtlas(details.pack(scene, canvas));

    async function bake(key, width, height, paint) {
      const image = canvas(width, height);
      const c = image.getContext("2d", { willReadFrequently: true });
      const frames = [];
      let left = width,
        right = 0,
        top = height,
        bottom = 0;
      for (let f = 0; f < 24; f++) {
        c.clearRect(0, 0, width, height);
        c.save();
        paint(c, f);
        c.restore();
        const frame = c.getImageData(0, 0, width, height);
        frames.push(frame);
        for (let i = 3; i < frame.data.length; i += 4) {
          if (!frame.data[i]) continue;
          const x = (i >> 2) % width,
            y = Math.floor((i >> 2) / width);
          left = Math.min(left, x);
          top = Math.min(top, y);
          right = Math.max(right, x);
          bottom = Math.max(bottom, y);
        }
      }
      // A one-pixel transparent gutter also protects fractional camera zooms.
      const x = left - 1,
        y = top - 1,
        w = right - left + 3,
        h = bottom - top + 3;
      if (x < 0 || y < 0 || x + w > width || y + h > height || w <= 3 || h <= 3)
        throw Error("Check sprite edges for " + key);
      const sheet = canvas(w * 4, h * 6),
        ctx = sheet.getContext("2d", { willReadFrequently: true });
      frames.forEach((frame, i) =>
        ctx.putImageData(
          frame,
          (i % 4) * w - x,
          Math.floor(i / 4) * h - y,
          x,
          y,
          w,
          h,
        ),
      );
      const data = ctx.getImageData(0, 0, sheet.width, sheet.height).data;
      const rgba = new Uint32Array(data.buffer);
      const palette = new Map(),
        colors = [],
        alpha = [];
      const pixels = new Uint8Array((1 + sheet.width) * sheet.height);
      let offset = 0;
      for (let i = 0; i < rgba.length; i++) {
        if (!(i % sheet.width)) offset++;
        const color = rgba[i];
        if (!palette.has(color)) {
          if (palette.size === 256) {
            await window.publish(key, { x, y, w, h }, sheet.toDataURL());
            return;
          }
          palette.set(color, palette.size);
          colors.push([data[4 * i], data[4 * i + 1], data[4 * i + 2]]);
          alpha.push(data[4 * i + 3]);
        }
        pixels[offset++] = palette.get(color);
      }
      let binary = "";
      for (let i = 0; i < pixels.length; i += 8192)
        binary += String.fromCharCode(...pixels.subarray(i, i + 8192));
      await window.publish(
        key,
        { x, y, w, h },
        null,
        colors,
        alpha,
        btoa(binary),
      );
    }
    const { fliesBanner, flagTexture } = await import("/src/heraldry.ts");
    for (const key of buildingMotionKeys) {
      for (const banner of fliesBanner(key)
        ? Object.keys(BANNERS)
        : ["amber"]) {
        const design = flagTexture(key, banner);
        const source = textures.get(design);
        if (!source || source.width !== 112 || source.height !== 119)
          throw Error(key);
        await bake(design, 112, 119, (c, f) => {
          c.drawImage(source, 0, 0);
          paintBuildingMotion(c, key, f, banner);
        });
      }
    }
    const { STONE_END } = await import("/src/stone-town.ts");
    for (const flag of ["village", ...Object.keys(BANNERS)])
      for (let rank = 1; rank <= STONE_END; rank++) {
        await bake(flag + "-" + rank, TOWN_WIDTH, TOWN_HEIGHT, (c, f) => {
          c.translate(TOWN_WIDTH / 2, TOWN_GROUND);
          paintTownMotion(
            c,
            flag !== "village",
            rank,
            BANNERS[flag]?.[1] ?? BANNERS.amber[1],
            f,
          );
        });
      }
  });
  await emit("frames.json", JSON.stringify(catalog, null, 2) + "\n");
  console.log(
    `${count} frames, ${Object.keys(catalog).length} sheets, ${(total / 1024).toFixed(1)} KiB total`,
  );
} finally {
  await browser?.close();
  await server.close();
}
