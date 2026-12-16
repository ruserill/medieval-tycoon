// The first chart retains the original coordinate range and tile numbers.
// Neighbouring charts follow its grid. Only the outside strips are clipped.
export const MAP_SIZE = 50;
export const MAP_MIN = -MAP_SIZE / 2;
export const MAP_MAX = MAP_MIN + MAP_SIZE - 1;
export const WORLD_RADIUS = 230;
export const WORLD_SIZE = WORLD_RADIUS * 2 + 1;
export const WORLD_CELLS = WORLD_SIZE ** 2;
const reach = Math.ceil((WORLD_RADIUS - MAP_MAX) / MAP_SIZE);
const across = reach * 2 + 1;

export const inValley = (x: number, y: number) =>
  x >= MAP_MIN && x <= MAP_MAX && y >= MAP_MIN && y <= MAP_MAX;
export const inWorld = (n: number) =>
  Number.isInteger(n) && Math.abs(n) <= WORLD_RADIUS;

const division = (n: number) => Math.floor((n - MAP_MIN) / MAP_SIZE) + reach;
export const chunkId = (x: number, y: number) =>
  division(y) * across + division(x);
export const HOME_CHUNK = chunkId(0, 0);

// How many complete rings around the initial square cover this point and
// its sight margin? The central chart is asymmetric (−25…24) by design.
export function chartRing(x: number, y: number, margin = 0) {
  const low = division(Math.max(-WORLD_RADIUS, Math.min(x, y) - margin));
  const high = division(Math.min(WORLD_RADIUS, Math.max(x, y) + margin));
  return Math.max(reach - low, high - reach);
}

export const CHUNKS = Array.from({ length: across ** 2 }, (_, id) => {
  const x = MAP_MIN + ((id % across) - reach) * MAP_SIZE;
  const y = MAP_MIN + (Math.floor(id / across) - reach) * MAP_SIZE;
  const left = Math.max(-WORLD_RADIUS, x);
  const top = Math.max(-WORLD_RADIUS, y);
  const right = Math.min(WORLD_RADIUS, x + MAP_SIZE - 1);
  const bottom = Math.min(WORLD_RADIUS, y + MAP_SIZE - 1);
  return {
    id,
    ring: chartRing(left, top),
    left,
    top,
    right,
    bottom,
    width: right - left + 1,
  };
});
export type Chunk = (typeof CHUNKS)[number];

// Dense arrays stay small when only a few charts are loaded. The offset is
// local to a run. Persistent references to settlement quarters
// use stable tile IDs instead, regardless of the order of exploration.
export interface Chart {
  chunks: Record<number, number>;
}
export function charted(s: Chart) {
  return Object.keys(s.chunks).map((id) => CHUNKS[Number(id)]);
}

export function chartBounds(s: Chart) {
  let left = MAP_MIN,
    right = MAP_MAX,
    top = MAP_MIN,
    bottom = MAP_MAX;
  for (const c of charted(s)) {
    left = Math.min(left, c.left);
    right = Math.max(right, c.right);
    top = Math.min(top, c.top);
    bottom = Math.max(bottom, c.bottom);
  }
  return { left, right, top, bottom };
}

export function tileSlot(s: Chart, x: number, y: number) {
  if (!inWorld(x) || !inWorld(y)) return -1;
  if (inValley(x, y)) return (y - MAP_MIN) * MAP_SIZE + x - MAP_MIN;
  const id = chunkId(x, y);
  const start = s.chunks[id];
  if (start === undefined) return -1;
  const c = CHUNKS[id];
  return start + (y - c.top) * c.width + x - c.left;
}

export const tileIndex = (x: number, y: number) =>
  inValley(x, y)
    ? (y - MAP_MIN) * MAP_SIZE + x - MAP_MIN
    : MAP_SIZE ** 2 + (y + WORLD_RADIUS) * WORLD_SIZE + x + WORLD_RADIUS;

export function slotForIndex(s: Chart, id: number) {
  if (!Number.isSafeInteger(id) || id < 0) return -1;
  if (id < MAP_SIZE ** 2) return id;
  const n = id - MAP_SIZE ** 2;
  const x = (n % WORLD_SIZE) - WORLD_RADIUS;
  const y = Math.floor(n / WORLD_SIZE) - WORLD_RADIUS;
  // Do not accept a second encoding of an old valley ID.
  return inValley(x, y) ? -1 : tileSlot(s, x, y);
}
