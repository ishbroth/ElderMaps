// Prepares the shapes of a piece of a metro for the Town Atlas map: _data/world-packs/<id>.json
//   node _tools/build-world-pack.mjs us-ca-san-diego 32.690 -117.200 32.745 -117.120      (south west north east, in degrees)
// Read from OpenStreetMap through an Overpass mirror in squares of 0.04 degrees, a request every few seconds (the mirrors are shared: be gentle). Everything is kept as whole counts of 1e-5 degrees (about 1.1 m),
// each shape as its first point and then the steps from the one before. Format (v1):
//   { v, id, o: [south, west] (1e-5 deg), roads: [[cls, x0, y0, dx, dy, ...]], areas: [[kind, x0, y0, dx, dy, ...]], bldg: [[levels, roofShape, x0, y0, dx, dy, ...]] }  (x: longitude, y: latitude)
//   cls 1 motorway/trunk .. 5 residential .. 6 service .. 7 path; kind: 1 park/grass 2 forest 3 beach/sand 4 scrub/bare 5 water 6 residential 7 commercial/industrial 8 farmland 9 cemetery
//   roofShape: 0 unknown 1 flat 2 gabled 3 hipped 4 dome 5 other
import fs from 'node:fs';
const MIRRORS = ['https://maps.mail.ru/osm/tools/overpass/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://overpass-api.de/api/interpreter'];
const [id, s0, w0, n0, e0] = process.argv.slice(2);
const [south, west, north, east] = [s0, w0, n0, e0].map(Number);
if (!id || [south, west, north, east].some((v) => Number.isNaN(v))) { console.log('usage: <metro-id> south west north east'); process.exit(1); }
const UNIT = 1e5, STEP = 0.04;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const CLASS = { motorway: 1, trunk: 1, motorway_link: 1, trunk_link: 1, primary: 2, primary_link: 2, secondary: 3, secondary_link: 3, tertiary: 4, tertiary_link: 4, residential: 5, unclassified: 5, living_street: 5, pedestrian: 5, service: 6, track: 6, path: 7, footway: 7, cycleway: 7 };
const AREA = (t) => {
  if (t.natural === 'water' || t.waterway === 'riverbank' || t.landuse === 'reservoir' || t.landuse === 'basin') return 5;
  if (t.natural === 'wood' || t.landuse === 'forest') return 2;
  if (t.natural === 'beach' || t.natural === 'sand') return 3;
  if (t.natural === 'scrub' || t.natural === 'heath' || t.natural === 'bare_rock' || t.natural === 'grassland') return 4;
  if (['park', 'garden', 'pitch', 'golf_course', 'playground', 'nature_reserve', 'recreation_ground'].includes(t.leisure) || ['grass', 'meadow', 'recreation_ground', 'village_green'].includes(t.landuse)) return 1;
  if (t.landuse === 'farmland' || t.landuse === 'orchard' || t.landuse === 'vineyard') return 8;
  if (t.landuse === 'cemetery') return 9;
  if (['commercial', 'industrial', 'retail', 'railway', 'garages'].includes(t.landuse)) return 7;
  if (t.landuse === 'residential') return 6;
  return 0;
};
const ROOF = { flat: 1, gabled: 2, hipped: 3, pyramidal: 3, dome: 4, onion: 4 };
const out = { v: 1, id, o: [Math.round(south * UNIT), Math.round(west * UNIT)], roads: [], areas: [], bldg: [] };
const seen = new Set();
const enc = (geom, o) => { const r = []; let px = 0, py = 0; geom.forEach((p, i) => { const x = Math.round(p.lon * UNIT) - o[1], y = Math.round(p.lat * UNIT) - o[0]; if (i === 0) r.push(x, y); else r.push(x - px, y - py); px = x; py = y; }); return r; };

async function ask(query) {
  for (let round = 0; round < 3; round++) for (const url of MIRRORS) {
    try {
      const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'ElderMaps/1.0 (fan project)' }, body: 'data=' + encodeURIComponent(query), signal: AbortSignal.timeout(120000) });
      if (!res.ok) continue;
      const j = await res.json();
      if (Array.isArray(j.elements)) return j.elements;
    } catch { /* the next mirror */ }
    await sleep(3000);
  }
  return null;
}

/** A ring (list of {lat, lon}) clipped to the area (Sutherland-Hodgman, one side at a time); returns a closed ring, or [] if nothing of it lies in the area. */
function clipRing(ring, S, W, N, E) {
  let pts = ring.slice(0, -1);
  const edges = [[(p) => p.lat >= S, (p, q) => { const t = (S - p.lat) / (q.lat - p.lat); return { lat: S, lon: p.lon + (q.lon - p.lon) * t }; }],
    [(p) => p.lat <= N, (p, q) => { const t = (N - p.lat) / (q.lat - p.lat); return { lat: N, lon: p.lon + (q.lon - p.lon) * t }; }],
    [(p) => p.lon >= W, (p, q) => { const t = (W - p.lon) / (q.lon - p.lon); return { lat: p.lat + (q.lat - p.lat) * t, lon: W }; }],
    [(p) => p.lon <= E, (p, q) => { const t = (E - p.lon) / (q.lon - p.lon); return { lat: p.lat + (q.lat - p.lat) * t, lon: E }; }]];
  for (const [inside, cut] of edges) {
    const next = [];
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], q = pts[(i + 1) % pts.length], pi = inside(p), qi = inside(q);
      if (pi) next.push(p);
      if (pi !== qi) next.push(cut(p, q));
    }
    pts = next; if (!pts.length) return [];
  }
  return pts.length >= 3 ? [...pts, pts[0]] : [];
}
/** Joins pieces of an outline (lists of {lat, lon}) end to end into closed rings. A piece that cannot be joined into a ring is left out (an open piece drawn as a shape is only a chord). */
function joinRings(pieces) {
  const same = (p, q) => Math.abs(p.lat - q.lat) < 2e-7 && Math.abs(p.lon - q.lon) < 2e-7;
  const left = pieces.map((g) => g.slice()), rings = [];
  while (left.length) {
    let cur = left.pop(), grew = true;
    while (grew && !same(cur[0], cur[cur.length - 1])) {
      grew = false;
      for (let i = 0; i < left.length; i++) {
        const g = left[i], head = cur[0], tail = cur[cur.length - 1];
        if (same(tail, g[0])) { cur = cur.concat(g.slice(1)); }
        else if (same(tail, g[g.length - 1])) { cur = cur.concat(g.slice().reverse().slice(1)); }
        else if (same(head, g[g.length - 1])) { cur = g.concat(cur.slice(1)); }
        else if (same(head, g[0])) { cur = g.slice().reverse().concat(cur.slice(1)); }
        else continue;
        left.splice(i, 1); grew = true; break;
      }
    }
    if (cur.length >= 4 && same(cur[0], cur[cur.length - 1])) rings.push(cur);
  }
  return rings;
}
let tiles = 0, failed = 0;
for (let lat = south; lat < north; lat += STEP) for (let lng = west; lng < east; lng += STEP) {
  const bb = `${lat},${lng},${Math.min(north, lat + STEP)},${Math.min(east, lng + STEP)}`;
  const q = `[out:json][timeout:90];(way["building"](${bb});way["highway"~"^(motorway|trunk|primary|secondary|tertiary|residential|unclassified|living_street|pedestrian|service|track|path|footway|cycleway)(_link)?$"](${bb});way["landuse"](${bb});way["natural"~"^(water|wood|scrub|heath|bare_rock|grassland|beach|sand)$"](${bb});way["leisure"~"^(park|garden|pitch|golf_course|playground|nature_reserve|recreation_ground)$"](${bb});way["waterway"="riverbank"](${bb}););out tags geom;(relation["natural"="water"](${bb});relation["leisure"="park"](${bb}););out geom;`;   // (the relations are asked for with their members: in the plain tags output a relation comes back with NONE, and every river, lake and park kept as a relation was dropped)
  const els = await ask(q);
  tiles++;
  if (process.env.DEBUG_REL && els) { const c2 = {}; for (const e of els) c2[e.type] = (c2[e.type] ?? 0) + 1; console.log('elements', JSON.stringify(c2), 'relations:', els.filter((e) => e.type === 'relation').map((e) => e.id + ':' + (e.members ?? []).length + ':' + (e.members ?? []).filter((m) => m.geometry).length).join(' ')); }
  if (!els) { failed++; console.log('tile failed', bb); await sleep(4000); continue; }
  let nb = 0, nr = 0, na = 0;
  for (const el of els) {
    const key = el.type + el.id;
    if (seen.has(key)) continue;
    seen.add(key);
    const t = el.tags ?? {};
    if (el.type === 'way' && el.geometry && el.geometry.length >= 2) {
      if (t.building) { if (el.geometry.length >= 4) { const lv = Math.min(40, Number(t['building:levels']) || (t.height ? Math.round(Number(t.height) / 3) : 0) || 0); out.bldg.push([lv, ROOF[t['roof:shape']] ?? 0, ...enc(el.geometry.slice(0, -1), out.o)]); nb++; } }
      else if (t.highway && CLASS[t.highway.replace('_link', '')] !== undefined) { out.roads.push([CLASS[t.highway.replace('_link', '')], ...enc(el.geometry, out.o)]); nr++; }
      else { const k = AREA(t); if (k && el.geometry.length >= 4) { out.areas.push([k, ...enc(el.geometry.slice(0, -1), out.o)]); na++; } }
    } else if (el.type === 'relation' && el.members) {
      const k = AREA(t) || (t.natural === 'water' ? 5 : t.leisure === 'park' ? 1 : 0);
      if (!k) continue;
      // A big river, lake or park is one relation whose outline comes in PIECES (many ways, end to end): the pieces are joined into whole rings first (drawn one by one they are chords and gaps, and a river came out as nothing, or as streets)
      // (the tile query hands back a big relation CUT to the tile, so its pieces never close: it is asked for again on its own, whole, joined into rings, and the rings are clipped to the area)
      let rings = joinRings(el.members.filter((m) => m.role === 'outer' && m.geometry && m.geometry.length >= 2).map((m) => m.geometry));
      if (!rings.length || el.members.some((m) => m.role === 'outer' && !m.geometry)) {
        const whole = await ask(`[out:json][timeout:90];relation(${el.id});out geom;`);
        const rel = whole?.find((x) => x.type === 'relation');
        if (rel?.members) rings = joinRings(rel.members.filter((m) => m.role === 'outer' && m.geometry && m.geometry.length >= 2).map((m) => m.geometry));
        await sleep(1200);
      }
      if (process.env.DEBUG_REL) console.log('relation', el.id, t.name ?? t['waterway:name'] ?? '', 'members', el.members.length, 'rings', rings.length, 'sizes', rings.map((r) => r.length).join(','));
      for (const ring of rings) { const clipped = clipRing(ring, south, west, north, east); if (clipped.length >= 4) { out.areas.push([k, ...enc(clipped.slice(0, -1), out.o)]); na++; } }
    }
  }
  console.log(`tile ${tiles} ${bb}: ${nb} buildings, ${nr} roads, ${na} areas`);
  await sleep(2500);
}
if (failed > 0 && !process.env.ALLOW_PARTIAL) { console.log('PARTIAL: ' + failed + ' tile(s) could not be read; nothing written (ALLOW_PARTIAL=1 writes it anyway)'); process.exit(2); }
fs.mkdirSync('_data/world-packs', { recursive: true });
fs.writeFileSync(`_data/world-packs/${id}.json`, JSON.stringify(out));
console.log('wrote', id, 'buildings', out.bldg.length, 'roads', out.roads.length, 'areas', out.areas.length, 'tiles failed', failed, 'size MB', (fs.statSync(`_data/world-packs/${id}.json`).size / 1e6).toFixed(1));
