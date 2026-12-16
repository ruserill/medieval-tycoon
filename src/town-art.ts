import {
  cottage,
  flag,
  turret,
  fruitTree,
  stall,
  villageWell,
} from "./town-parts";
import { hamlet } from "./hamlet";
import type Phaser from "phaser";
import { pixelKit, paintCapital, paintVillage, nearest } from "./pixel-sprites";
import { type Ctx, type Point, ellipse, line, poly } from "./drawing";
import { type State, type Tile, BANNERS, townCentre } from "./world";

export const TOWN_WIDTH = 204,
  TOWN_HEIGHT = 194,
  TOWN_GROUND = 142;
export function capitalArt(c: Ctx, level: number, colour: string) {
  if (level < 10) {
    hamlet(c, level);
    flag(c, -9, -41, colour, 1.08);
    return;
  }
  // The paths painted on the terrain already run between all four cells.
  // Leave their eight street ends open as real entrances to this yard.
  const walls = level >= 7;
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

  if (level < 5) {
    cottage(c, 0, -8, 0.91 + level * 0.054, "clay", level >= 3);
    flag(
      c,
      -9,
      -8 - (0.91 + level * 0.054) * (level >= 3 ? 62 : 50),
      colour,
      0.95,
    );
  } else {
    turret(c, 0, -11, 0.86 + (level - 5) * 0.064, "blue", colour);
    cottage(c, -19, -1, 0.78, "clay", true);
    cottage(c, 18, -2, 0.75, "green", true);
  }
  if (level >= 6)
    turret(c, -46, 3, 0.69, "blue", level === 9 ? colour : undefined);
  else if (level >= 2) cottage(c, -45, 6, 0.64, "straw");
  else fruitTree(c, -49, -4, 1.24);
  if (walls) turret(c, 46, 3, 0.72, "blue", level === 9 ? colour : undefined);
  else if (level >= 3) cottage(c, 44, 7, 0.6, "clay");
  else {
    fruitTree(c, 44, -7, 1.3);
    fruitTree(c, 54, 1, 0.84);
  }
  if (level >= 4) stall(c, -26, 14, 0.86, colour);
  else fruitTree(c, -37, 11, 0.72);
  if (level >= 8) {
    turret(c, 0, 30, 0.56, level === 9 ? "clay" : "blue");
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
// Cache only the ranks, occupations and flags that are actually in use.
export function townTexture(scene: Phaser.Scene, s: State, t: Tile) {
  const centre = townCentre(s, t);
  const capital = centre.building === "manor";
  const level = capital ? s.level : centre.revealed ? (centre.rank ?? 1) : 0;
  const name = `town-${centre.building}-${level}-${capital ? s.banner : (centre.specialty ?? "yard")}`;
  if (!scene.textures.exists(name)) {
    const draw = pixelKit(scene);
    const resolution = draw ? 1 : 2;
    const tex = scene.textures.createCanvas(
      name,
      TOWN_WIDTH * resolution,
      TOWN_HEIGHT * resolution,
    )!;
    const c = tex.context;
    c.scale(resolution, resolution);
    c.translate(TOWN_WIDTH / 2, TOWN_GROUND);
    const colour = BANNERS[s.banner][1];
    if (draw) {
      if (capital) paintCapital(c, draw, level, colour);
      else paintVillage(c, draw, level, centre.specialty);
    } else if (capital) capitalArt(c, level, colour);
    else hamlet(c, level, centre.specialty);
    tex.refresh();
    if (draw) tex.setFilter(nearest);
  }
  return name;
}
