// Fills the black notch of the Redguard stairwell TOP picture (public/house/redguard/stair-wd-front.webp): a wedge of the hole just up-left of the top stair's newel post, between the floor's rim and the landing.
// The notch is filled with a floor tile cut along the floor's own two edge directions, its pattern copied from the floor tile beside it (up-left, along the second edge direction).
//   node _tools/fix-redguard-notch.mjs [--restore]
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const ROOT = path.resolve(import.meta.dirname, '..');
const F = path.join(ROOT, 'public', 'house', 'redguard', 'stair-wd-front.webp'), BAK = path.join(ROOT, '_data', 'art-backups', 'house', 'redguard-stair-wd-front-before-notch.webp');
fs.mkdirSync(path.dirname(BAK), { recursive: true });
if (process.argv.includes('--restore')) { fs.copyFileSync(BAK, F); console.log('restored'); process.exit(0); }
if (!fs.existsSync(BAK)) fs.copyFileSync(F, BAK);
const { data, info } = await sharp(BAK).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const W = info.width, H = info.height;
// the notch: a rhombus with its corner A on the rim's corner, sides along the two floor edge directions
const A = [326.25, 522.5], D = [380, 487], C = [373.75, 567.5];
const u = [D[0] - A[0], D[1] - A[1]], v = [C[0] - A[0], C[1] - A[1]];
const E = [D[0] + v[0], D[1] + v[1]];
const poly = [A, D, E, C];
const pts = poly.map((p) => p.join(',')).join(' ');
const maskSvg = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="#000"/><polygon points="${pts}" fill="#fff"/></svg>`;
const mask = await sharp(Buffer.from(maskSvg)).blur(1.2).greyscale().raw().toBuffer();
const out = Buffer.from(data);
let n = 0;
// the patch is brightened to the lit landing beside it (the floor near the rim is in shadow, so the copied pattern came out dark): per-channel gain from the means of the two
const inPoly = (poly2, x, y) => { let c = false; for (let i = 0, j = poly2.length - 1; i < poly2.length; j = i++) { const [xi, yi] = poly2[i], [xj, yj] = poly2[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; } return c; };
const lit = [[285, 560], [326, 530], [360, 557], [325, 563]];
const meanOf = (test, dx, dy) => { const t = [0, 0, 0]; let k = 0; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { if (!test(x, y)) continue; const j = (Math.round(y + dy) * W + Math.round(x + dx)) * 4; for (let c = 0; c < 3; c++) t[c] += data[j + c]; k++; } return t.map((q) => q / Math.max(1, k)); };
const litMean = meanOf((x, y) => inPoly(lit, x, y), 0, 0), srcMean = meanOf((x, y) => inPoly(poly, x, y), -v[0], -v[1]);
const gain = litMean.map((q, c) => Math.max(1, Math.min(3, q / Math.max(1, srcMean[c]))));
console.log('lit mean', litMean.map(Math.round), 'patch mean', srcMean.map(Math.round), 'gain', gain.map((g) => +g.toFixed(2)));
const sx = -v[0], sy = -v[1];   // where the pattern comes from: the floor tile one step up-left along the second edge direction
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const m = mask[y * W + x] / 255;
  if (m <= 0.01) continue;
  const px = Math.round(x + sx), py = Math.round(y + sy);
  if (px < 0 || py < 0 || px >= W || py >= H) continue;
  const i = (y * W + x) * info.channels, j = (py * W + px) * info.channels;
  for (let k = 0; k < 3; k++) out[i + k] = Math.round(data[i + k] * (1 - m) + Math.min(255, data[j + k] * gain[k]) * m);
  out[i + 3] = Math.max(data[i + 3], Math.round(data[j + 3] * m));
  n++;
}
await sharp(out, { raw: { width: W, height: H, channels: info.channels } }).webp({ quality: 92, alphaQuality: 100, effort: 5 }).toFile(F);
console.log('notch filled:', n, 'pixels; backup', BAK);
