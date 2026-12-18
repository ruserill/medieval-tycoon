import { staticTexture } from "./static-texture";
import { STONE_END } from "./stone-town";
import {
  cottage,
  flag,
  turret,
  fruitTree,
  stall,
  villageWell,
} from "./town-parts";
import { paintIsoTown } from "./iso-town";
import { CRAFTS, CRAFT_KEYS, MAX_LEVEL } from "./levels";
import { hamlet } from "./hamlet";
import type Phaser from "phaser";
import { pixelKit, paintCapital, paintVillage, nearest } from "./pixel-sprites";
import { type Ctx, type Point, ellipse, line, poly } from "./drawing";
import { type State, type Tile, BANNERS, townCentre } from "./world";

export const TOWN_WIDTH = 204,
  TOWN_HEIGHT = 194,
  TOWN_GROUND = 142;
// The map plays baked sheets. Keep the timing alongside their dimensions
// so it needn't load the gallery's procedural animation code on startup.
export const TOWN_MOTION_FRAMES = 24;
export const TOWN_MOTION_MS = 125;
export const VILLAGE_RUIN = "town-village-0-yard";
export function capitalArt(c: Ctx, level: number, colour: string) {
  if (level < 10) {
    hamlet(c, level);
    flag(c, -9, -41, colour, 1.08);
    return;
  }
  // The atlas-free sketch uses five fixed tower sizes.
  const rank = Math.min(9, 5 + Math.floor((level - 10) / 20));
  // The paths painted on the terrain already run between all four cells.
  // Leave their eight street ends open as real entrances to this yard.
  const walls = rank >= 7;
  poly(
    c,
    [
      [0, -42],
      [84, 0],
      [0, 42],
      [-84, 0],
    ],
    walls ? "#d0bc93" : "#d4ba81",
    "#af9668",
  );
  poly(
    c,
    [
      [0, -37],
      [74, 0],
      [0, 37],
      [-74, 0],
    ],
    walls ? "#ded0ae" : "#dfc894",
  );
  for (let i = 0; i < 78; i++) {
    const x = ((i * 17) % 123) - 61,
      y = ((i * 29) % 65) - 32;
    if (Math.abs(x) + 2 * Math.abs(y) < 72)
      ellipse(c, x, y, 1.8, 0.85, i % 3 ? "#a1754050" : "#fff7c48c");
  }
  for (const sign of [-1, 1]) {
    for (const [a, b] of [
      [4, 15],
      [34, 42],
    ]) {
      const wall = (d: number, h: number): Point => [d * sign, 43 - d / 2 - h];
      if (walls) {
        poly(
          c,
          [wall(a, 0), wall(b, 0), wall(b, 12), wall(a, 12)],
          sign === 1 ? "#c3ab8b" : "#ffe9bd",
          "#907255",
        );
        for (let d = a; d < b; d += 4.5)
          line(c, [wall(d, 11), wall(d, 14)], "#f7deaf", 3.3);
      } else {
        line(c, [wall(a, 4), wall(b, 4)], "#9a5933", 1.9);
        line(c, [wall(a, 5), wall(b, 5)], "#e5b371", 1.2);
        for (let d = a; d <= b; d += 5)
          line(c, [wall(d, 0), wall(d, 7)], "#885331", 2.1);
      }
    }
  }

  turret(c, 0, -11, 0.86 + (rank - 5) * 0.064, "blue", colour);
  cottage(c, -19, -1, 0.78, "clay", true);
  cottage(c, 18, -2, 0.75, "green", true);
  if (rank >= 6)
    turret(c, -46, 3, 0.69, "blue", rank === 9 ? colour : undefined);
  else cottage(c, -45, 6, 0.64, "straw");
  if (walls) turret(c, 46, 3, 0.72, "blue", rank === 9 ? colour : undefined);
  else cottage(c, 44, 7, 0.6, "clay");
  stall(c, -26, 14, 0.86, colour);
  if (rank >= 8) {
    turret(c, 0, 30, 0.56, rank === 9 ? "clay" : "blue");
    stall(c, 28, 14, 0.7, "#408673");
  } else villageWell(c, 10, 19, 0.78);
  for (const side of [-1, 1]) {
    fruitTree(c, side * 64, 3, 0.81, side === -1);
    for (let i = 0; i < 5; i++) {
      const x = side * (45 + i * 4),
        y = 41 - Math.abs(x) * 0.5;
      ellipse(c, x, y, 4.2, 2.1, "#517541");
      ellipse(c, x - 1, y - 2, 3, 1.7, "#95b948");
      ellipse(c, x - 1, y - 2, 1.1, 1.1, i % 2 ? "#fff1c9" : "#f5bb41");
    }
  }
}
const craftMilestones = CRAFT_KEYS.map((craft) => CRAFTS[craft].unlock).sort(
  (a, b) => b - a,
);

// Farmsteads and limestone towns have a new drawing every level.
// Later, each new architectural style and craft shares its texture until
// the next visible milestone. The actual level still drives the interface.
export function townStage(level: number) {
  if (level <= STONE_END || level === MAX_LEVEL) return level;
  const step = level < 100 ? 10 : 20;
  const decade = Math.floor(level / step) * step;
  for (const milestone of craftMilestones) {
    if (level >= milestone) return Math.max(decade, milestone);
  }
  return decade;
}

// The comparison mode changes only the renderer. It never writes to the save.
type TownLook = "yard" | "iso" | "current";
let look: TownLook = "yard";
export function setTownLook(preview: string | null) {
  look = preview === "iso" || preview === "current" ? preview : "yard";
  return look;
}
export function courtyardStyle(s: State, t: Tile) {
  const centre = townCentre(s, t);
  const capital = centre.building === "manor";
  const rank = capital ? s.level : centre.revealed ? (centre.rank ?? 1) : 0;
  const level = townStage(rank);
  const alternate = look !== "current" && rank > 0 && rank <= STONE_END;
  return {
    centre,
    capital,
    level,
    alternate,
    withYard: look === "yard" && level > 0,
  };
}

// Cache only the ranks, occupations and flags that are actually in use.
export function townTexture(scene: Phaser.Scene, s: State, t: Tile) {
  const { centre, capital, level, alternate, withYard } = courtyardStyle(s, t);
  if (level === 0) return VILLAGE_RUIN;
  const prefix = withYard ? "" : look + "-";
  const name = `town-${prefix}${centre.building}-${level}-${capital ? s.banner : (centre.specialty ?? "yard")}`;
  if (!scene.textures.exists(name)) {
    const draw = pixelKit(scene);
    const resolution = alternate || draw ? 1 : 2;
    const tex = staticTexture(
      scene.textures,
      name,
      TOWN_WIDTH * resolution,
      TOWN_HEIGHT * resolution,
      (c) => {
        c.scale(resolution, resolution);
        c.translate(TOWN_WIDTH / 2, TOWN_GROUND);
        const colour = BANNERS[s.banner][1];
        if (alternate) paintIsoTown(c, capital, level, colour, withYard);
        else if (draw) {
          if (capital) paintCapital(c, draw, level, colour, withYard);
          else paintVillage(c, draw, level, centre.specialty, withYard);
        } else if (capital) capitalArt(c, level, colour);
        else hamlet(c, Math.min(20, level), centre.specialty);
      },
    );
    if (alternate || draw) tex.setFilter(nearest);
  }
  return name;
}
