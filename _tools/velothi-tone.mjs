// The Velothi colour rule: every Velothi painting is brought onto the palette of the Los Angeles downtown (the benchmark, kept as numbers in velothi-tone.json),
// then its great cantons get that picture's gold stone and verdigris domes. Shapes are never touched.
//   node _tools/velothi-tone.mjs <painting> <out.png> [guide.png with violet cantons] [extra canton boxes x0,y0,x1,y1;... as shares of the picture]
//   node _tools/velothi-tone.mjs --reference <benchmark painting>      makes velothi-tone.json again
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
sharp.cache(false);
const REF = path.join(import.meta.dirname, 'velothi-tone.json');
const raw = (f) => sharp(f).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
// (the painting itself: not the see-through or black surround, nor the flat grey backdrop of a poster)
const solid = (d, i) => d[i + 3] > 128 && d[i] + d[i + 1] + d[i + 2] > 24 && !(Math.abs(d[i] - 51) < 4 && Math.abs(d[i + 1] - 51) < 4 && Math.abs(d[i + 2] - 51) < 4);
// brightness is matched value by value; the two colour axes by their average and spread (matching red, green and blue apart left the ground in green and brown patches)
const lum = (d, i) => 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2];
const measure = (d) => {
  const h = new Array(256).fill(0); let n = 0, u = 0, uu = 0, v = 0, vv = 0;
  for (let i = 0; i < d.length; i += 4) if (solid(d, i)) { const L = lum(d, i), a = d[i] - L, b = d[i + 2] - L; h[Math.round(L)]++; n++; u += a; uu += a * a; v += b; vv += b * b; }
  let s = 0;
  return { L: h.map((c) => +((s += c) / n).toFixed(6)), u: u / n, us: Math.sqrt(uu / n - (u / n) ** 2), v: v / n, vs: Math.sqrt(vv / n - (v / n) ** 2) };
};
const args = process.argv.slice(2);
if (args[0] === '--reference') {
  const { data } = await raw(args[1]);
  fs.writeFileSync(REF, JSON.stringify(measure(data)));
  console.log('reference made');
  process.exit(0);
}
const [src, out, guide, boxes] = args;
const { data: A, info } = await raw(fs.readFileSync(src)), W = info.width, H = info.height;
const ref = JSON.parse(fs.readFileSync(REF, 'utf8'));
const own = measure(A), Lmap = new Float32Array(256);
for (let v = 0, j = 0; v < 256; v++) { while (j < 255 && ref.L[j] < own.L[v]) j++; Lmap[v] = j; }
const ku = Math.min(1.4, ref.us / own.us), kv = Math.min(1.4, ref.vs / own.vs);
for (let i = 0; i < A.length; i += 4) if (solid(A, i)) {
  const L = lum(A, i), u = (A[i] - L - own.u) * ku + ref.u, v = (A[i + 2] - L - own.v) * kv + ref.v, n = Lmap[Math.round(L)];
  const r = n + u, b = n + v, g = (n - 0.3 * r - 0.11 * b) / 0.59;
  A[i] = Math.max(0, Math.min(255, r)); A[i + 1] = Math.max(0, Math.min(255, g)); A[i + 2] = Math.max(0, Math.min(255, b));
}

// where the cantons stand: the violet of the guide, and any boxes named by hand
const mark = Buffer.alloc(W * H);
if (guide && fs.existsSync(guide)) {
  const g = await sharp(guide).removeAlpha().resize(W, H, { fit: 'fill' }).raw().toBuffer();
  for (let p = 0; p < W * H; p++) { const r = g[p * 3], gr = g[p * 3 + 1], b = g[p * 3 + 2]; if (b > 140 && r > 80 && b - gr > 80 && r - gr > 40) mark[p] = 255; }
}
for (const box of (boxes ?? '').split(';').filter(Boolean)) {
  const [x0, y0, x1, y1] = box.split(',').map(Number);
  for (let y = Math.round(y0 * H); y < y1 * H; y++) mark.fill(255, y * W + Math.round(x0 * W), y * W + Math.round(x1 * W));
}
const soft = await sharp(mark, { raw: { width: W, height: H, channels: 1 } }).blur(Math.max(1, W / 900)).extractChannel(0).raw().toBuffer();
const mix = (i, t, k) => { const L = 0.3 * A[i] + 0.59 * A[i + 1] + 0.11 * A[i + 2]; for (let c = 0; c < 3; c++) A[i + c] = Math.round(Math.min(255, A[i + c] * (1 - k) + L * t[c] * k)); };
const GOLD = [1.2, 0.98, 0.66], OLIVE = [1.1, 1.02, 0.68], VERDIGRIS = [0.74, 1.11, 1.05];
for (let p = 0; p < W * H; p++) {
  const i = p * 4, w = soft[p] / 255;
  if (!w || !solid(A, i)) continue;
  const r = A[i], g = A[i + 1], b = A[i + 2];
  if (r > g * 1.9 && g < 48) continue; // the red banners stay red
  if (r > g * 1.48 && r - b > 34) { mix(i, VERDIGRIS, 0.8 * w); for (let c = 0; c < 3; c++) A[i + c] = Math.min(255, Math.round(A[i + c] * (1 + 0.22 * w))); continue; } // copper domes and roofs go green
  if (g > r * 1.06) continue; // trees and green roofs stay
  // (broad patches of gold and of olive-gold, so neighbouring cantons differ)
  const x = p % W, y = (p / W) | 0, patch = (Math.floor(x / (W / 7)) + Math.floor(y / (H / 7))) % 2;
  mix(i, patch ? OLIVE : GOLD, 0.62 * w);
}
await sharp(A, { raw: { width: W, height: H, channels: 4 } }).png().toFile(out);
console.log('toned', out);
