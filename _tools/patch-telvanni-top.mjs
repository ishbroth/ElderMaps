// Paints out the second little flight left at the top of the Telvanni climbing stair's wall, with the wall beside it (carried along the wall's own slope).  node _tools/patch-telvanni-top.mjs [shift=200]
import fs from 'node:fs';
import sharp from 'sharp';
const F = 'public/house/telvanni/stair-su-front.webp', BAK = '_data/art-backups/house/telvanni-stair-su-front-before-top.webp';
if (!fs.existsSync(BAK)) fs.copyFileSync(F, BAK);
const T = Number(process.argv[2] ?? 200), dx = Math.round(T * 0.866), dy = Math.round(T * 0.5);
const poly = [[378, 22], [432, 54], [527, 110], [525, 148], [512, 172], [495, 184], [464, 172], [462, 148], [424, 128], [418, 100], [398, 90], [378, 72]];
const { data, info } = await sharp(BAK).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const W = info.width, H = info.height;
const mask = await sharp(Buffer.from(`<svg width="${W}" height="${H}"><rect width="100%" height="100%" fill="#000"/><polygon points="${poly.join(' ')}" fill="#fff" stroke="#fff" stroke-width="4"/></svg>`)).blur(2).extractChannel(0).raw().toBuffer();
const out = Buffer.from(data);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const m = mask[y * W + x] / 255, o = (y * W + x) * 4, s = (Math.min(H - 1, y + dy) * W + Math.min(W - 1, x + dx)) * 4;
  if (!m || !data[o + 3] || data[s + 3] < 200) continue;   // (the picture's own outline is kept)
  for (let k = 0; k < 3; k++) out[o + k] = Math.round(data[o + k] * (1 - m) + data[s + k] * m);
}
await sharp(out, { raw: { width: W, height: H, channels: 4 } }).webp({ quality: 92, alphaQuality: 100, effort: 5 }).toFile(F);
