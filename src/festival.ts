import type Phaser from "phaser";
import type { State, Banner } from "./world.ts";
import type { Ctx } from "./drawing";
import { nearest } from "./pixel-sprites";

let audio: AudioContext | undefined;
let ringing = 0;
// Gentle inharmonic bell partials. Only run inside a successful upgrade gesture.
function chime(capital: boolean) {
  if (typeof AudioContext === "undefined") return;
  try {
    if (!audio || audio.state === "closed") audio = new AudioContext();
    if (audio.state === "suspended") void audio.resume().catch(() => {});
    const notes = capital ? [392, 493.88, 587.33, 783.99] : [493.88, 659.26];
    for (const [index, note] of notes.entries()) {
      const start = audio.currentTime + index * 0.17;
      for (const [partial, level] of [
        [1, 0.036],
        [2.013, 0.011],
        [2.71, 0.005],
      ]) {
        const oscillator = audio.createOscillator(),
          gain = audio.createGain();
        oscillator.frequency.value = note * partial;
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(level, start + 0.018);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 1.6 / partial);
        oscillator.connect(gain);
        gain.connect(audio.destination);
        oscillator.start(start);
        oscillator.stop(start + 1.7);
        ringing++;
        oscillator.onended = () => {
          oscillator.disconnect();
          gain.disconnect();
          if (!--ringing && audio?.state === "running") void audio.suspend().catch(() => {});
        };
      }
    }
  } catch {
    /* A muted device can still show the celebration. */
  }
}

export const SKY_WIDTH = 224;
export const SKY_HEIGHT = 184;
const origin = SKY_HEIGHT - 4;

const amber = ["#fffadd", "#fff275", "#ffad18", "#da5125"] as const;
const rose = ["#fff8df", "#ffb5a2", "#ff5064", "#ad2556"] as const;
const jade = ["#f5fff0", "#91ffe4", "#27cea2", "#0a7d70"] as const;
const azure = ["#eeffff", "#abe6ff", "#57aaf8", "#4f51b5"] as const;
const colours = { amber, berry: rose, fern: jade, azure };
type Glow = (typeof colours)[Banner];

// Native, centred stamps. A spark cools from a white star through an
// amber diamond to a single ember. No bloom or screen-wide flash.
const pinpoint = ["0"];
const star = [
  "...2...",
  "...1...",
  "..101..",
  "2100012",
  "..101..",
  "...1...",
  "...2...",
];
const flare = ["..2..", ".212.", "21012", ".212.", "..2.."];
const dot = [".3.", "313", ".3."];
const glint = [".2.", "202", ".2."];
const glowball = ["..3..", ".323.", "32023", ".323.", "..3.."];
const lift = [".1.", "101", "101", ".2.", ".3."];
const plots = [
  // Launch offset, time, target offset, height, radius and flight time.
  [-43, 0, -53, 93, 37, 340],
  [42, 175, 48, 107, 39, 385],
  [0, 401, -5, 130, 44, 432],
  [24, 718, 26, 85, 34, 327],
] as const;
const trailMs = 930;
export const fireworkDuration = (capital: boolean) => {
  const last = plots[capital ? 3 : 2];
  return last[1] + last[5] + trailMs;
};
// Hand placed, slightly asymmetric stars rather than coincident rings.
// Each row carries an initial direction and the fraction of a full life.
const spray = [
  [-2, -32, 95],
  [11, -26, 83],
  [24, -22, 100],
  [27, -7, 84],
  [31, 5, 97],
  [21, 16, 89],
  [15, 26, 96],
  [4, 25, 79],
  [-8, 29, 100],
  [-19, 21, 81],
  [-29, 13, 94],
  [-26, 1, 86],
  [-31, -11, 94],
  [-20, -21, 82],
  [-12, -29, 97],
  [3, -19, 63],
  [15, -12, 71],
  [16, 5, 68],
  [9, 17, 75],
  [-6, 14, 66],
  [-18, 6, 74],
  [-16, -9, 70],
  [-5, -13, 67],
] as const;

// Animated on the world grid above the centre of the settlement, not
// on a particular front quarter. Integer pixels also survive camera zoom.
export function paintFireworks(
  c: Ctx,
  ms: number,
  capital: boolean,
  wide: boolean,
  banner: Banner,
) {
  c.clearRect(0, 0, SKY_WIDTH, SKY_HEIGHT);
  const scale = wide ? (capital ? 1 : 0.86) : 0.65;
  const palette = [rose, jade, colours[banner], amber];
  const stamp = (
    x: number,
    y: number,
    rows: string[],
    glow: Glow,
    heat = 0,
  ) => {
    const left = SKY_WIDTH / 2 + Math.round(x) - Math.floor(rows[0].length / 2);
    const top = origin + Math.round(y) - Math.floor(rows.length / 2);
    for (let j = 0; j < rows.length; j++)
      for (let i = 0; i < rows[j].length; i++) {
        if (rows[j][i] === ".") continue;
        c.fillStyle = glow[Math.min(3, Number(rows[j][i]) + heat)];
        c.fillRect(left + i, top + j, 1, 1);
      }
  };
  for (let i = 0; i < (capital ? 4 : 3); i++) {
    const [start, delay, end, altitude, radius, ascent] = plots[i];
    const age = ms - delay,
      life = (age - ascent) / trailMs;
    if (age < 0 || life >= 1) continue;
    const glow = palette[i];
    const x = end * scale,
      y = -altitude * scale;
    // The launch climbs rapidly then slows. A short trail stays behind
    // the head for the first few frames of the bloom.
    if (age < ascent + 150) {
      for (let j = 8; j >= 0; j--) {
        const t = (age - j * 18) / ascent;
        if (t < 0 || t >= 1) continue;
        const u = (start + (end - start) * t) * scale;
        const v = -8 + (y + 8) * t * (1.6 - 0.6 * t);
        c.globalAlpha = 1 - j * 0.095;
        stamp(
          u + (j > 2 ? (j % 3) - 1 : 0),
          v,
          j === 0 ? lift : j < 3 ? dot : pinpoint,
          glow,
          Math.floor(j / 3),
        );
      }
    }
    if (life < 0) continue;
    const spin = i * 0.34,
      cos = Math.cos(spin),
      sin = Math.sin(spin);
    for (let k = 0; k < spray.length; k++) {
      const [a, b, ttl] = spray[k];
      const t = (life * 100) / ttl;
      if (t >= 1) continue;
      const vx = ((a * cos - b * sin) * radius * scale) / 32,
        vy = ((a * sin + b * cos) * radius * scale) / 32;
      const flicker = (k + Math.floor(ms / 79)) % 5;
      // Drag cuts radial speed. Gravity takes over before a star goes dark.
      for (let j = 2; j >= 0; j--) {
        const f = life - 0.047 * j;
        if (f < 0 || (j && t > 0.82)) continue;
        const travel = f * (2 - f);
        const dx = x + vx * travel,
          dy = y + vy * travel + 35 * scale * f * f;
        const bright = flicker === 0 && t < 0.88;
        c.globalAlpha =
          Math.min(1, (1 - t) * 4) * (j === 2 ? 0.45 : j === 1 ? 0.82 : 1);
        if (j) stamp(dx, dy, j === 1 && t < 0.62 ? glint : pinpoint, glow, j);
        else if (t < 0.62)
          stamp(
            dx,
            dy,
            bright && t > 0.19 ? star : k % 3 ? glowball : flare,
            glow,
          );
        else if (t < 0.86) stamp(dx, dy, bright ? flare : dot, glow);
        else stamp(dx, dy, bright ? glint : pinpoint, glow, t > 0.95 ? 2 : 0);
      }
    }
    if (life < 0.34) {
      c.globalAlpha = Math.min(1, (0.34 - life) * 6);
      stamp(x, y, life < 0.14 ? star : life < 0.24 ? flare : glint, amber);
    }
  }
  c.globalAlpha = 1;
}

type Display = {
  clear: () => void;
  mount: (objects?: Phaser.GameObjects.Container) => void;
};
const active = new WeakMap<Phaser.Scene, Display>();

// The scene replaces its world container on redraw. Reuse the same sky,
// placement and clock in the new one; labels remain above the fireworks.
export function mountFireworks(
  scene: Phaser.Scene,
  objects: Phaser.GameObjects.Container,
) {
  active.get(scene)?.mount(objects);
}
export function stopFireworks(scene: Phaser.Scene) {
  active.get(scene)?.clear();
}
export function celebrate(
  scene: Phaser.Scene,
  s: State,
  x: number,
  y: number,
  capital: boolean,
  wide: boolean,
  reduced: boolean,
  objects?: Phaser.GameObjects.Container,
) {
  active.get(scene)?.clear();
  if (!s.bellsMuted) chime(capital);
  if (reduced) return;
  // Only one small transient texture; no sprites with hit areas, timers,
  // particle objects or globally retained textures after a celebration.
  const key = "level-sparks-" + scene.sys.settings.key;
  const sky = scene.textures.createCanvas(key, SKY_WIDTH, SKY_HEIGHT)!;
  sky.setFilter(nearest);
  let light: Phaser.GameObjects.Image;
  function mount(layer?: Phaser.GameObjects.Container) {
    if (!light?.scene)
      light = scene.add
        .image(x, y, key)
        .setOrigin(0.5, origin / SKY_HEIGHT)
        .setDepth(Infinity);
    layer?.add(light);
  }
  mount(objects);
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let elapsed = 0,
    frame = -1;
  function clear() {
    scene.events.off("update", advance);
    scene.events.off("shutdown", clear);
    scene.events.off("destroy", clear);
    motion.removeEventListener("change", clear);
    light.destroy();
    scene.textures.remove(key);
    active.delete(scene);
  }
  function advance(_clock: number, delta: number) {
    elapsed += delta;
    if (elapsed >= fireworkDuration(capital)) {
      clear();
      return;
    }
    const next = Math.floor(elapsed / 33);
    if (frame === next) return;
    frame = next;
    paintFireworks(sky.context, elapsed, capital, wide, s.banner);
    sky.refresh();
  }
  active.set(scene, { clear, mount });
  scene.events.on("update", advance);
  scene.events.once("shutdown", clear);
  scene.events.once("destroy", clear);
  motion.addEventListener("change", clear);
  advance(0, 0);
}
