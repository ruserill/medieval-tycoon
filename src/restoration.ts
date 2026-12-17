import type Phaser from "phaser";

type Ink = Phaser.GameObjects.Graphics;
type Pulse = { x: number; y: number; start: number; complete: boolean };

function cross(ink: Ink, x: number, y: number, size: number, alpha: number) {
  // A stepped silhouette, shadow and sunlit upper edge, all on the same grid.
  const arm = (size * 3) >> 1;
  ink.fillStyle(0x154931, alpha);
  ink.fillRect(x - size - 1, y - arm * 2 - 1, 2 * size + 2, arm * 4 + 3);
  ink.fillRect(x - arm * 2 - 1, y - size - 1, arm * 4 + 2, 2 * size + 3);
  ink.fillStyle(0x69ea55, alpha);
  ink.fillRect(x - size, y - arm * 2, size * 2, arm * 4);
  ink.fillRect(x - arm * 2, y - size, arm * 4, size * 2);
  ink.fillStyle(0xe4ffab, alpha);
  ink.fillRect(x - size, y - arm * 2, 2 * size, size);
  ink.fillRect(x - arm * 2, y - size, arm * 2 + size, size);
}

// The effect follows the map, outside of the cache that is replaced when
// a plot opens. A held press reuses the same graphics object and frame loop.
export class Restoration {
  private ink?: Ink;
  private pulses: Pulse[] = [];

  add(scene: Phaser.Scene, x: number, y: number, complete: boolean) {
    this.ink ??= scene.add.graphics().setDepth(2480);
    if (this.pulses.length >= 5) this.pulses.shift();
    this.pulses.push({ x, y, start: performance.now(), complete });
  }

  update(visible: boolean) {
    if (!this.ink) return;
    const now = performance.now();
    const ink = this.ink.clear();
    if (!visible) this.pulses.length = 0;
    for (let i = this.pulses.length - 1; i >= 0; i--) {
      const { x, y, start, complete } = this.pulses[i];
      const p = (now - start) / (complete ? 660 : 470);
      if (p >= 1) {
        this.pulses.splice(i, 1);
        continue;
      }
      if (p < 0.6) {
        const a = 1 - p / 0.6;
        const w = Math.round((complete ? 49 : 42) * (1 - a * a * 0.48));
        ink.fillStyle(0xabff62, a * 0.27).lineStyle(2, 0xcbff8b, a);
        ink
          .beginPath()
          .moveTo(x - w, y)
          .lineTo(x, y - w / 2)
          .lineTo(x + w, y)
          .lineTo(x, y + w / 2)
          .closePath()
          .fillPath()
          .strokePath();
      }
      for (let n = 0; n < (complete ? 5 : 3); n++) {
        const u = (p - n * 0.045) / (1 - n * 0.045);
        if (u < 0) continue;
        const side = n === 0 ? 0 : n % 2 ? -1 : 1;
        const dx = side * ((n > 2 ? 24 : 12) + u * 13);
        const dy =
          (1 - (1 - u) ** 2) * (complete ? 56 : 40) +
          (n > 2 ? -6 : n === 0 ? 12 : 1);
        cross(
          ink,
          Math.round(x + dx),
          Math.round(y - dy),
          n === 0 ? 3 : n > 2 ? 1 : 2,
          Math.min(1, (1 - u) * 3),
        );
      }
    }
    if (!this.pulses.length) {
      this.ink.destroy();
      this.ink = undefined;
    }
  }
}
