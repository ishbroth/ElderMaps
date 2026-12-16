// Divides every city into its neighbourhoods (the units a Gazetteer is rendered and sold in): public/atlas/hoods/<metro id>.json
//   node _tools/build-gazetteer-hoods.mjs [metro id ...]        (none = every metro)
// A cell is about 3.1 km square (like downtown San Diego's picture), on a grid centred on the city's core (the middle one is "Downtown <city>"). A cell is kept only where there is built-up land: a named
// neighbourhood (public/data/hoods.json) or a suburb town (public/data/cities.json, 40,000 or more) within reach of it. The countryside and the exurbs get no cells, so they never show an offer.
// A cell is named for the most famous neighbourhood or town nearest its middle (the same name twice gets a compass word). Its style is the district style at its middle (public/data/districts.json), else the city's own region's.
// The hand-made cells in _tools/gazetteer-hand.json (the ones already rendered) take their place first, and generated cells whose middle lies inside one are left out.
import fs from 'node:fs';
import path from 'node:path';
const ROOT = path.resolve(import.meta.dirname, '..');
const J = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', f), 'utf8'));
const metros = J('metros-index.json'), hoodsAll = J('hoods.json').m, cities = J('cities.json'), dist = J('districts.json');
const hand = fs.existsSync(path.join(ROOT, '_tools', 'gazetteer-hand.json')) ? JSON.parse(fs.readFileSync(path.join(ROOT, '_tools', 'gazetteer-hand.json'), 'utf8')) : {};
const only = process.argv.slice(2);
const OUT = path.join(ROOT, 'public', 'atlas', 'hoods'); fs.mkdirSync(OUT, { recursive: true });
const KM = 111.32, CELL_KM = 3.1, REACH_KM = 2.6;
const slug = (s) => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'hood';
const km = (la, ln, la2, ln2) => Math.hypot((la - la2) * KM, (ln - ln2) * KM * Math.cos((la * Math.PI) / 180));
// the towns, by square degree, to find those near a metro quickly
const grid = new Map(); const key = (la, ln) => Math.floor(la) + ',' + Math.floor(ln);
for (const c of cities) { if (c[3] < 40000) continue; const k = key(c[1], c[2]); (grid.get(k) ?? grid.set(k, []).get(k)).push(c); }
const towns = (la, ln, r) => { const out = [], d = Math.ceil(r / KM) + 1; for (let a = -d; a <= d; a++) for (let b = -d; b <= d; b++) for (const c of grid.get(key(la + a, ln + b)) ?? []) if (km(la, ln, c[1], c[2]) <= r) out.push(c); return out; };
let total = 0, files = 0;
for (const m of metros) {
  if (only.length && !only.includes(m.id)) continue;
  const row = dist.m[m.id];
  const styleName = (n) => dist.styles[n - 1] ?? 'imperial';
  const home = row ? styleName(row[0]) : 'imperial';
  const circles = []; if (row) for (let i = 1; i < row.length; i++) { const [st, x, y, r] = row[i]; circles.push({ style: styleName(st), lat: m.lat + (y * 100) / 111320, lng: m.lng + (x * 100) / (111320 * Math.cos((m.lat * Math.PI) / 180)), r: r * 100 / 1000 }); }
  const styleAt = (la, ln) => { for (const c of circles) if (km(la, ln, c.lat, c.lng) <= c.r) return c.style; return home; };
  const anchors = [];
  for (const h of hoodsAll[m.id] ?? []) anchors.push({ name: h[0], lat: h[1] / 1e4, lng: h[2] / 1e4, hood: true });
  for (const c of towns(m.lat, m.lng, Math.min(m.radiusKm, 40))) if (c[0] !== m.name) anchors.push({ name: c[0], lat: c[1], lng: c[2], hood: false });
  const dLat = CELL_KM / KM, dLng = CELL_KM / (KM * Math.cos((m.lat * Math.PI) / 180));
  const handCells = (hand[m.id] ?? []);
  const inHand = (la, ln) => handCells.some((h) => la >= h.south && la <= h.north && ln >= h.west && ln <= h.east);
  const cells = handCells.map((h) => ({ ...h }));
  const maxR = Math.min(m.radiusKm, 28), n = Math.ceil(maxR / CELL_KM) + 1;
  const mine = [];
  for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) {
    const la = m.lat + j * dLat, ln = m.lng + i * dLng;
    if (km(la, ln, m.lat, m.lng) > maxR) continue;
    if (inHand(la, ln)) continue;
    const core = i === 0 && j === 0;
    let best = null, bd = 1e9;
    for (const a of anchors) { const d = km(la, ln, a.lat, a.lng); const dd = a.hood ? d * 0.8 : d; if (dd < bd) { bd = dd; best = a; } }
    if (!core && (!best || km(la, ln, best.lat, best.lng) > (best.hood ? REACH_KM + 0.8 : REACH_KM + 1.2))) continue;
    mine.push({ la, ln, core, best, i, j });
  }
  const used = new Map();
  for (const c of mine) {
    let name = c.core ? `Downtown ${m.name}` : c.best.name;
    if (!c.core && used.has(name)) {
      const a = c.best, dir = Math.abs(c.la - a.lat) * KM > Math.abs(c.ln - a.lng) * KM * Math.cos((a.lat * Math.PI) / 180) ? (c.la > a.lat ? 'North' : 'South') : (c.ln > a.lng ? 'East' : 'West');
      const base = /^(North|South|East|West|Outer)/.test(c.best.name) ? 'Outer ' + c.best.name.replace(/^(North|South|East|West)s+/, '') : `${dir} ${c.best.name}`;
      name = base; for (const w of ['', ' Heights', ' Vale', ' Reach', ' Crossing', ' Rise']) { name = base + w; if (!used.has(name)) break; }
    }
    used.set(name, (used.get(name) ?? 0) + 1);
    used.set(c.best?.name ?? name, used.get(c.best?.name ?? name) ?? 1);
    let id = c.core ? 'downtown' : slug(name); if (cells.some((x) => x.id === id)) id += '-' + (cells.length + 1);
    cells.push({ id, name, south: +(c.la - dLat / 2).toFixed(5), west: +(c.ln - dLng / 2).toFixed(5), north: +(c.la + dLat / 2).toFixed(5), east: +(c.ln + dLng / 2).toFixed(5), style: styleAt(c.la, c.ln) });
  }
  for (const h of cells) if (!h.style) h.style = styleAt((h.south + h.north) / 2, (h.west + h.east) / 2);
  fs.writeFileSync(path.join(OUT, m.id + '.json'), JSON.stringify({ metro: m.id, hoods: cells }));
  total += cells.length; files++;
}
console.log('metros', files, 'neighbourhoods', total);
