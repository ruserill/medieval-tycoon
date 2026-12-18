import type Phaser from "phaser";
import type { Banner } from "../world";
import { side, frontWalk, linkFrame, visibleBank, paintWalk, paintEntry, type Landing } from "./banks";

/** Only textures and drawing order. The caller supplies the chosen real bank,
 * the physical shoreline and a pair of A2 images for the current flag. */
export function quayTextures(
  textures: Phaser.Textures.TextureManager,
  name: Landing,
  landMask: number,
  road: boolean,
  flag: Banner,
  images: { NW: HTMLImageElement; inner: HTMLImageElement },
) {
  if (!(landMask & side[name])) throw Error("Landing requested away from shore");
  const variant = name === "NW" ? "NW" : "inner";
  const key = "quay-A2-" + variant + "-" + flag + "-" + (landMask & 5);
  if (!textures.exists(key)) {
    const source = images[variant];
    if (source.naturalWidth !== 896 || source.naturalHeight !== 595)
      throw Error("Expected decoded A2 image for " + flag);
    const art = visibleBank(source, landMask);
    const tex = art instanceof HTMLImageElement
      ? textures.addSpriteSheet(key, art, { frameWidth: 112, frameHeight: 119 })
      : textures.addCanvas(key, art);
    if (!tex) throw Error("Cannot register " + key);
    if (art instanceof HTMLCanvasElement)
      for (let i = 0; i < 40; i++)
        tex.add(i, 0, (i % 8) * 112, Math.floor(i / 8) * 119, 112, 119);
    if (tex.frameTotal !== 41) throw Error("Wrong frame count for " + key);
    tex.setFilter(1);
  }
  const link = name !== "NW" || road
    ? "walk-A2-" + name + (road ? "-road" : "") : undefined;
  if (link && !textures.exists(link)) {
    const [w, h, x, y] = linkFrame;
    const texture = textures.createCanvas(link, w, h)!;
    const c = texture.context;
    c.save();
    c.translate(x, y);
    if (road) paintEntry(c, name);
    paintWalk(c, name);
    c.restore();
    texture.setFilter(1);
    texture.refresh();
  }
  return { key, link, front: frontWalk(name) };
}
