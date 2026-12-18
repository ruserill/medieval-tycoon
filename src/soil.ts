import type { State, Tile } from "./world.ts";
import type { Price } from "./levels.ts";
import { RIFT_FILL_COST } from "./chapter-studies.ts";
import { isChest, SALVAGE } from "./find-data.ts";

export const IRRIGATION_LEVEL = 9;
type Rift = keyof typeof RIFT_FILL_COST;
export type Soil = "sand" | "desert" | "swamp" | "rockSwamp" | Rift;
export const SOIL_NAME = {
  sand: "Песок", desert: "Пустыня", swamp: "Болото", rockSwamp: "Каменистое болото",
  smallRift: "Малый разлом", largeRift: "Большой разлом",
} as const;

export function riftPlot(t: Tile): t is Tile & { soil: Rift } {
  return t.terrain === "grass" && t.biome === "meadow" &&
    (t.soil === "smallRift" || t.soil === "largeRift");
}

// Empty dunes and bogs on old maps use the same actions. Already placed
// buildings, roads and planted forests stay intact across a save migration.
export function soilAt(t: Tile): Soil | undefined {
  if (t.terrain !== "grass") return;
  if (riftPlot(t)) return t.soil;
  if (t.biome === "sand") return t.soil === "desert" ? "desert" : "sand";
  if (t.biome === "marsh") return t.soil === "rockSwamp" ? "rockSwamp" : "swamp";
}
export function swampPlot(t: Tile) {
  return t.terrain === "grass" && t.biome === "marsh";
}

const charges: Record<Soil, Price> = {
  sand: { gold: 35000, wood: 0, food: 0 },
  desert: { gold: 24000, wood: 0, food: 0 },
  swamp: { gold: 0, clay: 5, wood: 0, food: 0 },
  rockSwamp: { gold: 55000, clay: 4, wood: 0, food: 0 },
  ...RIFT_FILL_COST,
};

export function soilLock(s: State, soil: Soil) {
  if (soil === "smallRift" || soil === "largeRift")
    return s.improvements.riftFill ? null : "Нужно исследование «Засыпка разломов».";
  if (soil === "swamp" || soil === "rockSwamp")
    return s.improvements.earthworks ? null : "Нужно исследование «Землекопы».";
  return s.level < IRRIGATION_LEVEL ? "Орошение откроется на 9-м уровне." : null;
}

export function groundPlan(s: State, t: Tile) {
  const soil = soilAt(t);
  if (!soil || t.find || !t.revealed || t.partOf !== undefined ||
      (t.building && (t.building !== "road" || riftPlot(t)))) return;
  return {
    soil, name: SOIL_NAME[soil], cost: charges[soil],
    action: riftPlot(t) ? "Засыпать" : swampPlot(t) ? "Осушить" : "Оросить",
    result: soil === "sand" ? "Пустыня" : "Луг",
    lock: soilLock(s, soil),
  };
}

// Gardening combines all necessary terrain actions and one planting into
// a single quote. Neither the work nor payment starts on a shortfall.
export function plantingCost(s: State, t: Tile, price: Price): Price {
  if (!s.improvements.gardening) return price;
  const soil = soilAt(t);
  const rubble = t.find === "rubble" ? SALVAGE.rubble.price : 0;
  if (!soil && !rubble) return price;
  const cost = { ...price, gold: price.gold + rubble };
  if (soil) {
    cost.gold += charges[soil].gold;
    if (soil === "sand") cost.gold += charges.desert.gold;
    if (charges[soil].clay) cost.clay = charges[soil].clay;
  }
  return cost;
}

// Only valid transformations of a generated plot can change its biome.
// The distinct marker keeps the count of filled rifts after planting or building.
export function restoreSoil(s: State, t: Tile, base: Tile) {
  const soil = soilAt(base);
  const rift = riftPlot(base);
  if (rift && t.find && (t.revealed || !isChest(t.find))) return false;
  if (t.soil === "cleared" || t.soil === "filledRift")
    return !!soil && (t.soil === "filledRift") === rift && t.revealed && t.biome === "meadow" &&
      (t.terrain === "grass" || t.terrain === "forest") &&
      !soilLock(s, soil);
  if (t.biome !== undefined && t.biome !== base.biome) return false;
  if (base.biome) t.biome = base.biome;
  if (t.soil !== base.soil &&
      !(soil === "sand" && t.soil === "desert" && t.revealed && s.level >= IRRIGATION_LEVEL))
    return false;
  if (rift && (t.fallow || t.building)) return false;
  if (soil && (s.geography ?? 1) >= 4 && (t.terrain !== "grass" ||
      (t.building && (t.building !== "road" || swampPlot(base))))) return false;
  return true;
}
