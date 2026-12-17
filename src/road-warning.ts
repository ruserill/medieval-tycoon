import type Phaser from "phaser";
import { nearest } from "./pixel-sprites";
import type { LabelObstacle } from "./land-labels";

// Keep the notch over its roof, sliding sideways into a gap between
// neighbouring buildings if there is one. Never omit the warning.
export function placeRoadWarning(
  marker: LabelObstacle,
  art: readonly LabelObstacle[],
) {
  const center = marker.x;
  for (const dx of [0, -6, 6, -12, 12, -18, 18]) {
    if (
      !art.some(
        (b) =>
          Math.abs(b.x - center - dx) < b.half + marker.half + 1 &&
          marker.top < b.bottom &&
          marker.bottom > b.top,
      )
    ) {
      marker.x = center + dx;
      return;
    }
  }
}

// Pulse only the red enamel. A solid backing keeps the symbol readable
// over water, wheat and distant roofs in both Canvas and WebGL.
const paint = [
  "#ae201d",
  "#bf261d",
  "#cf2c21",
  "#da3624",
  "#ed4628",
  "#ff592f",
];
export function pulseWarnings(
  textures: Phaser.Textures.TextureManager,
  markers: Phaser.GameObjects.Image[],
  time: number,
) {
  const phase = Math.round(
    ((paint.length - 1) * (1 + Math.cos((time * Math.PI) / 900))) / 2,
  );
  const key = roadWarning(textures, phase);
  if (markers[0]?.texture.key !== key)
    for (const sign of markers) sign.setTexture(key);
}

// A broken stretch of the same pale dirt road as on the map.
// The notch points to the roof, keeping the surrounding grass tappable.
export function roadWarning(
  textures: Phaser.Textures.TextureManager,
  phase = 3,
) {
  const key = "severed-road-" + phase;
  if (textures.exists(key)) return key;
  const art = textures.createCanvas(key, 30, 27)!;
  const pen = art.context;
  const rect = (x: number, y: number, w: number, h: number, color: string) => {
    pen.fillStyle = color;
    pen.fillRect(x, y, w, h);
  };
  const border = "#421c17";
  for (let i = 0; i < 5; i++) {
    rect(9 + i, 21 + i, 12 - 2 * i, 2, border);
    rect(11 + i, 21 + i, 8 - 2 * i, 1, "#a11d1f");
  }
  rect(0, 3, 30, 16, border);
  rect(1, 1, 28, 20, border);
  rect(3, 0, 24, 22, border);
  rect(1, 3, 28, 15, "#be2d21");
  rect(3, 1, 24, 19, "#a51d20");
  rect(3, 2, 24, 16, paint[phase]);
  rect(3, 1, 24, 2, "#f78340");
  rect(4, 1, 14, 1, "#ffd479");
  rect(1, 3, 2, 6, "#f78340");
  rect(3, 16, 24, 3, "#be211e");
  // One route glyph, in the same perspective as the tool. The red
  // background already indicates trouble, with no second symbol.
  for (let row = 0; row < 13; row++) {
    const inset = Math.floor(row / 3);
    const x = 10 - inset,
      y = 4 + row;
    rect(x - 1, y + 1, 4, 2, "#801c18");
    rect(27 - x, y + 1, 4, 2, "#801c18");
    rect(x, y, 2, 1, "#fff5c3");
    rect(28 - x, y, 2, 1, "#fff5c3");
  }
  for (const y of [4, 9, 14]) {
    rect(13, y + 1, 4, 3, "#801c18");
    rect(14, y, 2, 3, "#ffe4a3");
  }
  art.refresh();
  art.setFilter(nearest);
  return key;
}
