// Generate both comparison sheets and the transparent frames from the game's
// renderer. The export runs on a private Vite port, without a campaign or save.
import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { zipSync } from "fflate";
import { chromium } from "playwright";
import { createServer } from "vite";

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
  const { frames, all, samples } = await page.evaluate(async () => {
    const [
      { makeTextures },
      { forestFrame, forestTile, FOREST_CAPTIONS, FOREST_GROUND },
      { FORESTS },
    ] = await Promise.all([
      import("/src/art.ts"),
      import("/src/forest-textures.ts"),
      import("/src/levels.ts"),
      import("/node_modules/@fontsource-variable/podkova/index.css"),
      import("/node_modules/@fontsource-variable/golos-text/index.css"),
    ]);
    const title = '"Podkova Variable"';
    const body = '"Golos Text Variable"';
    await Promise.all(
      [title, body].map((face) =>
        document.fonts.load("700 24px " + face, "Лес 123"),
      ),
    );
    // makeTextures needs the source atlases and an empty canvas per frame.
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
    const source = (key) => textures.get(key);
    makeTextures({
      textures: {
        exists: (key) => textures.has(key),
        get: (key) => ({ getSourceImage: () => source(key) }),
        createCanvas(key, w, h) {
          const canvas = document.createElement("canvas");
          canvas.width = w;
          canvas.height = h;
          textures.set(key, canvas);
          return {
            context: canvas.getContext("2d"),
            setFilter() {},
            refresh() {},
          };
        },
      },
    });

    const families = { forest: "Смешанный лес", pines: "Хвойный лес" };
    const frames = {};
    function sheet(variants) {
      const page = document.createElement("canvas");
      const stride = 264,
        margin = 30,
        top = 190,
        row = 294;
      page.width = 2 * margin + 5 * stride - 12;
      page.height = top + 2 * (variants * row + 56) + 18;
      const c = page.getContext("2d");
      c.imageSmoothingEnabled = false;
      const ink = "#183f33",
        cream = "#fff6da",
        gold = "#ffda87";
      function rect(x, y, w, h, fill, r = 0) {
        c.fillStyle = fill;
        c.beginPath();
        c.roundRect(x, y, w, h, r);
        c.fill();
      }
      function text(label, x, y, font, color, align = "center") {
        c.fillStyle = color;
        c.font = font;
        c.textAlign = align;
        c.fillText(label, x, y);
      }
      rect(0, 0, page.width, page.height, "#fbf5df");
      rect(0, 0, page.width, 83, ink);
      rect(0, 82, page.width, 4, "#d69f4c");
      text("Как растёт лес", margin, 56, "800 46px " + title, cream, "left");
      text(
        "Тихая долина",
        page.width - margin,
        53,
        "700 32px " + title,
        gold,
        "right",
      );
      for (let level = 1; level <= 5; level++) {
        const x = margin + (level - 1) * stride;
        rect(x, 106, 252, 84, "#285341", 12);
        text(FORESTS[level].name, x + 126, 140, "700 26px " + title, cream);
        text(FOREST_CAPTIONS[level], x + 126, 172, "650 20px " + body, gold);
      }
      let y = top;
      for (const [kind, label] of Object.entries(families)) {
        text(label, margin + 1, y + 39, "700 29px " + title, ink, "left");
        rect(margin + 244, y + 29, page.width - 2 * margin - 244, 2, "#d7c6a0");
        y += 56;
        for (let v = 0; v < variants; v++) {
          for (let level = 1; level <= 5; level++) {
            const x = margin + (level - 1) * stride;
            const key = forestFrame(kind, level, v);
            const raw = source(key);
            const tile = forestTile(key, source);
            if (raw.width !== 112 || raw.height !== 119)
              throw Error(key + " dimensions");
            for (const image of [raw, tile]) {
              const { width: w, height: h } = image;
              const pixels = image
                .getContext("2d")
                .getImageData(0, 0, w, h).data;
              for (let i = 3; i < pixels.length; i += 4) {
                if (!pixels[i]) continue;
                const px = (i - 3) / 4;
                if (image === raw && pixels[i] < 255) {
                  const x = (px % w) + 0.5 - 56,
                    y = Math.floor(px / w) + 0.5 - FOREST_GROUND[kind];
                  if (Math.abs(x) + 2 * Math.abs(y) >= 48)
                    throw Error(
                      key + " has translucent pixels above the ground",
                    );
                }
                if (
                  px < w ||
                  px >= w * (h - 1) ||
                  px % w === 0 ||
                  px % w === w - 1
                )
                  throw Error(
                    key +
                      " touches frame edge at " +
                      (px % w) +
                      "," +
                      Math.floor(px / w) +
                      " on " +
                      w +
                      "x" +
                      h,
                  );
              }
            }
            const name =
              kind + "-level-0" + level + "-variant-0" + (v + 1) + ".png";
            frames[name] = raw.toDataURL();
            rect(
              x,
              y,
              252,
              row - 12,
              kind === "forest" ? "#e1e9c9" : "#d6e6d3",
              14,
            );
            c.drawImage(
              tile,
              x + 14,
              y + 270 - tile.height * 2,
              224,
              tile.height * 2,
            );
          }
          y += row;
        }
      }
      return page.toDataURL();
    }
    return { frames, all: sheet(3), samples: sheet(1) };
  });
  assert.equal(new Set(Object.values(frames)).size, 30);
  const png = (src) => Buffer.from(src.split(",")[1], "base64");
  const files = Object.fromEntries(
    Object.entries(frames).map(([name, src]) => [name, png(src)]),
  );
  const zip = zipSync(files, { level: 0, mtime: new Date(2026, 0, 1) });
  await Promise.all([
    writeFile("public/art/woods-1-5.zip", zip),
    writeFile("public/art/woods.png", png(all)),
    writeFile("public/art/woods-growth.png", png(samples)),
  ]);
  console.log("Exported 30 unique forest sprites and two sheets.");
} finally {
  await browser?.close();
  await server.close();
}
