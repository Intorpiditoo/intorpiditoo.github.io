// Cuts the subject out of a flat background and saves it as a transparent WebP.
// Usage: npm run cutout            (me.jpg -> src/assets/me.webp)
//        node scripts/cutout.mjs input.jpg output.webp
//
// 1. Flood fill from the edges finds the background.
// 2. Pockets of background trapped between curls are filled too.
// 3. Pixels next to the background get a soft alpha, so single hairs survive.
// 4. The grey of the old background is removed from those soft pixels.

import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const input = process.argv[2] ?? 'me.jpg';
const output = process.argv[3] ?? 'src/assets/me.webp';

const TOLERANCE = 3; // how far from the background colour a pixel can be and still be filled
const HAIR_CONTRAST = 17; // difference between the background and solid hair
const HAIR_FRINGE = [3, 10]; // px from the outline: free alpha up to the first, fully solid after the second
const CLEAN_EDGE = [0.2, 2.6]; // same, for the sharp edges of face, neck and shirt
const CURLS = 14; // trapped pockets start at most this deep (deeper grey spots are highlights in the hair)

const { data: rgb, info } = await sharp(input).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const { width: W, height: H } = info;
const N = W * H;

const luma = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b;

/**
 * How much a pixel differs from the background: darker or lighter, or redder (the rim light).
 * Greenish shifts are ignored on purpose: here they are only JPEG ringing next to red hair.
 */
function distance(p, r, g, b) {
  const y = luma(rgb[p * 3], rgb[p * 3 + 1], rgb[p * 3 + 2]);
  const y0 = luma(r, g, b);
  return Math.max(Math.abs(y - y0), 0.8 * (rgb[p * 3] - y - (r - y0)));
}

function neighbours(p) {
  const x = p % W;
  const list = [];
  if (x > 0) list.push(p - 1);
  if (x < W - 1) list.push(p + 1);
  if (p >= W) list.push(p - W);
  if (p < N - W) list.push(p + W);
  return list;
}

/** Grows a region from `seeds` over every connected pixel that passes `test`. */
function flood(seeds, test, seen) {
  const region = [];
  const queue = [];
  for (const p of seeds) if (!seen[p] && test(p)) (seen[p] = 1), queue.push(p);
  while (queue.length) {
    const p = queue.pop();
    region.push(p);
    for (const q of neighbours(p)) if (!seen[q] && test(q)) (seen[q] = 1), queue.push(q);
  }
  return region;
}

/** Distance in px from the nearest masked pixel (two-pass chamfer). */
function distanceFrom(mask) {
  const d = Float32Array.from(mask, (m) => (m ? 0 : 1e6));
  const pass = (p, side, line) => {
    const x = p % W;
    const row = p + line * W;
    const hasRow = row >= 0 && row < N;
    if (x + side >= 0 && x + side < W) d[p] = Math.min(d[p], d[p + side] + 1);
    if (hasRow) d[p] = Math.min(d[p], d[row] + 1);
    if (hasRow && x > 0) d[p] = Math.min(d[p], d[row - 1] + Math.SQRT2);
    if (hasRow && x < W - 1) d[p] = Math.min(d[p], d[row + 1] + Math.SQRT2);
  };
  for (let p = 0; p < N; p++) pass(p, -1, -1);
  for (let p = N - 1; p >= 0; p--) pass(p, 1, 1);
  return d;
}

/** Calls `visit` for every pixel in the square around p. */
function around(p, radius, visit) {
  const x = p % W;
  const y = (p / W) | 0;
  for (let j = Math.max(0, y - radius); j <= Math.min(H - 1, y + radius); j++)
    for (let i = Math.max(0, x - radius); i <= Math.min(W - 1, x + radius); i++) visit(j * W + i);
}

/** Average colour of the masked pixels in a box around every pixel (summed-area tables). */
function localBackground(mask, radius) {
  const w1 = W + 1;
  const sums = [0, 1, 2, 3].map(() => new Float64Array(w1 * (H + 1)));
  for (let y = 0; y < H; y++) {
    const row = [0, 0, 0, 0];
    for (let x = 0; x < W; x++) {
      const p = y * W + x;
      if (mask[p]) for (let c = 0; c < 4; c++) row[c] += c < 3 ? rgb[p * 3 + c] : 1;
      for (let c = 0; c < 4; c++) sums[c][(y + 1) * w1 + x + 1] = sums[c][y * w1 + x + 1] + row[c];
    }
  }
  const box = (s, x0, y0, x1, y1) => s[y1 * w1 + x1] - s[y0 * w1 + x1] - s[y1 * w1 + x0] + s[y0 * w1 + x0];
  const out = new Float32Array(N * 3);
  for (let p = 0; p < N; p++) {
    const x = p % W;
    const y = (p / W) | 0;
    let r = radius;
    let b;
    let count;
    do {
      b = [Math.max(0, x - r), Math.max(0, y - r), Math.min(W, x + r + 1), Math.min(H, y + r + 1)];
      count = box(sums[3], ...b);
      r *= 2;
    } while (count < 50 && r < W * 2);
    for (let c = 0; c < 3; c++) out[p * 3 + c] = box(sums[c], ...b) / count;
  }
  return out;
}

// ---- 1. Flood fill from the edges -------------------------------------------------

// Two passes: the first against one flat colour (the median of the top edge), the second
// against the local colour, because the backdrop has a very light gradient.
const median = (c) => Array.from({ length: W }, (_, x) => rgb[x * 3 + c]).sort((a, b) => a - b)[W >> 1];
const flat = [median(0), median(1), median(2)];
const isFlatColour = (p) => distance(p, ...flat) <= TOLERANCE;

// The top edge and both sides, down to where the shoulders leave the frame.
const edges = Array.from({ length: W }, (_, x) => x);
for (const x of [0, W - 1]) for (let y = 0; y < H && isFlatColour(y * W + x); y++) edges.push(y * W + x);

let background = new Uint8Array(N);
flood(edges, isFlatColour, background);

const bg = localBackground(background, 40);
const diff = new Float32Array(N);
for (let p = 0; p < N; p++) diff[p] = distance(p, bg[p * 3], bg[p * 3 + 1], bg[p * 3 + 2]);

background = new Uint8Array(N);
flood(edges, (p) => diff[p] <= TOLERANCE, background);

// ---- 2. Pockets trapped between curls ---------------------------------------------

// Hair stops at the neck, the narrowest row between the head and the shoulders.
const extent = (y) => {
  let a = 0;
  let b = W - 1;
  while (a < W && background[y * W + a]) a++;
  while (b > a && background[y * W + b]) b--;
  return [a, b];
};
let top = 0;
while (extent(top)[0] === W) top++;
let shoulders = top;
while (shoulders < H - 1 && background[shoulders * W] && background[shoulders * W + W - 1]) shoulders++;
let neck = shoulders;
for (let y = (top + shoulders) >> 1; y < shoulders; y++) {
  const width = ([a, b]) => b - a;
  if (width(extent(y)) < width(extent(neck))) neck = y;
}

// A pocket starts from a flat 3x3 patch of background colour close to the outline.
const reach = distanceFrom(background);
const isFlat = (p) => {
  let worst = 0;
  around(p, 1, (q) => (worst = Math.max(worst, diff[q])));
  return worst <= TOLERANCE;
};
const seeds = [];
for (let p = 0; p < neck * W; p++) if (!background[p] && reach[p] <= CURLS && isFlat(p)) seeds.push(p);
const pocket = flood(seeds, (p) => diff[p] <= TOLERANCE && p < neck * W, background);

// ---- 3. Soft alpha along the outline ----------------------------------------------

const smooth = (from, to, v) => {
  const t = Math.min(1, Math.max(0, (v - from) / (to - from)));
  return t * t * (3 - 2 * t);
};
const isSkin = (p) => luma(rgb[p * 3], rgb[p * 3 + 1], rgb[p * 3 + 2]) > 62;

const depth = distanceFrom(background);
const alpha = new Float32Array(N);
const isHair = new Uint8Array(N);
for (let p = 0; p < N; p++) {
  if (depth[p] === 0) continue;
  if (depth[p] >= HAIR_FRINGE[1]) {
    alpha[p] = 1;
    continue;
  }
  let solid = 0; // strongest difference nearby = what this pixel would show if fully covered
  let skin = false;
  around(p, 2, (q) => (solid = Math.max(solid, diff[q])));
  around(p, 6, (q) => (skin ||= isSkin(q)));
  if (p >= neck * W || skin) {
    alpha[p] = smooth(...CLEAN_EDGE, depth[p]);
  } else {
    isHair[p] = 1;
    const covered = (diff[p] - TOLERANCE + 0.5) / (Math.max(solid * 0.8, HAIR_CONTRAST) - TOLERANCE + 0.5);
    alpha[p] = Math.min(1, Math.max(0, covered, smooth(...HAIR_FRINGE, depth[p]))); // the deeper, the more solid
  }
}

// Drop specks that are not attached to anything (JPEG noise).
const seen = new Uint8Array(N);
for (let p = 0; p < N; p++) {
  if (seen[p] || alpha[p] === 0) continue;
  const region = flood([p], (q) => alpha[q] > 0, seen);
  if (region.length < 24) for (const q of region) alpha[q] = 0;
}

// ---- 4. Remove the old background from the soft pixels ----------------------------

// pixel = alpha * subject + (1 - alpha) * background  ->  solve for subject
const subject = new Float32Array(N * 3);
for (let p = 0; p < N; p++) {
  const a = alpha[p];
  if (a === 0) continue;
  const i = p * 3;
  for (let c = 0; c < 3; c++) subject[i + c] = Math.min(255, Math.max(0, bg[i + c] + (rgb[i + c] - bg[i + c]) / a));
  // Hair is neutral or red, never green or blue: take the ringing out.
  if (a < 1 && isHair[p]) {
    subject[i + 1] = Math.min(subject[i + 1], subject[i] + 1);
    subject[i + 2] = Math.min(subject[i + 2], subject[i] + 3);
  }
}

// Nearly transparent pixels have almost no colour of their own: borrow it from solid neighbours.
const out = Buffer.alloc(N * 4);
for (let p = 0; p < N; p++) {
  const a = alpha[p];
  if (a === 0) continue;
  const own = a >= 0.85 ? 1 : a * a;
  const sum = [0, 0, 0];
  let weight = 0;
  if (own < 1)
    around(p, 2, (q) => {
      const w = q === p ? 0 : alpha[q] ** 3;
      for (let c = 0; c < 3; c++) sum[c] += subject[q * 3 + c] * w;
      weight += w;
    });
  for (let c = 0; c < 3; c++) {
    const mine = subject[p * 3 + c];
    out[p * 4 + c] = Math.round(weight ? mine * own + (sum[c] / weight) * (1 - own) : mine);
  }
  out[p * 4 + 3] = Math.round(a * 255);
}

await mkdir(path.dirname(output), { recursive: true });
const file = await sharp(out, { raw: { width: W, height: H, channels: 4 } })
  .webp({ quality: 90, alphaQuality: 100, effort: 6, smartSubsample: true })
  .toFile(output);

console.log(
  `${output}: ${W}x${H}, ${(file.size / 1024).toFixed(0)} kB (hair ends at y=${neck}, ${pocket.length} px opened between curls)`,
);
