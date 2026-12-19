import Phaser from "phaser";
import { ShoalPlayer, installBank, intervalMs, period } from "./shoals";
import { ValleyScene } from "../scene";
import { startingTerrain, getTile, extendWorld, type Tile } from "../world";
import { position } from "../drawing";
import { paintPath } from "./approach";
import { plan, type Site } from "./plan";
import { FISH_START, ACTOR_ORDER, FISHING_GROUP, type Stock } from "./placement";
import marketBoatURL from "./atlas/west-L06.png?url";
import marketFishURL from "./atlas/west-swim.png?url";
import nearURL from "./atlas/inshore.png?url";
import wharfURL from "./atlas/A2-atlas.png?url";
import boatURL from "./atlas/L06-atlas.png?url";
import fishURL from "./atlas/swim.png?url";

const query = new URLSearchParams(location.search);
// The harbour animation study uses fixed docks on the version 5 shore.
const state = startingTerrain(Date.now(), 42, 5);
state.level = 11;
state.animationsOff = true;
for (const t of state.tiles) t.revealed = true;
extendWorld(state, state.tiles);
for (const t of state.tiles) t.revealed = true;
state.explored = state.tiles.length;
const at = (x: number, y: number) => getTile(state, x, y)!;
for (let x = 10; x <= 16; x++) {
  const t = at(x, 15);
  if (t.terrain === "forest") t.terrain = "grass";
  t.building = "road";
}
const zoom = Number(query.get("zoom") || 1.9);
const home = {
  x: Number(query.get("x") || 17.65),
  y: Number(query.get("y") || 15.05),
};
const fetchImage = async (src: string) => {
  const img = new Image();
  img.src = src;
  await img.decode();
  return img;
};
type Pair = readonly [number, number];
const dock = {x: 17, y: 15};
const positions = {
  open: {x: 19, y: 15},
  close: {x: 18, y: 15},
  left: {x: 17, y: 16},
};
const mode = query.get("site");
const positionKey = mode === "left" || mode === "close" ? mode : "open";
const initial = (query.get("fish") ?? "Р06").replace(/^P/, "Р") as Stock;
const defaultItems: Site[] = mode === "group" ?
  FISHING_GROUP.map(({x, y, id, phase}) => ({x, y, id, phase, boat: query.get("boat") !== "0"})) :
  [{...positions[positionKey], id: Object.hasOwn(FISH_START, initial) ? initial : "Р06", boat: query.get("boat") !== "0"}];
// This page is a developer fixture, separate from the campaign and its save.
// Browser checks can set an exact frame, then read the live layer order.
const world = window as Window & typeof globalThis & {
  terrain: (x: number, y: number) => Tile["terrain"] | undefined;
  sites: ReturnType<typeof plan>;
  pose: (frame: number, sites?: Site[], hide?: boolean) => Promise<void>;
  toggleBoat: (x: number, y: number) => Promise<void>;
  layers: () => ShoalPlayer["layers"];
  keys: () => string[];
  project: (x: number, y: number) => number[];
  actors: () => number;
  isReady: boolean;
};
world.terrain = (x: number, y: number) => at(x, y)?.terrain;
class OccupiedScene extends ValleyScene {
  private player = new ShoalPlayer();
  private sketches?: Phaser.GameObjects.Container;
  private items: Site[] = defaultItems;
  private cursor = 0;
  private ticking?: Phaser.Time.TimerEvent;
  override redraw(tile?: Tile, cameraOnly = false) {
    super.redraw(tile, cameraOnly);
    if (!this.mapReady || this.sketches) return;
    if (!this.textures.exists("quay")) {
      const bake = (
        key: string,
        w: number,
        h: number,
        paint: (c: CanvasRenderingContext2D) => void,
      ) => {
        const tex = this.textures.createCanvas(key, w, h)!;
        tex.context.imageSmoothingEnabled = false;
        tex.context.canvas.dataset.sprite = key;
        paint(tex.context);
        tex.refresh();
        tex.setFilter(1);
      };
      installBank(this.textures, "quay", wharf);
      installBank(this.textures, "seiner", boat);
      installBank(this.textures, "stock", fish);
      installBank(this.textures, "inshore", inshore);
      installBank(this.textures, "west-seiner", marketBoat);
      installBank(this.textures, "west-stock", marketFish);
      bake("shore-entry", 112, 119, (c) => {
        c.translate(56, 98);
        paintPath(c);
      });
    }
    const stage = (this.sketches ??= this.add.container());
    const put = (
      x: number,
      y: number,
      key: string,
      shift: Pair = [0, 0],
      first = 0,
      phase = 0,
    ) => {
      const p = position({ x, y }),
        stock = key === "stock" || key === "inshore" || key === "west-stock",
        moving = stock || key === "quay" || key === "seiner" || key === "west-seiner";
      const img = this.add
        .image(p.x + shift[0], p.y + shift[1], key, moving ? first : undefined)
        .setOrigin(0.5, stock ? 0.5 : 98 / 119);
      stage.add(img);
      if (moving) this.player.bind(img, first, phase);
      return img;
    };
    const show = (n: number) => {
      this.cursor = n;
      this.player.frame(n);
    };
    const configure = (list: Site[]) => {
      const lineup = plan(list, [dock]);
      for (const {x, y} of lineup)
        if (at(x, y)?.terrain !== "water") throw Error("Not water " + [x, y]);
      this.items = list;
      world.sites = lineup;
      stage.removeAll(true);
      this.player.clear();
      put(16, 15, "shore-entry");
      const actors: { x: number; y: number; draw: () => void }[] = [
        { ...dock, draw: () => put(dock.x, dock.y, "quay") },
        { x: 15, y: 16, draw: () => put(15, 16, "house") },
        { x: 14, y: 14, draw: () => put(14, 14, "lumber") },
      ];
      for (const {x, y, fish, boat, fishOffset, boatOffset, first, phase} of lineup) {
        put(x, y, fish, fishOffset, first, phase);
        if (boat)
          actors.push({x, y, draw: () => put(x, y, boat, boatOffset, 0, phase)});
      }
      actors.sort(ACTOR_ORDER).forEach((item) => item.draw());
      show(this.cursor);
    };
    configure(this.items);
    world.pose = (n: number, list?: Site[], hide = false) => {
      if (list) configure(list);
      show(n);
      this.player.setVisible(!hide);
      return new Promise<void>((ok) =>
        this.game.events.once(Phaser.Core.Events.POST_RENDER, () => ok()),
      );
    };
    world.toggleBoat = (x: number, y: number) =>
      world.pose(this.cursor, this.items.map(site =>
        site.x === x && site.y === y ? {...site, boat: site.boat === false} : site
      ));
    world.layers = () => this.player.layers;
    world.keys = () => this.textures.getTextureKeys().filter(k =>
      ["quay", "seiner", "stock", "inshore", "west-seiner", "west-stock"].includes(k));
    world.project = (x: number, y: number) => {
      const cam = this.cameras.main,
        p = position({ x, y });
      return [
        Math.round((p.x - cam.worldView.x) * cam.zoom),
        Math.round((p.y - cam.worldView.y) * cam.zoom),
      ];
    };
    world.actors = () => stage.length;
    this.ticking?.remove();
    if (
      query.get("live") === "1" &&
      !matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      this.ticking = this.time.addEvent({
        loop: true,
        delay: intervalMs,
        callback: () => show((this.cursor + 1) % period),
      });
    world.isReady = true;
  }
}
let wharf: HTMLImageElement, boat: HTMLImageElement, fish: HTMLImageElement;
let inshore: HTMLImageElement, marketBoat: HTMLImageElement, marketFish: HTMLImageElement;
Promise.all([
  fetchImage(wharfURL),
  fetchImage(boatURL),
  fetchImage(fishURL),
  fetchImage(nearURL),
  fetchImage(marketBoatURL),
  fetchImage(marketFishURL),
]).then((images) => {
  [wharf, boat, fish, inshore, marketBoat, marketFish] = images;
  const scene = new OccupiedScene(
    () => state,
    () => {},
    { selected: { x: 0, y: 0 }, center: home, zoom },
  );
  new Phaser.Game({
    type: query.has("gl") ? Phaser.WEBGL : Phaser.CANVAS,
    parent: "game",
    backgroundColor: "#e8eddf",
    scale: { mode: Phaser.Scale.RESIZE, width: "100%", height: "100%" },
    scene,
    render: { antialias: true, roundPixels: false },
    fps: { target: 30, forceSetTimeOut: false },
    audio: { noAudio: true },
  });
});
