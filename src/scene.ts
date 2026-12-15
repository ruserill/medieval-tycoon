import Phaser from "phaser";
import { makeTextures } from "./art";
import {
  type State,
  type Tile,
  getTile,
  isConnected,
  key,
  network,
} from "./game";

const W = 48,
  H = 24;
const position = (t: Pick<Tile, "x" | "y">) => ({
  x: (t.x - t.y) * W,
  y: (t.x + t.y) * H,
});

export class ValleyScene extends Phaser.Scene {
  private world?: Phaser.GameObjects.Container;
  private highlight?: Phaser.GameObjects.Graphics;
  private people: Phaser.GameObjects.Image[] = [];
  private selected?: Tile;
  private down?: { x: number; y: number; scrollX: number; scrollY: number };
  private moved = false;
  private pinching = false;
  private pinchDistance = 0;
  private ready = false;
  public zoomChanged?: (zoom: number) => void;

  constructor(
    private state: () => State,
    private onSelect: (tile: Tile) => void,
  ) {
    super("valley");
  }

  create() {
    makeTextures(this);
    this.world = this.add.container();
    this.highlight = this.add.graphics().setDepth(2000);
    this.cameras.main.setBackgroundColor("#e8eddf");
    this.cameras.main.setZoom(this.scale.width < 600 ? 0.92 : 1.15);
    this.zoomChanged?.(this.cameras.main.zoom);
    this.cameras.main.centerOn(0, -15);
    this.input.addPointer(1);
    this.input.on("pointerdown", (p: Phaser.Input.Pointer) => {
      this.down = {
        x: p.x,
        y: p.y,
        scrollX: this.cameras.main.scrollX,
        scrollY: this.cameras.main.scrollY,
      };
      this.moved = false;
    });
    this.input.on("pointermove", (p: Phaser.Input.Pointer) => {
      const a = this.input.pointer1,
        b = this.input.pointer2;
      if (a.isDown && b.isDown) {
        const distance = Phaser.Math.Distance.Between(a.x, a.y, b.x, b.y);
        if (this.pinching && this.pinchDistance > 0)
          this.setZoom(
            (this.cameras.main.zoom * distance) / this.pinchDistance,
          );
        this.pinchDistance = distance;
        this.pinching = true;
        this.moved = true;
        return;
      }
      if (this.pinching || !p.isDown || !this.down) return;
      const dx = p.x - this.down.x,
        dy = p.y - this.down.y;
      if (Math.hypot(dx, dy) > 7) this.moved = true;
      if (this.moved) {
        this.cameras.main.scrollX =
          this.down.scrollX - dx / this.cameras.main.zoom;
        this.cameras.main.scrollY =
          this.down.scrollY - dy / this.cameras.main.zoom;
        this.clampCamera();
      }
    });
    this.input.on(
      "pointerup",
      (p: Phaser.Input.Pointer, objects: Phaser.GameObjects.GameObject[]) => {
        if (!this.moved && !this.pinching && this.down) {
          const pos = this.cameras.main.getWorldPoint(p.x, p.y);
          const x = Math.round((pos.x / W + pos.y / H) / 2);
          const y = Math.round((pos.y / H - pos.x / W) / 2);
          const hit = objects.find((o) => o.getData("tile"));
          const tile =
            (hit?.getData("tile") as Tile | undefined) ??
            getTile(this.state(), x, y);
          if (tile) this.select(tile);
        }
        this.down = undefined;
        if (!this.input.pointer1.isDown && !this.input.pointer2.isDown) {
          this.pinching = false;
          this.pinchDistance = 0;
        }
      },
    );
    this.input.on(
      "wheel",
      (_p: Phaser.Input.Pointer, _objects: unknown, _dx: number, dy: number) =>
        this.setZoom(this.cameras.main.zoom * (dy > 0 ? 0.9 : 1.1)),
    );
    this.scale.on("resize", () => this.center());
    this.ready = true;
    this.redraw();
    this.select(getTile(this.state(), 0, 0)!);
  }

  public select(t: Tile) {
    this.selected = t;
    this.drawSelection();
    this.onSelect(t);
  }
  public center() {
    if (this.ready) this.cameras.main.centerOn(0, -15);
  }
  public zoomBy(factor: number) {
    if (this.ready) this.setZoom(this.cameras.main.zoom * factor);
  }
  private setZoom(zoom: number) {
    this.cameras.main.setZoom(Phaser.Math.Clamp(zoom, 0.55, 1.9));
    this.clampCamera();
    this.zoomChanged?.(this.cameras.main.zoom);
  }
  private clampCamera() {
    const cam = this.cameras.main;
    cam.scrollX = Phaser.Math.Clamp(
      cam.scrollX,
      -650 - cam.width / 2,
      650 - cam.width / 2,
    );
    cam.scrollY = Phaser.Math.Clamp(
      cam.scrollY,
      -340 - cam.height / 2,
      340 - cam.height / 2,
    );
  }
  public redraw() {
    if (!this.ready || !this.world) return;
    this.people.forEach(person => this.tweens.killTweensOf(person));
    this.world.removeAll(true);
    this.people = [];
    const s = this.state();
    const roads = network(s);
    const sorted = [...s.tiles].sort(
      (a, b) => a.x + a.y - b.x - b.y || a.x - b.x,
    );
    const ground = this.add.graphics();
    this.world.add(ground);
    ground.fillStyle(0x899f73, 0.13);
    ground.fillEllipse(12, 55, 1150, 560);
    for (const t of sorted) {
      const p = position(t);
      const tex = !t.revealed
        ? "fog"
        : t.terrain === "water"
          ? "water"
          : `grass${Math.abs(t.x * 7 + t.y * 11) % 4}`;
      const img = this.add
        .image(p.x, p.y, tex)
        .setDisplaySize(100, 58)
        .setOrigin(0.5, 26 / 58);
      if (!t.revealed)
        img.setAlpha(
          0.48 + Math.max(0, 6 - Math.abs(t.x) - Math.abs(t.y)) * 0.065,
        );
      this.world.add(img);
    }
    const paths = this.add.graphics();
    this.world.add(paths);
    for (const t of sorted) {
      if (!t.revealed || !t.building) continue;
      const p = position(t);
      if (t.building === "road" || t.building === "manor") {
        paths.lineStyle(15, 0xd8c79c, 1);
        paths.fillStyle(0xd8c79c);
        paths.fillEllipse(p.x, p.y, 26, 13);
        for (const [dx, dy] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          const n = getTile(s, t.x + dx, t.y + dy);
          if (n?.revealed && n.building) {
            const np = position(n);
            paths.lineBetween(p.x, p.y, (p.x + np.x) / 2, (p.y + np.y) / 2);
          }
        }
        paths.fillStyle(0xab9d7c, 0.5);
        paths.fillEllipse(p.x + 3, p.y + 2, 3, 2);
      }
    }
    for (const t of sorted) {
      if (!t.revealed || t.terrain === "water") continue;
      const p = position(t);
      let texture =
        t.terrain === "forest"
          ? "forest"
          : Math.abs(t.x * 3 + t.y) % 4 === 0
            ? "meadow"
            : "";
      if (t.building)
        texture =
          t.building === "road"
            ? ""
            : t.building === "manor"
              ? `manor${s.level}`
              : t.building;
      if (!texture) continue;
      const isManor = t.building === "manor";
      const img = this.add
        .image(p.x, p.y + 6, texture)
        .setDisplaySize(isManor ? 130 : 112, isManor ? 143 : 119)
        .setOrigin(0.5, isManor ? 0.9 : 0.94);
      img
        .setInteractive({ pixelPerfect: true, alphaTolerance: 100 })
        .setData("tile", t);
      if (t.building && t.building !== "manor" && !isConnected(s, t, roads))
        img.setTint(0xdbdac3);
      this.world.add(img);
      if (t.building === "village" && !isConnected(s, t, roads)) {
        const badge = this.add
          .text(p.x, p.y - 74, "⌁", {
            fontFamily: "Georgia",
            fontSize: "24px",
            color: "#b17e4c",
            backgroundColor: "#f9f4df",
            padding: { x: 7, y: 1 },
          })
          .setOrigin(0.5);
        this.world.add(badge);
      }
      if (isManor) {
        const label = this.add
          .text(p.x, p.y - (s.level >= 3 ? 125 : 105), "ВАШЕ ПОМЕСТЬЕ", {
            fontFamily: "sans-serif",
            fontSize: "9px",
            fontStyle: "bold",
            color: "#596c50",
            backgroundColor: "#f6f5e9",
            padding: { x: 9, y: 5 },
          })
          .setOrigin(0.5);
        this.world.add(label);
      }
    }
    const route = s.tiles.filter(
      (t) => t.building === "road" && roads.has(key(t.x, t.y)),
    );
    route.slice(0, 8).forEach((t, i) => {
      const p = position(t);
      const neighbor =
        route.find((n) => Math.abs(n.x - t.x) + Math.abs(n.y - t.y) === 1) ??
        getTile(s, 0, 0)!;
      if (Math.abs(neighbor.x - t.x) + Math.abs(neighbor.y - t.y) > 1) return;
      const np = position(neighbor);
      const person = this.add
        .image(p.x, p.y, "person")
        .setDisplaySize(10, 14)
        .setOrigin(0.5, 1)
        .setDepth(1500);
      this.world!.add(person);
      this.people.push(person);
      this.tweens.add({
        targets: person,
        x: np.x,
        y: np.y,
        duration: 4500 + i * 600,
        delay: i * 400,
        yoyo: true,
        repeat: -1,
      });
    });
    this.drawSelection();
  }

  private drawSelection() {
    if (!this.highlight || !this.selected) return;
    const p = position(this.selected);
    this.highlight
      .clear()
      .lineStyle(2.5, 0xfbf0bf, 1)
      .fillStyle(0xffefb5, 0.12);
    const points = [
      { x: p.x, y: p.y - H },
      { x: p.x + W, y: p.y },
      { x: p.x, y: p.y + H },
      { x: p.x - W, y: p.y },
    ];
    this.highlight.fillPoints(points, true).strokePoints(points, true);
  }
  public burst(t: Tile) {
    if (!this.ready) return;
    const p = position(t);
    for (let i = 0; i < 10; i++) {
      const dot = this.add
        .circle(p.x, p.y - 15, 2 + (i % 2), i % 2 ? 0xead68b : 0xf9f3da)
        .setDepth(2500);
      this.tweens.add({
        targets: dot,
        x: p.x + Math.cos(i * 2.4) * 55,
        y: p.y - 35 - i * 5,
        alpha: 0,
        duration: 700,
        onComplete: () => dot.destroy(),
      });
    }
  }
}
