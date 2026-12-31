// Writes the buildings cut by this square's edge that take another style than its own (edge-styles.mjs), for the painter.
//   node _tools/edge-marks.mjs <dir> '<hood json>' <out.json>
import fs from 'node:fs';
import path from 'node:path';
import { edgeStyles } from './edge-styles.mjs';
const [dir, hood, out] = process.argv.slice(2), h = JSON.parse(hood), metro = dir.slice(0, -(h.id.length + 1));
const BUCKET = 'https://spzkqfjdbzdbjemolhlx.supabase.co/storage/v1/object/public/gazetteer';
const j = await (await fetch(`${BUCKET}/hoods/${metro}.json?t=${Date.now()}`)).json(), U = 1e5;
const hoods = j.h.map((r) => { const s = (j.o[0] + r[1]) / U, w = (j.o[1] + r[2]) / U; return { id: r[7] || r[0].toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''), south: s, west: w, north: s + r[3] / U, east: w + r[4] / U, style: j.st[r[5]], dir: r[6] }; });
const pack = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, '..', '_data', 'world-packs', dir + '.json'), 'utf8'));
const marks = await edgeStyles(pack, h, hoods, metro, BUCKET);
// NEIGHBOURS CREEPING IN (CREEP = "style:side+side,..."): a few buildings toward each of those sides are marked for the neighbouring people, the same ones every time
const creep = (process.env.CREEP ?? '').split(',').filter(Boolean).map((c) => { const [s, at] = c.split(':'); return { s, at: at.split('+') }; }).filter((c) => c.s !== h.style);
const UNITS = pack.u ?? U, merc = (lat) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)), top = merc(h.north), span = top - merc(h.south);
const rings = pack.bldg.map((b, id) => { const ring = []; for (let i = 2, x = 0, y = 0; i + 1 < b.length; i += 2) { x += b[i]; y += b[i + 1]; ring.push([((x + pack.o[1]) / UNITS - h.west) / (h.east - h.west), (top - merc((y + pack.o[0]) / UNITS)) / span]); }
  const xs = ring.map((p) => p[0]), ys = ring.map((p) => p[1]); return { id, ring, x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2, size: (Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys)) }; })
  .filter((r) => r.ring.length >= 3 && r.x > 0.02 && r.x < 0.98 && r.y > 0.02 && r.y < 0.98);
// (a house that is part of a block drawn as one building stands for the whole block: a block is never two styles)
{ const bf = path.join(path.dirname(path.resolve(out)), path.basename(out).replace(/marks\.json$/, 'guide.png.blocks.json'));
  if (fs.existsSync(bf)) { const blocks = JSON.parse(fs.readFileSync(bf, 'utf8')), within = (x, y, r) => { let odd = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < ((r[j][0] - r[i][0]) * (y - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) odd = !odd; return odd; };
    const used = new Set(); for (const r of rings) { const k = blocks.findIndex((b) => within(r.x, r.y, b)); if (k < 0) continue; if (used.has(k)) { r.ring = []; continue; } used.add(k); r.ring = blocks[k]; r.size *= 4; } } }
const taken = new Set(), hash = (n) => (Math.imul(n + 1, 2654435761) >>> 0);
for (const [ci, c] of creep.entries()) for (const side of c.at) {
  const depth = (r) => (side === 'north' ? r.y : side === 'south' ? 1 - r.y : side === 'west' ? r.x : 1 - r.x);
  // (among the larger buildings near that side, so that the change can be seen)
  const band = rings.filter((r) => r.ring.length >= 3 && depth(r) < 0.28 && !taken.has(r.id)).sort((a, b) => b.size - a.size), big = band.slice(0, Math.ceil(band.length * 0.4));
  const want = Math.min(big.length, Math.max(3, Math.min(ci === 0 ? 14 : 8, Math.round(band.length * (ci === 0 ? 0.08 : 0.05)))));
  for (const r of big.sort((a, b) => hash(a.id) - hash(b.id)).slice(0, want)) { taken.add(r.id); marks.push({ s: c.s, creep: true, pts: r.ring.map(([x, y]) => [+x.toFixed(5), +y.toFixed(5)]) }); }
}
// DWEMER RUINS stand in the midst of a living city (MAXIMUM CREEP): a thick ragged ring of the surrounding peoples' buildings presses in from every side, painted neighbours or not
if (h.style === 'dwarven') {
  const tall = h.north - h.south, wide = h.east - h.west, mid = { y: (h.north + h.south) / 2, x: (h.east + h.west) / 2 };
  const beside = (dy, dx) => hoods.filter((q) => q.style && q.style !== 'dwarven').map((q) => ({ q, d: Math.hypot(((q.north + q.south) / 2 - mid.y - dy * tall) / tall, ((q.east + q.west) / 2 - mid.x - dx * wide) / wide) })).sort((a, b) => a.d - b.d)[0]?.q.style;
  const sides = { north: beside(1, 0), south: beside(-1, 0), west: beside(0, -1), east: beside(0, 1) };
  let added = 0;
  for (const r of rings) {
    if (r.ring.length < 3 || taken.has(r.id)) continue;
    const [side, depth] = [['north', r.y], ['south', 1 - r.y], ['west', r.x], ['east', 1 - r.x]].sort((a, b) => a[1] - b[1])[0];
    if (depth > 0.3 || !sides[side] || (depth > 0.17 && hash(r.id) % 100 >= 55)) continue;
    taken.add(r.id); added++; marks.push({ s: sides[side], creep: true, pts: r.ring.map(([x, y]) => [+x.toFixed(5), +y.toFixed(5)]) });
  }
  console.log('DWEMER ring', added, JSON.stringify(sides));
}
fs.writeFileSync(out, JSON.stringify(marks));
console.log('EDGE buildings in another style', marks.length);
