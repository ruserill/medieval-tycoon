import type Phaser from "phaser";

// The atlas exporters need every source. During play the scene instead
// schedules one synchronous bake on first use, shared by map and inspector.
export type TextureRegistration = (key: string, bake: () => void) => void;
export const bakeNow: TextureRegistration = (_key, bake) => bake();

// Bake immutable sprites before registration. A CanvasTexture would upload
// the blank canvas first and retain an extra CPU copy for later editing.
export function staticTexture(
  textures: Phaser.Textures.TextureManager,
  key: string,
  width: number,
  height: number,
  paint: (c: CanvasRenderingContext2D) => void,
) {
  // The atlas exporters supply a recording canvas instead of a game.
  if (!textures.create) {
    const source = textures.createCanvas(key, width, height)!;
    paint(source.context);
    return source;
  }
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const c = canvas.getContext("2d", { willReadFrequently: true })!;
  paint(c);
  const texture = textures.create(key, canvas)!;
  texture.add("__BASE", 0, 0, 0, width, height);
  return texture;
}

// Walking and cart poses are numbered consecutively across the rows.
export function staticSheet(
  textures: Phaser.Textures.TextureManager,
  key: string,
  w: number,
  h: number,
  columns: number,
  rows: number,
  paint: (c: CanvasRenderingContext2D) => void,
) {
  const sheet = staticTexture(textures, key, w * columns, h * rows, paint);
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < columns; x++)
      sheet.add(String(y * columns + x), 0, x * w, y * h, w, h);
  return sheet;
}
