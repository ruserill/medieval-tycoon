import type Phaser from "phaser";
import type { Resource } from "./world";
import { type Ctx, type Point, ellipse, line, poly } from "./drawing";

// A wooden barrow in local coordinates. u runs along the shafts, v along
// the axle and z points up. Five projections plus mirroring cover turns.
const loads: Resource[] = ["food", "wood", "gold"];
export const CART_SHEET = "valley-carts";
export const CART_WIDTH = 48;
export const CART_HEIGHT = 44;
export const CART_GROUND = 30;
const poses = 8;
const views = 5;

export const cartFrame = (
  cargo: Resource,
  loaded: boolean,
  view: number,
  frame: number,
) =>
  String(
    ((loads.indexOf(cargo) * views + view) * 2 + (loaded ? 0 : 1)) * poses +
      frame,
  );

function paintCart(
  c: Ctx,
  cargo: Resource,
  loaded: boolean,
  view: number,
  frame: number,
) {
  const load = loaded ? cargo : "empty";
  const angle = ((view - 2) * Math.PI) / 4;
  const cos = Math.cos(angle),
    sin = Math.sin(angle);
  const phase = (2 * Math.PI * frame) / poses;
  const p = (u: number, v: number, z = 0): Point => [
    u * cos - v * sin,
    (u * sin + v * cos) / 2 - z,
  ];
  c.save();
  c.translate(CART_WIDTH / 2, CART_GROUND);
  c.lineJoin = "round";
  const shadow = (u: number, rx: number, ry: number) =>
    ellipse(c, ...p(u, 0), rx, ry, "#48332455");
  shadow(-11, 5, 2);
  for (const u of [0, 5, 10]) shadow(u, 8, 4);

  const edge = sin < 0 ? -1 : 1;
  function plank(
    a: number,
    b: number,
    left: number,
    right: number,
    z: number,
    h: number,
    top: string,
    side: string,
    end: string,
  ) {
    const e = edge > 0 ? b : a;
    poly(
      c,
      [p(a, right, z), p(b, right, z), p(b, right, h), p(a, right, h)],
      side,
    );
    poly(
      c,
      [p(e, left, z), p(e, right, z), p(e, right, h), p(e, left, h)],
      end,
    );
    poly(
      c,
      [p(a, left, h), p(b, left, h), p(b, right, h), p(a, right, h)],
      top,
    );
  }

  function wheel(v: number) {
    const center = p(5, v, 4.6);
    const rim = (a: number, r: number) =>
      p(5 + Math.cos(a) * r, v, 4.6 + Math.sin(a) * r);
    const ring = Array.from({ length: 17 }, (_, i) =>
      rim((i * Math.PI) / 8, 4.2),
    );
    line(c, ring, "#482d22", 2.2);
    line(c, ring, "#b88246", 0.95);
    for (let i = 0; i < 3; i++) {
      const a = phase / 2 + (i * Math.PI) / 3;
      line(c, [rim(a, 4), rim(a + Math.PI, 4)], "#83502f", 1.05);
    }
    ellipse(c, ...center, 1.55, 1.7, "#553429");
    ellipse(c, ...center, 0.9, 0.95, "#f5c16c");
  }

  function barrow() {
    wheel(-7);
    for (const v of [-3.3, 3.3]) {
      line(c, [p(-8, v, 7.4), p(5, v, 4.6)], "#543420", 2);
      line(c, [p(-8, v, 8), p(5, v, 5.2)], "#d29954", 0.9);
    }
    plank(-3, 13, -6, 6, 3.6, 5.4, "#85502e", "#633d26", "#714228");
    for (let u = -2; u <= 13; u += 3.5)
      line(c, [p(u, -5, 5.5), p(u, 5, 5.5)], "#ad7543", 0.8);
    const wall = (z: number, high: number, back: boolean) => {
      const v = back ? -6 : 5;
      const u = edge > 0 === back ? -3 : 12;
      plank(-3, 13, v, v + 1, z, high, "#f1b564", "#ad6633", "#805033");
      plank(u, u + 1, -6, 6, z, high, "#eab167", "#9b552e", "#854529");
    };
    wall(5, 9.4, true);
    if (load === "food") wheat();
    if (load === "wood") logs();
    if (load === "gold") treasure();
    for (const z of [4.8, 7.3]) wall(z, z + 2, false);
    for (const u of [-2, 12]) {
      line(c, [p(u, 6, 4.5), p(u, 6, 10)], "#66391f", 1.25);
      ellipse(c, ...p(u, 6, 9), 0.55, 0.55, "#ffe4aa");
    }
    wheel(7);
  }

  function logs() {
    for (const [v, z] of [
      [-3, 8],
      [2.5, 8],
      [-3, 12.5],
      [2.5, 12.5],
      [0, 16.5],
    ]) {
      const a = -3 - (v > 0 ? 1 : 0),
        b = 14;
      const start = p(a, v, z),
        end = p(b, v, z);
      line(c, [start, end], "#5c321f", 5.6);
      line(c, [p(a, v, z + 0.7), p(b, v, z + 0.7)], "#97512c", 3.2);
      line(c, [p(a, v, z + 1.7), p(b, v, z + 1.7)], "#c7803d", 0.8);
      for (const u of [a, b]) {
        const radius = Math.max(1.1, Math.abs(sin) * 2.45);
        ellipse(c, ...p(u, v, z), radius, 2.45, "#563322");
        ellipse(c, ...p(u, v, z), radius * 0.8, 1.95, "#ffc681");
        ellipse(c, ...p(u, v, z), radius * 0.42, 0.98, "#be733d");
      }
    }
    for (const u of [0.5, 9.5])
      line(
        c,
        [p(u, -5, 14), p(u, 0, 19), p(u, 5, 14), p(u, 5, 9)],
        "#e4ae60",
        1.1,
      );
  }

  function wheat() {
    for (const [u, v, h] of [
      [1, -2, 17],
      [9, -2, 18],
      [5, 2, 21],
    ]) {
      for (let i = -3; i <= 3; i++) {
        const top = p(u + i * 1.2, v + (i % 2) * 2, h - Math.abs(i) * 0.8);
        line(c, [p(u + i * 0.45, v, 7), p(u, v, 11), top], "#b66a18", 2.2);
        line(c, [p(u + i * 0.45, v, 8), top], "#ffd253", 1.05);
        ellipse(c, ...top, 1.3, 2.4, "#df8a15");
        ellipse(
          c,
          top[0] - 0.22,
          top[1] - 0.42,
          0.95,
          1.75,
          i % 2 ? "#ffe779" : "#fff0a0",
        );
      }
      const tie = p(u, v, 11);
      line(
        c,
        [
          [tie[0] - 2.4, tie[1]],
          [tie[0] + 2.4, tie[1] - 0.4],
        ],
        "#995026",
        1.8,
      );
    }
  }

  function treasure() {
    for (const [u, v, z] of [
      [1, -2, 8],
      [9, -2, 8],
      [1, 2, 9],
      [9, 2, 9],
      [5, 0, 13],
    ]) {
      plank(
        u - 3.6,
        u + 3.6,
        v - 2.2,
        v + 2.2,
        z,
        z + 3.3,
        "#fff289",
        "#e99112",
        "#c6730a",
      );
      line(
        c,
        [p(u - 2, v - 1, z + 3.5), p(u + 1, v - 1, z + 3.5)],
        "#fffad8",
        1.1,
      );
    }
    const [x, y] = p(7, -1, 17);
    const r = 2 + Math.cos(phase);
    poly(
      c,
      [
        [x - r, y],
        [x - 0.65, y - 0.6],
        [x, y - r - 1],
        [x + 0.65, y - 0.6],
        [x + r, y],
        [x + 0.6, y + 0.6],
        [x, y + r + 1],
        [x - 0.6, y + 0.6],
      ],
      "#fffde9",
    );
  }

  function porter() {
    const bob = 0.45 * Math.cos(phase * 2);
    const head = p(-10.5, 0, 15 + bob);
    const cap = cargo === "wood" ? "#3d6843" : "#ae4528";
    const coat = cargo === "food" ? "#a24c28" : "#366276";
    for (const side of [-1, 1]) {
      const reach = Math.cos(phase) * side;
      const lift = Math.max(0, side * Math.sin(phase)) * 2.6;
      const foot = -12.5 + reach * 4;
      line(
        c,
        [
          p(-12, side, 6),
          p(-11 + reach * 1.5, side, 3.5 + lift),
          p(foot, side, 1 + lift),
          p(foot + 1.2, side, 0.9 + lift),
        ],
        "#503327",
        2.05,
      );
    }
    line(c, [p(-12, 0, 6 + bob), p(-11, 0, 10 + bob)], "#48332e", 7.3);
    line(c, [p(-12, 0, 6.2 + bob), p(-11, 0, 10.3 + bob)], coat, 6.3);
    line(c, [p(-12, -3, 6.5 + bob), p(-12, 3, 6.5 + bob)], "#73442b", 1.3);
    for (const side of [-1, 1]) {
      const hand = p(-7.4, side * 3.3, 7.4);
      line(
        c,
        [p(-11.5, side * 2, 10.3 + bob), p(-10.4, side * 3, 8.3), hand],
        "#633d2d",
        2.7,
      );
      line(
        c,
        [p(-11.5, side * 2, 10.3 + bob), p(-10.4, side * 3, 8.4)],
        "#f6d59b",
        2.3,
      );
      ellipse(c, ...hand, 1.2, 1.1, "#f2b67a");
    }
    const [x, y] = head;
    ellipse(c, x, y, 4.1, 4.45, "#59362b");
    if (sin > -0.9) {
      const fx = x + 1.6 * cos;
      ellipse(c, fx, y + 0.5, 3.15, 3.15, "#f5b575");
      ellipse(c, fx + 1.5, y + 0.15, 0.58, 0.72, "#422922");
      if (sin > 0.5) ellipse(c, fx - 1.35, y + 0.26, 0.54, 0.66, "#422922");
    }
    ellipse(c, x - 0.4, y - 2, 4.2, 3.2, cap);
    ellipse(c, x + 0.2, y - 1.5 + sin, 5, 1.1, "#613029");
    ellipse(c, x + 0.2, y - 2.1 + sin, 4.9, 1.1, "#e6a353");
    ellipse(c, x - 0.8, y - 4, 2.35, 0.65, "#ffe19477");
  }
  if (sin >= 0) {
    porter();
    barrow();
  } else {
    barrow();
    porter();
  }
  c.restore();
}

// One lazily allocated sheet keeps the work per frame to a sprite lookup.
// All frames use identical bounds and a ground anchor between the wheels.
export function makeCartSheet(scene: Phaser.Scene) {
  if (scene.textures.exists(CART_SHEET)) return;
  const scale = 2;
  const w = CART_WIDTH * scale,
    h = CART_HEIGHT * scale;
  // Loaded and unloaded poses share a row and the same porter's clothing.
  const tex = scene.textures.createCanvas(
    CART_SHEET,
    2 * poses * w,
    loads.length * views * h,
  )!;
  const c = tex.context;
  for (const cargo of loads) {
    for (let view = 0; view < views; view++) {
      for (const loaded of [true, false]) {
        for (let frame = 0; frame < poses; frame++) {
          const index = cartFrame(cargo, loaded, view, frame);
          const x = (Number(index) % (2 * poses)) * w,
            y = Math.floor(Number(index) / (2 * poses)) * h;
          c.setTransform(scale, 0, 0, scale, x, y);
          paintCart(c, cargo, loaded, view, frame);
          tex.add(index, 0, x, y, w, h);
        }
      }
    }
  }
  c.resetTransform();
  tex.refresh();
}
