// How many people walk a neighbourhood's Viviograph: 25 (the exurbs) to 150 (the most packed places), from what the real map says of it:
//   - how built up it is: the floor space of its buildings and the length of its streets, per square km (the nearer the two come to a city centre's, the more people);
//   - how much visitors come: hotels, attractions, museums, theatres, bars, casinos (a small but famous quarter, a resort strip or a boardwalk fills up beyond what lives there).
// Kept in folk.json as "crowd". Used by folk-publish.mjs; run alone to see the numbers:  node _tools/crowd.mjs <dir> [dir ...]   (needs the world pack and _data/folk/<dir>.json)
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const ROOT = path.resolve(import.meta.dirname, '..');
const MIRRORS = ['https://maps.mail.ru/osm/tools/overpass/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://overpass-api.de/api/interpreter'];
const clamp = (v) => Math.max(0, Math.min(1, v));
const points = (row, skip) => { const out = []; let x = 0, y = 0; for (let i = skip; i + 1 < row.length; i += 2) { x += row[i]; y += row[i + 1]; out.push([x, y]); } return out; };

/** Places visitors go, counted on OpenStreetMap; null when no mirror answers. */
async function visitors([s, w, n, e]) {
  const b = `(${s},${w},${n},${e})`;
  const q = `[out:json][timeout:60];(nwr["tourism"~"^(hotel|hostel|motel|guest_house|attraction|museum|gallery|viewpoint|theme_park|aquarium|zoo)$"]${b};nwr["amenity"~"^(bar|pub|nightclub|casino|theatre)$"]${b};nwr["leisure"~"^(amusement_arcade|water_park)$"]${b};);out count;`;
  for (const url of MIRRORS) {
    try {
      const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'ElderMaps/1.0 (fan project)' }, body: 'data=' + encodeURIComponent(q), signal: AbortSignal.timeout(75000) });
      if (!r.ok) continue;
      const total = Number((await r.json()).elements?.[0]?.tags?.total);
      if (Number.isFinite(total)) return total;
    } catch { /* the next mirror */ }
  }
  return null;
}

export async function crowdOf(dir, bounds) {
  const pack = JSON.parse(fs.readFileSync(path.join(ROOT, '_data', 'world-packs', dir + '.json'), 'utf8'));
  const [s, w, n, e] = bounds, kx = 111320 * Math.cos((((s + n) / 2) * Math.PI) / 180), ky = 111320;
  const km2 = ((n - s) * ky * (e - w) * kx) / 1e6;
  const inside = ([x, y]) => { const lat = (pack.o[0] + y) / 1e5, lng = (pack.o[1] + x) / 1e5; return lat >= s && lat <= n && lng >= w && lng <= e; };
  let floor = 0, street = 0;
  for (const r of pack.bldg) {
    const p = points(r, 2); if (!p.length || !inside(p[0])) continue;
    let a = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; a += p[i][0] * q[1] - q[0] * p[i][1]; }
    a = (Math.abs(a) / 2) * ((kx / 1e5) * (ky / 1e5));
    floor += a * (r[0] > 0 ? r[0] : a > 1500 ? 4 : a > 500 ? 2 : 1.5);   // (storeys as mapped, else a guess from the footprint)
  }
  for (const r of pack.roads) { if (r[0] === 1 || r[0] === 6) continue; const p = points(r, 1); for (let i = 1; i < p.length; i++) if (inside(p[i])) street += Math.hypot(((p[i][0] - p[i - 1][0]) * kx) / 1e5, ((p[i][1] - p[i - 1][1]) * ky) / 1e5); }
  // floor space: about 0.08 km² a km² in the exurbs, 1.5 in a tall downtown (on a doubling scale); streets: 5 km a km² to 30
  const built = clamp(Math.log(Math.max(1, floor / km2) / 80000) / Math.log(1500000 / 80000)), streets = clamp((street / 1000 / km2 - 5) / 25);
  const lived = clamp(Math.max(built, (built + streets) / 2));
  const seen = await visitors(bounds), tour = seen === null ? 0 : clamp((seen / km2 - 3) / 45);
  // (the last stretch is for towers far beyond an ordinary downtown's, or a crush of visitors)
  const beyond = clamp(Math.max((floor / km2 - 2500000) / 2500000, seen === null ? 0 : (seen / km2 - 70) / 50));
  const crowd = Math.round(Math.max(25, Math.min(150, 25 + 75 * lived + 35 * tour + 40 * beyond * lived)));
  return { crowd, floor: Math.round(floor / km2), street: +(street / 1000 / km2).toFixed(1), visitors: seen };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  for (const dir of process.argv.slice(2)) {
    const j = JSON.parse(fs.readFileSync(path.join(ROOT, '_data', 'folk', dir + '.json'), 'utf8'));
    console.log(dir, JSON.stringify(await crowdOf(dir, j.bounds)));
  }
}
