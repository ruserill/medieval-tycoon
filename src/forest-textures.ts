import { position, terrainVariant } from "./drawing.ts";
import type { ForestLevel } from "./levels.ts";
import type { Tile } from "./world.ts";

export const FOREST_CAPTIONS: Record<ForestLevel, string> = {
  1: "1 дерево",
  2: "3 дерева",
  3: "5 деревьев",
  4: "Сплошная чаща",
  5: "Тёмная крона",
};

export function forestFrame(
  kind: "forest" | "pines",
  level: number,
  variant: number,
) {
  return kind + (level > 1 ? level : "") + (variant ? "-" + variant : "");
}

// Unlock notices have no plot, so they show the first arrangement.
export function forestPreview(level = 1, variant = 0) {
  return forestFrame("pines", level, variant);
}

// Coordinates select the same stand of spruces on the map and in every preview.
export function forestTexture(t: Tile, level = t.forestLevel ?? 1) {
  return forestPreview(level, terrainVariant(position(t)));
}

export const FOREST_GROUND = { forest: 102, pines: 98 };
export function forestFamily(key: string) {
  if (key.startsWith("forest")) return "forest";
  if (key.startsWith("pines")) return "pines";
}

// Show the real ground plane under a stand of trees in the inspector, the
// upgrade dialog and the art sheet. Omit unused sky above the younger trees.
export function forestTile(
  key: string,
  source: (name: string) => HTMLCanvasElement,
  grass = 0,
) {
  const kind = forestFamily(key);
  if (!kind) return source(key);
  const tile = document.createElement("canvas");
  const level = key[kind.length];
  const y = level === "5" ? 96 : level === "4" ? 72 : 56;
  tile.width = 112;
  tile.height = y + 36; // 24 px to the tip, 11 px of earth and a transparent row.
  const c = tile.getContext("2d")!;
  c.imageSmoothingEnabled = false;
  for (const layer of ["grass" + grass, "turf-1", "turf--1"])
    c.drawImage(source(layer), 6, y - 26);
  c.drawImage(source(key), 0, y - FOREST_GROUND[kind]);
  return tile;
}
