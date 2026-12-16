import type Phaser from "phaser";
import { isCraft } from "./levels";
import {
  type State,
  type Tile,
  type RuinSight,
  getTile,
  directions,
  routeLink,
  isSettlement,
  isDecoration,
  carriesRoad,
  townCentre,
} from "./world.ts";
import { type Ctx, ellipse } from "./drawing.ts";

type Texture = (
  name: string,
  width: number,
  height: number,
  draw: (ctx: Ctx) => void,
  resolution?: number,
) => void;
const width = 100,
  height = 58,
  centre = 26;

// All details are drawn once, at one world pixel per pixel of artwork.
// Moving the camera must not change the pattern on any tile.
export function die(seed: number) {
  return (range: number) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return Math.floor((range * seed) / 4294967296);
  };
}

export function diamond(
  c: Ctx,
  radius: number,
  fill: string,
  highlight: string,
  shadow: string,
) {
  for (let y = -radius / 2; y < radius / 2; y++) {
    const half = radius - 2 * Math.abs(y + 0.5);
    c.fillStyle = fill;
    c.fillRect(-half, y, half * 2, 1);
    c.fillStyle = y < 0 ? highlight : shadow;
    c.fillRect(-half, y, Math.min(half, 3), 1);
    c.fillRect(Math.max(0, half - 3), y, Math.min(half, 3), 1);
  }
}

function grass(c: Ctx, variant: number) {
  const rand = die(759 + variant * 1319);
  c.save();
  c.translate(50, centre);
  diamond(
    c,
    48,
    ["#90ca46", "#9acf48", "#8ec846", "#98d049"][variant],
    "#c5ec60",
    "#6faf3c",
  );
  for (let i = 0; i < 60; i++) {
    const a = rand(39) - 19,
      b = rand(39) - 19;
    const x = a - b,
      y = Math.floor((a + b) / 2);
    c.fillStyle = ["#77b73a", "#a7d94c", "#b3de55", "#85c540"][rand(4)];
    c.fillRect(x, y, rand(3) + 2, 1);
    if (i % 3) continue;
    c.fillStyle = rand(3) ? "#77b136" : "#629d37";
    c.fillRect(x, y - 1, 2, 2);
    c.fillRect(x + 3, y - 2, 1, 2);
    c.fillStyle = rand(4) ? "#c5e95a" : "#d4f16c";
    c.fillRect(x - 1, y - 2, 2, 2);
    c.fillRect(x + 2, y - 3, 1, 3);
  }
  c.restore();
}

function river(c: Ctx) {
  const rand = die(573);
  c.translate(50, centre);
  diamond(c, 48, "#2aa8e4", "#54c7ef", "#2488d0");
  for (let i = 0; i < 18; i++) {
    const a = rand(36) - 18,
      b = rand(36) - 18;
    const x = a - b,
      y = Math.floor((a + b) / 2);
    c.fillStyle = ["#65d2f3", "#41bdf0", "#1e98db", "#7bdbf4"][rand(4)];
    c.fillRect(x - 3, y, rand(6) + 3, 1);
    if (i % 3 === 0) {
      c.fillRect(x - 6, y + 1, 4, 1);
      c.fillRect(x + 2, y - 1, 4, 1);
    }
  }
}

const waveCount = 8;
function ripple(c: Ctx, frame: number) {
  c.translate(50, centre);
  for (const [x, y, delay] of [
    [-16, 3, 2],
    [8, 8, 6],
    [1, -9, 4],
    [20, -2, 0],
  ]) {
    const age = (frame + delay) % waveCount;
    if (age >= 6) continue;
    const w = age < 3 ? age + 1 : 6 - age;
    c.fillStyle = age < 2 || age > 4 ? "#95e8ff" : "#e4fcff";
    c.fillRect(x - w + age, y, 2 * w, 1);
    if (w === 3) {
      c.fillRect(x + age - 1, y - 2, 1, 5);
      c.fillRect(x + age - 6, y + 1, 2, 1);
    }
  }
}

// Only the front two sides of an isometric block are visible. A cut face
// appears at the fog boundary, and shrinks to a low bank at the river.
const faces = ["turf", "bank", "falls", "shore"] as const;
type Face = (typeof faces)[number];
const faceHeight = 66;
function edge(c: Ctx, kind: Face, side: number, reeds: boolean, trim: boolean) {
  const light = side < 0;
  const rand = die(light ? 341 : 405);
  c.translate(50, centre);
  c.scale(side, 1);
  for (let x = 0; x < 48; x += 2) {
    const y = 23 - x / 2;
    const strip = (offset: number, h: number, ink: string) => {
      c.fillStyle = ink;
      c.fillRect(x, y + offset, 2, h);
    };
    if (kind === "falls") {
      strip(0, 12, "#115280");
      strip(0, 10, light ? "#1b91ca" : "#1978c3");
      strip(0, 3 + rand(6), rand(2) ? "#2abee9" : "#55cff5");
      strip(0, 2, "#a3f6ff");
    } else if (kind === "shore") {
      const d = rand(3);
      strip(-3 - d, 4 + d, "#49c9e8");
      strip(-1 - d, d + 2, rand(3) ? "#a4f5ff" : "#e3feff");
      if (rand(9) === 0) strip(-5 - d, 1, "#e3feff");
    } else {
      const bank = kind === "bank",
        depth = bank ? 6 : 11;
      if (bank) {
        strip(depth, 5, "#1e86c8");
        strip(depth, 1 + rand(3), rand(3) ? "#b4f7ff" : "#fff7dd");
      }
      strip(0, depth + 1, "#483132");
      strip(0, depth - 1, light ? "#b7633f" : "#894336");
      if (!bank) {
        strip(3 + rand(4), 2, light ? "#8e4838" : "#6c3a36");
        if (rand(3)) strip(5 + rand(4), 1, light ? "#e68c51" : "#b95d3d");
      }
      const root = 1 + rand(3);
      strip(0, root + 1, "#354526");
      strip(-1, root, light ? "#67a52e" : "#508729");
      strip(-2, 2, light ? "#9ad13d" : "#7fba38");
    }
  }
  if (reeds) {
    for (const [x, h] of [
      [12, 5],
      [16, 8],
      [18, 5],
      [22, 9],
      [26, 4],
    ]) {
      const y = 23 - x / 2;
      c.fillStyle = "#315b2d";
      c.fillRect(x, y - h, 2, h);
      c.fillRect(x - 2, y - 3, 1, 2);
      c.fillStyle = "#a6cb39";
      c.fillRect(x, y - h, 1, h - 2);
      if (h >= 8) {
        c.fillStyle = "#743e25";
        c.fillRect(x, y - h - 2, 2, 4);
        c.fillStyle = "#e88732";
        c.fillRect(x, y - h - 2, 1, 2);
      }
    }
  }
  // Faces are layered after the ground. At a corner, the first 12 columns
  // would otherwise overlap the diamond one row in front (centre y = 48).
  // Match diamond() at pixel centres, including the mirrored left face.
  if (trim)
    for (let x = 0; x < 12; x++)
      c.clearRect(x, 24 + Math.floor((x + 1) / 2), 1, 12);
  // The foam and grass highlights at the opposite tip also stop at the
  // corner, even if the neighbouring surface is still in the mist.
  for (let x = 40; x < 48; x++)
    c.clearRect(x, -8, 1, 8 - 24 + Math.floor((x + 1) / 2));
}

function wheat(c: Ctx) {
  const rand = die(682);
  c.translate(50, centre);
  diamond(c, 44, "#b75f2f", "#e89d3e", "#6c3b28");
  for (let band = 0; band <= 18; band++) {
    for (let i = 0; i < 10; i++) {
      const j = band - i;
      if (j < 0 || j > 9) continue;
      const x = 4 * (i - j) + rand(2),
        y = 2 * (band - 9) + 2;
      const h = 4 + rand(4);
      c.fillStyle = i % 2 ? "#e18d25" : "#d47722";
      c.fillRect(x - 2, y - h + 1, 4, h - 1);
      c.fillStyle = "#ffb629";
      c.fillRect(x - 1, y - h, 1, h - 1);
      c.fillRect(x - 2, y - h + 1, 1, 2);
      c.fillRect(x + 1, y - h, 1, 2);
      c.fillStyle = rand(2) ? "#fff0a1" : "#ffdc53";
      c.fillRect(x - 1, y - h - 1, 1, 3);
      c.fillRect(x - 2, y - h, 1, 1);
      c.fillRect(x, y - h + 1, 1, 2);
      if (rand(3)) {
        c.fillStyle = "#ffcf4e";
        c.fillRect(x + 1, y - 3, 1, 2);
      }
    }
  }
}

// Back-project each pixel into the square tile. The same 19-unit width
// continues through all 16 junctions and meets the ends of the bridge.
// Measured in unprojected tile coordinates. A courtyard mouth and the
// street meeting it share exactly the same width, shoulders and rim.
export const ROAD_RADIUS = 9.5;

export function roadInk(distance: number) {
  return distance > 8.2 ? "#834a2c" : distance > 7 ? "#ca893c" : "#f2bd6d";
}

function path(c: Ctx, mask: number) {
  c.translate(50, centre);
  for (let y = -24; y < 24; y++) {
    for (let x = -48; x < 48; x++) {
      const u = y + 0.5 + (x + 0.5) / 2,
        v = y + 0.5 - (x + 0.5) / 2;
      if (Math.max(Math.abs(u), Math.abs(v)) > 25) continue;
      const alongX = mask & (u > 0 ? 1 : 2),
        alongY = mask & (v > 0 ? 4 : 8);
      const distance = Math.min(
        alongX ? Math.abs(v) : Infinity,
        alongY ? Math.abs(u) : Infinity,
        Math.hypot(u, v),
      );
      if (distance > ROAD_RADIUS) continue;
      c.fillStyle = roadInk(distance);
      c.fillRect(x, y, 1, 1);
    }
  }
  const rand = die(28341 + mask * 77);
  for (let i = 0; i < 4; i++) {
    if (!(mask & (1 << i))) continue;
    const [dx, dy] = directions[i];
    for (let j = 0; j < 4; j++) {
      const distance = 7 + j * 4,
        offset = rand(11) - 5;
      const x = (dx - dy) * distance + offset,
        y = Math.round(((dx + dy) * distance + (dy ? offset : -offset)) / 2);
      c.fillStyle = rand(2) ? "#ffdc8d" : "#db9d4c";
      c.fillRect(x - 2, y, 2 + rand(3), 1);
    }
  }
  c.fillStyle = "#d89c52";
  c.fillRect(-5, 0, 4, 1);
  c.fillRect(2, 2, 3, 1);
  c.fillStyle = "#ffdf91";
  c.fillRect(-4, -1, 3, 1);
  c.fillRect(1, 1, 4, 1);
}

const fenceCentre = 36;
const fenceHeight = 64;

function fieldFence(c: Ctx, mask: number) {
  c.translate(50, fenceCentre);
  const mark = (color: string, x: number, y: number, w = 1, h = 1) => {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  };
  // Each pair of rails follows the same 2:1 stairs as the rim of the
  // meadow. End posts on adjacent plots land on the very same pixels.
  for (const bit of [1, 3, 2, 0]) {
    if (!(mask & (1 << bit))) continue;
    const [dx, dy] = directions[bit];
    const side = dx - dy,
      face = dx + dy;
    const sunny = side === -face;
    for (let d = 0; d < 48; d += 2) {
      const x = side > 0 ? d : -d - 2;
      const y = face * (24 - d / 2) - (face > 0 ? 1 : 0);
      mark("#65402480", x, y, 2);
      mark("#6f351f", x, y - 6, 2, 2);
      mark(sunny ? "#ffbb6e" : "#e39652", x, y - 6, 2);
      mark("#542b22", x, y - 3, 2, 2);
      mark(sunny ? "#db8843" : "#b96532", x, y - 3, 2);
    }
    for (let d = 0; d <= 48; d += 16) {
      const x = side * d,
        y = face * (24 - d / 2);
      mark("#623a25b3", x - 1, y, 3);
      mark("#52271b", x - 1, y - 8, 3, 8);
      mark("#c66e32", x - 1, y - 7, 1, 6);
      mark("#8b4324", x, y - 7, 1, 7);
      mark("#ffcf82", x - 1, y - 8, 2);
      mark("#ffb15e", x - 1, y - 7);
      mark("#743722", x - 1, y - 3);
    }
  }
}

export function paintLandTextures(texture: Texture) {
  for (let mask = 1; mask < 16; mask++)
    texture(
      `wattle-${mask}`,
      width,
      fenceHeight,
      (c) => fieldFence(c, mask),
      1,
    );
  for (let n = 0; n < 4; n++)
    texture(`grass${n}`, width, height, (c) => grass(c, n), 1);
  texture("water", width, height, river, 1);
  texture("field", width, height, wheat, 1);
  texture(
    "road",
    width,
    height,
    (c) => {
      grass(c, 0);
      path(c, 3);
    },
    1,
  );
  for (let i = 0; i < waveCount; i++)
    texture(`ripple-${i}`, width, height, (c) => ripple(c, i), 1);
  for (const face of faces)
    for (const side of [-1, 1])
      for (const reeds of face === "bank" || face === "shore"
        ? [false, true]
        : [false])
        for (const trim of face === "shore" ? [false] : [false, true])
          texture(
            edgeKey(face, side, reeds, trim),
            width,
            faceHeight,
            (c) => edge(c, face, side, reeds, trim),
            1,
          );
  for (let mask = 0; mask < 16; mask++)
    texture(`track-${mask}`, width, height, (c) => path(c, mask), 1);
}

export function layer(
  scene: Phaser.Scene,
  world: Phaser.GameObjects.Container,
  t: Tile,
  key: string,
  h = height,
) {
  const sprite = scene.add
    .image((t.x - t.y) * 48, (t.x + t.y) * 24, key)
    .setOrigin(0.5, centre / h)
    .setDisplaySize(width, h);
  world.add(sprite);
}

// Buildings on a street get the matching half of the approach. Ignore
// decorative plots and the streetless sides of a bridge.
function street(a: Tile, b: Tile) {
  if (
    a.ruined ||
    b.ruined ||
    !a.building ||
    !b.building ||
    isDecoration(a) ||
    isDecoration(b) ||
    !routeLink(a, b)
  )
    return false;
  if (carriesRoad(a) && carriesRoad(b)) return true;
  const [route, building] = carriesRoad(a) ? [a, b] : [b, a];
  if (route.building === "road" || route.building === "village" || route.street)
    return true;
  return (
    route.building === "manor" &&
    building.building !== "farm" &&
    building.building !== "lumber" &&
    !isCraft(building.building)
  );
}

// Clockwise from the upper-right side of the diamond. Each pair is
// the offset of an inside quarter and the step across its outside edge.
// The town may occupy any orientation relative to its saved anchor.
const COURTYARD_EDGES = [
  [0, 0, 0, -1],
  [1, 0, 0, -1],
  [1, 0, 1, 0],
  [1, 1, 1, 0],
  [1, 1, 0, 1],
  [0, 1, 0, 1],
  [0, 1, -1, 0],
  [0, 0, -1, 0],
] as const;

export function courtyardRoads(s: State, midpoint: Pick<Tile, "x" | "y">) {
  if (Number.isInteger(midpoint.x) || Number.isInteger(midpoint.y)) return 0;
  const left = Math.floor(midpoint.x),
    top = Math.floor(midpoint.y);
  let mask = 0;
  for (const [bit, [x, y, dx, dy]] of COURTYARD_EDGES.entries()) {
    const n = getTile(s, left + x + dx, top + y + dy);
    if (!n?.revealed || !n.building) continue;
    const quarter = getTile(s, left + x, top + y);
    if (quarter?.revealed && street(quarter, n)) mask |= 1 << bit;
  }
  return mask;
}

export function drawRoad(
  scene: Phaser.Scene,
  world: Phaser.GameObjects.Container,
  s: State,
  t: Tile,
) {
  let mask = 0;
  directions.forEach(([dx, dy], i) => {
    const n = getTile(s, t.x + dx, t.y + dy);
    if (!n?.revealed || !street(t, n)) return;
    if (
      isSettlement(t) &&
      isSettlement(n) &&
      townCentre(s, t) === townCentre(s, n)
    )
      return;
    mask |= 1 << i;
    if (isSettlement(t)) {
      // Continue across this quarter only when the opposite edge opens
      // onto the same courtyard. A one-tile site has no internal street.
      const inner = getTile(s, t.x - dx, t.y - dy);
      if (inner && townCentre(s, inner) === townCentre(s, t))
        mask |= 1 << (i ^ 1);
    }
  });
  if (mask || t.building === "road") layer(scene, world, t, `track-${mask}`);
}

export function fieldFenceMask(s: State, t: Tile, fields: ReadonlySet<Tile>) {
  if (!t.revealed || !fields.has(t)) return 0;
  let mask = 0;
  for (const [bit, [dx, dy]] of directions.entries()) {
    const next = getTile(s, t.x + dx, t.y + dy);
    if (
      next &&
      (fields.has(next) ||
        (next.revealed && (next.building === "farm" || carriesRoad(next))))
    )
      continue;
    mask |= 1 << bit;
  }
  return mask;
}

export function drawFieldFences(
  scene: Phaser.Scene,
  world: Phaser.GameObjects.Container,
  s: State,
  sorted: Tile[],
  fields: ReadonlySet<Tile>,
) {
  if (!fields.size) return;
  for (const t of sorted) {
    const mask = fieldFenceMask(s, t, fields);
    if (mask)
      world.add(
        scene.add
          .image((t.x - t.y) * 48, (t.x + t.y) * 24, `wattle-${mask}`)
          .setOrigin(0.5, fenceCentre / fenceHeight),
      );
  }
}

function edgeKey(face: Face, side: number, reeds: boolean, trim: boolean) {
  return `${face}-${side}${reeds ? "-reeds" : ""}${trim ? "-trim" : ""}`;
}

function visibleFace(t?: Tile, n?: Tile): Face | undefined {
  if (!t?.revealed) return;
  const water = t.terrain === "water";
  if (!n?.revealed) return water ? "falls" : "turf";
  if (water === (n.terrain === "water")) return;
  if ((t.bridgeAxis || n.bridgeAxis) && routeLink(t, n)) return;
  return water ? "shore" : "bank";
}

export function drawTerrainDetails(
  scene: Phaser.Scene,
  world: Phaser.GameObjects.Container,
  s: State,
  sorted: Tile[],
  ruins: ReadonlyMap<Tile, RuinSight>,
) {
  const moving =
    scene.cameras.main.zoom >= 0.75 &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (moving && !scene.anims.exists("stream"))
    scene.anims.create({
      key: "stream",
      frames: Array.from({ length: waveCount }, (_, i) => ({
        key: `ripple-${i}`,
      })),
      frameRate: 4,
      repeat: -1,
    });
  for (const t of sorted) {
    if (!t.revealed) continue;
    const water = t.terrain === "water";
    if (water && moving && !t.bridgeAxis) {
      const sparkle = scene.add
        .sprite((t.x - t.y) * 48, (t.x + t.y) * 24, "ripple-0")
        .setOrigin(0.5, centre / height)
        .play({
          key: "stream",
          startFrame: Math.abs(3 * t.x + 5 * t.y) % waveCount,
        });
      world.add(sparkle);
    }
    const left = getTile(s, t.x, t.y + 1);
    const right = getTile(s, t.x + 1, t.y);
    for (const side of [-1, 1]) {
      const n = side === 1 ? right : left;
      const face = visibleFace(t, n);
      if (!face) continue;
      // Extend a straight bank into its next segment. At a bend or a
      // change of height, leave the foreground plot's surface untouched.
      const front = getTile(s, t.x + 1, t.y + 1);
      const trim =
        face !== "shore" &&
        !!front &&
        (front.revealed || ruins.has(front)) &&
        visibleFace(side === 1 ? left : right, front) !== face;
      const bank = water ? n : t;
      const reeds =
        (face === "bank" || face === "shore") &&
        bank?.terrain === "grass" &&
        !bank.building &&
        Math.abs(t.x * 7 + t.y * 5 + side) % 3 === 0;
      layer(scene, world, t, edgeKey(face, side, reeds, trim), faceHeight);
    }
  }
}

// Paint a single seamless bank shared by the 10×10 fog blocks. The adjacent
// isometric block begins half a width and half a height away, so repeat the
// drawing on that diagonal too. Keep this backdrop softer than revealed land.
export function paintMist(c: Ctx, width: number, height: number) {
  const sky = document.createElement("canvas");
  sky.width = width / 2;
  sky.height = height / 2;
  const ink = sky.getContext("2d")!;
  ink.scale(0.5, 0.5);
  ink.fillStyle = "#a5bdd6";
  ink.fillRect(0, 0, width, height);
  const rows = 12,
    columns = 8;
  const stepX = width / columns,
    stepY = height / rows;
  for (let row = -2; row <= rows + 1; row++) {
    const rowKey = (row + rows) % (rows / 2);
    const y = row * stepY;
    const bank = new Path2D();
    const wisps: number[][] = [];
    for (let col = -2; col <= columns + 1; col++) {
      const colKey =
        (col + columns * 2 + (Math.floor(row / (rows / 2)) * columns) / 2) %
        columns;
      const rand = die(50341 + rowKey * 2971 + colKey * 971);
      const x = (col + (rowKey % 2) * 0.5) * stepX;
      const rise = 15 + rand(23);
      const r = 15 + rand(24);
      const lift = rand(16);
      if (col === -2) bank.moveTo(x - 60, y + 3);
      bank.bezierCurveTo(
        x - 54,
        y - 7 - lift,
        x - 36,
        y - 14 - lift,
        x - 22,
        y - lift,
      );
      bank.bezierCurveTo(
        x - 10,
        y - rise - 10,
        x + r - 4,
        y - rise,
        x + r,
        y - 7,
      );
      bank.bezierCurveTo(x + 45, y - 12, x + 56, y - 7, x + 60, y + 3);
      wisps.push([x - r, y + rand(7), r]);
    }
    bank.lineTo(width + 160, y + 55);
    bank.lineTo(-160, y + 55);
    bank.closePath();
    const tone = ink.createLinearGradient(0, y - 33, 0, y + 29);
    tone.addColorStop(0, "#e7f7ff");
    tone.addColorStop(0.31, "#cfe6f5");
    tone.addColorStop(0.73, "#adcbe4");
    tone.addColorStop(1, "#88a8cd");
    ink.fillStyle = tone;
    ink.fill(bank);
    ink.save();
    ink.clip(bank);
    ink.strokeStyle = "#f5fdff99";
    ink.lineWidth = 5;
    ink.stroke(bank);
    for (const [x, base, r] of wisps) {
      ellipse(ink, x, base, r * 0.72, 3, "#dff4ff58");
      ellipse(ink, x + 35, base - 8, 11, 2, "#f1ffff61");
    }
    ink.restore();
  }
  c.save();
  c.beginPath();
  c.moveTo(width / 2, 0);
  c.lineTo(width, height / 2);
  c.lineTo(width / 2, height);
  c.lineTo(0, height / 2);
  c.closePath();
  c.clip();
  c.imageSmoothingEnabled = false;
  c.drawImage(sky, 0, 0, width, height);
  c.restore();
}
