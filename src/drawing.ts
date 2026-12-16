export type Point = [number, number];
export type Ctx = CanvasRenderingContext2D;
export const TILE_HALF_WIDTH = 48;
export const TILE_HALF_HEIGHT = 24;
export const position = (t: { x: number; y: number }) => ({
  x: (t.x - t.y) * TILE_HALF_WIDTH,
  y: (t.x + t.y) * TILE_HALF_HEIGHT,
});
export const terrainVariant = ({ x, y }: { x: number; y: number }) =>
  ((Math.imul(x, 73856093) ^ Math.imul(y, 19349663)) >>> 0) % 3;

export function poly(c: Ctx, pts: Point[], fill: string, stroke?: string) {
  c.beginPath();
  c.moveTo(...pts[0]);
  pts.slice(1).forEach((p) => c.lineTo(...p));
  c.closePath();
  c.fillStyle = fill;
  c.fill();
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = 1;
    c.stroke();
  }
}
export function ellipse(
  c: Ctx,
  x: number,
  y: number,
  rx: number,
  ry: number,
  color: string,
) {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  c.fill();
}
export function line(c: Ctx, pts: Point[], color: string, width = 2) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.lineCap = "round";
  c.beginPath();
  c.moveTo(...pts[0]);
  pts.slice(1).forEach((p) => c.lineTo(...p));
  c.stroke();
}

// Project a square with soft inner shadows onto the isometric ground plane.
export function shadeEdges(c: Ctx, shade: string) {
  c.save();
  c.transform(48, 24, -48, 24, 50, 2);
  for (let side = 0; side < 4; side++) {
    const gradient = c.createLinearGradient(0, 0, 0, 0.24);
    gradient.addColorStop(0, shade);
    gradient.addColorStop(1, "#00000000");
    c.fillStyle = gradient;
    c.fillRect(0, 0, 1, 0.24);
    c.translate(1, 0);
    c.rotate(Math.PI / 2);
  }
  c.restore();
}
