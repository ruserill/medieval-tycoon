import { corner, pixelBrush } from "../iso-town";
import { ink, shade, timber as oak } from "../timber-art";
import type { Ctx } from "../drawing";
import { paintPath } from "./approach";

// Same bit order as directions in world.ts. All origins are on the WATER tile.
export const side = { NW: 2, NE: 8, SW: 4, SE: 1 } as const;
export type Landing = keyof typeof side;
export const order: readonly Landing[] = ["NW", "NE", "SW", "SE"];
export const linkFrame = [128, 96, 64, 48] as const;
export const dockFrame = [112, 119, 56, 98] as const;

/** A real road, if present, takes precedence over a plain bank. */
export function chooseLanding(landMask: number, roadMask = 0) {
  const best = (landMask & roadMask & 15) || (landMask & 15);
  return order.find((name) => (side[name] & best) !== 0);
}

/**
 * Integer waterline for the two banks closer to the camera. The hull ends at
 * x + 2y = 43, even at low tide. Only submerged pixels and the hidden lower
 * end of the market piles recede behind the grass. Apply before drawing the
 * quay, never to the dry approach. Restore context after drawing the frame.
 */
export function clipFront(c: Ctx, landMask: number) {
  if (!(landMask & 5)) return;
  c.beginPath();
  for (let y = -98; y <= 20; y++) {
    const l = landMask & side.SW ? Math.max(-56, 2 * y - 47) : -56;
    const r = landMask & side.SE ? Math.min(55, 44 - 2 * y) : 55;
    if (r >= l) c.rect(l, y, r - l + 1, 1);
  }
  c.clip();
}

/** One-time bake for a sheet already decoded into memory. Landmark, ropes,
 * moving flag and moored boat remain on their approved native coordinates. */
export function visibleBank(source: HTMLCanvasElement | HTMLImageElement, landMask: number) {
  if (!(landMask & 5)) return source;
  const canvas = document.createElement("canvas");
  canvas.width = 896;
  canvas.height = 595;
  const c = canvas.getContext("2d")!;
  c.imageSmoothingEnabled = false;
  for (let i = 0; i < 40; i++) {
    const x = (i % 8) * 112;
    const y = Math.floor(i / 8) * 119;
    c.save();
    c.translate(x + 56, y + 98);
    clipFront(c, landMask);
    c.drawImage(source, x, y, 112, 119, -56, -98, 112, 119);
    c.restore();
  }
  return canvas;
}

const p = corner(0, 24);
type Point = [number, number];
type Run = (distance: number, across: number, z?: number) => Point;

// A deck is measured from the beach, positive toward the workshop.
// The front right walkway follows the sheltered side of the stern.
function approach(name: Exclude<Landing, "NW">) {
  const q: Run = name === "NE" ? (a, b, z) => p(b, 48 - a, z)
    : name === "SW" ? (a, b, z) => p(b, a, z)
    : (a, b, z) => p(a, b, z);
  const [left, right, length] = name === "NE" ? [16, 34, 7]
    : name === "SW" ? [16, 28, 5]
    : [1, 8, 16];
  return {q, left, right, length, start: name === "NE" ? -10 : -6};
}

/** The approach ends on the neighbouring road tile. Omit for a plain bank. */
export function paintEntry(c: Ctx, name: Landing) {
  if (name === "NW") {
    c.save();
    c.translate(-48, -24);
    paintPath(c);
    c.restore();
    return;
  }
  const {q, left, right, start} = approach(name);
  const {dot} = pixelBrush(c, true);
  // Continue the 19-unit dirt road with the same pixel-centre projection
  // as pixel-terrain.ts. Round the turn to the narrow gap by the stern.
  const trail = Array.from({length: 33}, (_, i) => {
    const t=i/32, bend=t*t*(3-2*t);
    const a=-24+(24+start)*t;
    const b=24+((left+right)*.5-24)*bend;
    const radius=9.5+((right-left)*.5-9.5)*Math.pow(t,1.45);
    return {a,b,radius};
  });
  for(let y=-36;y<=36;y++)for(let x=-62;x<=62;x++){
    const u=24-(y+.5)-(x+.5)/2, v=24-(y+.5)+(x+.5)/2;
    const a=name==="SE"?u:name==="NE"?48-v:v;
    const b=name==="SE"?v:u;
    if(a<=-24||a>start+3||b<0||b>48)continue;
    let rim=Infinity;
    for(const s of trail)rim=Math.min(rim, Math.hypot(s.a-a,s.b-b)-s.radius);
    if(rim>0)continue;
    dot([x,y],rim>-1.3?"#834a2c":rim>-2.5?"#ca893c":"#f2bd6d");
  }
  for(const [i,d,w,colour] of [[9,-1,3,0],[16,2,2,1],[21,0,3,0]]){
    const t=trail[i];
    dot(q(Math.round(t.a),Math.round(t.b)+d),colour?"#d89c52":"#ffdf91",w);
  }
}

/** Front walks cover the submerged end of the pier, behind walks are
 * hidden by the crane. Keep them at the same cell depth as the workshop. */
export const frontWalk = (name: Landing) => name==="SW" || name==="SE";

/** Plank bridge from the bank onto the back edge or beside the market.
 * No separate bridge on original NW. */
export function paintWalk(c: Ctx, name: Landing) {
  if (name === "NW") return;
  const {q,left:l,right:r,length:b,start:a} = approach(name);
  const {line,poly,dot} = pixelBrush(c,true);
  const near = name === "NE" ? b : a;
  const sideShade = name === "SE" ? shade : oak.wood;
  const endShade = name === "SE" ? oak.wood : shade;
  const sideBand = (h: number) => [q(a,l,h),q(b,l,h)] as const;
  const frontBand = (h: number) => [q(near,l,h),q(near,r,h)] as const;
  // A pair of horizontal oak cheeks seat the gangway on both abutments.
  const sill = name === "SE" ? -1 : -2;
  poly([...sideBand(0),q(b,l,sill),q(a,l,sill)],sideShade,ink);
  poly([...frontBand(0),q(near,r,-2),q(near,l,-2)],endShade,ink);
  poly([q(a,l),q(a,r),q(b,r),q(b,l)],oak.board,ink);
  for (let i=a+1;i<b;i+=4) {
    if (i!==a+1) line(q(i,l+1),q(i,r-1),oak.wood);
    const top = name==="NE" ? i+1 : i-1;
    if (top>a && top<b) line(q(top,l+1),q(top,r-1),oak.rim);
    if (i+2<b) {
      dot(q(i+2,l+2),oak.deep);
      dot(q(i+2,r-2),oak.deep);
    }
  }
  line(q(a+1,l),q(b-1,l),name==="SE"?oak.rim:oak.light);
  line(q(near,l+1),q(near,r-1),name==="SE"?oak.light:oak.rim);
  // Pin the land end. The short iron pegs barely protrude above the deck.
  for (const t of [l+1,r-1]) {
    const [x,y]=q(a+2,t);
    dot([x-1,y-2],ink,3,3);
    dot([x,y-1],oak.wood,1,2);
    dot([x-1,y-2],oak.rim,2);
    dot([x-1,y-2],oak.light);
  }
}
