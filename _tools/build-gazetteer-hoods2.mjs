// Divides every city into Gazetteer neighbourhoods of 1.25 km (a square the size of the downtown San Diego picture), fitted to the water:
//   node _tools/build-gazetteer-hoods2.mjs [metro id ...]       (none = every metro, biggest first; it reads what OpenStreetMap says of the shore, rivers and neighbourhood names, kept in _data/geo/<metro>.json)
//   output: _data/hoods2/<metro>.json  { metro, hoods: [{ id, name, south, west, north, east, style, dir? }] }
// 1. The downtown cell is put on the city's core, then slid so that
//      - a SEA SHORE near it is inside it right out to its piers (the cell's edge lies just past the furthest shore point),
//      - a RIVER that runs right beside the core (a downtown that spans both banks) lies in the MIDDLE of the cell,
//      - a river a little further off (a downtown on one bank) lies on the cell's EDGE, so the far bank is a neighbourhood of its own.
//    The slide is never so far that the core leaves the cell.
// 2. The other cells tile outward from the downtown cell, edge to edge, and are kept only where something is built: near a named neighbourhood (OpenStreetMap place=suburb/neighbourhood/quarter, public/data/hoods.json) or a town of 40,000 or more.
// 3. Each is named for the nearest neighbourhood name, and takes the district style there (the downtown always takes the territory's own style).
// Cells already painted (the hand-made ones in _tools/gazetteer-hand.json that have a "dir") stay as they are, and nothing is generated on top of them.
import fs from 'node:fs';
import path from 'node:path';
import { makeCoreOf } from './gazetteer-core.mjs';
const ROOT = path.resolve(import.meta.dirname, '..'), D = path.join(ROOT, 'public', 'data');
const GEO = path.join(ROOT, '_data', 'geo'); fs.mkdirSync(GEO, { recursive: true });
const OUT = path.join(ROOT, '_data', 'hoods2'); fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const KM = 111.32, CELL = 1.25, H = CELL / 2, MARGIN_CORE = 0.2, CAP = H - MARGIN_CORE;
const MIRRORS = ['https://overpass.kumi.systems/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter'];   // (the Russian mirror answers in ~12 s, the others in under a second: it goes last)
const UA = 'eldermaps-gazetteer/1.0 (map game; neighbourhood grid)';
const J = (f) => JSON.parse(fs.readFileSync(path.join(D, f), 'utf8'));
const metros = J('metros-index.json').sort((a, b) => b.pop - a.pop), hoodsAll = J('hoods.json').m, cities = J('cities.json'), dist = J('districts.json');
const hand = fs.existsSync(path.join(ROOT, '_tools', 'gazetteer-hand.json')) ? JSON.parse(fs.readFileSync(path.join(ROOT, '_tools', 'gazetteer-hand.json'), 'utf8')) : {};
const args = process.argv.slice(2), only = args.filter((a) => !a.startsWith('--')), shard = (args.find((a) => a.startsWith('--shard=')) ?? '--shard=0/1').slice(8).split('/').map(Number);   // --shard=i/n: this worker takes every n-th metro, so several can run at once
const slug = (s) => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'hood';
const km = (la, ln, la2, ln2) => Math.hypot((la - la2) * KM, (ln - ln2) * KM * Math.cos((la * Math.PI) / 180));

async function overpass(q) {
  for (let t = 0; t < 4; t++) {
    for (const url of MIRRORS) {
      try { const r = await fetch(url, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': UA } }); if (r.ok) return await r.json(); } catch { /* next */ }
      await sleep(2500);
    }
    await sleep(10000 * (t + 1));
  }
  return null;
}
/** What OpenStreetMap says round a city: its sea shore and main rivers near the core (as points, in km east/north of the core), and the names of its neighbourhoods. */
async function geoOf(m) {
  const file = path.join(GEO, m.id + '.json');
  if (fs.existsSync(file)) { const c = JSON.parse(fs.readFileSync(file, 'utf8')); if (!c.at || (Math.abs(c.at[0] - m.lat) < 1e-4 && Math.abs(c.at[1] - m.lng) < 1e-4)) return c; }   // (kept only for the core it was made for)
  const R = Math.min(m.radiusKm, 20) * 1000;
  const q = `[out:json][timeout:90];(way["natural"="coastline"](around:2600,${m.lat},${m.lng});way["waterway"="river"]["name"](around:2600,${m.lat},${m.lng});node["place"~"^(suburb|neighbourhood|quarter|borough|city_block)$"]["name"](around:${R},${m.lat},${m.lng}););out geom 6000;`;
  // (the Great Lakes are not tagged as coastline in OpenStreetMap: their shore is the edge of the lake's own water relation, taken only near the city)
  const lakeQ = `[out:json][timeout:90];rel(around:3400,${m.lat},${m.lng})["natural"="water"]["name"~"^Lake (Michigan|Huron|Erie|Ontario|Superior)$"];way(r)(around:3400,${m.lat},${m.lng});out geom 3000;`;
  const j = await overpass(q);
  if (!j) return null;
  if (m.lat > 40.5 && m.lat < 49.5 && m.lng > -93 && m.lng < -75) { const lk = await overpass(lakeQ); if (lk) for (const e of lk.elements) if (e.type === 'way' && e.geometry) j.elements.push({ ...e, tags: { natural: 'coastline', lake: 'yes' } }); }
  const cx = Math.cos((m.lat * Math.PI) / 180), toKm = (la, ln) => [(ln - m.lng) * KM * cx, (la - m.lat) * KM];
  const coast = [], river = [], names = [];
  const dens = (g, out) => { for (let i = 0; i < g.length; i++) { const p = toKm(g[i].lat, g[i].lon); if (Math.hypot(p[0], p[1]) <= 3.4) out.push(p); if (i + 1 < g.length) { const q2 = toKm(g[i + 1].lat, g[i + 1].lon), n = Math.ceil(Math.hypot(q2[0] - p[0], q2[1] - p[1]) / 0.05); for (let k = 1; k < n; k++) { const t = k / n, pp = [p[0] + (q2[0] - p[0]) * t, p[1] + (q2[1] - p[1]) * t]; if (Math.hypot(pp[0], pp[1]) <= 3.4) out.push(pp); } } } };
  for (const e of j.elements) {
    if (e.type === 'way' && e.geometry) dens(e.geometry, e.tags?.natural === 'coastline' ? coast : river);
    else if (e.type === 'node' && e.tags?.name) names.push([e.tags.name, +e.lat.toFixed(5), +e.lon.toFixed(5), e.tags.place]);
  }
  const out = { at: [m.lat, m.lng], coast: coast.map((p) => [+p[0].toFixed(3), +p[1].toFixed(3)]), river: river.map((p) => [+p[0].toFixed(3), +p[1].toFixed(3)]), names };
  fs.writeFileSync(file, JSON.stringify(out));
  await sleep(900);
  return out;
}

/** Where the downtown cell goes, as a shift (km east, km north) from the core: SHORE FIRST.
 *  The nearest real shoreline (sea, bay or lake: points in km east/north of the core) is found. The cell is put so that its edge lies just past the shore (and the piers and wharves close to it: up to 0.35 km out), a little water showing,
 *  and the cell then reaches inland from there, even when that leaves the core outside it (the neighbouring cell, made by the grid, then holds the core: a downtown on a waterfront is two cells or more).
 *  A river runs on the OTHER axis only: right beside the core it goes in the MIDDLE of the cell, a little further off on the EDGE. */
export function fitDowntown(coast, river) {
  const shift = [0, 0], notes = [], set = [false, false];
  const med = (a) => { const s2 = [...a].sort((x, y) => x - y); return s2[Math.floor(s2.length / 2)]; };
  const sd = (a) => { const mu = a.reduce((x, y) => x + y, 0) / a.length; return Math.sqrt(a.reduce((x, y) => x + (y - mu) ** 2, 0) / a.length); };
  const band = (pts, axis) => pts.filter((p) => Math.abs(p[1 - axis]) <= H + 0.1).map((p) => p[axis]);
  const lineNear = (vals, lo, hi) => { const v = vals.filter((x) => x >= lo && x <= hi); return v.length >= 6 && sd(v) <= 0.35 ? med(v) : null; };
  // 1. the shore: of the four sides, the nearest one that has a real shore running along the cell (the points of the shore itself, out to the end of its piers, not the far side of a bay)
  const cands = [];
  for (const axis of [0, 1]) for (const side of [-1, 1]) {
    const all = coast.filter((p) => Math.abs(p[1 - axis]) <= H + 0.1 && p[axis] * side > 0.05 && p[axis] * side <= H + 2.0);
    if (all.length < 6) continue;
    const near = Math.min(...all.map((p) => p[axis] * side));
    const cl = all.filter((p) => p[axis] * side <= near + 0.35);
    const bins = new Set(cl.map((p) => Math.round(p[1 - axis] / 0.1))); let cover = 0; for (let k = -Math.round(H / 0.1); k <= Math.round(H / 0.1); k++) if (bins.has(k)) cover++;
    cands.push({ axis, side, near, far: Math.max(...cl.map((p) => p[axis] * side)), cover: cover / (2 * Math.round(H / 0.1) + 1) });
  }
  const c = cands.filter((x) => x.cover >= 0.4).sort((p, q) => p.near - q.near)[0];
  if (c) { shift[c.axis] = c.side * (c.far + 0.08 - H); set[c.axis] = true; notes.push(['shore', c.axis, c.side, c.far]); }
  // 2. a river, on the axis the shore has not set
  for (const axis of [0, 1]) {
    if (set[axis]) continue;
    const rv = band(river, axis), mid = lineNear(rv, -0.45, 0.45), edge = lineNear(rv, -(H + 0.9), -0.45) ?? lineNear(rv, 0.45, H + 0.9);
    if (mid !== null) { shift[axis] = Math.max(-CAP, Math.min(CAP, mid)); notes.push(['river in the middle', axis, mid]); }
    else if (edge !== null) { shift[axis] = Math.max(-CAP, Math.min(CAP, Math.sign(edge) * (Math.abs(edge) - H))); notes.push(['river on the edge', axis, edge]); }
  }
  return { shift, notes };
}

const handFor = (id) => (hand[id] ?? []).filter((h) => h.dir);
let total = 0, files = 0;
const coreOf = makeCoreOf(ROOT, overpass, km, sleep);   // (a city whose given centre is not its downtown: the real core, found once and kept)
let mi = -1;
for (const m0 of metros) {
  mi++;
  if (mi % shard[1] !== shard[0]) continue;
  if (only.length && !only.includes(m0.id)) continue;
  { const sinceArg = args.find((a) => a.startsWith('--since=')); const out0 = path.join(OUT, m0.id + '.json'); if (sinceArg && fs.existsSync(out0) && fs.statSync(out0).mtimeMs > Number(sinceArg.slice(8))) continue; }   // --since=<ms>: already made after that moment
  const core = (await coreOf(m0)) ?? { lat: m0.lat, lng: m0.lng, by: 'given' };   // (a lookup that failed: the given point)
  const m = { ...m0, lat: core.lat, lng: core.lng };
  const g = (m0.pop ?? 0) < 3e5 ? null : await geoOf(m);   // (the smaller cities are not asked of OpenStreetMap: too many; their downtown stays on the given point)
  const row = dist.m[m.id], styleName = (n) => dist.styles[n - 1] ?? 'imperial', home = row ? styleName(row[0]) : 'imperial';
  const circles = []; if (row) for (let i = 1; i < row.length; i++) { const [st, x, y, r] = row[i]; circles.push({ style: styleName(st), lat: m.lat + (y * 100) / 111320, lng: m.lng + (x * 100) / (111320 * Math.cos((m.lat * Math.PI) / 180)), r: (r * 100) / 1000 }); }
  const styleAt = (la, ln) => { for (const c of circles) if (km(la, ln, c.lat, c.lng) <= c.r) return c.style; return home; };
  const cx = Math.cos((m.lat * Math.PI) / 180), dLat = CELL / KM, dLng = CELL / (KM * cx);
  const painted = handFor(m.id);
  const cells = painted.map((h) => ({ ...h }));
  // a cell is not made where it would lie over a painted one by more than a third of its area
  const insidePainted = (la, ln) => painted.some((h) => { const ox = Math.min(ln + dLng / 2, h.east) - Math.max(ln - dLng / 2, h.west), oy = Math.min(la + dLat / 2, h.north) - Math.max(la - dLat / 2, h.south); return ox > 0 && oy > 0 && (ox * oy) / (dLng * dLat) > 0.33; });
  // the downtown cell
  const fit = g ? fitDowntown(g.coast, g.river) : { shift: [0, 0], notes: [] };
  const dcLat = m.lat + fit.shift[1] / KM, dcLng = m.lng + fit.shift[0] / (KM * cx);
  const keepDown = painted.find((h) => h.id === 'downtown');
  if (!keepDown) cells.push({ id: 'downtown', name: `Downtown ${m.name}`, south: +(dcLat - dLat / 2).toFixed(5), west: +(dcLng - dLng / 2).toFixed(5), north: +(dcLat + dLat / 2).toFixed(5), east: +(dcLng + dLng / 2).toFixed(5), style: home, shift: fit.shift.map((v) => +v.toFixed(2)), fit: fit.notes.map((n) => n[0]) });
  // the names a cell can take
  const anchors = [];
  for (const n of g?.names ?? []) anchors.push({ name: n[0], lat: n[1], lng: n[2], w: 1 });
  for (const h of hoodsAll[m.id] ?? []) anchors.push({ name: h[0], lat: h[1] / 1e4, lng: h[2] / 1e4, w: 0.85 });
  for (const c of cities) { if (c[3] < 40000 || Math.abs(c[1] - m.lat) > 0.5 || Math.abs(c[2] - m.lng) > 0.6) continue; if (c[0] !== m.name && km(m.lat, m.lng, c[1], c[2]) <= Math.min(m.radiusKm, 40)) anchors.push({ name: c[0], lat: c[1], lng: c[2], w: 1.15 }); }
  // the grid, from the downtown cell's own corner
  const base = keepDown ?? cells.find((h) => h.id === 'downtown');
  const bLat = (base.south + base.north) / 2, bLng = (base.west + base.east) / 2;
  const maxR = Math.min(m.radiusKm, 30), n = Math.ceil(maxR / CELL) + 1, REACH = 1.9, CORE_R = 3.2;
  const cand = [];
  for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) {
    if (!i && !j) continue;
    const la = bLat + j * dLat, ln = bLng + i * dLng;
    if (km(la, ln, m.lat, m.lng) > maxR || insidePainted(la, ln)) continue;
    let best = null, bd = 1e9;
    for (const a of anchors) { const dd = km(la, ln, a.lat, a.lng) / a.w; if (dd < bd) { bd = dd; best = a; } }
    const nearCore = km(la, ln, m.lat, m.lng) <= CORE_R;
    if (!best || (bd * best.w > REACH && !nearCore)) { if (!nearCore) continue; }
    cand.push({ la, ln, best, d: km(la, ln, m.lat, m.lng) });
  }
  const used = new Map(); const ids = new Set(cells.map((c) => c.id));
  cand.sort((a, b) => a.d - b.d);
  for (const c of cand) {
    const a = c.best ?? { name: m.name, lat: m.lat, lng: m.lng };
    let name = a.name;
    if (used.has(name)) {
      const dir = Math.abs(c.la - a.lat) * KM > Math.abs(c.ln - a.lng) * KM * cx ? (c.la > a.lat ? 'North' : 'South') : (c.ln > a.lng ? 'East' : 'West');
      const base0 = /^(North|South|East|West|Upper|Lower)\b/.test(a.name) ? a.name.replace(/^(North|South|East|West|Upper|Lower)\s+/, '') : a.name;
      name = `${dir} ${base0}`; for (const w of ['', ' Heights', ' Vale', ' Reach', ' Crossing', ' Rise', ' Row', ' Green']) { name = `${dir} ${base0}${w}`; if (!used.has(name)) break; }
    }
    used.set(name, 1); used.set(a.name, used.get(a.name) ?? 1);
    let id = slug(name); while (ids.has(id)) id += '-2'; ids.add(id);
    cells.push({ id, name, south: +(c.la - dLat / 2).toFixed(5), west: +(c.ln - dLng / 2).toFixed(5), north: +(c.la + dLat / 2).toFixed(5), east: +(c.ln + dLng / 2).toFixed(5), style: styleAt(c.la, c.ln) });
  }
  for (const h of cells) if (!h.style) h.style = h.id === 'downtown' ? home : styleAt((h.south + h.north) / 2, (h.west + h.east) / 2);
  fs.writeFileSync(path.join(OUT, m.id + '.json'), JSON.stringify({ metro: m.id, hoods: cells }));
  total += cells.length; files++;
  if (files % 100 === 0) console.log(files, m.name, 'cells so far', total);
}
console.log('metros', files, 'neighbourhoods', total);
