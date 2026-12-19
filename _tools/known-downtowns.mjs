// The downtowns the owner has seen and approved (the cells painted at 1.25 km, _tools/gazetteer-hand-1.25km.json): where each one is, and on which side its SHORE lies
// (read from the painting itself: the side of the picture where the sea has been cut out, transparent). The 2 km downtown cells are made from these (build-gazetteer-hoods2.mjs).
//   node _tools/known-downtowns.mjs   ->  _tools/gazetteer-known-downtowns.json
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const ROOT = path.resolve(import.meta.dirname, '..'), BK = path.join(ROOT, '_data', 'atlas-bake');
const hand = JSON.parse(fs.readFileSync(path.join(ROOT, '_tools', 'gazetteer-hand-1.25km.json'), 'utf8'));
const out = {};
for (const [metro, list] of Object.entries(hand)) for (const c of list) {
  if (!c.dir) continue;
  // (San Diego's cell was refitted by hand to reach its piers and ships: that one is the 2 km cell made for it)
  const f = path.join(BK, `${c.dir}-final.png`);
  let sea = { W: 0, E: 0, N: 0, S: 0 };
  if (fs.existsSync(f)) {
    const { data, info } = await sharp(f).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const w = info.width, h = info.height, band = Math.round(Math.min(w, h) * 0.06);
    const frac = (x0, x1, y0, y1) => { let t = 0, n = 0; for (let y = y0; y < y1; y += 4) for (let x = x0; x < x1; x += 4) { n++; if (data[(y * w + x) * 4 + 3] < 128) t++; } return n ? t / n : 0; };
    sea = { W: frac(0, band, 0, h), E: frac(w - band, w, 0, h), N: frac(0, w, 0, band), S: frac(0, w, h - band, h) };
  }
  const best = Object.entries(sea).sort((a, b) => b[1] - a[1])[0];
  (out[metro] ??= []).push({ id: c.dir.startsWith(metro + '-') ? c.dir.slice(metro.length + 1) : c.id, name: c.name, south: c.south, west: c.west, north: c.north, east: c.east, shore: best[1] >= 0.15 ? best[0] : null, sea: Object.fromEntries(Object.entries(sea).map(([k, v]) => [k, +v.toFixed(2)])) });
}
fs.writeFileSync(path.join(ROOT, '_tools', 'gazetteer-known-downtowns.json'), JSON.stringify(out, null, 1));
console.log(Object.entries(out).map(([m, l]) => l.map((c) => `${m} ${c.id}: shore ${c.shore ?? '-'} ${JSON.stringify(c.sea)}`).join('\n')).join('\n'));
