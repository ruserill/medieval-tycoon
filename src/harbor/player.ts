import type Phaser from "phaser";
import { position } from "../drawing";
import { type Banner, type State, type Tile, directions, getTile, isOpenWater, key, streetLink } from "../world";
import { chooseLanding, side } from "./banks";
import { STOCK_ART, FISH_START } from "./placement";
import { plan, type Site, type Spot } from "./plan";
import { ShoalPlayer, installBank, intervalMs, type Bank } from "./shoals";
import { quayTextures } from "./texture";

const urls = import.meta.glob<string>("./atlas/*.png", { eager: true, import: "default", query: "?url" });
const sheets = {
  stock: "swim", inshore: "inshore", "west-stock": "west-swim",
  seiner: "L06-atlas", "west-seiner": "west-L06",
} as const satisfies Record<Exclude<Bank, "quay">, string>;
const phase = (t: Tile) => 11 * t.x + 23 * t.y;

// Layout must include the neighbours just outside the viewport. Otherwise
// a vessel would jump to a different anchor just by moving the camera.
export function harborLayout(s: State) {
  const sites: Site[] = [], docks: Tile[] = [];
  for (const t of s.tiles) {
    if (!t.revealed) continue;
    if (t.building === "shipyard") docks.push(t);
    else if (!t.building && !t.find && (t.boat || t.fish))
      sites.push({ x: t.x, y: t.y, id: STOCK_ART[t.fish ?? "small"], boat: !!t.boat, phase: phase(t) });
  }
  return new Map(plan(sites, docks).map(p => [key(p.x, p.y), p]));
}

export function portLanding(s: State, t: Tile) {
  let land = 0, road = 0;
  directions.forEach(([dx, dy], i) => {
    const n = getTile(s, t.x + dx, t.y + dy);
    if (!n || isOpenWater(n)) return;
    land |= 1 << i;
    if (streetLink(t, n)) road |= 1 << i;
  });
  const name = chooseLanding(land, road);
  return name && { name, land, road: !!(road & side[name]) };
}

// Reuse the approved A2/L06 and shoal sheets. Do not fetch a boat, dock,
// flag or fish variant until it is actually on screen.
export class HarborPlayer {
  private player = new ShoalPlayer();
  private images = new Map<string, HTMLImageElement>();
  private pending = new Set<string>();
  private queued = false;
  private previews = new Map<string, string>();

  constructor(private scene: Phaser.Scene, private refresh: () => void) {}

  private source(file: string) {
    const ready = this.images.get(file);
    if (ready || this.pending.has(file)) return ready;
    const image = new Image();
    this.pending.add(file);
    image.src = urls["./atlas/" + file + ".png"];
    void image.decode().then(() => {
      this.pending.delete(file);
      this.images.set(file, image);
      if (this.queued) return;
      this.queued = true;
      requestAnimationFrame(() => {
        this.queued = false;
        if (this.scene.sys.isActive()) this.refresh();
      });
    }, () => this.pending.delete(file));
  }
  private dockImages(flag: Banner) {
    const NW = this.source(flag === "berry" ? "A2-atlas" : "A2-NW-" + flag);
    const inner = this.source("A2-inner-" + flag);
    if (NW && inner) return { NW, inner };
  }
  private available(name: keyof typeof sheets) {
    const textures = this.scene.textures;
    if (textures.exists(name)) return true;
    const src = this.source(sheets[name]);
    if (!src) return false;
    installBank(textures, name, src);
    return true;
  }
  clear() { this.player.clear(); }
  update(ms: number) { this.player.frame(Math.floor(ms / intervalMs)); }

  draw(s: State, t: Tile, spot: Spot | undefined, layer: Phaser.GameObjects.Container) {
    const { x, y } = position(t);
    let actor: Phaser.GameObjects.Image | undefined;
    if (t.building === "shipyard") {
      const images = this.dockImages(s.banner);
      const bank = portLanding(s, t);
      if (!images || !bank) return;
      const quay = quayTextures(this.scene.textures, bank.name, bank.land, bank.road, s.banner, images);
      if (quay.link)
        layer.add(this.scene.add.image(x, y, quay.link).setDepth(y + (quay.front ? 0.1 : -0.1)));
      actor = this.scene.add.image(x, y, quay.key, 0).setOrigin(0.5, 98 / 119);
      this.player.bind(actor, 0, phase(t));
    } else if (spot) {
      if (t.fish && this.available(spot.fish)) {
        const [dx, dy] = spot.fishOffset;
        const fish = this.scene.add.image(x + dx, y + dy, spot.fish, spot.first);
        this.player.bind(fish, spot.first, spot.phase);
        layer.add(fish.setDepth(-Infinity));
      }
      if (spot.boat && this.available(spot.boat)) {
        const [dx, dy] = spot.boatOffset;
        actor = this.scene.add.image(x + dx, y + dy, spot.boat, 0).setOrigin(0.5, 98 / 119);
        this.player.bind(actor, 0, spot.phase);
      }
    }
    if (actor) {
      actor.setInteractive({ pixelPerfect: true, alphaTolerance: 100, useHandCursor: true });
      layer.add(actor.setDepth(y).setData("tile", t));
    }
    return actor;
  }

  // Only export a single approved frame to the inspector, not an entire sheet.
  preview(name: string, flag: Banner) {
    if (this.previews.has(name)) return this.previews.get(name);
    let sprite: string, frame = 0;
    if (name.startsWith("shipyard-")) {
      const images = this.dockImages(flag);
      if (!images) return;
      sprite = quayTextures(this.scene.textures, "NW", side.NW, false, flag, images).key;
    } else if (name === "seiner") {
      if (!this.available(name)) return;
      sprite = name;
    } else {
      if (!this.available("stock")) return;
      sprite = "stock";
      frame = FISH_START[name.slice(6) as keyof typeof FISH_START];
    }
    const url = this.scene.textures.getBase64(sprite, frame);
    this.previews.set(name, url);
    return url;
  }
}
