import type Phaser from "phaser";
import { nearest } from "./pixel-sprites";

// Roads, clouds, coastlines and the grid only change when the player moves
// or edits the map. Composite them once at the exact screen resolution.
// Ripples, walkers, buildings, hit areas and selection stay live above it.
export class GroundLayer {
  private view?: Phaser.GameObjects.RenderTexture;
  private source?: Phaser.GameObjects.Container;
  private after = 0;
  private x = NaN;
  private y = NaN;
  private zoom = NaN;
  private width = 0;
  private height = 0;

  constructor(private scene: Phaser.Scene) {}

  invalidate() {
    this.view?.setVisible(false);
    this.source?.setVisible(true);
    this.x = NaN;
  }

  reset() {
    this.invalidate();
    this.source = undefined;
  }

  start(world: Phaser.GameObjects.Container, reveal: boolean) {
    const source = this.scene.add.container();
    world.add(source);
    this.source = source;
    this.after = performance.now() + (reveal ? 560 : 160);
    return source;
  }

  update() {
    const source = this.source;
    if (!source) return;
    const { scrollX, scrollY, width, height, zoom } = this.scene.cameras.main;
    if (width < 2 || height < 2 || width * height > 2_500_000) {
      this.invalidate();
      return;
    }
    const now = performance.now();
    if (
      this.x !== scrollX ||
      this.y !== scrollY ||
      this.zoom !== zoom ||
      width !== this.width ||
      height !== this.height
    ) {
      this.invalidate();
      this.x = scrollX;
      this.y = scrollY;
      this.zoom = zoom;
      this.width = width;
      this.height = height;
      this.after = Math.max(this.after, now + 140);
      return;
    }
    if (this.view?.visible || now < this.after) return;
    const view = (this.view ??= this.scene.add
      .renderTexture(0, 0, width, height)
      .setOrigin(0)
      .setDepth(-1));
    // Odd phone viewports need exact dimensions to avoid a half-pixel
    // shift when switching between the moving and stationary views.
    if (view.width !== width || view.height !== height)
      view.resize(width, height, false);
    view.texture.setFilter(nearest);
    // Phaser rounds the projected origin in Camera.preRender().
    const x = scrollX + width / 2 - Math.round(width / 2) / zoom;
    const y = scrollY + height / 2 - Math.round(height / 2) / zoom;
    view.camera.setScroll(scrollX, scrollY).setZoom(zoom);
    view.setPosition(x, y).setScale(1 / zoom);
    view.clear().draw(source);
    view.setVisible(true);
    source.setVisible(false);
  }
}
