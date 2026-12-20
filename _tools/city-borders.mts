// The written border of every neighbourhood, made city by city: ONE download of a city's named streets, water and landmarks (from OpenStreetMap, free), then every square's border sentence is worked out here
// with the very same rule the server uses (the borderText function of supabase/functions/town-legend/index.ts, cut out of it and used as it is).
//   npx tsx _tools/city-borders.mts [metro id ...]        (none = every city: the ones with a painted downtown first)
// Writes _data/borders/<metro>/<neighbourhood>.json = { text } (text null when there is nothing to say); _data/borders/_done.json remembers the cities finished, so it can be stopped and run again.
// Upload (from a plain shell):  npx supabase storage cp --remote=<ref> --yes --experimental -r -j 8 _data/borders ss:///gazetteer/borders
import fs from 'node:fs';
import path from 'node:path';
const ROOT = path.resolve(import.meta.dirname, '..');
// the server's own function, taken out of its file
const src = fs.readFileSync(path.join(ROOT, 'supabase', 'functions', 'town-legend', 'index.ts'), 'utf8');
const a = src.indexOf('type Bounds ='), b = src.indexOf('Deno.serve(');
const core = src.slice(a, b).replace(/\/\/ deno-lint-ignore[^\n]*\n/g, '').replace(/^const MIRRORS[^\n]*\n/m, '').replace(/^async function overpass[\s\S]*?\n}\n/m, '');
const tmp = path.join(ROOT, '_data', 'border-core.mts'); fs.writeFileSync(tmp, core + '\nexport { borderText };\n');
const { borderText } = (await import('file:///' + tmp.replace(/\\/g, '/'))) as { borderText: (b: { south: number; west: number; north: number; east: number }, els: any[]) => string | null };
const MIRRORS = ['https://overpass.kumi.systems/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter', 'https://overpass-api.de/api/interpreter'];
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function overpass(q: string): Promise<any | null> {
  for (let round = 0; round < 3; round++) for (const u of MIRRORS) {
    try {
      const r = await fetch(u, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'ElderMaps/1.0 (fan project; per-city border build)' }, signal: AbortSignal.timeout(150000) });
      if (r.ok) { const t = await r.text(); if (t.startsWith('{')) return JSON.parse(t); }
    } catch { /* the next mirror */ }
    await sleep(2500);
  }
  return null;
}
type Hood = { id: string; south: number; west: number; north: number; east: number };
const OUT = path.join(ROOT, '_data', 'borders'); fs.mkdirSync(OUT, { recursive: true });
const doneF = path.join(OUT, '_done.json'), done: Record<string, number> = fs.existsSync(doneF) ? JSON.parse(fs.readFileSync(doneF, 'utf8')) : {};
const hand = JSON.parse(fs.readFileSync(path.join(ROOT, '_tools', 'gazetteer-hand.json'), 'utf8')) as Record<string, { dir?: string }[]>;
const painted = Object.entries(hand).filter(([, l]) => l.some((c) => c.dir)).map(([k]) => k);
const all = fs.readdirSync(path.join(ROOT, '_data', 'hoods2')).map((f) => f.slice(0, -5));
const only = process.argv.slice(2);
const order = only.length ? only : [...painted, ...all.filter((m) => !painted.includes(m))];
const HW = '^(motorway|trunk|primary|secondary|tertiary|residential|unclassified|living_street|motorway_link|trunk_link|primary_link|secondary_link|tertiary_link)$';
const M = 0.0008, WIDE = 0.04, TILE = 0.09;
const bboxOf = (h: Hood, m: number) => [h.south - m, h.west - m, h.north + m, h.east + m];
const hits = (g: { lat: number; lon: number }[], bb: number[]) => { let s = 1e9, w = 1e9, n = -1e9, e = -1e9; for (const p of g) { if (p.lat < s) s = p.lat; if (p.lat > n) n = p.lat; if (p.lon < w) w = p.lon; if (p.lon > e) e = p.lon; } return !(n < bb[0] || s > bb[2] || e < bb[1] || w > bb[3]); };

for (const metro of order) {
  if (done[metro]) continue;
  const f = path.join(ROOT, '_data', 'hoods2', metro + '.json'); if (!fs.existsSync(f)) continue;
  const hoods = (JSON.parse(fs.readFileSync(f, 'utf8')) as { hoods: Hood[] }).hoods;
  const S = Math.min(...hoods.map((h) => h.south)), W = Math.min(...hoods.map((h) => h.west)), N = Math.max(...hoods.map((h) => h.north)), E = Math.max(...hoods.map((h) => h.east));
  const t0 = Date.now(); let ways: any[] = [], rels: any[] = [], feats: any[] = [], ok = true;
  // the city in tiles (a download for each, with a margin for the features that name the water)
  for (let s = S; s < N && ok; s += TILE) for (let w = W; w < E && ok; w += TILE) {
    const bb = [s - M, w - M, Math.min(N, s + TILE) + M, Math.min(E, w + TILE) + M].map((v) => v.toFixed(5)).join(','), wb = [s - WIDE, w - WIDE, Math.min(N, s + TILE) + WIDE, Math.min(E, w + TILE) + WIDE].map((v) => v.toFixed(5)).join(',');
    const j = await overpass(`[out:json][timeout:140];(way["highway"~"${HW}"]["name"](${bb});way["natural"="coastline"](${bb});way["natural"="water"](${bb});way["waterway"~"^(river|riverbank|canal)$"](${bb}););out geom;(rel["natural"="water"]["name"](${bb}););out tags;(rel["natural"="water"]["name"](${bb}););way(r)(${bb});out geom;`);
    const g = await overpass(`[out:json][timeout:100];(nwr["natural"="bay"]["name"](${wb});nwr["place"~"^(sea|ocean)$"]["name"](${wb});nwr["harbour"]["name"](${wb});nwr["natural"="strait"]["name"](${wb});nwr["leisure"~"^(park|garden)$"]["name"](${bb});nwr["man_made"="pier"]["name"](${wb});nwr["tourism"~"^(attraction|museum|zoo|aquarium)$"]["name"](${bb});nwr["historic"="ship"]["name"](${bb});nwr["amenity"="marketplace"]["name"](${bb}););out center tags;`);
    if (!j || !g) { ok = false; break; }
    for (const e of j.elements ?? []) { if (e.type === 'way') ways.push(e); else if (e.type === 'relation') rels.push(e); }
    for (const e of g.elements ?? []) feats.push(e);
    await sleep(2500);
  }
  if (!ok) { console.log(metro, 'download failed, will be tried again next run'); continue; }
  // ways of a relation come without tags (they are the lake's edge)
  const relWayIds = new Set<number>(); for (const r of rels) for (const m of r.members ?? []) if (m.type === 'way') relWayIds.add(m.ref);
  const seen = new Set<string>(); ways = ways.filter((e) => { const k = e.type + e.id; if (seen.has(k)) return false; seen.add(k); return !!e.geometry; });
  let made = 0, none = 0; const dir = path.join(OUT, metro); fs.mkdirSync(dir, { recursive: true });
  for (const h of hoods) {
    const bb = bboxOf(h, M), wide = bboxOf(h, WIDE);
    const els: any[] = ways.filter((w) => hits(w.geometry, bb)).map((w) => (relWayIds.has(w.id) && !w.tags?.highway ? { type: 'way', id: w.id, geometry: w.geometry } : w));
    for (const r of rels) { if (!(r.members ?? []).some((m: any) => relWayIds.has(m.ref) && ways.some((w) => w.id === m.ref && hits(w.geometry, bb)))) continue; els.push({ type: 'relation', id: r.id, tags: r.tags, center: { lat: (h.south + h.north) / 2, lon: (h.west + h.east) / 2 } }); }
    for (const e of feats) { const lat = e.center?.lat ?? e.lat, lon = e.center?.lon ?? e.lon; if (lat === undefined) continue; if (lat < wide[0] || lat > wide[2] || lon < wide[1] || lon > wide[3]) continue; els.push(e); }
    const text = borderText(h, els);
    fs.writeFileSync(path.join(dir, h.id + '.json'), JSON.stringify({ text }));
    if (text) made++; else none++;
  }
  done[metro] = Date.now(); fs.writeFileSync(doneF, JSON.stringify(done));
  console.log(`${metro}: ${hoods.length} neighbourhoods, ${made} with a border, ${none} without   (${Math.round((Date.now() - t0) / 1000)} s, ${ways.length} streets and water ways)`);
}
console.log('finished the run');
