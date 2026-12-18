import type Phaser from "phaser";
import { nearest } from "./pixel-sprites";
import { sampleMapTexture } from "./map-detail";
import { courtyardStyle, TOWN_MOTION_FRAMES, TOWN_MOTION_MS } from "./town-art";
import type { State, Tile } from "./world";
import buildingBounds from "./poses/frames.json";
import craneBounds from "./quarry-crane/frames.json";

const bounds = { ...buildingBounds, ...craneBounds };

// The entries are hashed asset URLs. An enabled map only requests the
// designs in its visible margin. Static previews never instantiate a player.
const sheets = import.meta.glob<string>("./poses/*.png", {
  query: "?url&no-inline",
  import: "default",
  eager: true,
});
type Design = keyof typeof bounds;
type Group = {
  source: HTMLImageElement;
  texture?: Phaser.Textures.Texture;
  sprites: { image: Phaser.GameObjects.Image; phase: number }[];
  last: number;
};

// Keep a single cropped sheet per visible design, shared between phases,
// villages with different specialities and duplicate buildings. The worst
// case is limited by the viewport, not by the size of the explored map.
export class BuildingPlayer {
  private groups = new Map<Design, Group>();
  constructor(private scene: Phaser.Scene) {}

  begin() {
    for (const group of this.groups.values()) group.sprites.length = 0;
  }

  add(image: Phaser.GameObjects.Image, s: State, t: Tile, wide: boolean) {
    const town = wide ? courtyardStyle(s, t) : undefined;
    if (town && (!town.alternate || !town.withYard)) return;
    const name = town
      ? `${town.capital ? s.banner : "village"}-${town.level}`
      : image.texture.key;
    if (!Object.hasOwn(bounds, name)) return;
    const id = name as Design;
    let group = this.groups.get(id);
    if (!group) {
      const source = new Image();
      source.decoding = "async";
      source.src = sheets[`./poses/${id}.png`];
      group = { source, sprites: [], last: -1 };
      this.groups.set(id, group);
    }
    const phase = ((t.x * 13 + t.y * 7) & 1) * 11;
    group.sprites.push({ image, phase });
    group.last = -1;
  }

  end(ms: number) {
    for (const [id, group] of this.groups) {
      if (group.sprites.length) continue;
      if (group.texture) this.scene.textures.remove(group.texture.key);
      this.groups.delete(id);
    }
    this.update(ms, false);
  }

  update(ms: number, upload = true) {
    const step = Math.floor(ms / TOWN_MOTION_MS);
    for (const [id, group] of this.groups) {
      if (step === group.last) continue;
      if (!group.texture) {
        // Keep the original static drawing until the load succeeds. Spread
        // new texture uploads over separate frames after a large camera jump.
        const { source } = group;
        if (!upload || !source.complete || !source.naturalWidth) continue;
        const { x, y, w, h } = bounds[id];
        if (source.naturalWidth !== 4 * w || source.naturalHeight !== 6 * h)
          continue;
        const { width, height } = group.sprites[0].image;
        const texture = this.scene.textures.create("living-" + id, source);
        if (!texture) continue;
        for (let i = 0; i < TOWN_MOTION_FRAMES; i++) {
          texture
            .add(i, 0, (i % 4) * w, Math.floor(i / 4) * h, w, h)!
            .setTrim(width, height, x, y, w, h);
        }
        texture.setFilter(nearest);
        group.texture = texture;
        upload = false;
      }
      group.last = step;
      sampleMapTexture(group.texture, this.scene.cameras.main.zoom);
      for (const { image, phase } of group.sprites) {
        image.setFrame(
          group.texture.get((step + phase) % TOWN_MOTION_FRAMES),
          false,
          false,
        );
      }
    }
  }
}
