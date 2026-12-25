// The painted sea of the Gazetteer: one painting of open water (_tools/art/ocean.jpg) laid as soft-edged patches so nothing repeats, placed by WORLD position so that neighbouring squares' waves
// run on across their border, with shallows and surf along the real shore, fading into the map's own water at the outer edges.
import path from 'node:path';
import sharp from 'sharp';
const WANT = [58, 106, 122];   // (the colour of the map's own water)
const hash = (a, b, k) => { let h = Math.imul(a, 374761393) ^ Math.imul(b, 668265263) ^ Math.imul(k, 2147483647); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

/** RGBA of the sea for a picture W x H whose north-west corner is at world pixel (x0, y0); M = pixels to a metre; land = one byte a pixel (255 land, 0 sea); open = sides that fade { n, s, e, w }. */
export async function seaUnder({ W, H, x0, y0, M, land, open = { n: true, s: true, e: true, w: true } }) {
  const T = Math.round(700 * M), P = Math.round(330 * M), STEP = P >> 1;
  const src = await sharp(path.join(import.meta.dirname, 'art', 'ocean.jpg')).resize(T, T).removeAlpha().toColourspace('srgb').png().toBuffer();
  const { channels } = await sharp(src).stats();
  const art = await sharp(src).linear([0.8, 0.8, 0.8], WANT.map((v, i) => v - channels[i].mean * 0.8)).removeAlpha().raw().toBuffer();
  const sum = new Float32Array(W * H * 3), weight = new Float32Array(W * H);
  const soft = Float32Array.from({ length: P }, (_, i) => Math.sin((Math.PI * (i + 0.5)) / P) ** 2);
  for (let gy = Math.floor((y0 - P) / STEP); gy * STEP < y0 + H + P; gy++) for (let gx = Math.floor((x0 - P) / STEP); gx * STEP < x0 + W + P; gx++) {
    const ox = Math.floor(hash(gx, gy, 1) * (T - P)), oy = Math.floor(hash(gx, gy, 2) * (T - P)), px = Math.round(gx * STEP + (hash(gx, gy, 3) - 0.5) * P * 0.2 - x0), py = Math.round(gy * STEP + (hash(gx, gy, 4) - 0.5) * P * 0.2 - y0);
    for (let y = Math.max(0, -py); y < Math.min(P, H - py); y++) for (let x = Math.max(0, -px); x < Math.min(P, W - px); x++) {
      const i = (py + y) * W + px + x, j = ((oy + y) * T + ox + x) * 3, k = soft[x] * soft[y] + 1e-4;
      sum[i * 3] += art[j] * k; sum[i * 3 + 1] += art[j + 1] * k; sum[i * 3 + 2] += art[j + 2] * k; weight[i] += k;
    }
  }
  const spread = (m) => sharp(land, { raw: { width: W, height: H, channels: 1 } }).blur(Math.max(1, m * M)).extractChannel(0).raw().toBuffer();
  const wide = await spread(28), near = await spread(5);
  const cell = Math.max(2, Math.round(7 * M)), broken = (x, y) => { const X = (x0 + x) / cell, Y = (y0 + y) / cell, a = Math.floor(X), b = Math.floor(Y), fx = X - a, fy = Y - b; return (hash(a, b, 9) * (1 - fx) + hash(a + 1, b, 9) * fx) * (1 - fy) + (hash(a, b + 1, 9) * (1 - fx) + hash(a + 1, b + 1, 9) * fx) * fy; };
  const out = Buffer.alloc(W * H * 4), EDGE = 110 * M;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, shallow = Math.min(1, wide[i] / 110) * 0.5, foam = near[i] > 14 ? Math.min(1, (near[i] - 14) / 70) * Math.max(0, Math.min(1, (broken(x, y) - 0.27) / 0.35)) * 0.85 : 0;
    for (let c = 0; c < 3; c++) { let v = weight[i] ? sum[i * 3 + c] / weight[i] : WANT[c]; v += ([96, 164, 164][c] - v) * shallow; v += ([232, 244, 242][c] - v) * foam; out[i * 4 + c] = v; }
    const t = Math.min(1, Math.min(open.w ? x : 1e9, open.n ? y : 1e9, open.e ? W - 1 - x : 1e9, open.s ? H - 1 - y : 1e9) / EDGE);
    out[i * 4 + 3] = Math.round(255 * t * t * (3 - 2 * t));
  }
  return out;
}
export const worldOf = (lat, lng, z = 18) => { const w = 256 * 2 ** z, s = Math.sin((lat * Math.PI) / 180); return [((lng + 180) / 360) * w, (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * w]; };
