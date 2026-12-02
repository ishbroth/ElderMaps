// The walking pictures of the wards each carry a sliver of the next figure of the sheet they were cut from (a second ward that shows when one starts to walk).
// This keeps the main figure of every picture, throws away the slivers that touch the sides, trims the picture to the figure and updates wards.json.
//   node _tools/clean-ward-sprites.mjs [--dry]
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const sharp = require('sharp'); sharp.cache(false);
const DIR = path.resolve(import.meta.dirname, '..', 'public', 'wards');
const DRY = process.argv.includes('--dry');
const manifestFile = path.join(DIR, 'wards.json');
const manifest = JSON.parse(fs.readFileSync(manifestFile, 'utf8'));
let changed = 0;
for (const file of fs.readdirSync(DIR).filter((f) => f.endsWith('.webp'))) {
  const m = /^(.*)-([a-z0-9]+)\.webp$/.exec(file); if (!m) continue;
  const [, key, pose] = m;
  const { data, info } = await sharp(path.join(DIR, file)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height;
  const label = new Int32Array(W * H).fill(-1); const comps = [];
  for (let s = 0; s < W * H; s++) {
    if (label[s] >= 0 || data[s * 4 + 3] < 40) continue;
    const id = comps.length; const q = [s]; label[s] = id; let area = 0, x0 = W, x1 = 0, y0 = H, y1 = 0;
    while (q.length) { const p = q.pop(); area++; const x = p % W, y = (p - x) / W; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; const n = ny * W + nx; if (label[n] < 0 && data[n * 4 + 3] >= 40) { label[n] = id; q.push(n); } } }
    comps.push({ area, x0, x1, y0, y1 });
  }
  if (comps.length < 2) continue;
  const main = comps.reduce((a, b) => (b.area > a.area ? b : a));
  const keep = comps.map((c) => c === main || !(c.x0 <= 1 || c.x1 >= W - 2) || (c.x1 >= main.x0 - 6 && c.x0 <= main.x1 + 6));
  if (keep.every(Boolean)) continue;
  let x0 = W, x1 = 0;
  comps.forEach((c, i) => { if (keep[i]) { x0 = Math.min(x0, c.x0); x1 = Math.max(x1, c.x1); } });
  for (let i = 0; i < W * H; i++) if (label[i] >= 0 && !keep[label[i]]) data[i * 4 + 3] = 0;
  const left = Math.max(0, x0 - 2), width = Math.min(W - left, x1 - x0 + 5);
  changed++;
  console.log(file, `${W}x${H} -> ${width}x${H}`, `(dropped ${keep.filter((k) => !k).length})`);
  if (DRY) continue;
  const buf = await sharp(data, { raw: info }).extract({ left, top: 0, width, height: H }).webp({ quality: 90, alphaQuality: 95 }).toBuffer();
  fs.writeFileSync(path.join(DIR, file), buf);
  if (manifest[key]?.[pose]) manifest[key][pose] = { ...manifest[key][pose], w: width, h: H };
}
if (!DRY) fs.writeFileSync(manifestFile, JSON.stringify(manifest));
console.log('changed', changed);
