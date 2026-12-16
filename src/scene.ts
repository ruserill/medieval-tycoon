import Phaser from "phaser";
import {
  makeTextures,
  placeObject,
  FOG_BLOCK,
  FOG_WIDTH,
  FOG_HEIGHT,
  TILE_HALF_WIDTH as W,
  TILE_HALF_HEIGHT as H,
} from "./art";
import { RUIN_CENTER, RUIN_HEIGHT, ruinTexture, hasRuinDetail } from "./ruins";
import {
  type State,
  type Buildable,
  area,
  FARM_RADIUS,
  productionPreview,
  isSettlement,
  townCentre,
  townCells,
  townMidpoint,
  isTownCentre,
  isRoute,
  roadAccess,
  routeLink,
  LEVEL_NAMES,
  type Tile,
  canReveal,
  getTile,
  isConnected,
  MAP_MIN,
  MAP_MAX,
  MAP_SIZE,
  stats,
  visibleRuins,
  ruinRadius,
  towerPreview,
  towerDiscovery,
  regionAt,
  fertile,
  lostSite,
  towerRadius,
  type RuinSight,
  exploration,
  villageNeed,
  FIRST_TASK_TAPS,
  HOLD_DELAY,
  revealError,
  manorArt,
} from "./game";

import { celebrate } from "./festival";
import { TOWN_WIDTH, TOWN_HEIGHT, TOWN_GROUND, townTexture } from "./town-art";
import { roadChoices, repairPlan, type RoadPlan } from "./roads";
import { journeys, travelAt, type Journey } from "./traffic";
import { deliveries, deliveryAt, type Delivery } from "./delivery";
import {
  cartFrame,
  makeCartSheet,
  CART_SHEET,
  CART_WIDTH,
  CART_HEIGHT,
  CART_GROUND,
} from "./cart-art";
const position = (t: Pick<Tile, "x" | "y">) => ({
  x: (t.x - t.y) * W,
  y: (t.x + t.y) * H,
});
function diamond(t: Pick<Tile, "x" | "y">, scale = 1) {
  const { x, y } = position(t);
  return [
    { x, y: y - H * scale },
    { x: x + W * scale, y },
    { x, y: y + H * scale },
    { x: x - W * scale, y },
  ];
}

function footprint(s: State, t: Tile) {
  return t.revealed && isSettlement(t) && townCells(s, t).length === 4
    ? diamond(townMidpoint(s, t), 2)
    : diamond(t);
}

export class ValleyScene extends Phaser.Scene {
  private world?: Phaser.GameObjects.Container;
  private ruins = new Map<Tile, RuinSight>();
  private highlight?: Phaser.GameObjects.Graphics;
  private preview?: Phaser.GameObjects.Graphics;
  private plan?: RoadPlan;
  private tool: "inspect" | Buildable = "inspect";
  public roadStart?: Tile;
  public hovered?: (tile?: Tile) => void;
  public gestureStarted?: () => void;
  private meters = new Map<
    Tile,
    {
      meter: Phaser.GameObjects.Graphics;
      width: number;
      price?: Phaser.GameObjects.Text;
    }
  >();
  private people: { sprite: Phaser.GameObjects.Image; trip: Journey }[] = [];
  private carts: { sprite: Phaser.GameObjects.Image; trip: Delivery }[] = [];
  private objects?: Phaser.GameObjects.Container;
  private walkTime = 0;
  private sails: Phaser.GameObjects.Image[] = [];
  private reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  private selected?: Tile;
  private down?: {
    x: number;
    y: number;
    scrollX: number;
    scrollY: number;
    repeated?: boolean;
  };
  private repeatTimer?: number;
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
    private initialView?: {
      selected: Pick<Tile, "x" | "y">;
      center: Pick<Tile, "x" | "y">;
      zoom?: number;
    },
  ) {
    super("valley");
  }

  create() {
    makeTextures(this);
    this.world = this.add.container();
    this.cameras.main.setBackgroundColor("#e8eddf");
    this.normalZoom =
      this.initialView?.zoom ?? (this.scale.width < 600 ? 0.92 : 1.15);
    this.cameras.main.setZoom(this.normalZoom);
    this.zoomChanged?.(this.normalZoom, false);
    const center = position(this.initialView?.center ?? { x: 0, y: 0 });
    this.cameras.main.centerOn(center.x, center.y - 15);
    this.input.addPointer(1);
    this.input.on(
      "pointerdown",
      (p: Phaser.Input.Pointer, objects: Phaser.GameObjects.GameObject[]) => {
        this.stopHold();
        if (this.input.pointer1.isDown && this.input.pointer2.isDown) {
          this.gestureStarted?.();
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
        const down = this.down;
        if (this.overview || objects[0]?.getData("discovery")) return;
        const tile = this.pick(p, objects);
        if (tile)
          this.startHold(tile, () => {
            down.repeated = true;
          });
      },
    );
    this.input.on("gameout", () => {
      this.stopHold();
      this.hovered?.();
    });
    this.input.on("pointerupoutside", () => this.stopHold());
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
        if (!this.moved && Math.hypot(dx, dy) > 7) {
          this.stopHold();
          this.gestureStarted?.();
          this.moved = true;
        }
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
        this.stopHold();
        if (
          this.down &&
          !this.down.repeated &&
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
          } else if (tile) this.select(tile, !objects[0]?.getData("discovery"));
          else this.gestureStarted?.();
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
        this.normalZoom =
          this.initialView?.zoom ?? (this.scale.width < 600 ? 0.92 : 1.15);
      if (this.overview) this.fitMap();
      else {
        this.cameras.main.setZoom(this.normalZoom);
        this.zoomChanged?.(this.normalZoom, false);
        const focus = position(
          this.initialView?.center ?? this.selected ?? { x: 0, y: 0 },
        );
        this.cameras.main.centerOn(focus.x, focus.y - 15);
      }
    });
    this.ready = true;
    this.redraw();
    const focus = this.initialView?.selected ?? { x: 0, y: 0 };
    this.select(getTile(this.state(), focus.x, focus.y)!);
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
    if (objects[0]?.getData("discovery") || objects[0]?.getData("price"))
      return hit;
    // Keep individual ground cells selectable, including every town entrance.
    if (
      ground &&
      !objects[0]?.getData("endpoint") &&
      (isSettlement(ground) || (hit && isSettlement(hit)))
    ) {
      const centre = position(ground);
      if (
        Math.abs(pos.x - centre.x) / W + Math.abs(pos.y - centre.y) / H <
        0.76
      )
        return ground;
    }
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
    // A neighbouring tree can overhang a detached road's only visible patch.
    // The middle of the diamond always selects the actual road or bridge.
    if (ground?.revealed && isRoute(ground)) {
      const center = position(ground);
      if (
        Math.abs(pos.x - center.x) / W + Math.abs(pos.y - center.y) / H <
        0.72
      )
        return ground;
    }
    return hit ?? ground;
  }
  // A hold repeats only its original action. In particular, revealing a
  // village must never turn the same press into a settlement tap.
  public startHold(tile: Tile, onRepeat: () => void) {
    this.stopHold();
    if (this.overview || this.tool !== "inspect") return;
    const s = this.state();
    const land = !tile.revealed;
    if (
      land ? !canReveal(s, tile) : !isSettlement(tile) || !isConnected(s, tile)
    )
      return;
    const repeat = () => {
      this.repeatTimer = undefined;
      if (
        this.state() !== s ||
        document.hidden ||
        this.tool !== "inspect" ||
        this.overview ||
        (land && tile.revealed)
      )
        return;
      onRepeat();
      this.select(tile, true);
      if (land && (tile.revealed || revealError(s, tile))) return;
      this.repeatTimer = window.setTimeout(
        repeat,
        HOLD_DELAY / (s.powerTrial?.rapid ? 4 : 1),
      );
    };
    this.repeatTimer = window.setTimeout(repeat, HOLD_DELAY);
  }

  public stopHold() {
    window.clearTimeout(this.repeatTimer);
    this.repeatTimer = undefined;
  }

  public setTool(tool: "inspect" | Buildable, start?: Tile) {
    this.stopHold();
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
      line
        .lineStyle(5, color, 0.8)
        .strokePoints(plan.path.map(position), false);
    }
  }

  public select(t: Tile, tapped = false) {
    // Phaser may resize once after boot. Keep a demo's framing until the
    // player actually selects a plot, then follow their selection as usual.
    if (this.selected) this.initialView = undefined;
    this.selected = t;
    this.drawSelection();
    this.onSelect(t, tapped);
  }
  public focusOn(t: Tile) {
    this.stopHold();
    if (!this.ready) return;
    if (this.overview) this.setZoom(this.normalZoom);
    const p = position(t);
    this.cameras.main.centerOn(p.x, p.y - 15);
    this.select(t);
  }
  public center() {
    this.stopHold();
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
    this.gestureStarted?.();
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
    this.gestureStarted?.();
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
  update(_time: number, delta: number) {
    if (!this.reducedMotion.matches) {
      this.walkTime += delta;
      for (const wheel of this.sails) wheel.rotation = this.walkTime * 0.00045;
    }
    const cam = this.cameras.main;
    if (
      !this.lastView ||
      this.lastView.zoom !== cam.zoom ||
      Math.abs(cam.scrollX - this.lastView.x) > W * 3 ||
      Math.abs(cam.scrollY - this.lastView.y) > H * 5
    )
      this.redraw();
    else if (!this.reducedMotion.matches) this.movePeople();
  }
  private movePeople() {
    let sort = false;
    for (const { sprite, trip } of this.people) {
      const step = travelAt(trip, this.walkTime);
      const p = position(step);
      // Separate the two lanes and keep feet on top of the planks.
      sprite
        .setPosition(p.x, p.y + (step.towardRight ? 1.4 : -1.4) - step.deck * 2)
        .setFlipX(!step.towardRight)
        .setAlpha(step.alpha);
      const name = `person-${trip.outfit}-${step.frame}`;
      if (sprite.texture.key !== name) sprite.setTexture(name);
      const row = Math.floor(p.y / H) * H + 1;
      if (sprite.depth !== row) {
        sprite.setDepth(row);
        sort = true;
      }
    }
    for (const { sprite, trip } of this.carts) {
      const step = deliveryAt(trip, this.walkTime);
      const p = position(step);
      const frame = cartFrame(trip.cargo, step.loaded, step.view, step.frame);
      if (sprite.frame.name !== frame) sprite.setFrame(frame);
      sprite
        .setPosition(p.x, p.y + (step.flip ? -2 : 2) - step.deck * 2)
        .setFlipX(step.flip)
        .setAlpha(step.alpha);
      const row = Math.floor(p.y / H) * H + 2;
      if (sprite.depth !== row) {
        sprite.setDepth(row);
        sort = true;
      }
    }
    if (sort) this.objects?.sort("depth");
  }
  public sightAt(t: Tile) {
    return this.ruins.get(t);
  }
  private drawRuin(t: Tile, suffix = "") {
    const p = position(t);
    const sprite = this.add
      .image(p.x, p.y, ruinTexture(t) + suffix)
      .setDisplaySize(100, RUIN_HEIGHT)
      .setOrigin(0.5, RUIN_CENTER / RUIN_HEIGHT);
    if (suffix === "-detail") this.objects!.add(sprite.setDepth(p.y));
    else this.world!.add(sprite);
    return sprite;
  }
  public redraw(restored?: Tile) {
    if (!this.ready || !this.world) return;
    this.world.removeAll(true);
    this.preview = undefined;
    this.meters.clear();
    this.people = [];
    this.carts = [];
    this.sails = [];
    const s = this.state();
    const { roads, fields } = stats(s);
    const previous = this.ruins;
    this.ruins = visibleRuins(s, roads);
    const animate = restored && !this.overview && !this.reducedMotion.matches;
    const cam = this.cameras.main;
    this.lastView = { x: cam.scrollX, y: cam.scrollY, zoom: cam.zoom };
    const cx = cam.scrollX + cam.width / 2;
    const cy = cam.scrollY + cam.height / 2;
    const visible = (x: number, y: number, w: number, h: number) =>
      Math.abs(x - cx) <= cam.width / (2 * cam.zoom) + w + W * 3 &&
      Math.abs(y - cy) <= cam.height / (2 * cam.zoom) + h + H * 5;
    // The closed map is a set of mist blocks with the grid baked in.
    // Only restored land and ruins in the camera's view need individual objects.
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
        return visible(x, y, 70, 145) && (t.revealed || this.ruins.has(t));
      })
      .sort((a, b) => a.x + a.y - b.x - b.y || a.x - b.x);
    const radius = ruinRadius(s);
    const previewRuin = (t: Tile, suffix: string) => {
      const depth = this.ruins.get(t)!;
      // Let the continuous bank of mist show through towards the outer edge.
      const opacity =
        depth === "tower" || depth === 1
          ? 1
          : 1 - 0.36 * ((depth - 1) / (radius - 1)) ** 2;
      const sprite = this.drawRuin(t, suffix).setAlpha(opacity);
      if (animate && !previous.has(t)) {
        sprite.setAlpha(0);
        this.tweens.add({
          targets: sprite,
          alpha: opacity,
          duration: 350,
          ease: "Sine.easeOut",
        });
      }
      return sprite;
    };
    for (const t of sorted) {
      if (!t.revealed) {
        previewRuin(t, hasRuinDetail(t) ? "-base" : "");
        continue;
      }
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
      if (t.terrain !== "water") {
        const region = regionAt(t);
        const rich = fertile(s, t) && !t.building;
        if (rich || region !== "valley")
          this.world.add(
            this.add
              .image(p.x, p.y, rich ? "rich" : "region-" + region)
              .setDisplaySize(100, 58)
              .setOrigin(0.5, 26 / 58),
          );
      }
      if (animate && townCentre(s, t) === townCentre(s, restored!)) {
        const old = this.drawRuin(t, t.partOf !== undefined ? "-base" : "");
        this.tweens.add({
          targets: old,
          alpha: 0,
          duration: 300,
          ease: "Sine.easeOut",
          onComplete: () => old.destroy(),
        });
      }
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
      if (t.revealed && t.partOf === undefined)
        grid.strokePoints(footprint(s, t), true);
    }
    const paths = this.add.graphics();
    this.world.add(paths);
    for (const t of sorted) {
      if (!t.revealed || !t.building) continue;
      const p = position(t);
      if (t.building === "bridge") {
        this.world.add(
          this.add
            .image(p.x, p.y, "bridge-" + t.bridgeAxis + "-deck")
            .setDisplaySize(100, 80),
        );
      }
      if (t.building === "road" || isSettlement(t)) {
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
        if (t.building === "road" && !isConnected(s, t, roads)) {
          paths.lineStyle(2, 0xa15034, 0.95).strokeEllipse(p.x, p.y, 25, 12);
        }
      }
    }
    for (const t of fields)
      if (fertile(s, t)) {
        const p = position(t);
        if (visible(p.x, p.y, 60, 45))
          paths
            .lineStyle(2.5, 0xffd75a, 0.95)
            .strokePoints(diamond(t, 0.91), true);
      }
    // Keep the ground outline beneath houses, trees and the barn roof.
    this.highlight = this.add.graphics();
    this.world.add(this.highlight);
    const objects = (this.objects = this.add.container());
    this.world.add(objects);
    for (const t of sorted) {
      if (!t.revealed) {
        // A village is a single discovery. Show a fragment until all
        // four quarters are in sight, then draw the entire ruined yard.
        const site = lostSite(t);
        if (site) {
          const p = position(t);
          const texture = "ruined-" + site;
          const sprite = placeObject(
            this.add.image(p.x, p.y, texture),
            texture,
          );
          sprite.setTint(0xb7afbe).setDepth(p.y);
          objects.add(sprite);
        } else if (hasRuinDetail(t)) {
          let sprite: Phaser.GameObjects.Image;
          if (t.building === "village") {
            const cells = townCells(s, t);
            const known = cells.filter((n) => this.ruins.has(n));
            if (known[0] !== t) continue;
            if (known.length === 4) {
              const p = position(townMidpoint(s, t));
              sprite = this.add
                .image(p.x, p.y, townTexture(this, s, t))
                .setDisplaySize(TOWN_WIDTH, TOWN_HEIGHT)
                .setOrigin(0.5, TOWN_GROUND / TOWN_HEIGHT);
              objects.add(sprite.setDepth(p.y + H));
            } else sprite = previewRuin(t, "-detail");
          } else sprite = previewRuin(t, "-detail");
          if (!this.overview && t.building === "village")
            sprite
              .setInteractive({
                pixelPerfect: true,
                alphaTolerance: 100,
                useHandCursor: true,
              })
              .setData("tile", t);
        }
        continue;
      }
      if (t.building === "bridge") {
        const { x, y } = position(t);
        objects.add(
          this.add
            .image(x, y, "bridge-" + t.bridgeAxis + "-rail")
            .setDepth(y + H - 1)
            .setDisplaySize(100, 80),
        );
        continue;
      }
      if (t.terrain === "water" || fields.has(t) || t.partOf !== undefined)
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
      if (t.terrain === "forest" && !t.building && regionAt(t) === "pines")
        texture = "pines";
      if (t.ruined) texture = "ruined-" + t.building;
      const mill =
        t.building === "windmill" &&
        !t.ruined &&
        isConnected(s, t, roads) &&
        !this.overview;
      if (mill) texture = "mill-base";
      const wide = isTownCentre(t) && townCells(s, t).length === 4;
      const at = wide ? position(townMidpoint(s, t)) : p;
      const img = wide
        ? this.add
            .image(at.x, at.y, townTexture(this, s, t))
            .setDisplaySize(TOWN_WIDTH, TOWN_HEIGHT)
            .setOrigin(0.5, TOWN_GROUND / TOWN_HEIGHT)
        : placeObject(this.add.image(p.x, p.y, texture), texture);
      if (!this.overview) {
        img
          .setInteractive({
            pixelPerfect: true,
            alphaTolerance: 100,
            useHandCursor: true,
          })
          .setData("tile", t);
      }
      if (
        t.building &&
        t.building !== "manor" &&
        !t.ruined &&
        !isConnected(s, t, roads) &&
        !(t.building === "tower" && s.improvements.scouts)
      )
        img.setTint(0xdbdac3);
      objects.add(img.setDepth(at.y + (wide ? H : 0)));
      if (mill) {
        const sails = this.add
          .image(p.x - 6.93, p.y - 32.52, "mill-sails")
          .setDisplaySize(61.6, 61.6)
          .setDepth(at.y + 0.2);
        this.sails.push(sails);
        objects.add(sails);
      }
    }
    objects.sort("depth");
    if (this.overview) {
      this.plan = undefined;
      this.drawSelection();
      return;
    }
    this.people = journeys(s).map((trip) => {
      const sprite = this.add
        .image(0, 0, `person-${trip.outfit}-0`)
        .setDisplaySize(12, 16.8)
        .setOrigin(0.5, 25 / 28);
      objects.add(sprite);
      return { sprite, trip };
    });
    const trips = deliveries(s, roads).filter((trip) =>
      trip.path.some((t) => {
        const p = position(t);
        return visible(p.x, p.y, W, H * 2);
      }),
    );
    if (trips.length) makeCartSheet(this);
    this.carts = trips.map((trip) => {
      const sprite = this.add
        .image(0, 0, CART_SHEET, "0")
        .setDisplaySize(CART_WIDTH, CART_HEIGHT)
        .setOrigin(0.5, CART_GROUND / CART_HEIGHT);
      objects.add(sprite);
      return { sprite, trip };
    });
    this.movePeople();
    // Prices and partial progress stay above trees and roofs.
    const badges = this.add.graphics();
    this.world.add(badges);
    const occupied: {
      tile?: Tile;
      x: number;
      top: number;
      bottom: number;
      half: number;
    }[] = sorted
      .filter(
        (t) =>
          t.revealed &&
          t.partOf === undefined &&
          t.building &&
          t.building !== "road" &&
          t.building !== "bridge",
      )
      .map((t) => {
        const { x, y } = position(townMidpoint(s, t));
        const height =
          t.building === "tower" || t.building === "manor"
            ? 88
            : t.building === "mine"
              ? 35
              : 46;
        return { tile: t, x, top: y - height, bottom: y + 15, half: 31 };
      });
    const priced = new Set<Tile>();
    for (const t of frontier) {
      const hub = townCentre(s, t);
      if (priced.has(hub)) continue;
      priced.add(hub);
      const cells = t.building === "village" ? townCells(s, t) : [];
      const courtyard =
        cells.length === 4 && cells.every((n) => this.ruins.has(n));
      const badge = position(courtyard ? townMidpoint(s, t) : t);
      const x = badge.x,
        y = badge.y + (courtyard ? 18 : 0);
      const { cost, left, remaining } = exploration(s, t);
      const digits = String(s.showLandTotal ? remaining : cost.gold);
      const width = 24 + Math.min(4, digits.length) * 8;
      const cy = y - (hub.work || left > 1 ? 3 : 0);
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
          align: "center",
          padding: { left: 16, right: 2, top: 3 },
        })
        .setOrigin(0.5)
        .setInteractive({ useHandCursor: true })
        .setData("tile", t)
        .setData("price", true);
      this.world.add(price);
      if (hub.work || left > 1) this.addMeter(hub, x, y + 8, 40, price);
      occupied.push({ x, top: cy - 11, bottom: y + 15, half: width / 2 });
    }
    for (const t of sorted) {
      if (!t.revealed || !isTownCentre(t)) continue;
      const { x, y } = position(townMidpoint(s, t));
      const wide = townCells(s, t).length === 4;
      const main = t.building === "manor";
      const connected = isConnected(s, t, roads);
      const rank = main ? s.level : (t.rank ?? 1);
      // When the usual label would cover a neighbour or its price, pin a
      // compact rank marker to the right of this settlement's own doorway.
      const ideal =
        y -
        (wide
          ? main
            ? rank < 5
              ? rank < 3
                ? 102
                : 124
              : 122 + (rank - 5) * 7
            : rank === 1
              ? 83
              : 91
          : main
            ? rank <= 2
              ? 84
              : Math.max(92, rank * 5 + 62)
            : 66);
      const half = main ? 46 : connected ? 27 : 44;
      const room = [ideal, ideal - 9, ideal + 3].find(
        (top) =>
          !occupied.some(
            (b) =>
              b.tile !== t &&
              Math.abs(b.x - x) < b.half + half &&
              top + 16 > b.top &&
              top - 11 < b.bottom,
          ),
      );
      const compact = room === undefined;
      const left = compact ? x + (wide ? 59 : 25) : x;
      const top = room ?? y - (wide ? 24 : 19);
      const caption = !connected
        ? compact
          ? "!"
          : "Нужна дорога"
        : compact
          ? String(rank)
          : main
            ? LEVEL_NAMES[rank - 1] + "  ·  " + rank
            : "Ур. " + rank;
      const name = this.add
        .text(left, top, caption, {
          fontFamily: "sans-serif",
          fontStyle: "bold",
          fontSize: "11px",
          color: connected ? "#fff4ca" : "#8c542d",
          backgroundColor: connected ? "#2c473e" : "#fff0c8",
          padding: { x: 6, y: 3 },
          resolution: 2,
        })
        .setOrigin(0.5)
        .setInteractive({ useHandCursor: true })
        .setData("tile", t);
      this.world.add(name);
      if (connected && (main ? s.level === 1 : rank < LEVEL_NAMES.length))
        this.addMeter(t, left, top + 9, compact ? 20 : main ? 88 : 48);
      occupied.push({
        x: left,
        top: top - 10,
        bottom: top + 16,
        half: compact ? 11 : half,
      });
    }
    if (this.tool !== "road") {
      const marked = new Set<Tile>();
      for (const tower of s.tiles) {
        if (tower.building !== "tower") continue;
        const to = towerDiscovery(s, tower, roads);
        if (!to || marked.has(to)) continue;
        marked.add(to);
        const p = position(to);
        if (visible(p.x, p.y, W, H * 2)) {
          const y = p.y - (canReveal(s, to) ? 36 : lostSite(to) ? 24 : 45);
          const pin = this.add
            .image(p.x, y, "interest")
            .setDisplaySize(28, 31)
            .setInteractive({ useHandCursor: true })
            .setData("tile", to)
            .setData("discovery", true);
          this.world.add(pin);
        }
      }
      for (const t of sorted) {
        if (!t.revealed || !t.tier) continue;
        const p = position(t);
        const tag = this.add
          .text(p.x + 18, p.y - 2, "★".repeat(t.tier - 1), {
            fontSize: "10px",
            color: "#ffdf81",
            backgroundColor: "#424d37",
            resolution: 2,
            padding: { x: 4, y: 2 },
          })
          .setOrigin(0.5);
        this.world.add(tag);
      }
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
      const size = plan ? Math.max(37, 21 + 7 * String(plan.price).length) : 24;
      labels
        .fillStyle(0x243f32, 0.97)
        .fillRoundedRect(p.x - size / 2, p.y - 10, size, 20, 10);
      if (plan) {
        const coinX = p.x - size / 2 + 9;
        labels.fillStyle(0xe59a25).fillCircle(coinX, p.y, 5.5);
        labels.fillStyle(0xffde69).fillCircle(coinX, p.y - 1, 4.4);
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

  private addMeter(
    t: Tile,
    x: number,
    y: number,
    width: number,
    price?: Phaser.GameObjects.Text,
  ) {
    const meter = this.add.graphics({ x, y });
    this.meters.set(t, { meter, width, price });
    this.world!.add(meter);
    this.updateMeter(t);
  }
  public updateMeter(t: Tile) {
    t = townCentre(this.state(), t);
    const bar = this.meters.get(t);
    if (!bar) return;
    const { meter, width } = bar;
    const s = this.state();
    const main = t.building === "manor";
    const top = 0;
    const land = t.revealed ? undefined : exploration(s, t);
    // The last tap can use fewer points. A partial tap does not redraw the map.
    if (land)
      bar.price?.setText(
        String(s.showLandTotal ? land.remaining : land.cost.gold),
      );
    const total = land?.total ?? (main ? FIRST_TASK_TAPS : villageNeed(s, t));
    const done = t.revealed ? (t.taps ?? 0) : (t.work ?? 0);
    const start = -width / 2;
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
    if (!this.ready || this.overview || this.reducedMotion.matches) return;
    const p = position(t.revealed ? townMidpoint(this.state(), t) : t);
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
    if (this.tool === "inspect" && !this.overview && t.revealed && t.building) {
      const plan = repairPlan(this.state(), t);
      if (plan) {
        g.lineStyle(3, 0xba5833, 0.8).strokePoints(
          plan.path.map(position),
          false,
        );
        for (const site of plan.sites) {
          const points = diamond(site);
          g.lineStyle(3, 0xb3512d)
            .fillStyle(0xffbf6a, 0.46)
            .fillPoints(points, true)
            .strokePoints(points, true);
          const p = position(site);
          g.fillStyle(0xffebbe).fillCircle(p.x, p.y, 4);
        }
      }
    }
    if (
      kind === "tower" &&
      this.tool !== "road" &&
      !this.overview &&
      t.revealed &&
      t.terrain === "hill"
    ) {
      const s = this.state();
      const { active, extra } = towerPreview(s, t);
      const r = towerRadius(s);
      const left = Math.max(MAP_MIN, t.x - r),
        right = Math.min(MAP_MAX, t.x + r);
      const top = Math.max(MAP_MIN, t.y - r),
        bottom = Math.min(MAP_MAX, t.y + r);
      const outer = [
        diamond(getTile(s, left, top)!)[0],
        diamond(getTile(s, right, top)!)[1],
        diamond(getTile(s, right, bottom)!)[2],
        diamond(getTile(s, left, bottom)!)[3],
      ];
      const color = active ? 0xffd679 : 0xe3edf5;
      g.fillStyle(color, t.building ? 0.09 : 0.22);
      for (const cell of extra) g.fillPoints(diamond(cell), true);
      g.lineStyle(4, 0x364332, 0.7).strokePoints(outer, true);
      g.lineStyle(2, color, 0.96).strokePoints(outer, true);
    }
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
        const access = roadAccess(t, cell, info.roads);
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
    const points =
      this.tool === "road"
        ? diamond(this.selected)
        : footprint(this.state(), this.selected);
    this.highlight.fillPoints(points, true).strokePoints(points, true);
    this.highlight.lineStyle(3, 0xfff4bd, 1).strokePoints(points, true);
  }
  public festival(t: Tile) {
    if (!this.ready || this.overview) return;
    const s = this.state(),
      p = position(townMidpoint(s, t));
    celebrate(
      this,
      s,
      p.x,
      p.y,
      t.building === "manor",
      townCells(s, t).length === 4,
      this.reducedMotion.matches,
    );
  }
  public burst(t: Tile) {
    if (!this.ready || this.reducedMotion.matches) return;
    const p = position(townMidpoint(this.state(), t));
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
