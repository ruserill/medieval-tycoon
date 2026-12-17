// Used only by the art exporter. Preserve the exact per-size sampling of
// source art rather than downscaling both 1280px sheets on every phone.
import {
  detailFrames,
  paintCapital,
  paintVillage,
  pixelKit,
} from "/src/pixel-sprites.ts";
import { MAX_LEVEL } from "/src/levels.ts";

export function detailAtlas(textures) {
  const sizes = new Map();
  const keys = new Map(
    Object.entries(detailFrames).map(([id, [x, y]]) => [x + "," + y, id]),
  );
  function record(_ctx, id, _x, _y, width) {
    if (!id || !Number.isInteger(width))
      throw Error("Unknown art crop: " + id + " " + width);
    if (!sizes.has(id)) sizes.set(id, new Set());
    sizes.get(id).add(width);
  }
  // Only the exporter's temporary canvases are instrumented. Track the
  // static trees, huts and small props actually drawn by the texture makers.
  const sources = new Set(textures.values());
  function watch(ctx) {
    const paint = ctx.drawImage.bind(ctx);
    ctx.drawImage = (source, ...args) => {
      if (sources.has(source)) {
        const [x, y, , , , , width] = args;
        record(ctx, keys.get(x + 1 + "," + (y + 1)), 0, 0, width);
      }
      return paint(source, ...args);
    };
    return ctx;
  }
  function pack(scene, canvas) {
    // Include the comparison views, legacy sites and every permitted role.
    const ctx = canvas(1, 1).getContext("2d");
    for (let level = 0; level <= MAX_LEVEL; level++) {
      if (level) paintCapital(ctx, record, level, "#d89822", true);
      for (const role of [undefined, "gold", "food", "wood"])
        paintVillage(ctx, record, level, role, true);
    }
    const draw = pixelKit(scene);
    const images = [];
    for (const [id, widths] of sizes) {
      for (const w of widths) {
        const [, , width, height] = detailFrames[id];
        images.push({ id, w, h: Math.round((w * height) / width) });
      }
    }
    // Pack larger pieces first. Give each piece two transparent pixels for
    // the few older styles drawn with a fractional transform.
    images.sort((a, b) => b.h - a.h || b.w - a.w);
    const stride = 512;
    const index = {};
    let x = 2,
      y = 2,
      row = 0;
    for (const img of images) {
      if (x + img.w + 2 > stride) {
        x = 2;
        y += row + 4;
        row = 0;
      }
      (index[img.id] ??= {})[img.w] = [x, y, img.h];
      x += img.w + 4;
      row = Math.max(row, img.h);
    }
    const sheet = canvas(stride, y + row + 2);
    const output = sheet.getContext("2d", { willReadFrequently: true });
    for (const { id, w, h } of images) {
      const [u, v] = index[id][w];
      draw(output, id, u + Math.round(w / 2), v + h, w);
    }
    return { index, url: sheet.toDataURL(), count: images.length };
  }
  return { watch, pack };
}
