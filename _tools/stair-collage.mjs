// Builds the U-shaped stairwell (the bottom view) out of the style's OWN corridor stair pictures, pixel for pixel: the exact geometry is ray-cast, and for every visible surface point the colour is
// copied from the corridor picture (stair-su-back / stair-su-front) at the very same 3D point. Nothing is painted or invented: the lower half of the real flight going one way, the upper half of the
// real flight going the other way, and a landing between them whose top is tiled from the flight's own tread and whose sides are tiled from the flight's own stringer and end arch.
//   node _tools/stair-collage.mjs <style> <back|front> [out.png]      (WRITE=1 puts the result at public/house/<style>/stair-u-<open>.webp, the old one kept in _data/house/old-stairs)
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const ROOT = path.resolve(import.meta.dirname, '..');
const KX = 0.866, KY = 0.5;
// the corridor pictures (their geometry from gen-corridor-stairs.mjs)
const SC = 4.3, CX = 311, CY = 232, W = 168, D = 60, WALLC = 54, N = 14, LAND = 10, M = 3;
// the stairwell picture (gen-u-stairs.mjs)
const CELL = 168, SU = 400 / (KX * CELL), OX = 512, OY = 330, WU = 1024, HU = 820;
const xsBack = (i) => LAND + (i * (W - LAND)) / N;      // su-back: the near edge of step i; the flight climbs toward +x from the open end x = 0
const xsFront = (i) => W - LAND - (i * (W - LAND)) / N; // su-front: the flight climbs toward x = 0 from the open end x = W
const ztop = (i) => (WALLC * (i + 1)) / N;
const HALF = 7, ZH = ztop(HALF - 1);                    // seven steps: half way up the wall

async function load(style, name) {
  const { data, info } = await sharp(path.join(ROOT, 'public', 'house', style, `stair-${name}.webp`)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data, w: info.width, h: info.height };
}
/** bilinear sample of a corridor picture at a corridor-space point; null when it falls on nothing */
const sample = (pic, x, y, z) => {
  const px = CX + (x - y) * KX * SC, py = CY + (x + y) * KY * SC - z * SC;
  const x0 = Math.floor(px), y0 = Math.floor(py), fx = px - x0, fy = py - y0;
  if (x0 < 0 || y0 < 0 || x0 + 1 >= pic.w || y0 + 1 >= pic.h) return null;
  const out = [0, 0, 0, 0];
  for (const [dx, dy, wgt] of [[0, 0, (1 - fx) * (1 - fy)], [1, 0, fx * (1 - fy)], [0, 1, (1 - fx) * fy], [1, 1, fx * fy]]) {
    const i = ((y0 + dy) * pic.w + x0 + dx) * 4, a = pic.data[i + 3] / 255;
    out[0] += pic.data[i] * a * wgt; out[1] += pic.data[i + 1] * a * wgt; out[2] += pic.data[i + 2] * a * wgt; out[3] += a * wgt;
  }
  if (out[3] < 0.35) return null;
  return [out[0] / out[3], out[1] / out[3], out[2] / out[3]];
};

/** The pieces: [x0,x1,y0,y1,z0,z1, how to colour a point of it]. open 'back': the open end is x = 0. */
function pieces(open, back, front) {
  const flip = open === 'front';
  const mx = (x) => (flip ? CELL - x : x);            // the whole stairwell is mirrored for the front variants
  const B = [];
  const add = (xa, xb, ya, yb, za, zb, colour) => { const a = mx(xa), b = mx(xb); B.push({ b: [Math.min(a, b), Math.max(a, b), ya, yb, za, zb], colour }); };
  const picA = flip ? front : back, picB = flip ? back : front;   // A: the lower half, climbing away from the open end; B: the upper half, climbing back to it
  // lane A (small y): the lower seven steps of the flight, copied from the flight itself
  const aX1 = xsBack(HALF);      // = 89: where the lower half ends (in the picture's own x)
  const bX1 = xsFront(HALF);     // = 79: where the upper half begins
  const yA = [M, 82], yB = [86, CELL - M];
  const lane = (y, ya, yb) => M + ((y - ya) * (D - 2 * M)) / (yb - ya);
  // sampling x of the piece: for a flipped stairwell the corridor x is mirrored back
  const cx = (x) => (flip ? CELL - x : x);
  const asCorr = (pic, which) => (x, y, z, ya, yb) => sample(pic, which === 'a' ? cx(x) : cx(x), lane(y, ya, yb), z);
  void asCorr;
  // the stone under the first flight, the whole solid mass: it shows its steps and its stringers
  add(0, aX1, yA[0], yA[1], -9, ZH + 0.01, (x, y, z, n) => {
    // the lower half of the real flight (corridor x = the stairwell's x; the flight begins at the open end)
    return sample(picA, cx(x), n[1] > 0 ? D - M : lane(y, yA[0], yA[1]), z);
  });
  // lane B: the upper seven steps of the opposite flight
  add(0, bX1, yB[0], yB[1], -9, WALLC + 0.01, (x, y, z, n) => sample(picB, cx(x), n[1] > 0 ? D - M : lane(y, yB[0], yB[1]), z));
  // the landing (half way up) across the far end, its top tiled from a tread of the flight, its sides from the stringer and the end arch
  const lx0 = aX1, lx1 = CELL;
  add(lx0, lx1, yA[0] - M, yB[1] + M, -9, ZH, (x, y, z, n) => {
    if (n[2] > 0) { const k = (x - lx0) % (xsBack(HALF + 1) - xsBack(HALF)); return sample(picA, cx(xsBack(HALF) + k), lane(((y - 3) % 78) + 3, 3, 81), ztop(HALF)); }
    if (n[0] > 0) return sample(picA, W - 0.01, ((y % 54) + 3), z);                    // the end face: the arch of the corridor's end
    return sample(picA, ((x - lx0) % 70) + 25, D - M, z);                                 // the long side: the stringer
  });
  // the back wall along y = 0, the full height of the room
  add(0, CELL, 0, 6, 0, WALLC, (x, y, z, n) => sample(picA, cx(x), 0, z));
  // the slab under the floor (its edges)
  add(0, CELL, 0, CELL, -9, 0, (x, y, z, n) => (n[1] > 0 ? sample(picA, cx(x) % W, D, z) : sample(picA, W, (y % 54) + 3, z)));
  return B;
}

const hit = (boxes, o, d) => {
  let best = 1e9, bi = -1, bn = null;
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i].b; let t0 = 1e-4, t1 = best, nx = 0, ny = 0, nz = 0, ok = true;
    for (let a = 0; a < 3; a++) {
      const lo = b[a * 2], hi = b[a * 2 + 1];
      let ta = (lo - o[a]) / d[a], tb = (hi - o[a]) / d[a], sgn = -1;
      if (ta > tb) { const q = ta; ta = tb; tb = q; sgn = 1; }
      if (ta > t0) { t0 = ta; nx = ny = nz = 0; if (a === 0) nx = sgn; else if (a === 1) ny = sgn; else nz = sgn; }
      if (tb < t1) t1 = tb;
      if (t0 > t1) { ok = false; break; }
    }
    if (ok && t0 < best) { best = t0; bi = i; bn = [nx, ny, nz]; }
  }
  return bi < 0 ? null : { t: best, i: bi, n: bn };
};

export async function collage(style, open) {
  const back = await load(style, 'su-back'), front = await load(style, 'su-front');
  const boxes = pieces(open, back, front);
  const view = [-1, -1, -1].map((v) => v / Math.sqrt(3));
  const rgba = Buffer.alloc(WU * HU * 4);
  for (let py = 0; py < HU; py++) for (let px = 0; px < WU; px++) {
    const a = (px - OX) / (KX * SU), b = (py - OY) / (KY * SU), x0 = (a + b) / 2, y0 = (b - a) / 2;
    const o = [x0 + 400, y0 + 400, 400], h = hit(boxes, o, view);
    if (!h) continue;
    const p = o.map((v, k) => v + view[k] * h.t);
    const bx = boxes[h.i];
    // a point is looked up on the surface it lies on (a hair inside, so the edges do not fall off the picture)
    const c = bx.colour(p[0] - h.n[0] * 0.01, p[1] - h.n[1] * 0.01, p[2] - h.n[2] * 0.01, h.n);
    const i = (py * WU + px) * 4;
    if (c) { rgba[i] = c[0]; rgba[i + 1] = c[1]; rgba[i + 2] = c[2]; rgba[i + 3] = 255; } else { rgba[i] = 60; rgba[i + 1] = 50; rgba[i + 2] = 45; rgba[i + 3] = 255; }
  }
  return sharp(rgba, { raw: { width: WU, height: HU, channels: 4 } });
}

if (process.argv[1] && process.argv[1].endsWith('stair-collage.mjs')) {
  const [style = 'hlaalu', open = 'back', out = path.join(process.env.TEMP || '.', `collage-${style}-${open}.png`)] = process.argv.slice(2);
  const img = await collage(style, open);
  await img.clone().png().toFile(out);
  if (process.env.WRITE) {
    const f = path.join(ROOT, 'public', 'house', style, `stair-u-${open}.webp`), keep = path.join(ROOT, '_data', 'house', 'old-stairs', `${style}-stair-u-${open}.webp`);
    if (fs.existsSync(f) && !fs.existsSync(keep)) fs.copyFileSync(f, keep);
    await img.webp({ quality: 92, alphaQuality: 95 }).toFile(f);
  }
  console.log('wrote', out);
}
