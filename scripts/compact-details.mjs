// Repackage the approved RGBA atlas without sampling any artwork.
// Run from the project root with Node 24:
//   node scripts/compact-details.mjs [--check]
// Or pass explicit source and output paths. The .json stays beside the source.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { constants, crc32, deflateSync, inflateSync } from "node:zlib";

// The frames recorded by detailAtlas() before pack() adds the comparison
// and future-level courts. Includes every forest variant, ruin, workshop,
// mountain and miniature manor that can occur in an older save at levels 1–23.
const retained = {
  spruce: [15,16,17,18,20,21,22,23,24,25,26,27,28,29,30,31,34,36,37,38,64,65],
  oak: [18,20,21,23,24,25,26,27,28,29,30,32,33,34,35,36,41,43,44,73],
  linden: [18,20,21,23,25,26,27,28,29,30,31,32,33,34,35,36,39,44,75],
  hut: [36,43,52,61,65],
  ruin: [56],
  hill: [56],
  farm: [46],
  hay: [24],
  flowers: [7,9,13],
  bush: [8,9,12,13,14],
};

export const gameplayFrames = Object.entries(retained)
  .flatMap(([id, widths]) => widths.map(w => id + ":" + w))
  .sort();

function u32(n) {
  const word = Buffer.alloc(4);
  word.writeUInt32BE(n);
  return word;
}
function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([u32(data.length), body, u32(crc32(body))]);
}

// PNG filter 4. All arithmetic is byte-exact, including invisible RGB.
function paeth(a, b, c) {
  const da = Math.abs(b - c), db = Math.abs(a - c), dc = Math.abs(a + b - 2*c);
  return da <= db && da <= dc ? a : db <= dc ? b : c;
}

export function compactDetails(png, index, frames = gameplayFrames) {
  const signature = png.subarray(0,8);
  assert.equal(signature.toString("hex"), "89504e470d0a1a0a");
  const parts = [];
  let header;
  for (let k = 8; k < png.length;) {
    const n = png.readUInt32BE(k);
    const type = png.toString("ascii",k+4,k+8);
    const bytes = png.subarray(k+8,k+8+n);
    assert.equal(crc32(png.subarray(k+4,k+8+n)), png.readUInt32BE(k+8+n), type);
    if (type === "IHDR") header = bytes;
    else if (type === "IDAT") parts.push(bytes);
    else assert.equal(type, "IEND", "Check new metadata before repacking");
    k += n + 12;
  }
  assert(header && header.subarray(8).equals(Buffer.from([8,6,0,0,0])), "Expected RGBA8 PNG");
  const width = header.readUInt32BE(0), height = header.readUInt32BE(4);
  const stride = width*4;
  const data = inflateSync(Buffer.concat(parts), { maxOutputLength: (stride+1)*height });
  assert.equal(data.length, (stride+1)*height);
  const source = Buffer.alloc(stride*height);
  for (let y = 0, p = 0; y < height; y++) {
    const row = (stride+1)*y, filter = data[row];
    assert(filter <= 4);
    for (let x = 0; x < stride; x++,p++) {
      const a = x >= 4 ? source[p-4] : 0;
      const b = y ? source[p-stride] : 0;
      const c = y && x >= 4 ? source[p-stride-4] : 0;
      const prediction = filter === 0 ? 0 : filter === 1 ? a : filter === 2 ? b
        : filter === 3 ? (a+b) >> 1 : paeth(a,b,c);
      source[p] = data[row+1+x] + prediction;
    }
  }
  // No drawImage, blending, interpolation or relocation. Copy whole byte runs.
  const target = Buffer.alloc(source.length);
  for (const key of frames) {
    const [id, widthText] = key.split(":"), w = Number(widthText);
    const entry = index[id]?.[w];
    assert(entry, "Missing frame " + key);
    const [x,y,h] = entry;
    assert(x >= 2 && y >= 2 && x+w+2 <= width && y+h+2 <= height, key);
    for (let j = y; j < y+h; j++) {
      const start = j*stride + 4*x;
      source.copy(target, start, start, start+4*w);
    }
  }
  const rows = Buffer.alloc(data.length);
  for (let y = 0, p = 0; y < height; y++) {
    const row = (stride+1)*y;
    rows[row] = 4;
    for (let x = 0; x < stride; x++,p++) {
      const a = x >= 4 ? target[p-4] : 0;
      const b = y ? target[p-stride] : 0;
      const c = y && x >= 4 ? target[p-stride-4] : 0;
      rows[row+1+x] = target[p] - paeth(a,b,c);
    }
  }
  const packed = deflateSync(rows,{level:9,strategy:constants.Z_FILTERED});
  return Buffer.concat([signature,chunk("IHDR",header),chunk("IDAT",packed),chunk("IEND",Buffer.alloc(0))]);
}

if (import.meta.main) {
  const args = process.argv.slice(2).filter(a => a !== "--check");
  const [source = "src/detail-map.png", target = "src/detail-map-compact.png"] = args;
  assert(args.length <= 2 && source.endsWith(".png") && target.endsWith(".png"));
  assert.notEqual(resolve(source), resolve(target));
  const png = readFileSync(source);
  const index = JSON.parse(readFileSync(source.slice(0,-4)+".json","utf8"));
  const compact = compactDetails(png,index);
  if (process.argv.includes("--check")) assert(readFileSync(target).equals(compact),"Stale " + target);
  else writeFileSync(target,compact);
  console.log(gameplayFrames.length + " frames, " + png.length + " -> " + compact.length + " bytes");
}
