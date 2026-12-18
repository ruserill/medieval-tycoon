import type Phaser from "phaser";
import { nearest } from "../pixel-sprites";
import { bakeNow, staticTexture, type TextureRegistration } from "../static-texture";
import { bridgeTexture, DIRT_ATLAS, ROAD_ATLAS } from "./art";
import spans from "./atlas/KM01.json";
import bridge from "./atlas/KM01.png?inline";
import limestone from "./atlas/limestone-01.png?inline";
import dirt from "./atlas/limestone-01-dirt.png?inline";

const KM01 = "bridge-km01";

export function preloadPaving(scene: Phaser.Scene) {
  scene.load.image(KM01, bridge);
  scene.load.image(ROAD_ATLAS, limestone);
  scene.load.image(DIRT_ATLAS, dirt);
}

// The one-pixel transparent border and two-pixel gutters are excluded by
// the approved frame rectangles. M04 remains registered under its own keys.
export function makePavingTextures(
  scene: Phaser.Scene,
  register: TextureRegistration = bakeNow,
) {
  const textures = scene.textures;
  const sheet = textures.get(KM01).getSourceImage() as HTMLImageElement;
  for (const axis of ["x", "y"] as const) {
    for (const part of ["whole", "deck", "rail"] as const) {
      const name = bridgeTexture({ bridgeAxis: axis, paved: true }, part);
      if (textures.exists(name)) continue;
      const suffix = part === "whole" ? "" : `-${part}` as const;
      const { x, y, width, height } = spans[`${axis}/KM01${suffix}`];
      register(name, () => {
        staticTexture(textures, name, width, height, (c) => {
          c.drawImage(sheet, x, y, width, height, 0, 0, width, height);
        }).setFilter(nearest);
      });
    }
  }
}
