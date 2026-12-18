import { staticTexture } from "./static-texture";
import type Phaser from "phaser";
import { nearest } from "./pixel-sprites";

// Keep the opening scale and close views pixel sharp. Fade only the quiet
// parts of the map between that scale and the normal camera's lower limit.
export function distanceFade(zoom: number) {
  return Math.max(0, Math.min(1, (0.8 - zoom) / 0.25));
}

// Average each 2×2 block once, only for the terrain designs the camera sees.
// The original 100×58 canvas remains intact for the inspector and close views.
export function groundTexture(
  textures: Phaser.Textures.TextureManager,
  key: string,
  zoom: number,
) {
  if (zoom >= 0.7) return key;
  const name = "distant-" + key;
  if (!textures.exists(name)) {
    const source = textures.get(key).getSourceImage() as HTMLCanvasElement;
    staticTexture(textures, name, 50, 29, (c) => {
      c.imageSmoothingEnabled = true;
      c.drawImage(source, 0, 0, 50, 29);
    });
  }
  return name;
}

// Phaser shares a texture between all of its instances. Change its sampling
// only on a threshold crossing, including sheets that finish loading mid-zoom.
const softened = new WeakSet<Phaser.Textures.Texture>();
export function sampleMapTexture(texture: Phaser.Textures.Texture, zoom: number) {
  if (zoom < 0.78) {
    if (texture.source[0].scaleMode !== nearest) return;
    texture.setFilter(0);
    softened.add(texture);
  } else if (softened.delete(texture)) texture.setFilter(nearest);
}
