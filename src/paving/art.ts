import type Phaser from "phaser";
import { nearest } from "../pixel-sprites";
import { staticTexture } from "../static-texture";
import { courtyardStyle } from "../town-art";
import {
  directions,
  getTile,
  isSettlement,
  streetLink,
  type State,
  type Tile,
} from "../world";
import { stoneFloor } from "./gates";

// A finish belongs to the existing road or span. Ground, depth, traffic and
// which sides actually connect are still controlled by the map renderer.
type Surface = { paved?: boolean };
type Span = Pick<Tile, "bridgeAxis"> & Surface;
export function bridgeTexture(t: Span, part: "whole" | "deck" | "rail" = "whole") {
  const name = (t.paved ? "paved-bridge-" : "bridge-") + (t.bridgeAxis ?? "x");
  return part === "whole" ? name : name + "-" + part;
}

export const ROAD_ATLAS = "limestone-01";
export const DIRT_ATLAS = "limestone-01-dirt";

// An approach under a workshop follows its street to the doorstep. If it
// touches both finishes, its dirt-facing tips use the same cut as a junction.
export function roadSurface(s: State, t: Tile & Surface, mask: number) {
  const road = t.building === "road";
  if ((road && !t.paved) || isSettlement(t)) return;
  let stone = road && !!t.paved;
  let dirt = 0;
  for (const [i, [dx, dy]] of directions.entries()) {
    if (!(mask & (1 << i))) continue;
    const n: (Tile & Surface) | undefined = getTile(s, t.x + dx, t.y + dy);
    if (!n?.revealed) continue;
    if (n.building === "road") {
      if (n.paved) stone = true;
      else dirt |= 1 << i;
    } else if (isSettlement(n)) {
      const { alternate, withYard, level } = courtyardStyle(s, n);
      if (!withYard || !stoneFloor(alternate, level)) dirt |= 1 << i;
    }
  }
  return stone ? { mask, dirt } : undefined;
}

// Only bake masks that occur on the map. All parts are copied at native
// resolution before the map's distance filter is applied to the result.
export function roadTexture(scene: Phaser.Scene, s: State, t: Tile, mask: number) {
  const surface = roadSurface(s, t, mask);
  if (!surface) return "track-" + mask;
  const { dirt } = surface;
  const name = "limestone-" + mask + "-" + dirt;
  const textures = scene.textures;
  if (!textures.exists(name)) {
    staticTexture(textures, name, 100, 58, (c) => {
      const draw = (key: string, index: number) => {
        const sheet = textures.get(key).getSourceImage() as HTMLImageElement;
        c.drawImage(sheet, (index % 4) * 100, (index >> 2) * 58, 100, 58, 0, 0, 100, 58);
      };
      draw(ROAD_ATLAS, mask);
      for (let i = 0; i < 4; i++) if (dirt & (1 << i)) draw(DIRT_ATLAS, i);
    }).setFilter(nearest);
  }
  return name;
}

// Existing inspector code reads one complete canvas by key. Composite the
// actual junction over the same grass tile as the original dirt-road card.
export function pavingCard(scene: Phaser.Scene, s: State, t: Tile & Surface) {
  if (!t.paved) return;
  if (t.building === "bridge") return bridgeTexture(t);
  if (t.building !== "road" || !scene.textures?.exists("grass0")) return;
  let mask = 0;
  for (const [i, [dx, dy]] of directions.entries()) {
    const n = getTile(s, t.x + dx, t.y + dy);
    if (n?.revealed && n.building !== "shipyard" && streetLink(t, n))
      mask |= 1 << i;
  }
  const key = roadTexture(scene, s, t, mask);
  const name = "paved-road-" + key;
  if (!scene.textures.exists(name)) {
    staticTexture(scene.textures, name, 100, 58, (c) => {
      for (const layer of ["grass0", key]) {
        const canvas = scene.textures.get(layer).getSourceImage() as HTMLCanvasElement;
        c.drawImage(canvas, 0, 0);
      }
    }).setFilter(nearest);
  }
  return name;
}
