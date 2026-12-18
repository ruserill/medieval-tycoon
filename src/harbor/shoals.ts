import type Phaser from "phaser";

export const period = 40;
export const intervalMs = 100;
export type Bank = "quay" | "seiner" | "stock" | "inshore" | "west-seiner" | "west-stock";

export function installBank(
  textures: Phaser.Textures.TextureManager,
  name: Bank,
  source: HTMLImageElement,
) {
  const fish = name === "stock" || name === "inshore" || name === "west-stock";
  const frameWidth = fish ? 96 : 112;
  const frameHeight = fish ? 48 : 119;
  const count = fish ? period * 4 : period;
  if (source.naturalWidth !== frameWidth * 8 ||
      source.naturalHeight !== frameHeight * (count / 8))
    throw new Error("Unexpected size for " + name);
  if (textures.exists(name)) return;
  const sheet = textures.addSpriteSheet(name, source, { frameWidth, frameHeight });
  if (!sheet || sheet.frameTotal !== count + 1)
    throw new Error("Invalid frame bank for " + name);
  sheet.setFilter(1);
}

const wrap = (index: number) => ((index % period) + period) % period;

type Entry = { image: Phaser.GameObjects.Image; start: number; phase: number };

// Use the same tick for every visible object. Only the frame is exchanged,
// leaving pixel origins, map depth, shadows and the cell's data untouched.
export class ShoalPlayer {
  private entries: Entry[] = [];
  private last = -1;

  clear() {
    this.entries.length = 0;
    this.last = -1;
  }
  bind(image: Phaser.GameObjects.Image, start = 0, phase = 0) {
    this.entries.push({ image, start, phase: wrap(phase) });
    this.last = -1;
  }
  frame(n: number) {
    const next = wrap(n);
    if (next === this.last) return;
    this.last = next;
    for (let i = 0; i < this.entries.length; i++) {
      const { image, start, phase } = this.entries[i];
      image.setFrame(start + ((next + phase) % period), false, false);
    }
  }
  setVisible(on: boolean) {
    for (const { image } of this.entries)
      if (image.visible !== on) image.setVisible(on);
  }
  get layers() {
    return this.entries.map(({image}) => [image.texture.key, image.frame.name]);
  }
}
