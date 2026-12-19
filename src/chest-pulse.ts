import type Phaser from "phaser";
import type { Tile } from "./world.ts";
import { isChest } from "./find-data.ts";
import { richChestSite } from "./find-zones.ts";

// P02. Frames zero and fifteen are transparent. Use wall time instead of
// the capped traffic clock, so a slow phone still gets a five-second cadence.
export const CHEST_PERIOD = 5_000;
const FRAME_MS = 90;
const FRAMES = 16;
export const CHEST_PULSE = "chest-pulse-p02";
export const pulseFrame = (elapsed: number) => {
  const phase = Math.max(0, elapsed) % CHEST_PERIOD;
  return phase < FRAME_MS * FRAMES ? Math.floor(phase / FRAME_MS) : -1;
};

type Marker = { tile: Tile; sprite: Phaser.GameObjects.Image; start: number };

// Ordinary and rare rewards can be hidden deeper than the surveyed edge.
// The fixed treasure groups must never give away their positions in fog.
export function chestPulseAllowed(tile: Tile, seen: boolean) {
  return isChest(tile.find) &&
    (seen || (tile.find !== "chest-rich" && !richChestSite(tile)));
}

export class ChestPulses {
  private starts = new WeakMap<Tile, number>();
  private markers: Marker[] = [];

  constructor(private readonly inView: (sprite: Marker["sprite"]) => boolean = () => true) {}

  // The scene destroys the old sprites on every redraw. Keep the start
  // times on their tiles across partial exploration, zoom and panning.
  reset() {
    this.markers.length = 0;
  }
  add(tile: Tile, sprite: Marker["sprite"], now: number) {
    const start = this.starts.get(tile) ?? now;
    this.starts.set(tile, start);
    this.markers.push({ tile, sprite, start });
    sprite.setVisible(false);
  }
  update(now: number) {
    for (const { tile, sprite, start } of this.markers) {
      const frame = isChest(tile.find) && this.inView(sprite) ? pulseFrame(now - start) : -1;
      if (frame >= 0 && Number(sprite.frame.name) !== frame)
        sprite.setFrame(frame);
      if (sprite.visible !== (frame >= 0)) sprite.setVisible(frame >= 0);
    }
  }

  // Power saving may stop the scene completely. Wake once per wave, not
  // once per idle frame, and repaint once more to clear its last pixels.
  idleDelay(now: number) {
    let delay = Infinity;
    for (const { tile, sprite, start } of this.markers) {
      if (sprite.visible) return 0;
      if (!isChest(tile.find) || !this.inView(sprite)) continue;
      const elapsed = Math.max(0, now - start);
      if (pulseFrame(elapsed) >= 0) return 0;
      delay = Math.min(delay, CHEST_PERIOD - (elapsed % CHEST_PERIOD));
    }
    return delay;
  }
}
