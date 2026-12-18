import { isGemSite } from "./world.ts";
import { soilAt, type Soil } from "./soil.ts";
import type { Biome } from "./realms.ts";
import {
  type State,
  type Tile,
  chartBounds,
  charted,
  CHUNKS,
  WORLD_RADIUS,
  isTownCentre,
  townMidpoint,
} from "./world.ts";

export function atlasFrame(s: State, global: boolean) {
  const { left, top, right, bottom } = global
    ? {
        left: -WORLD_RADIUS,
        top: -WORLD_RADIUS,
        right: WORLD_RADIUS,
        bottom: WORLD_RADIUS,
      }
    : chartBounds(s);
  const width = right - left + 1,
    height = bottom - top + 1;
  return {
    x: (left + right) / 2,
    y: (top + bottom) / 2,
    width,
    height,
    span: width + height,
  };
}

const soils: Record<Soil, string> = {
  sand: "#f5bd4b",
  desert: "#d27546",
  swamp: "#1d5553",
  rockSwamp: "#8a8391",
  smallRift: "#764533",
  largeRift: "#442335",
};
const regions: Partial<Record<Biome, string>> = {
  sand: "#e8be72",
  marsh: "#6e9a76",
  moor: "#b88291",
  mountain: "#777583",
  island: "#8cc469",
  fjord: "#7fb985",
  river: "#42bbd5",
  coast: "#f0d98a",
  sea: "#3179a6",
  lake: "#57d3d4",
};
const palette = {
  grass: "#afc474",
  hill: "#937f60",
  mountain: "#777583",
  forest: "#42805c",
  water: "#4786ac",
  vein: "#e6b23d",
};

function terrainColor(t: Tile) {
  const soil = soilAt(t);
  if (soil) return soils[soil];
  return (t.biome && regions[t.biome]) || palette[t.terrain];
}

// Bake the atlas into one small texture. At the world scale even a single
// pixel may represent several cells. Never draw unrevealed terrain or towns.
export function paintAtlas(
  ctx: CanvasRenderingContext2D,
  s: State,
  global: boolean,
  ruins: ReadonlyMap<Tile, unknown>,
  fields: ReadonlySet<Tile>,
  cameraZoom: number,
) {
  const { width: w, height: h } = ctx.canvas;
  const frame = atlasFrame(s, global);
  const scale = w / frame.span;
  const unit = scale / (48 * cameraZoom);
  const middleX = w / 2 - scale * (frame.x - frame.y);
  const middleY = h / 2 - (scale * (frame.x + frame.y)) / 2;
  const spot = (t: Pick<Tile, "x" | "y">) => ({
    x: middleX + scale * (t.x - t.y),
    y: middleY + (scale * (t.x + t.y)) / 2,
  });
  ctx.clearRect(0, 0, w, h);
  ctx.save();
  ctx.setTransform(scale, scale / 2, -scale, scale / 2, middleX, middleY);
  const charts = global ? CHUNKS : charted(s);
  for (const c of charts) {
    const known = s.chunks[c.id] !== undefined;
    const gradient = ctx.createLinearGradient(c.left, c.top, c.right, c.bottom);
    gradient.addColorStop(0, known ? "#91acb8" : "#405e67");
    gradient.addColorStop(0.52, known ? "#b3c5ca" : "#4d6b73");
    gradient.addColorStop(1, known ? "#809ba9" : "#3e5a65");
    ctx.fillStyle = gradient;
    ctx.fillRect(
      c.left - 0.55,
      c.top - 0.55,
      c.width + 0.1,
      c.bottom - c.top + 1.1,
    );
    ctx.strokeStyle = known ? "#e5f0e475" : "#aac0b84c";
    ctx.lineWidth = Math.max(0.8, 1.3 * unit) / scale;
    ctx.strokeRect(c.left - 0.5, c.top - 0.5, c.width, c.bottom - c.top + 1);
    if (known && !global && frame.span <= 300) {
      // A faint five-cell survey grid sits underneath the restored land.
      ctx.strokeStyle = "#eef7ee45";
      ctx.lineWidth = (0.7 * unit) / scale;
      ctx.beginPath();
      for (let x = c.left + 4.5; x < c.right; x += 5) {
        ctx.moveTo(x, c.top - 0.5);
        ctx.lineTo(x, c.bottom + 0.5);
      }
      for (let y = c.top + 4.5; y < c.bottom; y += 5) {
        ctx.moveTo(c.left - 0.5, y);
        ctx.lineTo(c.right + 0.5, y);
      }
      ctx.stroke();
    }
  }
  const towns: Tile[] = [];
  for (const t of s.tiles) {
    if (!t.revealed && !ruins.has(t)) continue;
    if (t.revealed && isTownCentre(t)) towns.push(t);
    ctx.fillStyle = !t.revealed
      ? "#656476"
      : t.building === "road" || t.building === "bridge"
        ? "#ffedb9"
        : fields.has(t)
          ? "#eabb54"
          : t.building
            ? "#ac6043"
            : isGemSite(t)
              ? "#bb66fc"
              : terrainColor(t);
    ctx.fillRect(t.x - 0.54, t.y - 0.54, 1.08, 1.08);
  }
  ctx.restore();

  // Borders separate surveyed charts from the outer mists. Scale markers
  // in screen pixels so the manor stays easy to find on a small phone.
  for (const c of charted(s)) {
    const corners = [
      [c.left - 0.5, c.top - 0.5],
      [c.right + 0.5, c.top - 0.5],
      [c.right + 0.5, c.bottom + 0.5],
      [c.left - 0.5, c.bottom + 0.5],
    ];
    ctx.beginPath();
    for (const [x, y] of corners) {
      const p = spot({ x, y });
      ctx.lineTo(p.x, p.y);
    }
    ctx.closePath();
    ctx.strokeStyle = global ? "#fad88b" : "#4b6874";
    ctx.lineWidth = unit * (global ? 1.35 : 1);
    ctx.stroke();
  }
  for (const t of towns) {
    if (t.building === "manor") continue;
    const p = spot(townMidpoint(s, t));
    ctx.beginPath();
    ctx.arc(p.x, p.y, (frame.span > 350 ? 1.9 : 3.3) * unit, 0, Math.PI * 2);
    ctx.fillStyle = "#8c4936";
    ctx.fill();
    ctx.strokeStyle = "#fff0ba";
    ctx.lineWidth = unit;
    ctx.stroke();
  }
  const home = spot({ x: 0, y: 0 });
  ctx.save();
  ctx.translate(home.x, home.y);
  ctx.scale(unit, unit);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(-3, -4, -12, -9, -12, -16);
  ctx.arc(0, -16, 12, Math.PI, Math.PI * 2);
  ctx.bezierCurveTo(12, -9, 3, -4, 0, 0);
  ctx.fillStyle = "#234f40";
  ctx.fill();
  ctx.strokeStyle = "#fff2c6";
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-5, -13);
  ctx.lineTo(-6, -19);
  ctx.lineTo(-2, -16);
  ctx.lineTo(0, -21);
  ctx.lineTo(2, -16);
  ctx.lineTo(6, -19);
  ctx.lineTo(5, -13);
  ctx.fillStyle = "#ffcf60";
  ctx.fill();
  ctx.fillRect(-5, -12, 10, 1.3);
  ctx.restore();
}
