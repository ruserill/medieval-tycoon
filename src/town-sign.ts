import type Phaser from "phaser";
import { nearest } from "./pixel-sprites";
import type { Tile } from "./game";

export const RESERVE_WIDTH = 74;
type Spot = { x: number; y: number };
type Reserve = { available: number; max: number };

// Paint at map resolution. Only the changing amount and fill are dynamic,
// so every sign of the same size shares the wooden backing.
function plank(
  textures: Phaser.Textures.TextureManager,
  w: number,
  active: boolean,
  reminder: boolean,
) {
  const key = `town-sign-${w}-${+active}-${+reminder}`;
  if (textures.exists(key)) return key;
  const h = active ? 28 : 20;
  const art = textures.createCanvas(key, w, h)!;
  const g = art.context;
  function rect(
    x: number,
    y: number,
    width: number,
    height: number,
    color: string,
  ) {
    g.fillStyle = color;
    g.fillRect(x, y, width, height);
  }
  function step(inset: number, color: string) {
    const ww = w - 2 * inset;
    const hh = h - 2 * inset;
    rect(inset + 2, inset, ww - 4, hh, color);
    rect(inset, inset + 2, ww, hh - 4, color);
    rect(inset + 1, inset + 1, ww - 2, hh - 2, color);
  }
  step(0, "#321c1b");
  step(1, "#85401f");
  rect(3, 1, w - 6, 1, "#ffda83");
  rect(2, 2, w - 4, 1, "#cd8741");
  rect(3, h - 3, w - 6, 1, "#b06632");
  step(3, "#33201b");
  const shade = active ? "#502e22" : "#26483b";
  rect(4, 4, w - 8, h - 9, shade);
  rect(5, 4, w - 10, 1, active ? "#754228" : "#49614a");
  if (active) {
    rect(5, 18, w - 10, 7, "#261714");
    rect(6, 19, w - 12, 4, "#885333");
    rect(6, 23, w - 12, 1, "#ad703a");
  }
  // Two brass pins on the cut ends of the plank.
  for (const x of [1, w - 4]) {
    const y = active ? 10 : 9;
    rect(x, y - 1, 3, 5, "#4b2517");
    rect(x, y - 1, 3, 3, "#cf7822");
    rect(x, y - 1, 2, 2, "#ffe490");
  }
  if (reminder) {
    const x = w - 17;
    rect(x, 5, 11, 10, "#74300e");
    rect(x + 1, 4, 9, 12, "#8c3d13");
    rect(x + 1, 5, 9, 10, "#ffb630");
    rect(x + 2, 5, 7, 9, "#ffe07b");
    rect(x + 4, 6, 3, 5, "#862b14");
    rect(x + 4, 12, 3, 2, "#862b14");
  }
  art.refresh();
  art.setFilter(nearest);
  return key;
}

export function townSign(
  scene: Phaser.Scene,
  parent: Phaser.GameObjects.Container,
  tile: Tile,
  font: string,
  coinKey: string,
  caption: string,
  normal: Spot,
  active: Spot,
  reminder: boolean,
) {
  const name = scene.add
    .text(0, 0, caption, {
      fontFamily: font,
      fontStyle: "bold",
      fontSize: "11px",
      color: "#fff6d6",
      resolution: 2,
      metrics: { ascent: 14, descent: 6, fontSize: 20 },
    })
    .setOrigin(0.5);
  const marker = reminder ? 12 : 0;
  const width = Math.max(22, 2 * Math.ceil((name.width + 14) / 2)) + marker;
  const idleKey = plank(scene.textures, width, false, reminder);
  const frame = scene.add
    .image(normal.x, normal.y, idleKey)
    .setData("tile", tile)
    .setInteractive({ useHandCursor: true });
  name.setPosition(normal.x - marker / 2, normal.y);
  parent.add([frame, name]);

  // Switching between the rank and the reserve never invalidates terrain.
  const coins = scene.add
    .image(0, 0, coinKey)
    .setDisplaySize(13, 13)
    .setVisible(false);
  const bar = scene.add.graphics();
  parent.add([coins, bar]);
  const sign = {
    partial: false,
    count: -1,
    update(reserve: Reserve) {
      if (sign.count === reserve.available) return false;
      sign.count = reserve.available;
      sign.partial = reserve.available < reserve.max;
      coins.setVisible(sign.partial);
      bar.clear();
      if (!sign.partial) {
        frame.setTexture(idleKey).setPosition(normal.x, normal.y);
        frame.input!.hitArea.setSize(width, 20);
        name.setPosition(normal.x - marker / 2, normal.y).setText(caption);
        return true;
      }
      const { x, y } = active;
      const w = RESERVE_WIDTH;
      frame
        .setTexture(plank(scene.textures, w, true, reminder))
        .setPosition(x, y + 3);
      frame.input!.hitArea.setSize(w, 28);
      name.setText(`${reserve.available} / ${reserve.max}`);
      const left = x - marker / 2 - (name.width + 15) / 2;
      coins.setPosition(left + 6, y - 1);
      name.setPosition(x + (15 - marker) / 2, y - 1);
      const fill = Math.round(((w - 12) * reserve.available) / reserve.max);
      if (fill) {
        bar
          .fillStyle(0xd67413)
          .fillRect(x - w / 2 + 6, y + 8, fill, 5)
          .fillStyle(0xffbf22)
          .fillRect(x - w / 2 + 6, y + 8, fill, 4)
          .fillStyle(0xffec83)
          .fillRect(x - w / 2 + 6, y + 8, fill, 1);
      } else {
        bar.fillStyle(0x9c3d25).fillRect(x - w / 2 + 6, y + 8, w - 12, 5);
      }
      return true;
    },
  };
  return sign;
}
