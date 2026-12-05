// The real neighbourhoods of the biggest cities (suburbs, neighbourhoods, quarters), read once from OpenStreetMap through an Overpass mirror, so the city maps can float their names (twisted into the land's own tongue).
//   node _tools/build-hoods.mjs [count]     -> public/data/hoods.json   ({ metroId: [[name, lat, lng], ...] }, up to 22 a city, spread apart; resumable: _data/hoods-cache.json)
import fs from 'node:fs';
import path from 'node:path';
const ROOT = path.resolve(import.meta.dirname, '..');
const metros = JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'metros-index.json'), 'utf8')).sort((a, b) => (b.pop ?? 0) - (a.pop ?? 0)).slice(0, Number(process.argv[2] ?? 500));
const MIRRORS = ['https://overpass.private.coffee/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter', 'https://overpass-api.de/api/interpreter'];
const CACHE = path.join(ROOT, '_data', 'hoods-cache.json');
fs.mkdirSync(path.dirname(CACHE), { recursive: true });
const cache = fs.existsSync(CACHE) ? JSON.parse(fs.readFileSync(CACHE, 'utf8')) : {};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const latin = (s) => /^[\p{Script=Latin}\d\s'’.\-–()]+$/u.test(s);
const km = (a, b) => Math.hypot((a[0] - b[0]) * 111.32, (a[1] - b[1]) * 111.32 * Math.cos((a[0] * Math.PI) / 180));
let n = 0, mirror = 0;
for (const m of metros) {
  if (cache[m.id]) continue;
  const r = Math.round(Math.min(m.radiusKm, 14) * 1000);
  const q = `[out:json][timeout:60];(node["place"~"^(suburb|neighbourhood|quarter|borough)$"]["name"](around:${r},${m.lat},${m.lng});way["place"~"^(suburb|neighbourhood|quarter|borough)$"]["name"](around:${r},${m.lat},${m.lng}););out center 160;`;
  let data = null;
  for (let attempt = 0; attempt < 6 && !data; attempt++) {
    try {
      const res = await fetch(MIRRORS[mirror % MIRRORS.length], { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'ElderMaps-build/1.0 (neighbourhood names for a map game)' }, body: 'data=' + encodeURIComponent(q) });
      if (res.ok) data = await res.json(); else { mirror++; await sleep(4000); }
    } catch { mirror++; await sleep(4000); }
  }
  const list = [];
  for (const el of data?.elements ?? []) {
    const t = el.tags ?? {}; const name = (t['name:en'] ?? t.int_name ?? t['name:latin'] ?? t.name ?? '').trim();
    const lat = el.lat ?? el.center?.lat, lng = el.lon ?? el.center?.lon;
    if (!name || lat === undefined || !latin(name) || name.length > 26) continue;
    const rank = { suburb: 0, quarter: 1, neighbourhood: 2, borough: 0 }[t.place] ?? 2;
    list.push({ name, lat, lng, rank, d: km([lat, lng], [m.lat, m.lng]) });
  }
  // the ones near the middle first, spread apart (at least 0.9 km), no name twice
  list.sort((a, b) => a.rank - b.rank || a.d - b.d);
  const keep = [];
  for (const h of list) { if (keep.length >= 22) break; if (keep.some((k) => k.name === h.name || km([k.lat, k.lng], [h.lat, h.lng]) < 0.9)) continue; keep.push(h); }
  cache[m.id] = keep.map((h) => [h.name, Math.round(h.lat * 1e4), Math.round(h.lng * 1e4)]);
  if (++n % 10 === 0) { fs.writeFileSync(CACHE, JSON.stringify(cache)); console.log(n, m.name, keep.length); }
  await sleep(1300);
}
fs.writeFileSync(CACHE, JSON.stringify(cache));
fs.writeFileSync(path.join(ROOT, 'public', 'data', 'hoods.json'), JSON.stringify({ v: 1, m: cache }));
console.log('done', Object.keys(cache).length, fs.statSync(path.join(ROOT, 'public', 'data', 'hoods.json')).size);
