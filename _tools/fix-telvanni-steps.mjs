// The Telvanni corridor stairwell picture (public/house/telvanni/stair-su-back.webp) has three extra broad steps going on DOWN past the top of the stair, at its far end. They are cut off, and the rest of the picture is
// stretched along the corridor (in its own isometric axes, so the floor, the walls and the side of the stair keep their angles) from 0..CUT to the whole length.
//   node _tools/fix-telvanni-steps.mjs [--restore] [cut=485]
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const ROOT = path.resolve(import.meta.dirname, '..');
const F = path.join(ROOT, 'public', 'house', 'telvanni', 'stair-su-back.webp'), BAK = path.join(ROOT, '_data', 'art-backups', 'house', 'telvanni-stair-su-back-before-steps.webp');
fs.mkdirSync(path.dirname(BAK), { recursive: true });
if (process.argv.includes('--restore')) { fs.copyFileSync(BAK, F); console.log('restored'); process.exit(0); }
if (!fs.existsSync(BAK)) fs.copyFileSync(F, BAK);
const CUT = Number(process.argv.find((a) => /^\d+$/.test(a)) ?? 485), L = 722, V = 258, s = L / CUT;
const { data, info } = await sharp(BAK).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const W = info.width, H = info.height, A = [311, 232], D = [0.866, 0.5], K = 0.57735;
// where along the corridor (u) a picture point lies: on the back wall, on the floor, or on the side face under the front edge
const uOf = (x, y) => { const dx = x - A[0], dy = y - A[1]; if (dy < K * dx) return 1.1547 * dx; if (dy > K * dx + V) return 1.1547 * dx + V; return K * dx + dy; };
const out = Buffer.alloc(data.length);
const px = (x, y, k) => data[(Math.max(0, Math.min(H - 1, y)) * W + Math.max(0, Math.min(W - 1, x))) * 4 + k];
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const u = uOf(x, y), back = u * (1 - 1 / s);   // (the source lies this far back along the axis)
  const sx = x - back * D[0], sy = y - back * D[1], x0 = Math.floor(sx), y0 = Math.floor(sy), fx = sx - x0, fy = sy - y0;
  const o = (y * W + x) * 4;
  if (u <= 0 || u > L + 40) { for (let k = 0; k < 4; k++) out[o + k] = data[o + k]; continue; }
  // (a destination point beyond the end of the corridor is outside the picture's own outline)
  let a = 0; const c = [0, 0, 0];
  for (const [dx, dy, w] of [[0, 0, (1 - fx) * (1 - fy)], [1, 0, fx * (1 - fy)], [0, 1, (1 - fx) * fy], [1, 1, fx * fy]]) { const al = px(x0 + dx, y0 + dy, 3) / 255; a += al * w; for (let k = 0; k < 3; k++) c[k] += px(x0 + dx, y0 + dy, k) * al * w; }
  for (let k = 0; k < 3; k++) out[o + k] = a > 0.01 ? Math.round(c[k] / a) : 0;
  out[o + 3] = Math.round(a * 255);
}
await sharp(out, { raw: { width: W, height: H, channels: 4 } }).webp({ quality: 92, alphaQuality: 100, effort: 5 }).toFile(F);
console.log('cut at', CUT, 'of', L, 'stretch', s.toFixed(2), '-> done; backup', BAK);
