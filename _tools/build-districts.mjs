// Assigns the districts of every city once, so the textured Town Legend knows what each part of a city looks like.
//   node _tools/build-districts.mjs     ->  public/data/districts.json
// The rule: about 60% of a city is its home style (the style of the land it stands in, as in city-styles.json); every one of the other thirteen styles has a smaller district of its own, placed
// at a fixed, repeatable spot (the same city always gets the same districts). A district is [style, x, y, radius] with x and y the offset from the city's middle and radius, all in hundreds of metres.
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const ROOT = path.resolve(import.meta.dirname, '..');
const DATA = path.join(ROOT, 'public', 'data');
const metros = JSON.parse(fs.readFileSync(path.join(DATA, 'metros-index.json'), 'utf8'));
const cityStyle = JSON.parse(fs.readFileSync(path.join(DATA, 'city-styles.json'), 'utf8'));
const STYLES = ['nordic', 'breton', 'imperial', 'argonian', 'redguard', 'khajiit', 'hlaalu', 'telvanni', 'redoran', 'velothi', 'bosmer', 'altmer', 'oblivion', 'orcish'];

// the style of each city by name and place, to find a metro's home style
const byName = new Map();
for (const [k, v] of Object.entries(cityStyle)) {
  const m = /^c:(.*):(-?[\d.]+)$/.exec(k);
  if (!m) continue;
  const list = byName.get(m[1]) ?? [];
  list.push({ lat: Number(m[2]), style: v });
  byName.set(m[1], list);
}
const homeOf = (metro) => {
  const list = byName.get(metro.name) ?? [];
  const hit = list.sort((a, b) => Math.abs(a.lat - metro.lat) - Math.abs(b.lat - metro.lat))[0];
  if (hit && Math.abs(hit.lat - metro.lat) < 0.5) return hit.style;
  return gridAt(metro.lat, metro.lng);
};

// the style of the ground itself (style-grid.png), for a metro that has no city of its name in the list
const GW = 1800, GH = 900, STEP = 0.2;
const grid = (await sharp(path.join(DATA, 'style-grid.png')).ensureAlpha().raw().toBuffer({ resolveWithObject: true }));
const gridAt = (lat, lng) => {
  const ch = grid.info.channels;
  const r0 = Math.min(GH - 1, Math.max(0, Math.floor((90 - lat) / STEP))), c0 = Math.min(GW - 1, Math.max(0, Math.floor(((((lng + 180) % 360) + 360) % 360) / STEP)));
  const at = (r, c) => grid.data[(r * GW + c) * ch];
  if (at(r0, c0)) return at(r0, c0);
  for (let d = 1; d <= 12; d++) for (let dr = -d; dr <= d; dr++) for (let dc = -d; dc <= d; dc++) {
    if (Math.max(Math.abs(dr), Math.abs(dc)) !== d) continue;
    const rr = r0 + dr, cc = c0 + dc;
    if (rr >= 0 && rr < GH && cc >= 0 && cc < GW && at(rr, cc)) return at(rr, cc);
  }
  return 3;
};

const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0; return h >>> 0; };
const rng = (seed) => () => { seed = (Math.imul(seed ^ (seed >>> 15), 2246822519) + 0x9e3779b9) >>> 0; return (seed >>> 0) / 4294967296; };

// a fifteenth style, the Dwemer (not a land's style: only an old district of every city, close to its downtown); its number is 15
const ALL = [...STYLES, 'dwarven'];
const out = { v: 2, styles: ALL, m: {} };
let missing = 0;
for (const metro of metros) {
  const home = homeOf(metro);
  if (!byName.get(metro.name)) missing++;
  const R = Math.max(6, metro.radiusKm);
  const rand = rng(hash(metro.id));
  const others = STYLES.map((_, i) => i + 1).filter((i) => i !== home);
  // the thirteen others fill about 40% of the city's disc: radius about 0.17 of the city's, a little varied; they are placed one at a time away from the ones before
  const placed = [];
  for (const s of others) {
    const r = R * (0.13 + rand() * 0.07);
    let best = null;
    for (let tries = 0; tries < 40; tries++) {
      const a = rand() * Math.PI * 2, d = R * (0.12 + rand() * 0.68);
      const x = Math.cos(a) * d, y = Math.sin(a) * d;
      const gap = placed.reduce((m, p) => Math.min(m, Math.hypot(p.x - x, p.y - y) - p.r - r), Infinity);
      if (!best || gap > best.gap) best = { x, y, gap };
      if (gap > 0) break;
    }
    placed.push({ s, x: best.x, y: best.y, r });
  }
  // the old Dwemer district: close to the middle of the city (its own random stream, so the other districts stay where they were), listed first so it wins where districts overlap
  const rd = rng(hash(metro.id + ':dwemer'));
  const da = rd() * Math.PI * 2, dd = R * (0.07 + rd() * 0.08), dr = Math.max(3.5, R * 0.075);
  const dwemer = [15, Math.round(Math.cos(da) * dd * 10), Math.round(Math.sin(da) * dd * 10), Math.round(dr * 10)];
  out.m[metro.id] = [home, dwemer, ...placed.map((p) => [p.s, Math.round(p.x * 10), Math.round(p.y * 10), Math.round(p.r * 10)])];
}
// places that are a district of their own whatever their city is (the Vatican, inside Rome, is the Shivering Isles): [metro, style number, lat, lng, radius in hundreds of metres]
for (const [id, st, la, lo, r] of [['it-07-rome', 13, 41.9022, 12.4539, 6]]) {
  const m = metros.find((x) => x.id === id), row = out.m[id]; if (!m || !row) continue;
  const dx = (lo - m.lng) * 111.32 * Math.cos((m.lat * Math.PI) / 180) * 10, dy = (la - m.lat) * 111.32 * 10;
  row.splice(1, 0, [st, Math.round(dx), Math.round(dy), r]);   // (right after the home: the first circle that holds a spot wins, so this small one is found before the large Dwemer one round it)
}
fs.writeFileSync(path.join(DATA, 'districts.json'), JSON.stringify(out));
console.log('metros', metros.length, 'home style guessed for', missing, 'bytes', fs.statSync(path.join(DATA, 'districts.json')).size);
