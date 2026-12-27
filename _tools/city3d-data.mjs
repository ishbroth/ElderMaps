// The real shapes of one square for the game-style city (src/city3d): buildings with their heights and names, streets, parks, shore.
//   node _tools/city3d-data.mjs <dir> <south> <west> <north> <east>     writes public/city3d/<dir>.json  (metres east/north of the south-west corner)
import fs from 'node:fs';
const [id, ...box] = process.argv.slice(2), [S, W, N, E] = box.map(Number);
const MIRRORS = ['https://overpass.kumi.systems/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter', 'https://overpass-api.de/api/interpreter'];
const bb = `${S},${W},${N},${E}`, q = `[out:json][timeout:120];(way["building"](${bb});relation["building"](${bb});way["highway"](${bb});way["leisure"~"^(park|garden|pitch)$"](${bb});way["landuse"~"^(grass|recreation_ground)$"](${bb});way["natural"~"^(coastline|water)$"](${bb});way["man_made"="pier"](${bb});way["railway"~"^(rail|light_rail|tram)$"](${bb});node["natural"="tree"](${bb}););out geom;`;
let els = null;
for (let t = 0; t < 8 && !els; t++) { try { const r = await fetch(MIRRORS[t % 4], { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'ElderMaps/1.0 (fan project)' }, signal: AbortSignal.timeout(150000) }); const j = r.ok ? await r.json() : null; if (j && !j.remark) els = j.elements; } catch { /* next */ } if (!els) await new Promise((r) => setTimeout(r, 4000)); }
if (!els) { console.log('could not read the map'); process.exit(1); }
const KX = 111320 * Math.cos(((S + N) / 2) * Math.PI / 180), KY = 111320, xy = (p) => [+((p.lon - W) * KX).toFixed(1), +((p.lat - S) * KY).toFixed(1)];
const out = { box: [S, W, N, E], size: [+((E - W) * KX).toFixed(1), +((N - S) * KY).toFixed(1)], bldg: [], roads: [], parks: [], water: [], coast: [], piers: [], rail: [], trees: [] };
for (const e of els) {
  const t = e.tags ?? {};
  if (e.type === 'node') { out.trees.push(xy(e)); continue; }
  const rings = e.type === 'way' ? [e.geometry] : (e.members ?? []).filter((m) => m.role === 'outer' && m.geometry).map((m) => m.geometry);
  for (const g of rings) {
    if (!g || g.length < 2) continue;
    const p = g.map(xy), closed = p.length > 3 && p[0][0] === p.at(-1)[0] && p[0][1] === p.at(-1)[1];
    if (t.building) { if (closed) out.bldg.push({ p: p.slice(0, -1), h: parseFloat(t.height) || (Number(t['building:levels']) || 0) * 3.4 || 0, ...(t.name ? { n: t.name } : {}), t: t.building }); }
    else if (t.highway) out.roads.push({ p, k: t.highway.replace('_link', '') });
    else if (t.natural === 'coastline') out.coast.push(p);
    else if (t.natural === 'water') { if (closed) out.water.push(p); }
    else if (t.man_made === 'pier') out.piers.push({ p, area: closed });
    else if (t.railway) out.rail.push(p);
    else if (closed) out.parks.push(p);
  }
}
fs.mkdirSync('public/city3d', { recursive: true }); fs.writeFileSync(`public/city3d/${id}.json`, JSON.stringify(out));
console.log('buildings', out.bldg.length, 'with height', out.bldg.filter((b) => b.h).length, 'roads', out.roads.length, 'parks', out.parks.length, 'coast', out.coast.length, 'piers', out.piers.length, 'trees', out.trees.length, 'kB', Math.round(fs.statSync(`public/city3d/${id}.json`).size / 1024));
console.log('tall or named:', out.bldg.filter((b) => b.h > 60 || (b.n && b.p.length > 6)).sort((a, b) => b.h - a.h).slice(0, 45).map((b) => `${b.n ?? '?'} ${Math.round(b.h)}`).join(' | '));
