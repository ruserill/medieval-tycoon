import { preloadPaving, makePavingTextures } from "./paving/load";
import { HeatPlayer, bridgeOverLilies } from "./heat/player";
import { IndustryPlayer, industryArt } from "./industry/player";
import { bridgeTexture } from "./paving/art";
import { pavedGates } from "./paving/gates";
import { HarborPlayer, harborLayout } from "./harbor/player";
import { staticTexture } from "./static-texture";
import { GAME_FONT } from "./type";
import { isStoneTown, STONE_END, STONE_START } from "./stone-town";
import { placeRoadWarning, pulseWarnings, roadWarning } from "./road-warning";
import { townSign, RESERVE_WIDTH } from "./town-sign";
import { findSprite, isChest } from "./find-data";
import { CHEST_PULSE, ChestPulses, chestPulseAllowed } from "./chest-pulse";
import chestPulseMap from "./chest-pulse-p02.png?inline";
import findFrames from "./find-frames.json";
import bridgeMap from "./bridge-m04.png?inline";
import woodStoreMap from "./wood-store-c01.png?inline";
import craneAmber from "./quarry-crane/U05-amber.png?inline";
import craneAzure from "./quarry-crane/U05-azure.png?inline";
import craneBerry from "./quarry-crane/U05-berry.png?inline";
import craneFern from "./quarry-crane/U05-fern.png?inline";
import detailMap from "./detail-map.png?url";
import gameplayDetails from "./detail-map-compact.png?url";
import { flagTexture } from "./heraldry";
import { Restoration } from "./restoration";
import { GroundLayer } from "./ground-layer";
import { distanceFade, groundTexture, sampleMapTexture } from "./map-detail";
import type { Motion } from "./frame-budget";
import { BuildingPlayer } from "./building-player";
import {
  biomeTexture,
  makeBiomeTextures,
  mountainTexture,
  quarryTexture,
} from "./biome-art";
import { capitalScope, villageScope } from "./town-scope";
import type { Tool } from "./ui";
import { isGemSite, isMountain } from "./world";
import { makeCraftTextures } from "./craft-art";
import { isCraft } from "./levels";
import Phaser from "phaser";
import { landLabels, type LabelObstacle } from "./land-labels";
import { paintAtlas, atlasFrame } from "./atlas";
import { forestTexture } from "./forest-textures";
import {
  position,
  TILE_HALF_WIDTH as W,
  TILE_HALF_HEIGHT as H,
} from "./drawing";
import {
  makeTextures,
  singleManorTexture,
  drawRoad,
  drawTerrainDetails,
  drawFieldFences,
  placeObject,
} from "./art";
import { FOG_BLOCK, mistFrame, paintMist } from "./mist";
import { RUIN_CENTER, RUIN_HEIGHT, ruinTexture, hasRuinDetail } from "./ruins";
import {
  type State,
  canClear,
  WINDMILL_RADIUS,
  millReport,
  area,
  productionRadius,
  productionPreview,
  specialtyRadius,
  HOUSE,
  housePreview,
  isOpenWater,
  isSettlement,
  carriesRoad,
  isPassage,
  townCentre,
  townCells,
  townMidpoint,
  isTownCentre,
  isRoute,
  roadAccess,
  LEVEL_NAMES,
  type Tile,
  canReveal,
  discoveryWaters,
  key,
  getTile,
  isConnected,
  charted,
  WORLD_RADIUS,
  stats,
  visibleRuins,
  ruinRadius,
  towerPreview,
  towerDiscovery,
  regionAt,
  fertile,
  soilAt,
  lostSite,
  towerRadius,
  type RuinSight,
  exploration,
  goldReserve,
  HOLD_DELAY,
  revealError,
} from "./game";

import { MILL_AXLE, MILL_SAIL_SIZE } from "./windmill-art";
import { celebrate, mountFireworks, stopFireworks } from "./festival";
import { courtyardTexture } from "./courtyard";
import { courtyardRoads } from "./pixel-terrain";
import {
  TOWN_WIDTH,
  TOWN_HEIGHT,
  TOWN_GROUND,
  VILLAGE_RUIN,
  townTexture,
  courtyardStyle,
} from "./town-art";
import {
  bridgePreviews,
  plannedSpans,
  roadChoices,
  repairPlan,
  type RoadPlan,
} from "./roads";
import { chapelWalks, journeys, travelAt, type Journey } from "./traffic";
import {
  PEOPLE_SHEET,
  PERSON_GROUND,
  PERSON_HEIGHT,
  personFrame,
} from "./people-art";
import { deliveries, deliveryAt, type Delivery } from "./delivery";
import {
  cartFrame,
  makeCartSheet,
  CART_SHEET,
  CART_WIDTH,
  CART_HEIGHT,
  CART_GROUND,
} from "./cart-art";
const COIN = "gold-coin";

function diamond(t: Pick<Tile, "x" | "y">, scale = 1) {
  const { x, y } = position(t);
  return [
    { x, y: y - H * scale },
    { x: x + W * scale, y },
    { x, y: y + H * scale },
    { x: x - W * scale, y },
  ];
}

// The corner of the world can cost tens of millions. Keep the complete
// quote in the inspector and a short, readable label on the diamond.
function priceText(gold: number) {
  if (gold < 100_000) return String(gold);
  const unit = gold >= 10_000_000 || gold % 1_000_000 === 0 ? 1_000_000 : 1000;
  return String(Math.round(gold / unit)) + (unit === 1000 ? "к" : "М");
}

function priceMetrics(digits: string | null, road: boolean) {
  const length = digits?.length ?? 0;
  const size = length > 4 ? 11 : road ? 12 : 13;
  const width = digits ? 26 + Math.max(12, length * (size === 11 ? 7 : 8)) : 24;
  return { width, size };
}

function scenery(state: State) {
  const { roads, fields, plantedFields, isolated, plots, ships } = stats(state);
  return {
    state,
    roads,
    fields,
    plantedFields,
    isolated,
    plots,
    spots: harborLayout(state),
    workingBoats: ships.working,
    reach: discoveryWaters(state, roads),
    ruins: visibleRuins(state, roads),
    people: [...journeys(state), ...chapelWalks(state, roads)],
    deliveries: deliveries(state, roads),
    towers: state.tiles.filter((t) => t.building === "tower"),
  };
}

function footprint(s: State, t: Tile) {
  return isSettlement(t) && townCells(s, t).length === 4
    ? diamond(townMidpoint(s, t), 2)
    : diamond(t);
}

type MapObstacle = LabelObstacle & { tile?: Tile };

function townLabelY(y: number, main: boolean, wide: boolean, rank: number) {
  if (!wide)
    return (
      y -
      (main ? (rank <= 2 ? 84 : Math.max(92, Math.min(9, rank) * 5 + 62)) : 66)
    );
  if (!main)
    return y - (rank >= 180 ? 121 : rank >= 30 ? 108 : rank === 1 ? 83 : 91);
  return (
    y -
    (rank >= 160
      ? 152
      : rank >= 60
        ? 140
        : rank >= 30
          ? 126
          : rank >= 16
            ? 119
            : 110)
  );
}

// Building textures have very different transparent margins. Measure each
// canvas once, keeping the flag, roof and base in separate horizontal strips.
const silhouettes = new WeakMap<HTMLCanvasElement, LabelObstacle[]>();
function protectBuilding(img: Phaser.GameObjects.Image, art: LabelObstacle[]) {
  protectTexture(
    img.texture,
    art,
    img.x - img.displayWidth * img.originX,
    img.y - img.displayHeight * img.originY,
    img,
  );
}

function protectTexture(
  texture: Phaser.Textures.Texture,
  art: LabelObstacle[],
  dx: number,
  dy: number,
  img?: Phaser.GameObjects.Image,
) {
  const canvas = texture.getSourceImage();
  if (!(canvas instanceof HTMLCanvasElement)) return;
  const { width, height } = canvas;
  const scaleX = img?.scaleX ?? 1, scaleY = img?.scaleY ?? 1;
  let bands = silhouettes.get(canvas);
  if (!bands) {
    bands = [];
    const pixels = canvas
      .getContext("2d")!
      .getImageData(0, 0, width, height).data;
    // Measure bridge textures at native resolution. There are only
    // two pixels between the bottom of the arch and the nearest label.
    const stride = img ? Math.max(1, Math.round((height * 6) / img.displayHeight)) : 1;
    for (let top = 0; top < height; top += stride) {
      const bottom = Math.min(height, top + stride);
      let left = width,
        right = -1;
      for (let y = top; y < bottom; y++)
        for (let x = 0; x < width; x++) {
          if (pixels[(y * width + x) * 4 + 3] < 80) continue;
          left = Math.min(left, x);
          right = Math.max(right, x);
        }
      if (right >= left)
        bands.push({
          x: (left + right + 1) / 2,
          half: (right - left + 1) / 2,
          top,
          bottom,
        });
    }
    silhouettes.set(canvas, bands);
  }
  for (const b of bands)
    art.push({
      x: dx + b.x * scaleX,
      half: b.half * scaleX,
      top: dy + b.top * scaleY,
      bottom: dy + b.bottom * scaleY,
    });
}

const soilArt = Object.entries(import.meta.glob<string>([
  "./soil-art/*.png", "./rift-art/R01-small-*.png", "./rift-art/R02-large-*.png",
], {
  query: "?inline",
  import: "default",
  eager: true,
})).map(([path, url]) => [path.slice(path.lastIndexOf("/") + 1, -4), url] as const);

export class ValleyScene extends Phaser.Scene {
  private world?: Phaser.GameObjects.Container;
  private ruins = new Map<Tile, RuinSight>();
  private highlight?: Phaser.GameObjects.Graphics;
  private scopeMarkers?: Phaser.GameObjects.Graphics;
  private drawnTiles: Tile[] = [];
  private scopeObstacles: MapObstacle[] = [];
  private landscape?: ReturnType<typeof scenery>;
  private readonly pendingTextures = new Map<string, () => void>();

  // Resolve before handing the key to Phaser. The first map frame and
  // previews use the same texture without an intermediate missing frame.
  public textureKey(key: string) {
    const bake = this.pendingTextures.get(key);
    if (bake) {
      bake();
      this.pendingTextures.delete(key);
    }
    return key;
  }
  private preview?: Phaser.GameObjects.Graphics;
  private spanLayer?: Phaser.GameObjects.Container;
  private readonly crossingHints = new Map<Tile, Phaser.GameObjects.Image>();
  private readonly extraSpans: Phaser.GameObjects.Image[] = [];
  private plan?: RoadPlan;
  private tool: Tool = "inspect";
  public roadStart?: Tile;
  public paved = false;
  public hovered?: (tile?: Tile) => void;
  public gestureStarted?: () => void;
  private townSigns = new Map<Tile, NonNullable<ReturnType<typeof townSign>>>();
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
  public onHarborReady?: () => void;
  private refreshArt = () => {
    this.redraw(undefined, true);
    this.onHarborReady?.();
    this.requestFrame?.(100);
  };
  readonly harbor = new HarborPlayer(this, this.refreshArt);
  readonly heat = new HeatPlayer(this, this.refreshArt);
  readonly industry = new IndustryPlayer(this, this.refreshArt);
  private walkTime = 0;
  private ground = new GroundLayer(this);
  private restoration = new Restoration();
  // The scene retains a padded strip for small pans. Only markers in the
  // current camera view may animate or wake a power-saving map.
  private chestPulses = new ChestPulses((ring) =>
    this.cameras.main.worldView.contains(ring.x, ring.y),
  );
  chestPulseDelay(now: number) {
    return this.still || this.overview ? Infinity : this.chestPulses.idleDelay(now);
  }
  private buildings = new BuildingPlayer(this);
  public requestFrame?: (duration?: number) => void;

  get mapReady() {
    return this.ready;
  }
  get economy() {
    return !!this.state().savePower;
  }
  get motion(): Motion {
    if (this.overview || this.still) return "still";
    return this.people.length || this.carts.length || this.sails.length
      ? "traffic"
      : "detail";
  }

  private roadWarnings: Phaser.GameObjects.Image[] = [];
  private sails: Phaser.GameObjects.Image[] = [];
  private reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  get still() {
    return !!this.state().animationsOff || this.reducedMotion.matches;
  }
  private selected?: Tile;
  public viewingVillageTask = false;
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
  private lastView?: { x: number; y: number; zoom: number; still: boolean };
  private normalZoom = 1;
  private manualZoom = false;
  private readonly freshMap: boolean;
  private overview = false;
  private globalAtlas = false;
  private atlasTexture?: Phaser.Textures.CanvasTexture;
  public zoomChanged?: (
    zoom: number,
    overview: boolean,
    global?: boolean,
  ) => void;
  public userZoomed?: () => void;
  public outsideAtlas?: () => void;

  constructor(
    private state: () => State,
    private onSelect: (tile: Tile, tapped: boolean, same: boolean) => void,
    private initialView?: {
      selected: Pick<Tile, "x" | "y">;
      center: Pick<Tile, "x" | "y">;
      zoom?: number;
      fitWidth?: number;
      keepVisible?: boolean;
    },
    private readonly compareTowns = false,
  ) {
    super("valley");
    this.freshMap = !initialView && state().explored === 4;
  }

  preload() {
    preloadPaving(this);
    for (const [key, url] of soilArt) this.load.image(key, url);
    this.load.image("bridge-m04", bridgeMap);
    this.load.image("wood-store-c01", woodStoreMap);
    this.load.image("crane-amber", craneAmber);
    this.load.image("crane-azure", craneAzure);
    this.load.image("crane-berry", craneBerry);
    this.load.image("crane-fern", craneFern);
    this.load.spritesheet(CHEST_PULSE, chestPulseMap, { frameWidth: 96, frameHeight: 48 });
    this.load.image("discovery-atlas", "/art/finds/sites.png?v=17");
    this.load.image(COIN, "/icons/gold.svg");
    if (this.needsFullAtlas(this.state()))
      this.load.image("map-details-all", detailMap);
    else this.load.image("map-details", gameplayDetails);
  }

  // Additional town designs are only used by the comparison tour and
  // legacy saves beyond the stone series. Both sheets use the same index.
  private needsFullAtlas(s: State) {
    return this.compareTowns || s.level > STONE_END ||
      s.tiles.some(t => (t.rank ?? 0) > STONE_END);
  }

  async prepareImport(s: State) {
    if (!this.needsFullAtlas(s) || this.textures.exists("map-details-all")) return;
    const atlas = new Image();
    atlas.src = detailMap;
    await atlas.decode();
    if (!this.textures.exists("map-details-all"))
      this.textures.addImage("map-details-all", atlas);
  }

  private startingZoom() {
    if (this.initialView?.zoom) {
      // Both 2×2 yards fit side by side in the comparison scene.
      if (this.initialView.fitWidth)
        return Math.min(
          this.initialView.zoom,
          (this.scale.width * (this.scale.width <= 760 ? 1 : 0.52) - 12) /
            this.initialView.fitWidth,
        );
      return this.initialView.zoom;
    }
    // Resize events from mobile browser chrome must not change the
    // opening scale as soon as the player reveals the first plot.
    if (this.freshMap) return 0.8;
    return this.scale.width < 600 ? 0.92 : 1.15;
  }

  create() {
    const restoreLayer = () => this.ground.invalidate();
    const canvas = this.game.canvas;
    canvas.addEventListener("webglcontextrestored", restoreLayer);
    this.events.once("shutdown", () =>
      canvas.removeEventListener("webglcontextrestored", restoreLayer),
    );
    const refresh = () => {
      this.requestFrame?.();
      this.redraw(undefined, true);
    };
    this.reducedMotion.addEventListener("change", refresh);
    this.events.once("shutdown", () =>
      this.reducedMotion.removeEventListener("change", refresh),
    );
    this.pendingTextures.clear();
    const register = (key: string, bake: () => void) => {
      if (!this.textures.exists(key)) this.pendingTextures.set(key, bake);
    };
    makeTextures(this, register);
    makePavingTextures(this, register);
    if (this.textures.exists(CHEST_PULSE))
      this.textures.get(CHEST_PULSE).setFilter(Phaser.Textures.FilterMode.NEAREST);
    // Keep individual canvases for the inspector and the roof mask. The
    // larger abandoned mine is painted with the other mine states.
    if (this.textures.exists("discovery-atlas")) {
      const sheet = this.textures
        .get("discovery-atlas")
        .getSourceImage() as HTMLImageElement;
      findFrames.forEach((key, index) => {
        register(key, () => {
          const sprite = staticTexture(this.textures, key, 96, 80, (c) =>
            c.drawImage(
              sheet,
              (index % 4) * 96,
              Math.floor(index / 4) * 80,
              96,
              80,
              0,
              0,
              96,
              80,
            ),
          );
          sprite.setFilter(Phaser.Textures.FilterMode.NEAREST);
        });
      });
    }
    makeCraftTextures(this, register);
    makeBiomeTextures(this);
    for (const [key] of soilArt)
      this.textures.get(key).setFilter(Phaser.Textures.FilterMode.NEAREST);
    // Keep the artist's 100×58 cutout on the matching meadow, before
    // borders and selection. The inspector uses the very same texture.
    for (const [soil, sheet] of [["smallRift", "R01-small"], ["largeRift", "R02-large"]]) {
      for (let i = 0; i < 3; i++) {
        const key = "land-" + soil + "-" + i;
        if (this.textures.exists(key)) continue;
        const ground = this.textures.get("land-meadow" + i).getSourceImage();
        const overlay = this.textures.get(sheet + "-" + i).getSourceImage();
        staticTexture(this.textures, key, 100, 58, (c) => {
          c.drawImage(ground as CanvasImageSource, 0, 0);
          c.drawImage(overlay as CanvasImageSource, 0, 0);
        }).setFilter(Phaser.Textures.FilterMode.NEAREST);
      }
    }
    this.world = this.add.container();
    this.cameras.main.setBackgroundColor("#e8eddf");
    this.normalZoom = this.startingZoom();
    this.cameras.main.setZoom(this.normalZoom);
    this.zoomChanged?.(this.normalZoom, false);
    const center = position(this.initialView?.center ?? { x: 0, y: 0 });
    this.cameras.main.centerOn(center.x, center.y - 15);
    // Pointer events can arrive before Phaser presents the first frame.
    // The camera transform must already include the opening zoom.
    this.cameras.main.preRender();
    this.input.addPointer(1);
    let paidCrossing: { x: number; y: number; time: number } | undefined;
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
        // A purchased bridge's price disappears, exposing a different plot.
        // Ignore only a double tap in that spot. Dragging still works.
        if (
          paidCrossing &&
          performance.now() - paidCrossing.time < 300 &&
          Math.hypot(p.x - paidCrossing.x, p.y - paidCrossing.y) <= 7
        ) {
          down.repeated = true;
          return;
        }
        paidCrossing = undefined;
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
            this.zoomBy(distance / this.pinchDistance);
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
          } else if (this.overview) this.outsideAtlas?.();
          else if (tile) {
            const spanPrice = objects[0]?.getData("endpoint") && this.crossingHints.has(tile);
            this.select(tile, !objects[0]?.getData("discovery"));
            if (spanPrice && tile.building === "bridge")
              paidCrossing = { x: p.x, y: p.y, time: performance.now() };
          } else this.gestureStarted?.();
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
        dy && this.zoomBy(dy > 0 ? 0.9 : 1.1),
    );
    this.scale.on("resize", () => {
      this.lastView = undefined;
      if (!this.manualZoom) this.normalZoom = this.startingZoom();
      if (this.overview) this.fitMap();
      else {
        this.cameras.main.setZoom(this.normalZoom);
        this.zoomChanged?.(this.normalZoom, false);
        const focus = position(
          this.initialView?.center ?? this.selected ?? { x: 0, y: 0 },
        );
        this.cameras.main.centerOn(focus.x, focus.y - 15).preRender();
      }
    });
    this.ready = true;
    // Phaser rasterizes labels once. Rebuild them if the font arrives after the first frame.
    const font = `bold 13px ${GAME_FONT}`;
    const glyphs = "0123456789 кМУр";
    if (!document.fonts.check(font, glyphs))
      void document.fonts.load(font, glyphs).then(
        () => {
          if (this.sys.isActive()) this.redraw(undefined, true);
        },
        () => {
          /* Keep the fallback font if the font request failed. */
        },
      );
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
    if (this.tool === "clear") {
      // The centre of a plot always targets the actual ground. Outside it,
      // the canopy or roof that the player can see takes priority.
      if (ground) {
        const centre = position(ground);
        if (
          Math.abs(pos.x - centre.x) / W + Math.abs(pos.y - centre.y) / H <
          0.68
        )
          return ground;
      }
      return hit?.revealed && (hit.building || canClear(hit)) ? hit : ground;
    }
    if (objects[0]?.getData("discovery") || objects[0]?.getData("price"))
      return hit;
    // The scouted chest straddles all four plots but belongs to the hub.
    if (this.tool === "inspect" && hit?.building === "village" && isChest(hit.find))
      return hit;
    // Keep individual ground cells selectable, including every town entrance.
    if (
      ground &&
      !objects[0]?.getData("endpoint") &&
      ((this.surveyed(ground) && isSettlement(ground)) || (hit && isSettlement(hit)))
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
    // The middle of the diamond selects the road or the river crossing.
    if (ground?.revealed && (isRoute(ground) || ground.terrain === "water")) {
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
      land
        ? !canReveal(s, tile)
        : !isSettlement(tile) ||
          !isConnected(s, tile) ||
          !goldReserve(s, tile).available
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
      if (
        land
          ? tile.revealed || revealError(s, tile)
          : !goldReserve(s, tile).available
      )
        return;
      this.repeatTimer = window.setTimeout(
        repeat,
        HOLD_DELAY / (s.powerTrial?.rapid || s.improvements.autoTap ? 4 : 1),
      );
    };
    this.repeatTimer = window.setTimeout(repeat, HOLD_DELAY);
  }

  public stopHold() {
    window.clearTimeout(this.repeatTimer);
    this.repeatTimer = undefined;
  }

  public setTool(tool: Tool, start?: Tile) {
    this.stopHold();
    const changesMap =
      tool === "road" ||
      this.tool === "road" ||
      tool === "clear" ||
      this.tool === "clear";
    this.tool = tool;
    this.roadStart = start;
    this.showPlan();
    if (changesMap) this.redraw();
    else this.drawSelection();
  }
  public showPlan(plan?: RoadPlan) {
    this.plan = plan;
    const line = this.preview?.clear();
    if (!line || this.overview) return;
    const spans = plan?.bridges ? plannedSpans(plan) : undefined;
    for (const [t, img] of this.crossingHints)
      img.setAlpha(spans?.has(t) ? 0.9 : 0.68);
    // A bend can reach a different river from the four straight routes.
    // Reuse those sprites between pointer moves, even when the bend changes.
    let used = 0;
    if (spans && plan) {
      for (const [water, bridgeAxis] of spans) {
        if (this.crossingHints.has(water)) continue;
        const key = bridgeTexture({ bridgeAxis, paved: plan.paved });
        const img = (this.extraSpans[used++] ??= this.spanPreview(key));
        if (img.texture.key !== key) img.setTexture(this.textureKey(key));
        const p = position(water);
        img.setPosition(p.x, p.y).setVisible(true);
      }
    }
    for (let i = used; i < this.extraSpans.length; i++)
      this.extraSpans[i].setVisible(false);
    if (!plan) return;
    const color = plan.error ? 0xf5916d : 0xffd36b;
    line.lineStyle(2, color).fillStyle(color, 0.28);
    // Only new construction gets an overlay. Existing streets and the
    // four cells of each courtyard stay clear even when the route continues.
    for (const t of plan.sites)
      line.fillPoints(diamond(t), true).strokePoints(diamond(t), true);
    this.traceNewRoad(line.lineStyle(5, color, 0.8), plan);
  }

  // The whole span has the same 50,40 anchor as the live deck and rail.
  // A planned crossing carries no traffic, so it only needs one image.
  private spanPreview(key: string) {
    const img = this.add
      .image(0, 0, this.textureKey(key))
      .setDisplaySize(100, 80)
      .setAlpha(0.9);
    this.spanLayer!.add(img);
    return img;
  }

  private traceNewRoad(line: Phaser.GameObjects.Graphics, plan: RoadPlan) {
    const sites = new Set(plan.sites);
    for (let i = 1; i < plan.path.length; i++) {
      const a = plan.path[i - 1],
        b = plan.path[i];
      if (!sites.has(a) && !sites.has(b)) continue;
      const p = position(a),
        q = position(b);
      const x = (p.x + q.x) / 2,
        y = (p.y + q.y) / 2;
      line.lineBetween(
        sites.has(a) ? p.x : x,
        sites.has(a) ? p.y : y,
        sites.has(b) ? q.x : x,
        sites.has(b) ? q.y : y,
      );
    }
  }

  public get hasSelection() {
    return this.selected !== undefined;
  }
  public deselect() {
    this.stopHold();
    this.down = undefined;
    this.initialView = undefined;
    this.selected = undefined;
    this.viewingVillageTask = false;
    this.drawSelection();
  }
  public select(t: Tile, tapped = false) {
    // Phaser may resize once after boot. Keep a demo's framing until the
    // player actually selects a plot, then follow their selection as usual.
    const same = this.selected === t;
    if (this.selected) this.initialView = undefined;
    this.selected = t;
    this.viewingVillageTask = false;
    this.drawSelection();
    this.onSelect(t, tapped, same);
  }
  private surveyed(t: Tile) {
    return t.revealed || this.ruins.has(t);
  }
  public tileAnchor(t: Tile) {
    const p = position(this.surveyed(t) ? townMidpoint(this.state(), t) : t);
    const camera = this.cameras.main;
    const rect = this.game.canvas.getBoundingClientRect();
    return {
      x:
        rect.left +
        ((p.x - camera.worldView.x) * camera.zoom * rect.width) / camera.width,
      y:
        rect.top +
        ((p.y - camera.worldView.y) * camera.zoom * rect.height) /
          camera.height,
    };
  }
  // Keep the selected diamond just above the bottom card. A card on a
  // wide screen leaves the rest of the map available on both sides.
  public keepPlotVisible(panel: DOMRectReadOnly) {
    if (!this.selected || this.overview || !panel.width ||
        (this.initialView && !this.initialView.keepVisible)) return;
    const cam = this.cameras.main;
    const frame = this.game.canvas.getBoundingClientRect();
    if (!frame.width || !frame.height) return;
    const sx = cam.zoom * frame.width / cam.width;
    const sy = cam.zoom * frame.height / cam.height;
    const { x, y } = this.tileAnchor(this.selected);
    if (x < frame.left || y < frame.top || x > frame.right || y > frame.bottom) return;
    const radius = this.surveyed(this.selected) &&
      isTownCentre(townCentre(this.state(), this.selected)) ? 2 : 1;
    const bottom = y + H * sy * radius + 8;
    if (x + W * sx * radius <= panel.left || bottom <= panel.top ||
        x - W * sx * radius >= panel.right || y - H * sy * radius >= panel.bottom) return;
    const shift = Math.min(bottom - panel.top, y - frame.top - 8);
    if (shift <= 0) return;
    cam.scrollY += shift / sy;
    cam.preRender();
    this.requestFrame?.();
  }
  public focusOn(t: Tile) {
    this.stopHold();
    if (!this.ready) return;
    if (this.overview) this.setZoom(this.normalZoom);
    const p = position(t.find && this.surveyed(t) ? townMidpoint(this.state(), t) : t);
    this.cameras.main.centerOn(p.x, p.y - 15).preRender();
    this.select(t);
  }
  public frameArea(
    target: Tile,
    view: { width: number; top: number; bottom: number },
    villageTask = false,
  ) {
    const s = this.state();
    const info = this.landscape;
    if (!this.ready || !info || this.overview) return;
    this.viewingVillageTask = villageTask;
    this.drawSelection();
    const scope =
      target.building === "village"
        ? villageScope(s, target, info, villageTask)
        : capitalScope(s, info, s.tiles);
    if (!scope) return;
    const cam = this.cameras.main;
    const p = position(townMidpoint(s, target));
    let left = p.x - W * 2,
      right = p.x + W * 2,
      top = p.y - 4 * H,
      bottom = p.y + 2 * H;
    for (const cell of scope.zone.length ? scope.zone : scope.marked) {
      const { x, y } = position(cell);
      left = Math.min(left, x - W);
      right = Math.max(right, x + W);
      top = Math.min(top, y - H * 2);
      bottom = Math.max(bottom, y + H);
    }
    const fit = Math.min(
      view.width / (right - left),
      (view.bottom - view.top) / (bottom - top),
    );
    this.setZoom(Math.min(1.35, fit), 0.28);
    cam.centerOn(
      (left + right) / 2,
      (top + bottom) / 2 +
        (cam.height - view.top - view.bottom) / (2 * cam.zoom),
    );
    cam.preRender();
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
    else {
      this.globalAtlas = false;
      this.fitMap();
    }
  }
  public toggleAtlasScale() {
    if (!this.overview) return;
    this.globalAtlas = !this.globalAtlas;
    this.fitMap();
  }
  private fitMap() {
    this.stopHold();
    this.gestureStarted?.();
    const cam = this.cameras.main;
    this.overview = true;
    const frame = atlasFrame(this.state(), this.globalAtlas);
    const zoom = Math.min(
      (cam.width - 24) / (frame.span * W),
      Math.max(80, cam.height - 155) / (frame.span * H),
    );
    const p = position(frame);
    cam.setZoom(zoom);
    cam.centerOn(p.x, p.y);
    cam.preRender();
    this.lastView = undefined;
    this.zoomChanged?.(zoom, true, this.globalAtlas);
  }
  public zoomBy(factor: number) {
    if (!this.ready) return;
    this.setZoom(this.cameras.main.zoom * factor);
    this.userZoomed?.();
  }
  private setZoom(zoom: number, minZoom = Math.min(0.55, this.normalZoom)) {
    this.requestFrame?.(200);
    this.gestureStarted?.();
    if (!this.overview) this.manualZoom = true;
    this.normalZoom = this.overview
      ? this.normalZoom
      : Phaser.Math.Clamp(zoom, minZoom, 1.9);
    this.overview = false;
    this.cameras.main.setZoom(this.normalZoom);
    this.clampCamera();
    this.cameras.main.preRender();
    this.zoomChanged?.(this.normalZoom, false);
  }
  private clampCamera() {
    const cam = this.cameras.main;
    // Clamp the center in tile space so every corner is reachable without losing the map.
    const a = (cam.scrollX + cam.width / 2) / W;
    const b = (cam.scrollY + cam.height / 2) / H;
    const x = (a + b) / 2,
      y = (b - a) / 2;
    let closest = Infinity,
      px = 0,
      py = 0;
    for (const c of charted(this.state())) {
      const u = Phaser.Math.Clamp(x, c.left, c.right),
        v = Phaser.Math.Clamp(y, c.top, c.bottom);
      const distance = (u - x) ** 2 + (v - y) ** 2;
      if (distance === 0) return;
      if (distance < closest) {
        closest = distance;
        px = u;
        py = v;
      }
    }
    cam.centerOn((px - py) * W, (px + py) * H);
  }
  update(time: number, delta: number) {
    this.restoration.update(!this.overview && !this.still);
    if (!this.still) {
      this.walkTime += delta;
      this.buildings.update(this.walkTime);
      this.harbor.update(this.walkTime);
      this.heat.update(this.walkTime);
      this.industry.update(this.walkTime);
      if (this.roadWarnings.length)
        pulseWarnings(this.textures, this.roadWarnings, this.walkTime);
      for (const wheel of this.sails) wheel.rotation = this.walkTime * 0.00045;
    }
    const cam = this.cameras.main;
    if (
      !this.lastView ||
      this.lastView.still !== this.still ||
      this.lastView.zoom !== cam.zoom ||
      Math.abs(cam.scrollX - this.lastView.x) > W * 3 ||
      Math.abs(cam.scrollY - this.lastView.y) > H * 5
    )
      this.redraw(undefined, true);
    else if (!this.still) this.movePeople();
    if (!this.still) {
      this.chestPulses.update(time);
      this.ground.update();
    }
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
      const frame = personFrame(trip.outfit, step.view, step.frame);
      if (sprite.frame.name !== frame) sprite.setFrame(frame);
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
  public plantedAt(t: Tile) {
    return this.landscape?.plantedFields.has(t) ?? false;
  }
  public sightAt(t: Tile) {
    return this.ruins.get(t);
  }
  private drawRuin(t: Tile, suffix = "", parent = this.world!) {
    const s = this.state();
    const wide = t.building === "village" && townCells(s, t).length === 4;
    const p = position(wide ? townMidpoint(s, t) : t);
    const sprite = this.add
      .image(p.x, p.y, this.textureKey((wide ? VILLAGE_RUIN : ruinTexture(t)) + suffix))
      .setDisplaySize(wide ? TOWN_WIDTH : 100, wide ? TOWN_HEIGHT : RUIN_HEIGHT)
      .setOrigin(
        0.5,
        wide ? TOWN_GROUND / TOWN_HEIGHT : RUIN_CENTER / RUIN_HEIGHT,
      );
    if (suffix === "-detail")
      this.objects!.add(sprite.setDepth(p.y + (wide ? H : 0)));
    else parent.add(sprite);
    return sprite;
  }
  public redraw(restored?: Tile, cameraOnly = false) {
    if (!this.ready || !this.world) return;
    this.ground.reset();
    this.harbor.clear();
    this.heat.clear();
    this.industry.clear();
    this.world.removeAll(true);
    this.spanLayer = undefined;
    this.crossingHints.clear();
    this.extraSpans.length = 0;
    this.chestPulses.reset();
    this.preview = undefined;
    this.meters.clear();
    this.townSigns.clear();
    this.people = [];
    this.carts = [];
    this.sails = [];
    this.roadWarnings = [];
    this.buildings.begin();
    if (this.still) stopFireworks(this);
    if (!cameraOnly) this.requestFrame?.(restored && !this.still ? 500 : 100);
    const s = this.state();
    // A pan or zoom changes the viewport only. Reuse the road graph,
    // visible ruins and complete journeys until an action alters the map.
    if (!cameraOnly || this.landscape?.state !== s) this.landscape = scenery(s);
    const {
      roads,
      fields,
      plantedFields,
      isolated,
      ruins,
      people,
      deliveries: deliveriesHere,
      spots,
      reach: waterReach,
      workingBoats,
      towers,
    } = this.landscape;
    const previous = this.ruins;
    this.ruins = ruins;
    const animate = restored && !this.overview && !this.still;
    const cam = this.cameras.main;
    this.lastView = {
      x: cam.scrollX,
      y: cam.scrollY,
      zoom: cam.zoom,
      still: this.still,
    };
    const cx = cam.scrollX + cam.width / 2;
    const cy = cam.scrollY + cam.height / 2;
    const visible = (x: number, y: number, w: number, h: number) =>
      Math.abs(x - cx) <= cam.width / (2 * cam.zoom) + w + W * 3 &&
      Math.abs(y - cy) <= cam.height / (2 * cam.zoom) + h + H * 5;
    if (this.overview) {
      this.buildings.end(this.walkTime);
      this.plan = undefined;
      this.highlight = undefined;
      this.scopeMarkers = undefined;
      this.drawnTiles = [];
      this.scopeObstacles = [];
      this.objects = undefined;
      const frame = atlasFrame(s, this.globalAtlas);
      const canvas = (this.atlasTexture ??= this.textures.createCanvas(
        "kingdom-atlas",
        1844,
        922,
      )!);
      paintAtlas(
        canvas.context,
        s,
        this.globalAtlas,
        this.ruins,
        plantedFields,
        cam.zoom,
      );
      canvas.refresh();
      const p = position(frame);
      this.world.add(
        this.add
          .image(p.x, p.y, canvas)
          .setDisplaySize(frame.span * W, frame.span * H),
      );
      return;
    }
    const ground = this.ground.start(this.world, !!animate);
    // Project the padded camera into cell space. Only visit intersecting
    // chunks, even if a save spans every corner of the world.
    const centerX = (cx / W + cy / H) / 2,
      centerY = (cy / H - cx / W) / 2;
    const reach =
      Math.ceil(
        cam.width / (4 * cam.zoom * W) + cam.height / (4 * cam.zoom * H),
      ) + 9;
    const sorted: Tile[] = [];
    const showPulses = !this.still && this.textures.exists(CHEST_PULSE);
    const pulseSites: { tile: Tile; x: number; y: number }[] = [];
    for (const c of charted(s)) {
      const left = Math.max(c.left, Math.floor(centerX) - reach);
      const right = Math.min(c.right, Math.ceil(centerX) + reach);
      const top = Math.max(c.top, Math.floor(centerY) - reach);
      const bottom = Math.min(c.bottom, Math.ceil(centerY) + reach);
      if (left > right || top > bottom) continue;
      for (let x = c.left; x <= c.right; x += FOG_BLOCK) {
        for (let y = c.top; y <= c.bottom; y += FOG_BLOCK) {
          const frame = mistFrame(
            x,
            y,
            Math.min(FOG_BLOCK, c.right - x + 1),
            Math.min(FOG_BLOCK, c.bottom - y + 1),
          );
          const { key, left, top, width, height } = frame;
          if (!visible(left + width, top + height, width, height)) continue;
          if (!this.textures.exists(key)) {
            const tex = staticTexture(this.textures, key, width, height, (c) =>
              paintMist(c, frame),
            );
            tex.setFilter(Phaser.Textures.FilterMode.NEAREST);
          }
          ground.add(this.add.image(left, top, key).setOrigin(0).setScale(2));
        }
      }
      for (let y = top; y <= bottom; y++) {
        for (let x = left; x <= right; x++) {
          const t = getTile(s, x, y)!;
          // A scouted village has four visible cells but just one ground
          // sprite, roof, price and progress meter, all owned by its hub.
          const seen = t.revealed || (t.partOf === undefined && this.ruins.has(t));
          if (seen && visible((x - y) * W, (x + y) * H, 85, 155))
            sorted.push(t);
          // A wave alone cannot make a tile, its artwork or its hit area
          // visible. Collect it separately in the same bounded map pass.
          if (
            showPulses &&
            t.find &&
            t.partOf === undefined &&
            chestPulseAllowed(t, seen)
          ) {
            const p = position(townMidpoint(s, t));
            if (visible(p.x, p.y, 0, 0)) pulseSites.push({ tile: t, ...p });
          }
        }
      }
    }
    sorted.sort((a, b) => a.x + a.y - b.x - b.y || a.x - b.x);
    this.drawnTiles = sorted;
    const radius = ruinRadius(s);
    const previewRuin = (t: Tile, suffix: string) => {
      const depth = this.ruins.get(t)!;
      // Distant single plots fade into the mist. Keep the 2×2 silhouette
      // opaque so individual cloud edges never show across its yard.
      const opacity =
        depth === "tower" || depth === 1 || t.building === "village"
          ? 1
          : 1 - 0.36 * ((depth - 1) / (radius - 1)) ** 2;
      const sprite = this.drawRuin(t, suffix, ground).setAlpha(opacity);
      // Finds appear in full on the first frame. Show their ground with
      // them so the chest never floats over clouds during the reveal.
      if (animate && !t.find && !previous.has(t)) {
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
    const fade = distanceFade(cam.zoom);
    const villageGrounds: Tile[] = [];
    for (const t of sorted) {
      if (!t.revealed) {
        if (t.building === "village") villageGrounds.push(t);
        else previewRuin(t, hasRuinDetail(t) ? "-base" : "");
        continue;
      }
      const p = position(t);
      const tex = biomeTexture(t) ?? (
        t.terrain === "water"
          ? "water"
          : `grass${Math.abs(t.x * 7 + t.y * 11) % 4}`);
      const img = this.add
        .image(p.x, p.y, groundTexture(this.textures, tex, cam.zoom))
        .setDisplaySize(100, 58)
        .setOrigin(0.5, 26 / 58);
      ground.add(img);
      if (t.terrain !== "water" && t.biome !== "sand") {
        const region = regionAt(t);
        const rich = fertile(s, t) && !t.building;
        if (rich || (!t.biome && region !== "valley"))
          ground.add(
            this.add
              .image(p.x, p.y, this.textureKey(rich ? "rich" : "region-" + region))
              .setDisplaySize(100, 58)
              .setOrigin(0.5, 26 / 58),
          );
      }
      if (animate && t === townCentre(s, restored!)) {
        const old = this.drawRuin(t, "", ground);
        this.tweens.add({
          targets: old,
          alpha: 0,
          duration: 300,
          ease: "Sine.easeOut",
          onComplete: () => old.destroy(),
        });
      }
      if (plantedFields.has(t))
        ground.add(
          this.add
            .image(p.x, p.y, groundTexture(this.textures, "field", cam.zoom))
            .setAlpha(fields.has(t) ? 1 : 0.62)
            .setDisplaySize(100, 58)
            .setOrigin(0.5, 26 / 58),
        );
    }
    // The four quarters share one ground plane. Their approaches are
    // already joined to the footpaths below the fence and building shadows.
    const courtyards = new Set<Tile>();
    for (const t of sorted) {
      if (!t.revealed || !isTownCentre(t)) continue;
      const { capital, level, alternate, withYard } = courtyardStyle(s, t);
      if (!withYard) continue;
      const quarters = townCells(s, t);
      if (quarters.length !== 4) continue;
      for (const quarter of quarters) courtyards.add(quarter);
      const midpoint = townMidpoint(s, t);
      const at = position(midpoint);
      const gates = courtyardRoads(s, midpoint);
      const key = courtyardTexture(
        this,
        capital,
        level,
        alternate,
        undefined,
        gates,
        pavedGates(s, midpoint, gates),
      );
      ground.add(
        this.add
          .image(at.x, at.y, key)
          .setDisplaySize(TOWN_WIDTH, TOWN_HEIGHT)
          .setOrigin(0.5, TOWN_GROUND / TOWN_HEIGHT),
      );
    }
    // Water seams go under the overhanging soil. The dry grid still
    // outlines the whole top of each bank and the road can meet the deck.
    const waterGrid = this.add.graphics().lineStyle(1.5, 0x24648b, 0.82 - 0.48 * fade);
    ground.add(waterGrid);
    for (const t of sorted)
      if (t.revealed && t.terrain === "water")
        waterGrid.strokePoints(diamond(t), true);
    drawTerrainDetails(this, ground, s, sorted, this.ruins, this.world);
    // Cover the exposed soil on the adjacent meadow's cut edge. The lot
    // shares a flat surface with it, even while the next plots are veiled.
    for (const t of villageGrounds) previewRuin(t, "-base");
    // Draw the grid after all terrain so the next row cannot cover its edges.
    const frontier =
      this.tool === "road" || this.tool === "clear"
        ? []
        : sorted.filter((t) => canReveal(s, t, waterReach));
    const grid = this.add.graphics();
    ground.add(grid);
    grid.fillStyle(0xfff0c4, 0.32).lineStyle(2, 0xf3d68b, 1);
    for (const t of frontier) {
      const points = footprint(s, t);
      grid.fillPoints(points, true).strokePoints(points, true);
    }
    grid.lineStyle(1.5, 0x415c37, 0.85 - 0.5 * fade);
    for (const t of sorted) {
      if (t.revealed && t.terrain !== "water" && t.partOf === undefined)
        grid.strokePoints(footprint(s, t), true);
    }
    const paths = this.add.graphics();
    ground.add(paths);
    for (const t of sorted) {
      if (!t.revealed || !t.building || courtyards.has(t)) continue;
      const p = position(t);
      if (t.building === "bridge") {
        if (bridgeOverLilies(s, t)) continue;
        ground.add(
          this.add
            .image(p.x, p.y, this.textureKey(bridgeTexture(t, "deck")))
            .setDisplaySize(100, 80),
        );
      } else {
        drawRoad(this, ground, s, t);
      }
    }
    ground.bringToTop(paths);
    for (const t of sorted)
      if (fields.has(t) && fertile(s, t)) {
        const p = position(t);
        if (visible(p.x, p.y, 60, 45))
          paths
            .lineStyle(2.5, 0xffd75a, 0.95)
            .strokePoints(diamond(t, 0.91), true);
      }
    drawFieldFences(this, ground, s, sorted, plantedFields);
    // Keep every ring below every chest, including adjacent sea finds.
    const now = performance.now();
    for (const { tile, x, y } of pulseSites) {
      const ring = this.add.image(x, y, CHEST_PULSE, 0);
      sampleMapTexture(ring.texture, cam.zoom);
      this.world.add(ring);
      this.chestPulses.add(tile, ring, now);
    }
    const warnings: MapObstacle[] = [];
    // Keep the ground outline beneath houses, trees and the barn roof.
    this.highlight = this.add.graphics();
    this.world.add(this.highlight);
    const leaders = this.add.graphics();
    this.world.add(leaders);
    const buildings: LabelObstacle[] = [];
    const footprints = new Map<Tile, LabelObstacle>();
    // The highest painted pixel includes the mast and crenellations.
    // Use this same ceiling for the idle nameplate and the live reserve.
    const townTops = new Map<Tile, number>();
    const objects = (this.objects = this.add.container());
    this.world.add(objects);
    for (const t of sorted) {
      if (t.find && t.partOf === undefined) {
        const key = this.textureKey(findSprite(t)!);
        if (this.textures.exists(key)) {
          const p = position(townMidpoint(s, t));
          const sprite = this.add.image(p.x, p.y, key).setDepth(p.y);
          if (t.find === "abandoned") placeObject(sprite, key);
          else sprite.setOrigin(0.5, 56 / 80);
          protectBuilding(sprite, buildings);
          if (!this.overview)
            sprite
              .setInteractive({
                pixelPerfect: true,
                alphaTolerance: 100,
                useHandCursor: true,
              })
              .setData("tile", t);
          objects.add(sprite);
          continue;
        }
      }
      if (!t.revealed) {
        const site = lostSite(s, t);
        if (site) {
          const p = position(t);
          const texture = this.textureKey("ruined-" + site);
          const sprite = placeObject(
            this.add.image(p.x, p.y, texture),
            texture,
          );
          protectBuilding(sprite, buildings);
          sprite.setTint(0xb7afbe).setDepth(p.y);
          objects.add(sprite);
        } else if (hasRuinDetail(t)) {
          const sprite = previewRuin(t, "-detail");
          if (t.building === "village") protectBuilding(sprite, buildings);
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
        if (bridgeOverLilies(s, t))
          objects.add(this.add.image(x, y, this.textureKey(bridgeTexture(t, "deck")))
            .setDisplaySize(100, 80).setDepth(-Number.MAX_VALUE));
        objects.add(
          this.add
            .image(x, y, this.textureKey(bridgeTexture(t, "rail")))
            .setDepth(y + H - 1)
            .setDisplaySize(100, 80),
        );
        continue;
      }
      const workshop = industryArt(s, t);
      if (workshop || t.building === "charcoalYard" || t.building === "lilies") {
        const moving = !this.overview && !this.still && !isolated.has(t);
        const band = workshop
          ? this.industry.draw(t, workshop, objects, moving)
          : this.heat.draw(s, t, objects, moving);
        if (band) {
          buildings.push(band);
          footprints.set(t, band);
          if (t.building !== "lilies" && isolated.has(t))
            warnings.push({ tile: t, x: band.x, half: 15, top: band.top - 27, bottom: band.top });
        }
        continue;
      }
      if (t.terrain === "water") {
        if (t.fish || t.boat || t.building === "shipyard") {
          const img = this.harbor.draw(s, t, spots.get(key(t.x, t.y)), objects);
          if (img) {
            const dock = t.building === "shipyard";
            const top = img.y - (dock ? 87 : 45);
            buildings.push({ x: img.x, half: dock ? 45 : 28, top, bottom: img.y + 18 });
            if (dock ? isolated.has(t) : !workingBoats.has(t))
              warnings.push({ tile: t, x: img.x, half: 15, top: top - 27, bottom: top });
          }
        }
        continue;
      }
      if (plantedFields.has(t) || t.partOf !== undefined) continue;
      const p = position(t);
      let texture =
        t.terrain !== "grass"
          ? t.terrain
          : !soilAt(t) && Math.abs(t.x * 3 + t.y) % 4 === 0
            ? "meadow"
            : "";
      if (t.building) texture = t.building === "road" ? "" : t.building;
      if (!texture) continue;
      if (t.terrain === "forest" && !t.building) texture = forestTexture(t);
      if (t.building === "quarry") texture = quarryTexture(t);
      if (!t.building && isMountain(t)) texture = mountainTexture(t);
      if (!t.building && isGemSite(t)) texture = "gemVein";
      if (t.ruined) texture = "ruined-" + t.building;
      if (texture === "tower" && s.improvements.scouts) texture = "tower-scout";
      texture = flagTexture(texture, s.banner);
      const mill =
        t.building === "windmill" &&
        !t.ruined &&
        isConnected(s, t, roads) &&
        !this.overview;
      if (mill) texture = "mill-base";
      const wide = isTownCentre(t) && townCells(s, t).length === 4;
      if (!wide && t.building === "manor")
        texture = singleManorTexture(this, s);
      const at = wide ? position(townMidpoint(s, t)) : p;
      const img = wide
        ? this.add
            .image(at.x, at.y, townTexture(this, s, t))
            .setDisplaySize(TOWN_WIDTH, TOWN_HEIGHT)
            .setOrigin(0.5, TOWN_GROUND / TOWN_HEIGHT)
        : placeObject(this.add.image(p.x, p.y, this.textureKey(texture)), texture);
      if (texture === "meadow") img.setAlpha(1 - 0.6 * fade);
      if (!this.overview) {
        img
          .setInteractive({
            pixelPerfect: true,
            alphaTolerance: 100,
            useHandCursor: true,
          })
          .setData("tile", t);
      }
      const firstBand = buildings.length;
      if (t.building) protectBuilding(img, buildings);
      if (wide && buildings.length > firstBand) {
        const rank = t.building === "manor" ? s.level : t.rank ?? 1;
        if (isStoneTown(rank) || (t.building === "manor" && rank === STONE_START - 1))
          townTops.set(t, buildings[firstBand].top - 22);
      }
      if (isolated.has(t)) {
        const roof = buildings[firstBand]?.top ?? at.y - 46;
        warnings.push({ tile: t, x: at.x, half: 15, top: roof - 27, bottom: roof });
      }
      objects.add(img.setDepth(at.y + (wide ? H : 0)));
      if (t.building && !t.ruined && !this.still && !isolated.has(t))
        this.buildings.add(img, s, t, wide);
      if (mill) {
        const sails = this.add
          .image(p.x + MILL_AXLE.x, p.y + MILL_AXLE.y, this.textureKey("mill-sails"))
          .setDepth(at.y + 0.2);
        // The rotor must stay clear at every angle.
        const half = MILL_SAIL_SIZE / 2;
        buildings.push({
          x: sails.x,
          half,
          top: sails.y - half,
          bottom: sails.y + half,
        });
        this.sails.push(sails);
        objects.add(sails);
      }
    }
    // Only the map art shrinks. Keep the twice-sized clouds, labels, meters,
    // route and interactive outlines at their original sampling and contrast.
    for (const layer of [ground, objects])
      for (const child of layer.list)
        if (child instanceof Phaser.GameObjects.Image && child.scaleX <= 1)
          sampleMapTexture(child.texture, cam.zoom);
    this.harbor.update(this.still ? 0 : this.walkTime);
    this.heat.update(this.still ? 0 : this.walkTime);
    this.industry.update(this.still ? 0 : this.walkTime);
    this.buildings.end(this.walkTime);
    mountFireworks(this, objects);
    if (this.tool === "road") {
      // Same order as a deck beside lilies: above flowers, below roofs.
      this.spanLayer = this.add.container().setDepth(-Number.MAX_VALUE);
      objects.add(this.spanLayer);
    }
    objects.sort("depth");
    this.people = people
      .filter((trip) =>
        trip.path.some((t) =>
          visible((t.x - t.y) * W, (t.x + t.y) * H, W, H * 2),
        ),
      )
      .map((trip) => {
        const sprite = this.add
          .image(0, 0, this.textureKey(PEOPLE_SHEET), "0")
          .setOrigin(0.5, PERSON_GROUND / PERSON_HEIGHT);
        objects.add(sprite);
        return { sprite, trip };
      });
    const trips = deliveriesHere.filter((trip) =>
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
    // Each price and its work bar move together, clear of the art.
    this.scopeMarkers = this.add.graphics();
    this.world.add(this.scopeMarkers);
    const badges = this.add.graphics();
    this.world.add(badges);
    const occupied: MapObstacle[] = sorted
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
        const band = footprints.get(t);
        if (band) return { tile: t, ...band };
        if (t.building === "quarryCrane")
          return { tile: t, x, top: y - 91, bottom: y + 15, half: 35 };
        const height = isCraft(t.building)
          ? 65
          : t.building === "tower" || t.building === "manor"
            ? 88
            : t.building === "royalMine"
              ? 54
              : t.building === "mine"
                ? 35
                : 46;
        return { tile: t, x, top: y - height, bottom: y + 15, half: 31 };
      });
    // A warning belongs to its building, not to every disconnected road
    // tile. Place it before pricing land so prices can avoid it too.
    for (const marker of warnings) {
      const t = marker.tile!;
      placeRoadWarning(marker, buildings);
      const { x, bottom } = marker;
      const sign = this.add.image(x, bottom, roadWarning(this.textures)).setOrigin(0.5, 1);
      if (this.tool === "inspect")
        sign.setInteractive({ useHandCursor: true }).setData("tile", t).setData("discovery", true);
      this.world.add(sign);
      this.roadWarnings.push(sign);
      buildings.push(marker);
      occupied.push(marker);
    }
    // Reserve space before laying out frontier prices. A refill should only
    // change a small number and bar, never shift prices or redraw the map.
    const reserves = new Map<Tile, { x: number; y: number }>();
    for (const t of sorted) {
      if (!t.revealed || !isTownCentre(t) || !isConnected(s, t, roads))
        continue;
      const { x, y } = position(townMidpoint(s, t));
      const main = t.building === "manor";
      const ideal = townTops.get(t) ?? townLabelY(
        y,
        main,
        townCells(s, t).length === 4,
        main ? s.level : (t.rank ?? 1),
      );
      let chosen = { x, y: ideal };
      search: for (const dx of [0, -16, 16, -32, 32]) {
        for (const dy of [0, -6, -12, -18, -24, -30]) {
          if (
            !buildings.some(
              (o) =>
                Math.abs(o.x - x - dx) < o.half + RESERVE_WIDTH / 2 + 3 &&
                ideal + dy - 12 < o.bottom &&
                ideal + dy + 18 > o.top,
            )
          ) {
            chosen = { x: x + dx, y: ideal + dy };
            break search;
          }
        }
      }
      const box = {
        tile: t,
        x: chosen.x,
        half: RESERVE_WIDTH / 2 + 2,
        top: chosen.y - 11,
        bottom: chosen.y + 17,
      };
      reserves.set(t, chosen);
      buildings.push(box);
      occupied.push(box);
    }
    const quotes = frontier.map((tile) => {
      const courtyard =
        tile.building === "village" && townCells(s, tile).length === 4;
      const { x, y } = position(townMidpoint(s, tile));
      const { cost, left, remaining } = exploration(s, tile);
      const digits = priceText(s.showLandTotal ? remaining : cost.gold);
      return {
        tile,
        x,
        // The extra depth of the yard leaves room for the price just
        // below the chest. A standalone work bar already fits there.
        y: courtyard && !s.hideLandPrices && isChest(tile.find) ? y + 14 : y,
        courtyard,
        digits,
        width: priceMetrics(digits, false).width,
        meter: !!tile.work || left > 1,
        nearRoof:
          !courtyard && s.level <= 11 && y === -72 && Math.abs(x) === 48,
      };
    });
    if (s.hideLandPrices) {
      const bars = quotes
        .filter((q) => q.meter)
        .map((q) => ({
          ...q,
          y: q.y + (q.courtyard ? 25 : 10),
          width: 40,
          nearRoof: false,
          courtyard: false,
          meterOnly: true,
        }));
      landLabels(bars, buildings).forEach(({ x, y, hidden }, i) => {
        if (!hidden) this.addMeter(bars[i].tile, x, y - 3, 40);
      });
    }
    const positions = s.hideLandPrices ? [] : landLabels(quotes, buildings);
    positions.forEach((slot, i) => {
      if (slot.hidden) return;
      const q = quotes[i];
      const { x, y, compact } = slot;
      if (Math.abs(y - q.y) > 18 || Math.abs(x - q.x) > 16)
        leaders
          .lineStyle(1.75, 0xfde397, 0.95)
          .lineBetween(
            x,
            y,
            q.x + (q.nearRoof ? 14 * Math.sign(q.x) : 0),
            q.y - 7,
          );
      const cy = y - (q.meter ? 3 : 0);
      const price = this.priceLabel(badges, x, cy, q.digits, false, compact)
        .setData("tile", q.tile)
        .setData("price", true);
      this.world!.add(price);
      if (q.meter)
        this.addMeter(q.tile, x, y + (compact ? 6 : 8), 40, price, compact);
      occupied.push(slot);
    });
    for (const t of sorted) {
      const spot = reserves.get(t);
      if (!spot) continue;
      const { x, y } = position(townMidpoint(s, t));
      const wide = townCells(s, t).length === 4;
      const main = t.building === "manor";
      const rank = main ? s.level : (t.rank ?? 1);
      const reminder = !main && !!specialtyRadius(rank) && !t.specialty;
      // When the usual label would cover a neighbour or its price, pin a
      // compact rank marker to the right of this settlement's own doorway.
      const ideal = townTops.get(t) ?? townLabelY(y, main, wide, rank);
      const half = main
        ? rank >= 10
          ? Math.max(46, LEVEL_NAMES[rank - 1].length * 3.4 + 25)
          : 46
        : reminder ? 34 : 31;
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
      const left = compact ? x + (wide ? 72 : 25) : x;
      const top = room ?? y - (wide ? 7 : 19);
      const caption = compact
        ? String(rank)
        : main
          ? LEVEL_NAMES[rank - 1] + "  ·  " + rank
          : "Ур. " + rank;
      const sign = townSign(this, this.world, t, GAME_FONT, COIN, caption,
        { x: left, y: top }, spot, reminder);
      this.townSigns.set(t, sign);
      sign.update(goldReserve(s, t));
      occupied.push({
        x: left,
        top: top - 10,
        bottom: top + 16,
        half: (compact ? 14 : half) + (reminder ? 6 : 0),
      });
    }
    if (this.tool !== "road") {
      const marked = new Set<Tile>();
      for (const tower of towers) {
        const found = towerDiscovery(s, tower, roads);
        if (!found) continue;
        const to = townCentre(s, found);
        if (marked.has(to)) continue;
        marked.add(to);
        const p = position(townMidpoint(s, to));
        if (visible(p.x, p.y, W, H * 2)) {
          const y =
            p.y -
            (to.building === "village" && townCells(s, to).length === 4
              ? 61
              : canReveal(s, to, this.landscape?.reach)
                ? 36
                : lostSite(s, to)
                  ? 24
                  : 45);
          const pin = this.add
            .image(p.x, y, this.textureKey("interest"))
            .setDisplaySize(28, 31)
            .setInteractive({ useHandCursor: true })
            .setData("tile", to)
            .setData("discovery", true);
          this.world.add(pin);
        }
      }
      for (const t of sorted) {
        if (!t.revealed || !t.tier || industryArt(s, t)) continue;
        const p = position(t);
        // Legacy building ranks use icons independent of font coverage.
        const count = t.tier - 1;
        const left = p.x + 18 - count * 5;
        this.world.add(
          this.add.rectangle(p.x + 18, p.y - 2, count * 10 + 8, 14, 0x424d37),
        );
        for (let i = 0; i < count; i++)
          this.world.add(
            this.add.star(left + i * 10 + 5, p.y - 2, 5, 2.4, 5, 0xffdf81),
          );
      }
    }
    this.scopeObstacles = occupied;
    if (this.tool === "road") {
      this.preview = this.add.graphics();
      this.world.addAt(this.preview, this.world.getIndex(objects));
      if (this.roadStart) this.drawEndpoints(this.roadStart, buildings, leaders);
      this.showPlan(this.plan);
    }
    this.drawSelection();
  }

  private drawEndpoints(
    start: Tile,
    buildings: LabelObstacle[],
    leaders: Phaser.GameObjects.Graphics,
  ) {
    const s = this.state();
    const choices = roadChoices(s, start, this.paved);
    const g = this.add.graphics();
    this.world!.addAt(g, this.world!.getIndex(this.preview!));
    const squares = new Set<Tile>();
    for (const plan of choices.values())
      for (const t of plan.sites) squares.add(t);
    for (const t of squares) {
      const color = t.terrain === "water" ? 0x8fe6fb : 0xffe6a1;
      g.fillStyle(color, 0.25)
        .lineStyle(2, color)
        .fillPoints(diamond(t), true)
        .strokePoints(diamond(t), true);
    }
    const crossings = bridgePreviews(choices);
    const obstacles = [
      ...buildings,
      ...this.scopeObstacles.filter((b) => !b.tile),
    ];
    for (const [water, plan] of crossings) {
      const { x, y } = position(water);
      const img = this.spanPreview(
        bridgeTexture({ bridgeAxis: plan.axis, paved: plan.paved }),
      );
      img.setPosition(x, y);
      this.crossingHints.set(water, img);
      protectTexture(img.texture, obstacles, x - 50, y - 40);
    }
    // At a bend the rails can extend into the price on the preceding
    // bank. Reserve that silhouette now so no tap target moves on hover.
    for (const t of choices.keys()) {
      if (t.terrain === "water") continue;
      const bridgeAxis = t.x === start.x ? "x" : "y";
      for (const sign of [-1, 1]) {
        const dx = bridgeAxis === "x" ? sign : 0;
        const dy = bridgeAxis === "y" ? sign : 0;
        const water = getTile(s, t.x + dx, t.y + dy);
        if (
          !water?.revealed ||
          water.terrain !== "water" ||
          water.building ||
          isOpenWater(water)
        )
          continue;
        const bank = getTile(s, water.x + dx, water.y + dy);
        if (!bank?.revealed || bank.terrain === "water") continue;
        const { x, y } = position(water);
        const key = bridgeTexture({ bridgeAxis, paved: this.paved });
        protectTexture(
          this.textures.get(this.textureKey(key)),
          obstacles,
          x - 50,
          y - 40,
        );
      }
    }
    const labels = this.add.graphics();
    this.world!.add(labels);
    const quote = (tile: Tile, plan?: RoadPlan) => {
      const digits = plan ? String(plan.price) : null;
      return {
        ...position(tile),
        tile,
        digits,
        width: priceMetrics(digits, true).width,
        meter: false,
      };
    };
    const endpoints = [start, ...choices.keys()]
      .filter(
        (t) =>
          !crossings.has(t) &&
          !isPassage(t) &&
          !(t === start ? isSettlement(t) : carriesRoad(t)),
      )
      .map((t) => quote(t, choices.get(t)));
    const show = (
      p: ReturnType<typeof quote>,
      slot: ReturnType<typeof landLabels>[number],
    ) => {
      const { x, y } = slot;
      obstacles.push(slot);
      if (Math.abs(y - p.y) > 18 || Math.abs(x - p.x) > 16) {
        const dy = crossings.has(p.tile) ? Math.sign(y - p.y) * 16 : 0;
        leaders.lineStyle(1.75, 0xfde397, 0.95).lineBetween(x, y, p.x, p.y + dy);
      }
      const label = this.priceLabel(labels, x, y, p.digits, true)
        .setData("endpoint", true)
        .setData("tile", p.tile);
      this.world!.add(label);
    };
    landLabels(endpoints, obstacles).forEach((slot, i) => {
      if (!slot.hidden) show(endpoints[i], slot);
    });
    // The span is an endpoint in its own right. Keep its quote off the
    // deck and independently tappable from a longer road to the far bank.
    for (const [water, plan] of crossings) {
      const p = quote(water, plan);
      // Centre the 20px hit area between rows, leaving the neighbouring
      // cell centres available for other routes even on a bend.
      for (const rows of [1.5, -1.5, -2.5, 2.5, 3.5, -3.5]) {
        const [slot] = landLabels([{ ...p, y: p.y + rows * H }], obstacles);
        if (slot.hidden || Math.abs(slot.y % H) !== H / 2) continue;
        show(p, slot);
        break;
      }
    }
  }

  // The text box covers the coin too, so both halves share one tap target.
  private priceLabel(
    frame: Phaser.GameObjects.Graphics,
    x: number,
    y: number,
    digits: string | null,
    road: boolean,
    compact = false,
  ) {
    const { width, size } = priceMetrics(digits, road);
    const left = x - width / 2;
    const h = compact ? 16 : 20;
    const iconSize = compact ? 14 : 16;
    frame
      .fillStyle(0x48251b, 0.75)
      .fillRoundedRect(left - 1, y - h / 2, width + 2, h + (compact ? 1 : 2), 8)
      .fillStyle(road ? 0x254437 : 0xfff3cd)
      .fillRoundedRect(left, y - h / 2, width, h, 7)
      .lineStyle(1, road ? 0xc99748 : 0xd39b49)
      .strokeRoundedRect(left, y - h / 2, width, h, 7);
    if (digits)
      this.world!.add(
        this.add.image(left + 11, y, COIN).setDisplaySize(iconSize, iconSize),
      );
    return this.add
      .text(x, y, digits ?? "А", {
        fontFamily: GAME_FONT,
        fontStyle: "bold",
        fontSize: (compact ? Math.min(12, size) : size) + "px",
        color: road ? "#fff6ce" : "#583319",
        resolution: 2,
        fixedWidth: width,
        fixedHeight: 20,
        metrics: { ascent: size === 11 ? 14 : 14.5, descent: 5, fontSize: 20 },
        align: "center",
        padding: digits ? { left: 20, right: 3 } : {},
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });
  }

  private addMeter(
    t: Tile,
    x: number,
    y: number,
    width: number,
    price?: Phaser.GameObjects.Text,
    compact = false,
  ) {
    const meter = this.add.graphics({ x, y });
    if (compact) meter.setScale(1, 0.625);
    this.meters.set(t, { meter, width, price });
    this.world!.add(meter);
    this.updateMeter(t);
  }
  // Only repaint the small bars whose balances actually changed. The
  // terrain, object list and camera stay untouched during a recharge.
  public rechargeMeters() {
    let changed = false;
    for (const [town, sign] of this.townSigns) {
      if (sign.partial && sign.update(goldReserve(this.state(), town))) changed = true;
    }
    return changed;
  }
  public updateMeter(t: Tile) {
    t = townCentre(this.state(), t);
    const s = this.state();
    if (t.revealed) {
      this.townSigns.get(t)?.update(goldReserve(s, t));
      return;
    }
    const bar = this.meters.get(t);
    if (!bar) return;
    const { meter, width } = bar;
    const top = 0;
    const land = exploration(s, t);
    // The last tap can use fewer points. A partial tap does not redraw the map.
    bar.price?.setText(priceText(s.showLandTotal ? land.remaining : land.cost.gold));
    const total = land.total;
    const done = t.work ?? 0;
    if (!total || (s.hideLandPrices && !done)) return;
    const start = -width / 2;
    meter
      .clear()
      .fillStyle(0x263e37)
      .fillRoundedRect(start - 1, top - 1, width + 2, 8, 4);
    meter
      .fillStyle(0x57695a)
      .fillRoundedRect(start, top, width, 6, 3);
    const fill = width * Math.min(1, done / total);
    if (fill) {
      meter
        .fillStyle(0xffc337)
        .fillRoundedRect(start, top, fill, 6, Math.min(3, fill / 2));
      meter.fillStyle(0xffeda0).fillRect(start, top + 1, fill, 1.5);
    }
    if (total <= 8) {
      meter.fillStyle(0x2d453e, 0.68);
      for (let i = 1; i < total; i++)
        meter.fillRect(start + (i * width) / total, top, 1, 6);
    }
  }

  public floating(t: Tile, text: string) {
    if (!this.ready || this.overview || this.still) return;
    this.requestFrame?.(800);
    const p = position(this.surveyed(t) ? townMidpoint(this.state(), t) : t);
    const label = this.add
      .text(p.x, p.y - 35, text, {
        fontFamily: GAME_FONT,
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

  private drawTownScope(g: Phaser.GameObjects.Graphics, t: Tile) {
    const marks = this.scopeMarkers?.clear();
    const info = this.landscape;
    if (!marks || !info || this.overview) return;
    const s = info.state;
    const planting =
      this.tool === "forest" && (s.level === 4 || s.level === 10);
    if (
      !planting &&
      (this.tool !== "inspect" || !t.revealed || !isSettlement(t))
    )
      return;
    const scope =
      !planting && t.building === "village"
        ? villageScope(s, t, info, this.viewingVillageTask)
        : capitalScope(s, info, this.drawnTiles);
    if (!scope) return;
    const zone = new Set(scope.zone);
    const rim = scope.active ? 0x95ffe1 : 0xf6e8be;
    const lineScale = Math.min(2, Math.max(1, 0.9 / this.cameras.main.zoom));
    // North, east, south, west share the following diamond edges in screen space.
    const offsets = [
      [0, -1],
      [1, 0],
      [0, 1],
      [-1, 0],
    ];
    const territory =
      !planting && t.building === "manor" && (s.level === 2 || s.level === 5);
    for (const cell of zone) {
      const corners = diamond(cell);
      if (cell.revealed && !territory)
        g.fillStyle(rim, scope.active ? 0.13 : 0.08).fillPoints(corners, true);
      for (let i = 0; i < 4; i++) {
        const [dx, dy] = offsets[i];
        const neighbour = getTile(s, cell.x + dx, cell.y + dy);
        if (neighbour && (territory ? neighbour.revealed : zone.has(neighbour)))
          continue;
        const a = corners[i],
          b = corners[(i + 1) % 4];
        g.lineStyle(4.5 * lineScale, 0x164537, 0.88).lineBetween(
          a.x,
          a.y,
          b.x,
          b.y,
        );
        g.lineStyle(2.3 * lineScale, rim, 1).lineBetween(a.x, a.y, b.x, b.y);
      }
    }
    for (const cell of scope.marked) {
      const points = footprint(s, cell);
      const c = position(townMidpoint(s, cell));
      g.fillStyle(0xd0ff89, 0.29)
        .fillPoints(points, true)
        .lineStyle(2.4, 0x255e39, 1)
        .strokePoints(points, true)
        .lineStyle(1.7, 0xfff598, 1)
        .strokePoints(
          points.map((p) => {
            return { x: c.x + (p.x - c.x) * 0.92, y: c.y + (p.y - c.y) * 0.92 };
          }),
          true,
        );
      const r = Math.min(1.6, Math.max(1, 0.78 / this.cameras.main.zoom));
      // Try both sides of the crown so the check clears nearby roofs and labels.
      let x = points[2].x,
        y = points[2].y - 10;
      if (cell.terrain === "forest") {
        const radius = 8 * r;
        const offsets = [
          [12, -12],
          [-12, -12],
          [10, -25],
          [-10, -25],
          [19, 0],
          [-19, 0],
          [0, 2],
        ];
        const [dx, dy] =
          offsets.find(
            ([a, b]) =>
              !this.scopeObstacles.some(
                (o) =>
                  Math.abs(c.x + a - o.x) < o.half + radius &&
                  c.y + b + radius > o.top &&
                  c.y + b - radius < o.bottom,
              ),
          ) ?? offsets[0];
        x = c.x + dx;
        y = c.y + dy;
      }
      marks
        .fillStyle(0x184336)
        .fillCircle(x, y, 7.8 * r)
        .lineStyle(1.35 * r, 0xfff4b4)
        .strokeCircle(x, y, 7 * r)
        .lineStyle(2.2 * r, 0xf5ffb6)
        .strokePoints(
          [
            { x: x - 3.7 * r, y: y - 0.2 * r },
            { x: x - r, y: y + 2.6 * r },
            { x: x + 3.9 * r, y: y - 2.8 * r },
          ],
          false,
        );
    }
  }

  private drawSelection() {
    this.requestFrame?.();
    if (!this.highlight) return;
    const g = this.highlight.clear();
    if (!this.selected || this.tool === "clear") this.scopeMarkers?.clear();
    const t = this.selected;
    if (!t) return;
    if (this.tool === "clear") {
      g.lineStyle(3, 0xe85e36, 1).strokePoints(diamond(t), true);
      return;
    }
    const kind = t.building ?? this.tool;
    this.drawTownScope(g, t);
    if (this.tool === "inspect" && !this.overview && t.revealed && t.building) {
      const plan = repairPlan(this.state(), t);
      if (plan) {
        this.traceNewRoad(g.lineStyle(3, 0xba5833, 0.8), plan);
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
      t.revealed &&
      kind === "windmill" &&
      this.tool === "inspect" &&
      !this.overview
    ) {
      const s = this.state();
      const { active, fields } = millReport(s, t, stats(s));
      const r = WINDMILL_RADIUS;
      const edge = [
        diamond({
          x: Math.max(-WORLD_RADIUS, t.x - r),
          y: Math.max(-WORLD_RADIUS, t.y - r),
        })[0],
        diamond({
          x: Math.min(WORLD_RADIUS, t.x + r),
          y: Math.max(-WORLD_RADIUS, t.y - r),
        })[1],
        diamond({
          x: Math.min(WORLD_RADIUS, t.x + r),
          y: Math.min(WORLD_RADIUS, t.y + r),
        })[2],
        diamond({
          x: Math.max(-WORLD_RADIUS, t.x - r),
          y: Math.min(WORLD_RADIUS, t.y + r),
        })[3],
      ];
      const color = active ? 0xffde69 : 0xc4eaff;
      g.lineStyle(4, 0x57341c, 0.8).strokePoints(edge, true);
      g.lineStyle(2, color, 1).strokePoints(edge, true);
      for (const plot of fields) {
        const points = diamond(plot, 0.89);
        g.fillStyle(color, 0.27)
          .fillPoints(points, true)
          .lineStyle(4, 0x623612, 0.75)
          .strokePoints(points, true)
          .lineStyle(2, color, 1)
          .strokePoints(points, true);
      }
    }
    if (
      kind === "tower" &&
      this.tool !== "road" &&
      !this.overview &&
      t.revealed &&
      t.terrain === "hill" &&
      !isMountain(t)
    ) {
      const s = this.state();
      const { active, extra } = towerPreview(s, t);
      const r = towerRadius(s);
      const left = Math.max(-WORLD_RADIUS, t.x - r),
        right = Math.min(WORLD_RADIUS, t.x + r);
      const top = Math.max(-WORLD_RADIUS, t.y - r),
        bottom = Math.min(WORLD_RADIUS, t.y + r);
      const outer = [
        diamond({ x: left, y: top })[0],
        diamond({ x: right, y: top })[1],
        diamond({ x: right, y: bottom })[2],
        diamond({ x: left, y: bottom })[3],
      ];
      const color = active ? 0xffd679 : 0xe3edf5;
      g.fillStyle(color, t.building ? 0.09 : 0.22);
      for (const cell of extra) g.fillPoints(diamond(cell), true);
      g.lineStyle(4, 0x364332, 0.7).strokePoints(outer, true);
      g.lineStyle(2, color, 0.96).strokePoints(outer, true);
    }
    if (
      kind === "house" &&
      this.tool !== "road" &&
      !this.overview &&
      t.revealed &&
      t.terrain === "grass"
    ) {
      const s = this.state();
      const { workplaces } = housePreview(s, t);
      for (const cell of area(s, t, HOUSE.radius)) {
        if (cell === t || !cell.revealed) continue;
        const active = workplaces.has(cell);
        const color = active ? 0xffcf4b : 0xf9f4de;
        g.fillStyle(color, active ? 0.3 : 0.06)
          .lineStyle(active ? 3 : 1, color, 0.94)
          .fillPoints(diamond(cell), true)
          .strokePoints(diamond(cell), true);
      }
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
      for (const cell of area(s, t, productionRadius(s, kind))) {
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
    const known = this.surveyed(t);
    const points = known ? footprint(this.state(), t) : diamond(t);
    if (known && this.tool === "road" && (isSettlement(t) || isPassage(t))) {
      this.highlight.lineStyle(2, 0xffe6a1).strokePoints(points, true);
      return;
    }
    this.highlight.fillPoints(points, true).strokePoints(points, true);
    this.highlight.lineStyle(3, 0xfff4bd, 1).strokePoints(points, true);
  }
  public festival(t: Tile) {
    this.requestFrame?.(this.still ? 100 : 2500);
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
      this.still,
      this.objects,
    );
  }
  public restorePulse(t: Tile) {
    if (!this.ready || this.overview || this.still) return;
    const p = position(t);
    this.restoration.add(this, p.x, p.y, t.revealed);
    this.requestFrame?.(t.revealed ? 720 : 540);
  }
  public burst(t: Tile) {
    if (!this.ready || this.still) return;
    this.requestFrame?.(750);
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
