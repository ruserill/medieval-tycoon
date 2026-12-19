import { isSettlement, type State, type Tile } from "./world.ts";

// Early saves remain small, sparse and human-readable. For large kingdoms,
// store each common terrain/building combination once. The dense grid is in
// the same chart order as the save. 0 is fog or an explicit tile record.
type Pattern = Omit<Tile, "x" | "y" | "revealed">;
function describe({ x, y, revealed, ...pattern }: Tile): Pattern {
  return pattern;
}
export function saveTerrain(s: State) {
  if (s.explored <= 6000)
    return { tiles: s.tiles.filter((t) => t.revealed || t.work || t.find) };

  const tiles: Tile[] = [];
  const palette: Pattern[] = [];
  const ids = new Map<string, number>();
  const grid = new Array<number>(s.tiles.length).fill(0);
  for (let i = 0; i < s.tiles.length; i++) {
    const t = s.tiles[i];
    if (!t.revealed && !t.work && !t.find) continue;
    if (!t.revealed || t.work || isSettlement(t)) {
      tiles.push(t);
      continue;
    }
    // Most restored cells carry only terrain. Don't build and stringify
    // hundreds of thousands of identical objects on every settlement tap.
    const simple = !t.building && !t.find && !t.fallow && !t.planted &&
      !t.forestLevel && !t.fish && !t.boat && !t.soil;
    const pattern = simple ? undefined : describe(t);
    const key = pattern ? JSON.stringify(pattern) : t.terrain;
    let id = ids.get(key);
    if (!id) {
      id = palette.push(pattern ?? { terrain: t.terrain });
      ids.set(key, id);
    }
    grid[i] = id;
  }
  return { tiles, palette, grid };
}

// Rebuilt tiles go through the same coordinate, building and bridge checks
// as the sparse save format. Never accept duplicate or missing cells.
export function unpackTerrain(
  s: State,
  data: { tiles: Tile[]; grid?: unknown; palette?: unknown },
) {
  const { grid, palette, tiles } = data;
  if (grid === undefined && palette === undefined) return true;
  if (
    !Array.isArray(grid) ||
    grid.length !== s.tiles.length ||
    !Array.isArray(palette) ||
    palette.length > 1024
  )
    return false;
  for (const p of palette) {
    if (
      !p ||
      typeof p !== "object" ||
      Array.isArray(p) ||
      Object.keys(p).some(
        (k) =>
          ![
            "terrain",
            "find",
            "building",
            "bridgeAxis",
            "bridgeEnd",
            "paved",
            "fish",
            "boat",
            "tier",
            "planted",
            "forestLevel",
            "biome",
            "soil",
            "gemDay",
            "ruined",
            "fallow",
          ].includes(k),
      )
    )
      return false;
  }
  for (let i = 0; i < grid.length; i++) {
    const code = grid[i];
    if (!Number.isInteger(code) || code < 0 || code > palette.length)
      return false;
    if (!code) continue;
    const { x, y } = s.tiles[i];
    tiles.push({ x, y, revealed: true, ...palette[code - 1] });
  }
  return tiles.length <= s.tiles.length;
}
