import {
  type Ctx,
  TILE_HALF_WIDTH as W,
  TILE_HALF_HEIGHT as H,
} from "./drawing.ts";
import { die } from "./pixel-terrain.ts";

// One landscape pixel is a 2x2 screen pixel block at 100% zoom.
const colours = [0x9cb8d2, 0xaac5db, 0xbad5e6, 0xcde4ef, 0xe1f0f4, 0xf6fcf8];

// Draw the back of the valley first. Each bank has its own size and
// small sunlit crests, then fades into the common shadow at the bottom.
function clouds(w: number, h: number) {
  const strip = new Uint8Array(w * h).fill(1);
  const rand = die(765341);
  const wrap = (x: number) => (x + w) % w;
  const banks = [];
  for (let row = 0; row < 6; row++) {
    for (let i = 0; i < 14; i++) {
      const x = Math.floor(((i + row * 0.5) * w) / 14) + rand(41) - 20;
      const y = Math.floor((row * h) / 6) + rand(39) - 19;
      const r = 24 + rand(20),
        rise = 14 + rand(18);
      banks.push({ x, y, r, rise, seed: rand(99991) });
    }
  }
  banks.sort((a, b) => a.y - b.y);
  for (let repeat = -1; repeat <= 1; repeat++) {
    for (const c of banks) {
      const { r, rise } = c;
      const cy = c.y + repeat * h;
      if (cy + 27 < 0 || cy - 36 > h) continue;
      const cx = c.x + (repeat ? w / 2 : 0);
      const next = die(c.seed);
      const ridge = new Float32Array(r * 4 + 4);
      const lobe = (x: number, rx: number, ry: number) => {
        for (let dx = -rx; dx <= rx; dx++) {
          const i = r * 2 + x + dx;
          const height = ry * Math.sqrt(1 - (dx / rx) ** 2);
          ridge[i] = Math.max(ridge[i], height);
        }
      };
      lobe(0, r * 2, 8);
      lobe(0, r, rise);
      lobe(-r + 1, 12 + next(11), rise * 0.52 + 3);
      lobe(r, 12 + next(12), 10 + next(10));
      lobe(-Math.round(r * 1.45), 7 + next(6), 5 + next(7));
      lobe(Math.round(r * 1.5), 8 + next(5), 6 + next(6));
      const tone = next(3) === 1 ? 1 : 0;
      for (let dx = 1 - 2 * r; dx < r * 2; dx++) {
        const x = wrap(cx + dx);
        const i = dx + 2 * r;
        const height = ridge[i];
        const light = ridge[i + 3] - height;
        const top = Math.round(cy - height);
        const rim = top + Math.max(0, Math.round(1.5 + light * 0.55));
        const crown = Math.round(cy - height * 0.74 + light * 0.72 + 2);
        const middle = Math.round(cy - height * 0.34 + light * 0.67 + 3);
        const bottom = Math.round(cy + height * 0.43);
        const edge = Math.min(1, (r * 2 - Math.abs(dx)) / 17);
        for (let y = Math.max(0, top); y <= Math.min(h - 1, bottom); y++) {
          const level =
            y < rim
              ? 6
              : y < crown
                ? 5
                : y < middle
                  ? 4
                  : y < bottom - 5
                    ? 3
                    : 2;
          const idx = y * w + x;
          const opacity = edge * Math.min(1, (bottom + 1 - y) / 5);
          strip[idx] += Math.round((level - tone - strip[idx]) * opacity);
        }
      }
      for (let i = 0; i < 2; i++) {
        const y = cy + next(10) - 5;
        const left = cx + (i === 0 ? -1 : 1) * next(r + 16);
        const length = 4 + next(12);
        if (y < 0 || y >= h) continue;
        for (let j = 0; j < length; j++) {
          const idx = y * w + wrap(left + j);
          strip[idx] = Math.min(5, strip[idx] + 1);
        }
      }
    }
  }
  // Slivers of haze in the gaps between banks.
  for (let i = 0; i < 190; i++) {
    const x = rand(w),
      y = rand(h),
      length = 6 + rand(26);
    for (let j = 0; j < length; j++) {
      const idx = y * w + wrap(x + j);
      if (strip[idx] === 1) strip[idx] = 2;
    }
  }
  return strip;
}

export const FOG_BLOCK = 10;
const period = FOG_BLOCK * 2;
const sheetWidth = period * W,
  sheetHeight = (period * H) / 2;
let sheet: Uint8Array | undefined;
const mod = (n: number, m: number) => ((n % m) + m) % m;

// Align the mist to the map, including the five- and six-cell outer strips.
// The four regular phases and any cropped edge shapes are cached by Phaser.
export function mistFrame(x: number, y: number, cols: number, rows: number) {
  return {
    key: `mist-${mod(x, period)}-${mod(y, period)}-${cols}-${rows}`,
    left: (x - y - rows) * W,
    top: (x + y - 1) * H,
    width: ((cols + rows) * W) / 2,
    height: ((cols + rows) * H) / 2,
    cols,
    rows,
  };
}

// The adjacent isometric repeat starts half a width and half a height away.
// Only coordinates enter the sampler, never the contents of hidden plots.
export function paintMist(c: Ctx, frame: ReturnType<typeof mistFrame>) {
  const { width, height, left, top, cols, rows } = frame;
  const pixels = (sheet ??= clouds(sheetWidth, sheetHeight));
  const image = c.createImageData(width, height);
  for (let y = 0; y < height; y++) {
    const py = top / 2 + y;
    const row = mod(py, sheetHeight);
    const offset = left / 2 + Math.floor(py / sheetHeight) * (sheetWidth / 2);
    // Extend the diamond by one physical pixel at fractional camera zoom.
    const begin = Math.max(0, Math.abs(2 * y + 1 - rows * H) - 1);
    const end = width - Math.max(0, Math.abs(2 * y + 1 - cols * H) - 1);
    for (let x = begin; x < end; x++) {
      const col = mod(x + offset, sheetWidth);
      const colour = colours[pixels[row * sheetWidth + col] - 1];
      const i = (y * width + x) * 4;
      image.data[i] = colour >> 16;
      image.data[i + 1] = (colour >> 8) & 255;
      image.data[i + 2] = colour & 255;
      image.data[i + 3] = 255;
    }
  }
  c.putImageData(image, 0, 0);
}
