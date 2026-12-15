import Phaser from "phaser";
import {
  makeTextures,
  FOG_BLOCK,
  FOG_WIDTH,
  FOG_HEIGHT,
  TILE_HALF_WIDTH as W,
  TILE_HALF_HEIGHT as H,
} from "./art";
import {
  type State,
  type Buildable,
  area,
  FARM_RADIUS,
  productionPreview,
  isRoute,
  routeLink,
  LEVEL_NAMES,
  type Tile,
  canReveal,
  getTile,
  isConnected,
  key,
  MAP_MIN,
  MAP_MAX,
  MAP_SIZE,
  stats,
  scoutedTiles,
  exploration,
  villageNeed,
  FIRST_TASK_TAPS,
  manorArt,
} from "./game";

import { roadChoices, type RoadPlan } from "./roads";
const position = (t: Pick<Tile, "x" | "y">) => ({
  x: (t.x - t.y) * W,
  y: (t.x + t.y) * H,
});
function diamond(t: Tile) {
  const { x, y } = position(t);
  return [
    { x, y: y - H },
    { x: x + W, y },
    { x, y: y + H },
    { x: x - W, y },
  ];
}

export class ValleyScene extends Phaser.Scene {
  private world?: Phaser.GameObjects.Container;
  private highlight?: Phaser.GameObjects.Graphics;
  private preview?: Phaser.GameObjects.Graphics;
  private plan?: RoadPlan;
  private tool: "inspect" | Buildable = "inspect";
  public roadStart?: Tile;
  public hovered?: (tile?: Tile) => void;
  private meters = new Map<Tile, Phaser.GameObjects.Graphics>();
  private people: Phaser.GameObjects.Image[] = [];
  private selected?: Tile;
  private down?: { x: number; y: number; scrollX: number; scrollY: number };
  private moved = false;
  private pinching = false;
  private pinchDistance = 0;
  private ready = false;
  private lastView?: { x: number; y: number; zoom: number };
  private normalZoom = 1;
  private manualZoom = false;
  private overview = false;
  public zoomChanged?: (zoom: number, overview: boolean) => void;

  constructor(
    private state: () => State,
    private onSelect: (tile: Tile, tapped: boolean) => void,
    private initialFocus?: { x: number; y: number },
  ) {
    super("valley");
  }

  create() {
    makeTextures(this);
    this.world = this.add.container();
    this.cameras.main.setBackgroundColor("#e8eddf");
    this.normalZoom = this.scale.width < 600 ? 0.92 : 1.15;
    this.cameras.main.setZoom(this.normalZoom);
    this.zoomChanged?.(this.normalZoom, false);
    this.cameras.main.centerOn(0, -15);
    this.input.addPointer(1);
    this.input.on("pointerdown", (p: Phaser.Input.Pointer) => {
      if (this.input.pointer1.isDown && this.input.pointer2.isDown) {
        this.pinching = true;
        const a = this.input.pointer1,
          b = this.input.pointer2;
        this.pinchDistance = Phaser.Math.Distance.Between(a.x, a.y, b.x, b.y);
        this.down = undefined;
        return;
      }
      if (!p.primaryDown) return;
      this.down = {
        x: p.x,
        y: p.y,
        scrollX: this.cameras.main.scrollX,
        scrollY: this.cameras.main.scrollY,
      };
      this.moved = false;
    });
    this.input.on("gameout", () => this.hovered?.());
    this.input.on(
      "pointermove",
      (p: Phaser.Input.Pointer, objects: Phaser.GameObjects.GameObject[]) => {
        if (
          !p.isDown &&
          !this.overview &&
          this.tool === "road" &&
          this.roadStart
        )
          this.hovered?.(this.pick(p, objects));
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
        if (this.moved && !this.overview) {
          this.cameras.main.scrollX =
            this.down.scrollX - dx / this.cameras.main.zoom;
          this.cameras.main.scrollY =
            this.down.scrollY - dy / this.cameras.main.zoom;
          this.clampCamera();
        }
      },
    );
    this.input.on(
      "pointerup",
      (p: Phaser.Input.Pointer, objects: Phaser.GameObjects.GameObject[]) => {
        if (
          this.down &&
          !this.moved &&
          !this.pinching &&
          !p.wasCanceled &&
          (p.wasTouch || p.leftButtonReleased()) &&
          Math.hypot(p.x - this.down.x, p.y - this.down.y) <= 7
        ) {
          const tile = this.pick(p, objects);
          if (tile && this.overview) {
            this.setZoom(this.normalZoom);
            const p = position(tile);
            this.cameras.main.centerOn(p.x, p.y);
            this.select(tile);
          } else if (tile) this.select(tile, true);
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
    this.scale.on("resize", () => {
      this.lastView = undefined;
      if (!this.manualZoom)
        this.normalZoom = this.scale.width < 600 ? 0.92 : 1.15;
      if (this.overview) this.fitMap();
      else {
        this.cameras.main.setZoom(this.normalZoom);
        this.zoomChanged?.(this.normalZoom, false);
        const focus = position(this.selected ?? { x: 0, y: 0 });
        this.cameras.main.centerOn(focus.x, focus.y - 15);
      }
    });
    this.ready = true;
    const focus = this.initialFocus ?? { x: 0, y: 0 };
    this.focusOn(getTile(this.state(), focus.x, focus.y)!);
    this.redraw();
  }

  private pick(
    p: Phaser.Input.Pointer,
    objects: Phaser.GameObjects.GameObject[],
  ) {
    const pos = this.cameras.main.getWorldPoint(p.x, p.y);
    const x = Math.round((pos.x / W + pos.y / H) / 2),
      y = Math.round((pos.y / H - pos.x / W) / 2);
    const ground = getTile(this.state(), x, y);
    const hit = objects?.find((o) => o.getData("tile"))?.getData("tile") as
      | Tile
      | undefined;
    if (this.overview) return ground;
    // Trust the ground under a tree or a roof when laying out a route.
    if (this.tool === "road") {
      if (objects[0]?.getData("endpoint")) return hit;
      if (
        ground?.revealed &&
        this.roadStart &&
        (ground.x === this.roadStart.x || ground.y === this.roadStart.y)
      )
        return ground;
      if (
        hit?.revealed &&
        (hit.building === "manor" || hit.building === "village") &&
        (!this.roadStart ||
          hit.x === this.roadStart.x ||
          hit.y === this.roadStart.y) &&
        (!ground?.revealed || Math.abs(pos.y - position(hit).y) > H * 1.6)
      )
        return hit;
      return ground;
    }
    if (this.tool !== "inspect" && ground?.revealed) return ground;
    return hit ?? ground;
  }
  public setTool(tool: "inspect" | Buildable, start?: Tile) {
    const changesMap = tool === "road" || this.tool === "road";
    this.tool = tool;
    this.roadStart = start;
    this.showPlan();
    if (changesMap) this.redraw();
    else this.drawSelection();
  }
  public showPlan(plan?: RoadPlan) {
    this.plan = plan;
    const line = this.preview?.clear();
    if (!line || !plan || this.overview) return;
    const color = plan.error ? 0xf5916d : 0xffd36b;
    line.lineStyle(2, color).fillStyle(color, 0.28);
    for (const t of plan.path)
      line.fillPoints(diamond(t), true).strokePoints(diamond(t), true);
    if (plan.path.length > 1) {
      const a = position(plan.path[0]),
        b = position(plan.path.at(-1)!);
      line.lineStyle(5, color, 0.8).lineBetween(a.x, a.y, b.x, b.y);
    }
  }

  public select(t: Tile, tapped = false) {
    this.selected = t;
    this.drawSelection();
    this.onSelect(t, tapped);
  }
  public focusOn(t: Tile) {
    if (!this.ready) return;
    if (this.overview) this.setZoom(this.normalZoom);
    const p = position(t);
    this.cameras.main.centerOn(p.x, p.y - 15);
    this.select(t);
  }
  public center() {
    if (!this.ready) return;
    if (this.overview) this.setZoom(this.normalZoom);
    this.cameras.main.centerOn(0, -15);
  }
  public toggleOverview() {
    if (!this.ready) return;
    if (this.overview) this.center();
    else this.fitMap();
  }
  private fitMap() {
    const cam = this.cameras.main;
    this.overview = true;
    const zoom = Math.min(
      (cam.width - 24) / (MAP_SIZE * 2 * W),
      Math.max(80, cam.height - 155) / (MAP_SIZE * 2 * H),
    );
    cam.setZoom(zoom);
    cam.centerOn(0, (MAP_MAX + MAP_MIN) * H);
    this.zoomChanged?.(zoom, true);
  }
  public zoomBy(factor: number) {
    if (this.ready) this.setZoom(this.cameras.main.zoom * factor);
  }
  private setZoom(zoom: number) {
    if (!this.overview) this.manualZoom = true;
    this.normalZoom = this.overview
      ? this.normalZoom
      : Phaser.Math.Clamp(zoom, 0.55, 1.9);
    this.overview = false;
    this.cameras.main.setZoom(this.normalZoom);
    this.clampCamera();
    this.zoomChanged?.(this.normalZoom, false);
  }
  private clampCamera() {
    const cam = this.cameras.main;
    // Clamp the center in tile space so every corner is reachable without losing the map.
    const a = (cam.scrollX + cam.width / 2) / W;
    const b = (cam.scrollY + cam.height / 2) / H;
    const x = Phaser.Math.Clamp((a + b) / 2, MAP_MIN, MAP_MAX);
    const y = Phaser.Math.Clamp((b - a) / 2, MAP_MIN, MAP_MAX);
    cam.centerOn((x - y) * W, (x + y) * H);
  }
  update() {
    const cam = this.cameras.main;
    if (
      !this.lastView ||
      this.lastView.zoom !== cam.zoom ||
      Math.abs(cam.scrollX - this.lastView.x) > W * 3 ||
      Math.abs(cam.scrollY - this.lastView.y) > H * 5
    )
      this.redraw();
  }
  public redraw() {
    if (!this.ready || !this.world) return;
    this.people.forEach((person) => this.tweens.killTweensOf(person));
    this.world.removeAll(true);
    this.preview = undefined;
    this.meters.clear();
    this.people = [];
    const s = this.state();
    const { roads, fields } = stats(s);
    const scouted = scoutedTiles(s, roads);
    const cam = this.cameras.main;
    this.lastView = { x: cam.scrollX, y: cam.scrollY, zoom: cam.zoom };
    const cx = cam.scrollX + cam.width / 2;
    const cy = cam.scrollY + cam.height / 2;
    const visible = (x: number, y: number, w: number, h: number) =>
      Math.abs(x - cx) <= cam.width / (2 * cam.zoom) + w + W * 3 &&
      Math.abs(y - cy) <= cam.height / (2 * cam.zoom) + h + H * 5;
    // The closed map is a set of mist blocks with the grid baked in.
    // Only the visible clearings and their frontiers need individual objects.
    for (let x = MAP_MIN; x <= MAP_MAX; x += FOG_BLOCK) {
      for (let y = MAP_MIN; y <= MAP_MAX; y += FOG_BLOCK) {
        const px = (x - y) * W,
          py = (x + y + FOG_BLOCK - 1) * H;
        if (visible(px, py, FOG_WIDTH / 2, FOG_HEIGHT / 2))
          this.world.add(this.add.image(px, py, "mist"));
      }
    }
    const sorted = s.tiles
      .filter((t) => {
        const { x, y } = position(t);
        return (
          visible(x, y, 70, 145) &&
          (t.revealed || canReveal(s, t) || scouted.has(t))
        );
      })
      .sort((a, b) => a.x + a.y - b.x - b.y || a.x - b.x);
    for (const t of sorted) {
      if (!t.revealed) continue;
      const p = position(t);
      const tex =
        t.terrain === "water"
          ? "water"
          : `grass${Math.abs(t.x * 7 + t.y * 11) % 4}`;
      const img = this.add
        .image(p.x, p.y, tex)
        .setDisplaySize(100, 58)
        .setOrigin(0.5, 26 / 58);
      this.world.add(img);
      if (fields.has(t))
        this.world.add(
          this.add
            .image(p.x, p.y, "field")
            .setDisplaySize(100, 58)
            .setOrigin(0.5, 26 / 58),
        );
    }
    // Draw the grid after all terrain so the next row cannot cover its edges.
    const frontier =
      this.tool === "road" ? [] : sorted.filter((t) => canReveal(s, t));
    const grid = this.add.graphics();
    this.world.add(grid);
    grid.fillStyle(0xfff0c4, 0.32).lineStyle(2, 0xf3d68b, 1);
    for (const t of frontier) {
      const points = diamond(t);
      grid.fillPoints(points, true).strokePoints(points, true);
    }
    grid.lineStyle(1.5, 0x415c37, 0.85);
    for (const t of sorted) {
      if (t.revealed) grid.strokePoints(diamond(t), true);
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
          if (n?.revealed && n.building && routeLink(t, n)) {
            const np = position(n);
            paths.lineBetween(p.x, p.y, (p.x + np.x) / 2, (p.y + np.y) / 2);
          }
        }
        paths.fillStyle(0xab9d7c, 0.5);
        paths.fillEllipse(p.x + 3, p.y + 2, 3, 2);
      }
    }
    // Keep the ground outline beneath houses, trees and the barn roof.
    this.highlight = this.add.graphics();
    this.world.add(this.highlight);
    for (const t of sorted) {
      if (t.revealed && t.building === "bridge") {
        const { x, y } = position(t);
        this.world.add(
          this.add
            .image(x, y, "bridge-" + t.bridgeAxis)
            .setDisplaySize(100, 80),
        );
        continue;
      }
      if (
        (!t.revealed && !scouted.has(t)) ||
        t.terrain === "water" ||
        fields.has(t)
      )
        continue;
      const p = position(t);
      let texture =
        t.terrain !== "grass"
          ? t.terrain
          : Math.abs(t.x * 3 + t.y) % 4 === 0
            ? "meadow"
            : "";
      if (t.building)
        texture =
          t.building === "road"
            ? ""
            : t.building === "manor"
              ? manorArt(s)
              : t.building;
      if (!texture) continue;
      const isManor = t.building === "manor";
      const img = this.add
        .image(p.x, p.y + 6, texture)
        .setDisplaySize(isManor ? 130 : 112, isManor ? 143 : 119)
        .setOrigin(0.5, isManor ? 0.9 : 0.94);
      if (t.revealed && !this.overview) {
        img
          .setInteractive({
            pixelPerfect: true,
            alphaTolerance: 100,
            useHandCursor: true,
          })
          .setData("tile", t);
      }
      if (!t.revealed) img.setAlpha(0.55);
      else if (
        t.building &&
        t.building !== "manor" &&
        !isConnected(s, t, roads) &&
        !(t.building === "tower" && s.improvements.scouts)
      )
        img.setTint(0xdbdac3);
      this.world.add(img);
      if (
        !this.overview &&
        t.revealed &&
        t.building === "village" &&
        !isConnected(s, t, roads)
      ) {
        const badge = this.add
          .text(p.x, p.y - 64, "Дорога", {
            fontFamily: "Georgia",
            fontSize: "11px",
            color: "#b17e4c",
            backgroundColor: "#f9f4df",
            padding: { x: 7, y: 1 },
          })
          .setOrigin(0.5);
        this.world.add(badge);
      }
    }
    if (this.overview) {
      this.plan = undefined;
      this.drawSelection();
      return;
    }
    const route = sorted.filter((t) => isRoute(t) && roads.has(key(t.x, t.y)));
    route.slice(0, 8).forEach((t, i) => {
      const p = position(t);
      const neighbor = route.find((n) => routeLink(n, t)) ?? getTile(s, 0, 0)!;
      if (!routeLink(neighbor, t)) return;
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
    // Prices and partial progress stay above trees and roofs.
    const badges = this.add.graphics();
    this.world.add(badges);
    for (const t of frontier) {
      const { x, y } = position(t);
      const { cost, left } = exploration(s, t);
      const digits = String(cost.gold);
      const width = 24 + Math.min(4, digits.length) * 8;
      const cy = y - (t.work || left > 1 ? 3 : 0);
      badges
        .fillStyle(0x58422e, 0.65)
        .fillRoundedRect(x - width / 2, cy - 9, width, 20, 10);
      badges
        .fillStyle(0xfff6d8)
        .fillRoundedRect(x - width / 2, cy - 10, width, 19, 10);
      const coin = x - width / 2 + 10;
      badges.fillStyle(0xb37c26).fillCircle(coin, cy, 6);
      badges.fillStyle(0xf5c858).fillCircle(coin, cy - 0.8, 4.9);
      badges.fillStyle(0xffef9b).fillCircle(coin - 1, cy - 2, 2);
      const price = this.add
        .text(x, cy, digits, {
          fontFamily: "sans-serif",
          fontStyle: "bold",
          fontSize: digits.length > 4 ? "11px" : "13px",
          color: "#6f5021",
          resolution: 2,
          fixedWidth: width,
          fixedHeight: 20,
          padding: { left: 19, top: 3 },
        })
        .setOrigin(0.5)
        .setInteractive({ useHandCursor: true })
        .setData("tile", t);
      this.world.add(price);
      if (t.work || left > 1) this.addMeter(t);
    }
    for (const t of sorted) {
      if (
        !t.revealed ||
        (t.building !== "village" && t.building !== "manor") ||
        !isConnected(s, t, roads)
      )
        continue;
      const { x, y } = position(t);
      const main = t.building === "manor";
      const rank = main ? s.level : (t.rank ?? 1);
      const top = y - (main ? 103 : 70);
      const name = this.add
        .text(
          x,
          top,
          main ? LEVEL_NAMES[rank - 1] + "  ·  " + rank : "Ур. " + rank,
          {
            fontFamily: "sans-serif",
            fontStyle: "bold",
            fontSize: "11px",
            color: "#fff4ca",
            backgroundColor: "#2c473e",
            padding: { x: 6, y: 3 },
            resolution: 2,
          },
        )
        .setOrigin(0.5)
        .setInteractive({ useHandCursor: true })
        .setData("tile", t);
      this.world.add(name);
      if (!main || s.level === 1) this.addMeter(t);
    }
    if (this.roadStart) this.drawEndpoints(this.roadStart);
    this.drawSelection();
  }

  private drawEndpoints(start: Tile) {
    const choices = roadChoices(this.state(), start);
    const g = this.add.graphics();
    this.world!.add(g);
    const squares = new Set<Tile>();
    for (const plan of choices.values())
      for (const t of plan.path) squares.add(t);
    for (const t of squares) {
      const color = t.terrain === "water" ? 0x8fe6fb : 0xffe6a1;
      g.fillStyle(color, 0.25)
        .lineStyle(2, color)
        .fillPoints(diamond(t), true)
        .strokePoints(diamond(t), true);
    }
    this.preview = this.add.graphics();
    this.world!.add(this.preview);
    this.showPlan(this.plan);
    const labels = this.add.graphics();
    this.world!.add(labels);
    for (const t of [start, ...choices.keys()]) {
      const p = position(t);
      const plan = choices.get(t);
      const size = plan ? 37 : 24;
      labels
        .fillStyle(0x243f32, 0.97)
        .fillRoundedRect(p.x - size / 2, p.y - 10, size, 20, 10);
      if (plan) {
        labels.fillStyle(0xe59a25).fillCircle(p.x - 10, p.y, 5.5);
        labels.fillStyle(0xffde69).fillCircle(p.x - 10, p.y - 1, 4.4);
      }
      const label = this.add
        .text(p.x + (plan ? 6 : 0), p.y, plan ? String(plan.price) : "А", {
          fontFamily: "sans-serif",
          fontStyle: "bold",
          fontSize: "12px",
          color: "#fff8da",
          resolution: 2,
        })
        .setOrigin(0.5);
      label
        .setInteractive({ useHandCursor: true })
        .setData("endpoint", true)
        .setData("tile", t);
      this.world!.add(label);
    }
  }

  private addMeter(t: Tile) {
    const meter = this.add.graphics();
    this.meters.set(t, meter);
    this.world!.add(meter);
    this.updateMeter(t);
  }
  public updateMeter(t: Tile) {
    const meter = this.meters.get(t);
    if (!meter) return;
    const s = this.state();
    const { x, y } = position(t);
    const main = t.building === "manor";
    const top = y + (!t.revealed ? 8 : main ? -94 : -61);
    const width = !t.revealed ? 40 : main ? 88 : 48;
    const total = t.revealed
      ? main
        ? FIRST_TASK_TAPS
        : villageNeed(s, t)
      : exploration(s, t).total;
    const done = t.revealed ? (t.taps ?? 0) : (t.work ?? 0);
    const start = x - width / 2;
    meter
      .clear()
      .fillStyle(0x263e37)
      .fillRoundedRect(start - 1, top - 1, width + 2, 8, 4);
    meter.fillStyle(0x57695a).fillRoundedRect(start, top, width, 6, 3);
    const fill = width * Math.min(1, done / total);
    if (fill) {
      meter
        .fillStyle(0xffc337)
        .fillRoundedRect(start, top, fill, 6, Math.min(3, fill / 2));
      meter.fillStyle(0xffeda0).fillRect(start, top + 1, fill, 1.5);
    }
    if (!t.revealed && total <= 8) {
      meter.fillStyle(0x2d453e, 0.68);
      for (let i = 1; i < total; i++)
        meter.fillRect(start + (i * width) / total, top, 1, 6);
    }
  }

  public floating(t: Tile, text: string) {
    if (!this.ready || this.overview) return;
    const p = position(t);
    const label = this.add
      .text(p.x, p.y - 35, text, {
        fontFamily: "sans-serif",
        fontStyle: "bold",
        fontSize: "18px",
        color: "#ffeb8e",
        stroke: "#674623",
        strokeThickness: 4,
        resolution: 2,
      })
      .setOrigin(0.5)
      .setDepth(2600);
    this.tweens.add({
      targets: label,
      y: p.y - 92,
      x: p.x + 24,
      alpha: 0,
      duration: 740,
      ease: "Quad.easeOut",
      onComplete: () => label.destroy(),
    });
  }

  private drawSelection() {
    if (!this.highlight || !this.selected) return;
    const g = this.highlight.clear();
    const t = this.selected;
    const kind = t.building ?? this.tool;
    if (
      t.revealed &&
      !this.overview &&
      (kind === "farm" || kind === "lumber") &&
      this.tool !== "road"
    ) {
      const s = this.state(),
        info = stats(s);
      const { fresh, sources } = productionPreview(s, t, kind, info);
      for (const cell of area(s, t, FARM_RADIUS)) {
        if (cell === t) continue;
        const supply = fresh.includes(cell);
        const shared = sources.includes(cell) && !supply;
        const access =
          cell.building === "road" &&
          routeLink(cell, t) &&
          info.roads.has(key(cell.x, cell.y));
        const color = access
          ? 0x86eeff
          : supply
            ? kind === "farm"
              ? 0xffcf4b
              : 0x9ef081
            : shared
              ? 0xfbb06e
              : 0xf9f4de;
        g.fillStyle(color, supply || access ? 0.31 : 0.07)
          .lineStyle(supply || access ? 2.8 : 1.5, color, 0.96)
          .fillPoints(diamond(cell), true)
          .strokePoints(diamond(cell), true);
      }
    }
    g.lineStyle(5, 0x445d3a, 1).fillStyle(0xffefb5, 0.12);
    const points = diamond(this.selected);
    this.highlight.fillPoints(points, true).strokePoints(points, true);
    this.highlight.lineStyle(3, 0xfff4bd, 1).strokePoints(points, true);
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
