// Which realm each metro stands in (for the pages search engines read): the style of the ground at its centre (or its own entry for a shield or town), written to public/data/metro-realms.json.
//   node _tools/prep-seo-realms.mjs      (needs sharp; the result is kept in the repo so the deploy does not need it)
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const sharp = require('sharp');
const ROOT = path.resolve(import.meta.dirname, '..');
const DATA = path.join(ROOT, 'public', 'data');
const W = 1800, H = 900, STEP = 0.2;
const STYLE_IDS = ['nordic', 'breton', 'imperial', 'argonian', 'redguard', 'khajiit', 'hlaalu', 'telvanni', 'redoran', 'velothi', 'bosmer', 'altmer', 'oblivion', 'orcish'];
const PROVINCE = { nordic: 'skyrim', breton: 'highrock', imperial: 'cyrodiil', argonian: 'blackmarsh', redguard: 'hammerfell', khajiit: 'elsweyr', hlaalu: 'hlaalu', telvanni: 'telvanni', redoran: 'redoran', velothi: 'velothi', bosmer: 'valenwood', altmer: 'summerset', oblivion: 'shivering', orcish: 'orsinium' };
const { data } = await sharp(path.join(DATA, 'style-grid.png')).raw().toBuffer({ resolveWithObject: true });
const info = await sharp(path.join(DATA, 'style-grid.png')).metadata();
const ch = info.channels ?? 3;
const grid = new Uint8Array(W * H); for (let i = 0; i < W * H; i++) grid[i] = data[i * ch];
const gridAt = (lat, lng) => {
  const r0 = Math.min(H - 1, Math.max(0, Math.floor((90 - lat) / STEP))), c0 = Math.min(W - 1, Math.max(0, Math.floor(((((lng + 180) % 360) + 360) % 360) / STEP)));
  if (grid[r0 * W + c0]) return grid[r0 * W + c0];
  for (let d = 1; d <= 12; d++) for (let dr = -d; dr <= d; dr++) for (let dc = -d; dc <= d; dc++) {
    if (Math.max(Math.abs(dr), Math.abs(dc)) !== d) continue;
    const rr = r0 + dr, cc = c0 + dc; if (rr >= 0 && rr < H && cc >= 0 && cc < W && grid[rr * W + cc]) return grid[rr * W + cc];
  }
  return 0;
};
const cities = JSON.parse(fs.readFileSync(path.join(DATA, 'city-styles.json'), 'utf8'));
const metros = JSON.parse(fs.readFileSync(path.join(DATA, 'metros-index.json'), 'utf8'));
const out = {};
for (const m of metros) {
  const own = cities[`c:${m.name}:${Math.round(m.lat * 1e4) / 1e4}`] ?? cities[`c:${m.name}:${m.lat.toFixed(4)}`];
  const n = own || gridAt(m.lat, m.lng);
  if (n) out[m.id] = PROVINCE[STYLE_IDS[n - 1]];
}
fs.writeFileSync(path.join(DATA, 'metro-realms.json'), JSON.stringify(out));
console.log('metros', metros.length, 'with a realm', Object.keys(out).length);
