// Fills the plain GREY strip of the Bosmer stairwell TOP picture (public/house/bosmer/stair-wd-front.webp): the front-left top of the floor was left as bare slab colour. It is painted with the wooden floor beside it, taken along the same row (the strip moved back by its own length), so the planks run on.
//   node _tools/fix-bosmer-floor.mjs [--restore]
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const ROOT = path.resolve(import.meta.dirname, '..');
const F = path.join(ROOT, 'public', 'house', 'bosmer', 'stair-wd-front.webp'), BAK = path.join(ROOT, '_data', 'art-backups', 'house', 'bosmer-stair-wd-front-before-floor.webp');
fs.mkdirSync(path.dirname(BAK), { recursive: true });
if (process.argv.includes('--restore')) { fs.copyFileSync(BAK, F); console.log('restored'); process.exit(0); }
if (!fs.existsSync(BAK)) fs.copyFileSync(F, BAK);
const { data, info } = await sharp(BAK).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const W = info.width, H = info.height, ch = info.channels;
// the grey strip's top face (picture pixels): left corner, top corner, right-top, right corner, bottom
const P = [[311.7, 676], [376.7, 640.7], [543.3, 736.7], [578, 756.7], [513, 788.3]];
const d = [P[2][0] - P[1][0], P[2][1] - P[1][1]];   // along the strip
// only the pixels that are grey slab (low colour, mid brightness) inside that outline are painted: the wooden stairs and the stump that overlap its edge stay
const maskSvg = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="#000"/><polygon points="${P.map((p) => p.join(',')).join(' ')}" fill="#fff"/></svg>`;
const mask = await sharp(Buffer.from(maskSvg)).blur(0.8).greyscale().raw().toBuffer();
const out = Buffer.from(data);
let n = 0;
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const m = mask[y * W + x] / 255;
  if (m <= 0.01) continue;
  const i = (y * W + x) * ch, r = data[i], g = data[i + 1], b = data[i + 2], sat = Math.max(r, g, b) - Math.min(r, g, b);
  if (sat > 38 || data[i + 3] < 200) continue;   // (wood, moss and the stump are coloured: only the grey is replaced)
  const px = Math.round(x - d[0]), py = Math.round(y - d[1]);
  if (px < 0 || py < 0 || px >= W || py >= H) continue;
  const j = (py * W + px) * ch;
  for (let k = 0; k < 3; k++) out[i + k] = Math.round(data[i + k] * (1 - m) + data[j + k] * m);
  n++;
}
await sharp(out, { raw: { width: W, height: H, channels: ch } }).webp({ quality: 92, alphaQuality: 100, effort: 5 }).toFile(F);
console.log('grey strip painted:', n, 'pixels; backup', BAK);
