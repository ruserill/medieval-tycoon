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
  // Two offset ends of an unpaved road, edged in dark earth.
  for (let i = 0; i < 5; i++) {
    rect(10 - i, 4 + i, 9, 2, "#822219");
    rect(11 - i, 4 + i, 7, 1, "#ffe4a3");
    rect(9 - i, 12 + i, 10, 2, "#822219");
    rect(10 - i, 12 + i, 8, 1, "#ffe4a3");
  }
  rect(9, 8, 2, 1, "#e7af60");
  rect(13, 12, 2, 1, "#e7af60");
  rect(20, 4, 5, 10, "#801c18");
  rect(20, 4, 5, 7, "#fff5c3");
  rect(21, 10, 3, 3, "#fff5c3");
  rect(20, 15, 5, 4, "#801c18");
  rect(21, 14, 3, 3, "#fff5c3");
  art.refresh();
  art.setFilter(nearest);
  return key;
}
