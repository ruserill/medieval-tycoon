import type Phaser from "phaser";
import { position } from "../drawing";
import { staticTexture } from "../static-texture";
import { getTile, type State, type Tile } from "../world";
import { HEAT_ATLASES, HEAT_FRAMES, HEAT_FRAME_MS, heatFrame, lilyPlacement } from "./placement";
import yardStill from "./charcoal-yard-u16.png?url";
import yardURL from "./atlas/charcoal-yard-u16.png?url";
import lilyURL from "./atlas/lilies.png?url";

type Art = keyof typeof HEAT_ATLASES;
const urls = { yard: yardURL, lilies: lilyURL };
const sequences = { yard: 1, lilies: 14 * 3 };
const cardCacheKey = (first: number) => "lilies-" + first;

export const isLilyArt = (name: string) => name === "lilies" || name.startsWith("lilies-");

export function lilyArt(s: State, t: Tile) {
  const view = lilyPlacement(s, t, true);
  return view && cardCacheKey(view.firstFrame);
}

// A bridge in the diamond immediately in front can hide the tips of the
// flowers behind it. Keep its deck above the water layer, below the carts.
export function bridgeOverLilies(s: State, t: Tile) {
  const rear = getTile(s, t.x - 1, t.y - 1);
  return t.building === "bridge" && !!rear?.revealed && rear.building === "lilies";
}

export function heatRect(kind: Art, frame: number) {
  const { width, height, columns } = HEAT_ATLASES[kind];
  return { x: (frame % columns) * width, y: Math.floor(frame / columns) * height, width, height };
}

// The approved lily sheet is tightly packed right up to the crop boundaries.
// Give each visible sequence a transparent gutter for the map's linear
// filtering at 55%. Keep the original frame numbers and native pivot.
function lilySheet(textures: Phaser.Textures.TextureManager, key: string, image: HTMLImageElement, first: number) {
  const { width, height } = HEAT_ATLASES.lilies;
  const x = (n: number) => (n % 8) * (width + 2) + 1;
  const y = (n: number) => Math.floor(n / 8) * (height + 2) + 1;
  const sheet = staticTexture(textures, key, (width + 2) * 8, (height + 2) * 5, (c) => {
    c.imageSmoothingEnabled = false;
    for (let i = 0; i < HEAT_FRAMES; i++) {
      const r = heatRect("lilies", first + i);
      c.drawImage(image, r.x, r.y, width, height, x(i), y(i), width, height);
    }
  });
  for (let i = 0; i < HEAT_FRAMES; i++)
    sheet.add(first + i, 0, x(i), y(i), width, height);
  return sheet;
}

type Actor = { image: Phaser.GameObjects.Image; first: number; phase: number };

export class HeatPlayer {
  private readonly images = new Map<Art, HTMLImageElement>();
  private readonly pending = new Set<Art>();
  private readonly cards = new Map<number, string>();
  private readonly actors: Actor[] = [];
  private step = -1;

  constructor(private scene: Phaser.Scene, private refresh: () => void) {}

  private source(kind: Art) {
    const ready = this.images.get(kind);
    if (ready || this.pending.has(kind)) return ready;
    const image = new Image();
    this.pending.add(kind);
    image.src = urls[kind];
    void image.decode().then(() => {
      this.pending.delete(kind);
      const { width, height, columns } = HEAT_ATLASES[kind];
      if (image.naturalWidth !== columns * width ||
          image.naturalHeight !== sequences[kind] * HEAT_FRAMES / columns * height)
        throw Error("Unexpected atlas dimensions for " + kind);
      this.images.set(kind, image);
      if (this.scene.sys.isActive()) this.refresh();
    }, () => this.pending.delete(kind));
  }

  clear() {
    this.actors.length = 0;
    this.step = -1;
  }

  update(ms: number) {
    const step = Math.floor(ms / HEAT_FRAME_MS);
    if (this.step === step) return;
    this.step = step;
    for (const { image, first, phase } of this.actors)
      image.setFrame(heatFrame(ms, first, phase), false, false);
  }

  draw(s: State, t: Tile, layer: Phaser.GameObjects.Container, animate: boolean) {
    if (!t.revealed || t.find || t.ruined) return;
    const yard = t.building === "charcoalYard";
    if (!yard && t.building !== "lilies") return;
    const site = yard ? undefined : lilyPlacement(s, t, true);
    if (!yard && !site) return;
    const kind = yard ? "yard" : "lilies";
    const first = site?.firstFrame ?? 0;
    const phase = site?.phase ?? 0;
    const key = yard ? "heat-yard" : "heat-" + cardCacheKey(first);
    const { width, height, pivot } = HEAT_ATLASES[kind];
    const textures = this.scene.textures;
    if (!textures.exists(key)) {
      const source = this.source(kind);
      if (!source) return;
      const bank = yard
        ? textures.addSpriteSheet(key, source, { frameWidth: width, frameHeight: height })
        : lilySheet(textures, key, source, first);
      if (!bank || bank.frameTotal !== HEAT_FRAMES + 1) throw Error("Invalid " + key);
      bank.setFilter(1);
    }
    const { x, y } = position(t);
    const image = this.scene.add.image(x, y, key, first)
      .setOrigin(pivot[0] / width, pivot[1] / height)
      .setDepth(yard ? y : -Infinity)
      .setData("tile", t);
    if (yard) image.setInteractive({ pixelPerfect: true, alphaTolerance: 100, useHandCursor: true });
    layer.add(image);
    // Disabled motion and idle yards retain the approved still frame.
    if (animate) this.actors.push({ image, first, phase });
    return yard
      ? { x, half: 35, top: y - 64, bottom: y + 17 }
      : { x, half: 37, top: y - 15, bottom: y + 19 };
  }

  preview(name: string) {
    if (name === "charcoalYard") return yardStill;
    if (!isLilyArt(name)) return;
    const first = name === "lilies" ? 0 : Number(name.slice("lilies-".length));
    if (!Number.isInteger(first) || first < 0 || first >= sequences.lilies * HEAT_FRAMES || first % HEAT_FRAMES) return;
    if (this.cards.has(first)) return this.cards.get(first);
    const image = this.source("lilies");
    if (!image) return;
    // The existing river pedestal expects a 96 × 80 frame anchored at (48,56).
    const card = document.createElement("canvas");
    card.width = 96;
    card.height = 80;
    const c = card.getContext("2d")!;
    const { x, y, width, height } = heatRect("lilies", first);
    const [px, py] = HEAT_ATLASES.lilies.pivot;
    c.drawImage(image, x, y, width, height, 48 - px, 56 - py, width, height);
    const url = card.toDataURL();
    this.cards.set(first, url);
    return url;
  }
}
