import * as fs from "node:fs";
import * as path from "node:path";
import { deflateSync } from "node:zlib";

// Snowman on His First Beach Job: a snowman in a striped apron and
// sun hat, bravely selling ice cream under a beach umbrella while
// visibly melting into a puddle. The joke must read at a glance:
// snowman + beach + ice cream + drips. Drawn pixel by pixel from the
// shape tables below; no assets, no fonts, fixed-seed sparkle only,
// so every run writes byte-identical PNG output at 1024x1024.

const SIZE = 1024;
const MAX_PNG_BYTES = 1048576;
type Colour = readonly [number, number, number];
const canvas = new Uint8Array(SIZE * SIZE * 3);

const paint = {
  skyTop: [92, 178, 235] as Colour,
  skyMid: [140, 205, 245] as Colour,
  skyLow: [196, 232, 250] as Colour,
  sun: [255, 214, 84] as Colour,
  sunCore: [255, 236, 150] as Colour,
  cloud: [255, 255, 255] as Colour,
  sea: [38, 150, 190] as Colour,
  seaDeep: [26, 118, 165] as Colour,
  foam: [240, 252, 255] as Colour,
  sand: [246, 220, 160] as Colour,
  sandShade: [232, 198, 132] as Colour,
  snow: [252, 253, 255] as Colour,
  snowShade: [214, 232, 245] as Colour,
  puddle: [170, 216, 242] as Colour,
  ink: [38, 36, 40] as Colour,
  carrot: [245, 124, 38] as Colour,
  cheek: [250, 160, 160] as Colour,
  scarf: [220, 60, 70] as Colour,
  scarfDark: [180, 42, 56] as Colour,
  apron: [255, 250, 240] as Colour,
  apronStripe: [240, 110, 130] as Colour,
  hat: [250, 226, 140] as Colour,
  hatBand: [220, 60, 70] as Colour,
  umbrellaA: [235, 80, 90] as Colour,
  umbrellaB: [255, 244, 224] as Colour,
  pole: [120, 84, 52] as Colour,
  cart: [250, 250, 252] as Colour,
  cartTrim: [240, 110, 130] as Colour,
  cone: [214, 156, 92] as Colour,
  scoopPink: [250, 150, 180] as Colour,
  scoopMint: [150, 230, 190] as Colour,
  scoopChoc: [140, 90, 60] as Colour,
  scoopVanilla: [255, 242, 200] as Colour,
  drip: [190, 226, 250] as Colour,
  twig: [110, 76, 46] as Colour,
};

function plot(px: number, py: number, colour: Colour): void {
  if (px < 0 || py < 0 || px >= SIZE || py >= SIZE) return;
  const offset = (py * SIZE + px) * 3;
  canvas[offset] = colour[0];
  canvas[offset + 1] = colour[1];
  canvas[offset + 2] = colour[2];
}

type Box = readonly [number, number, number, number, Colour];
function boxes(list: readonly Box[]): void {
  for (const [left, top, right, bottom, colour] of list) {
    for (let row = Math.floor(top); row < bottom; row++) {
      for (let col = Math.floor(left); col < right; col++) plot(col, row, colour);
    }
  }
}

type Oval = readonly [number, number, number, number, Colour];
function ovals(list: readonly Oval[]): void {
  for (const [cx, cy, rx, ry, colour] of list) {
    for (let row = Math.floor(cy - ry); row <= cy + ry; row++) {
      const ny = (row - cy) / ry;
      for (let col = Math.floor(cx - rx); col <= cx + rx; col++) {
        const nx = (col - cx) / rx;
        if (nx * nx + ny * ny <= 1) plot(col, row, colour);
      }
    }
  }
}

// Thick straight stroke between two points (twig arms, pole, smile).
function stroke(x1: number, y1: number, x2: number, y2: number, thick: number, colour: Colour): void {
  const steps = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1), 1);
  for (let i = 0; i <= steps; i++) {
    const cx = x1 + ((x2 - x1) * i) / steps;
    const cy = y1 + ((y2 - y1) * i) / steps;
    ovals([[cx, cy, thick, thick, colour]]);
  }
}

// Triangle filled scanline by scanline (carrot, cones, umbrella wedges).
function triangle(
  ax: number, ay: number, bx: number, by: number, cx: number, cy: number, colour: Colour,
): void {
  const top = Math.floor(Math.min(ay, by, cy));
  const bottom = Math.ceil(Math.max(ay, by, cy));
  const edge = (px: number, py: number, qx: number, qy: number, y: number): number | null => {
    if ((py <= y && qy > y) || (qy <= y && py > y)) return px + ((y - py) / (qy - py)) * (qx - px);
    return null;
  };
  for (let y = top; y <= bottom; y++) {
    const hits = [edge(ax, ay, bx, by, y), edge(bx, by, cx, cy, y), edge(cx, cy, ax, ay, y)]
      .filter((v): v is number => v !== null)
      .sort((a, b) => a - b);
    if (hits.length < 2) continue;
    for (let x = Math.floor(hits[0]!); x <= hits[hits.length - 1]!; x++) plot(x, y, colour);
  }
}

// --- backdrop: sky bands, sun, clouds, sea, sand --------------------
boxes([
  [0, 0, SIZE, 210, paint.skyTop],
  [0, 210, SIZE, 400, paint.skyMid],
  [0, 400, SIZE, 520, paint.skyLow],
  [0, 520, SIZE, 640, paint.sea],
  [0, 640, SIZE, 690, paint.seaDeep],
  [0, 690, SIZE, SIZE, paint.sand],
]);
ovals([
  [872, 138, 86, 86, paint.sun],
  [872, 138, 62, 62, paint.sunCore],
  [170, 130, 110, 38, paint.cloud],
  [240, 108, 80, 34, paint.cloud],
  [620, 190, 90, 30, paint.cloud],
  [680, 172, 62, 26, paint.cloud],
]);
// Foam scallops where sea meets sand, and a sand shadow band.
for (let x = 20; x < SIZE; x += 72) ovals([[x, 692, 46, 14, paint.foam]]);
boxes([[0, 706, SIZE, 726, paint.sandShade]]);

// --- beach umbrella behind the snowman, tilted for shade ------------
stroke(300, 860, 386, 300, 9, paint.pole);
for (let wedge = 0; wedge < 6; wedge++) {
  const a0 = Math.PI + (wedge * Math.PI) / 6;
  const a1 = Math.PI + ((wedge + 1) * Math.PI) / 6;
  triangle(
    400, 292,
    400 + 330 * Math.cos(a0), 292 + 150 * Math.sin(a0),
    400 + 330 * Math.cos(a1), 292 + 150 * Math.sin(a1),
    wedge % 2 === 0 ? paint.umbrellaA : paint.umbrellaB,
  );
}
ovals([[400, 282, 16, 16, paint.umbrellaA]]);

// --- melting puddle first, so the body sits in it -------------------
ovals([
  [470, 902, 250, 52, paint.puddle],
  [330, 922, 110, 30, paint.puddle],
  [640, 918, 120, 32, paint.puddle],
]);

// --- snowman: two sagging spheres, the lower one slumping -----------
ovals([
  [470, 760, 185, 150, paint.snowShade],
  [462, 748, 178, 144, paint.snow],
  [470, 528, 128, 118, paint.snowShade],
  [462, 518, 122, 112, paint.snow],
  [470, 352, 96, 90, paint.snowShade],
  [463, 344, 91, 86, paint.snow],
]);
// Melt drips running down the belly and head.
for (const [x, y, len] of [[392, 640, 90], [548, 660, 70], [520, 430, 56], [410, 452, 44]] as const) {
  stroke(x, y, x, y + len, 9, paint.drip);
  ovals([[x, y + len + 8, 12, 15, paint.drip]]);
}

// --- apron with pink stripes over the belly -------------------------
boxes([[392, 600, 548, 812, paint.apron]]);
for (let x = 408; x < 548; x += 36) boxes([[x, 600, x + 14, 812, paint.apronStripe]]);
boxes([[392, 600, 548, 622, paint.apronStripe]]);

// --- scarf, sun hat, face -------------------------------------------
ovals([[470, 438, 104, 34, paint.scarf]]);
boxes([[540, 448, 592, 566, paint.scarf], [540, 540, 592, 566, paint.scarfDark]]);
ovals([
  [470, 268, 150, 30, paint.hat],
  [470, 240, 92, 52, paint.hat],
]);
boxes([[382, 252, 558, 274, paint.hatBand]]);
ovals([
  [432, 336, 11, 15, paint.ink],
  [508, 336, 11, 15, paint.ink],
  [436, 330, 4, 5, paint.cloud],
  [512, 330, 4, 5, paint.cloud],
  [398, 382, 26, 16, paint.cheek],
  [544, 382, 26, 16, paint.cheek],
]);
triangle(466, 352, 470, 376, 566, 366, paint.carrot);
// Brave grin: an arc of small strokes, plus sweat drops flying off.
for (let i = 0; i <= 10; i++) {
  const t = i / 10;
  const x = 430 + 84 * t;
  const y = 392 + 26 * Math.sin(Math.PI * t);
  ovals([[x, y, 6, 6, paint.ink]]);
}
for (const [x, y] of [[596, 300], [632, 348], [348, 312]] as const) {
  triangle(x - 13, y + 22, x + 13, y + 22, x, y - 20, paint.drip);
  ovals([[x, y + 24, 14, 13, paint.drip]]);
}

// --- twig arms: one waving, one holding a tray of cones -------------
stroke(360, 540, 238, 452, 10, paint.twig);
stroke(238, 452, 206, 402, 7, paint.twig);
stroke(238, 452, 268, 398, 7, paint.twig);
stroke(576, 548, 700, 500, 10, paint.twig);
boxes([[636, 478, 792, 494, paint.cartTrim]]);
const scoops = [paint.scoopPink, paint.scoopMint, paint.scoopChoc] as const;
scoops.forEach((scoop, i) => {
  const x = 668 + i * 52;
  triangle(x - 18, 478, x + 18, 478, x, 428, paint.cone);
  ovals([[x, 420, 24, 22, scoop]]);
  stroke(x + 14, 432, x + 14, 462, 5, scoop); // melting drip
});

// --- ice cream cart beside him, scoops slumping in the heat ---------
boxes([
  [742, 640, 972, 830, paint.cart],
  [742, 640, 972, 678, paint.cartTrim],
  [742, 796, 972, 830, paint.cartTrim],
]);
for (let x = 766; x < 972; x += 48) boxes([[x, 678, x + 20, 796, paint.snowShade]]);
ovals([
  [796, 868, 34, 34, paint.ink],
  [918, 868, 34, 34, paint.ink],
  [796, 868, 13, 13, paint.cloud],
  [918, 868, 13, 13, paint.cloud],
]);
const cartScoops = [paint.scoopVanilla, paint.scoopPink, paint.scoopMint, paint.scoopChoc] as const;
cartScoops.forEach((scoop, i) => {
  const x = 782 + i * 54;
  triangle(x - 17, 640, x + 17, 640, x, 592, paint.cone);
  ovals([[x, 584, 23, 21, scoop]]);
});
// A fallen scoop melting on the sand: the day's first casualty.
ovals([[196, 884, 52, 20, paint.scoopPink], [196, 868, 30, 20, paint.scoopPink]]);
triangle(238, 856, 262, 884, 224, 890, paint.cone);

// --- fixed-seed sparkle on sea and sand ------------------------------
let seed = 20261217;
const nextRand = (): number => {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
};
for (let i = 0; i < 90; i++) {
  const x = Math.floor(nextRand() * SIZE);
  const y = 528 + Math.floor(nextRand() * 96); // stay on the sea, off the cart
  boxes([[x, y, x + 16, y + 4, paint.foam]]);
}
for (let i = 0; i < 70; i++) {
  const x = Math.floor(nextRand() * SIZE);
  const y = 730 + Math.floor(nextRand() * 280);
  ovals([[x, y, 5, 3, paint.sandShade]]);
}

// --- PNG encoding (deterministic, no ancillary chunks) ---------------
const crcTable = new Int32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  crcTable[n] = c;
}
function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (const byte of buf) c = crcTable[(c ^ byte) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
const raw = Buffer.alloc(SIZE * (1 + SIZE * 3));
for (let row = 0; row < SIZE; row++) {
  raw[row * (1 + SIZE * 3)] = 0; // filter: none
  Buffer.from(canvas.buffer, row * SIZE * 3, SIZE * 3).copy(raw, row * (1 + SIZE * 3) + 1);
}
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(SIZE, 0);
ihdr.writeUInt32BE(SIZE, 4);
ihdr[8] = 8; // bit depth
ihdr[9] = 2; // colour type: truecolour RGB
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk("IHDR", ihdr),
  chunk("IDAT", deflateSync(raw, { level: 9 })),
  chunk("IEND", Buffer.alloc(0)),
]);
if (png.length > MAX_PNG_BYTES) throw new Error(`PNG too large: ${png.length}`);
const dest = process.env.OUTPUT_DIR ?? "/output";
fs.mkdirSync(dest, { recursive: true });
fs.writeFileSync(path.join(dest, "entry.png"), png);
console.log(`snowman beach job: wrote ${png.length} bytes`);
