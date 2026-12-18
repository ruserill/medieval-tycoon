import type Phaser from "phaser";
import { STONE_WORKSHOP_LEVEL } from "../balance";
import { position } from "../drawing";
import type { State, Tile } from "../world";
import farmSheet from "./atlas/F04.png?url";
import lumberSheet from "./atlas/C01-B.png?url";
import farmCard from "./F04.png?url";
import lumberCard from "./C01-B.png?url";

// Both approved workshops use 24 full-size poses. Neither has a dyed banner.
// The card and any idle workshop use the unmodified first pose.
const art = {
  "farm-II": { url: farmSheet, card: farmCard, half: 41, top: 63, bottom: 17 },
  "lumber-II": { url: lumberSheet, card: lumberCard, half: 39, top: 66, bottom: 19 },
} as const;
type Workshop = keyof typeof art;
const width = 112, height = 119, frames = 24, frameMs = 125;

export function industryArt(s: Pick<State, "level">, t: Tile): Workshop | undefined {
  if (s.level < STONE_WORKSHOP_LEVEL || !t.revealed || t.tier !== 2 || t.ruined) return;
  if (t.building === "farm") return "farm-II";
  if (t.building === "lumber") return "lumber-II";
}

export function industryPreview(name: string) {
  if (name === "farm-II" || name === "lumber-II") return art[name].card;
}

export class IndustryPlayer {
  private readonly pending = new Set<Workshop>();
  private readonly actors: Phaser.GameObjects.Image[] = [];
  private frame = -1;

  constructor(private scene: Phaser.Scene, private refresh: () => void) {}

  private load(name: Workshop) {
    if (this.pending.has(name)) return;
    this.pending.add(name);
    const image = new Image();
    image.src = art[name].url;
    void image.decode().then(() => {
      this.pending.delete(name);
      if (!this.scene.sys.isActive() || this.scene.textures.exists(name)) return;
      if (image.naturalWidth !== 8 * width || image.naturalHeight !== 3 * height)
        throw Error("Unexpected atlas dimensions for " + name);
      const bank = this.scene.textures.addSpriteSheet(name, image, { frameWidth: width, frameHeight: height });
      if (!bank || bank.frameTotal !== frames + 1) throw Error("Invalid " + name);
      bank.setFilter(1);
      this.refresh();
    }, () => this.pending.delete(name));
  }

  clear() {
    this.actors.length = 0;
    this.frame = -1;
  }

  update(ms: number) {
    const next = Math.floor(ms / frameMs) % frames;
    if (next === this.frame) return;
    this.frame = next;
    for (const actor of this.actors) actor.setFrame(next, false, false);
  }

  draw(t: Tile, name: Workshop, layer: Phaser.GameObjects.Container, animate: boolean) {
    if (!this.scene.textures.exists(name)) {
      this.load(name);
      return;
    }
    const { x, y } = position(t);
    const actor = this.scene.add.image(x, y, name, 0)
      .setOrigin(56 / width, 98 / height)
      .setDepth(y)
      .setInteractive({ pixelPerfect: true, alphaTolerance: 100, useHandCursor: true })
      .setData("tile", t);
    layer.add(actor);
    if (animate) this.actors.push(actor);
    const { half, top, bottom } = art[name];
    return { x, half, top: y - top, bottom: y + bottom };
  }
}
