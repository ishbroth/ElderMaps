// Puts the new 1.25 km neighbourhoods (_data/hoods2/<metro>.json, made by build-gazetteer-hoods2.mjs) in place of a city's old ones, and moves its plotted shops, taverns and halls (public/data/hoodplaces) into the new neighbourhoods:
//   node _tools/apply-hoods2.mjs [metro id ...]        (none = every metro that has a new file)
// A place goes to the new neighbourhood that holds it; one that lies in none goes to the nearest within 1.3 km, else it is dropped (it will be found again when the neighbourhood is plotted).
// At most 6 places stay in a neighbourhood. Prints how many neighbourhoods have fewer than 2 places (those are plotted next: build-hood-places.mjs).
import fs from 'node:fs';
import path from 'node:path';
const ROOT = path.resolve(import.meta.dirname, '..'), IN = path.join(ROOT, '_data', 'hoods2'), OUT = path.join(ROOT, 'public', 'atlas', 'hoods'), PL = path.join(ROOT, 'public', 'data', 'hoodplaces');
const only = process.argv.slice(2);
const ids = (only.length ? only : fs.readdirSync(IN).map((f) => f.slice(0, -5)));
const KM = 111.32;
let metros = 0, cells = 0, moved = 0, dropped = 0, thin = 0;
for (const id of ids) {
  const f = path.join(IN, id + '.json'); if (!fs.existsSync(f)) continue;
  const hoods = JSON.parse(fs.readFileSync(f, 'utf8')).hoods.map(({ shift, fit, ...h }) => h);
  fs.writeFileSync(path.join(OUT, id + '.json'), JSON.stringify({ hoods }));
  metros++; cells += hoods.length;
  const pf = path.join(PL, id + '.json');
  if (!fs.existsSync(pf)) continue;
  const doc = JSON.parse(fs.readFileSync(pf, 'utf8'));
  const cx = Math.cos((hoods[0].south * Math.PI) / 180), centre = (h) => [(h.south + h.north) / 2, (h.west + h.east) / 2];
  const kept = [], count = new Map();
  for (const p of doc.places ?? []) {
    let h = hoods.find((x) => p.lat >= x.south && p.lat <= x.north && p.lng >= x.west && p.lng <= x.east);
    if (!h) { let best = null, bd = 1e9; for (const x of hoods) { const [a, b] = centre(x), d = Math.hypot((p.lat - a) * KM, (p.lng - b) * KM * cx); if (d < bd) { bd = d; best = x; } } if (best && bd <= 1.3) h = best; }
    if (!h) { dropped++; continue; }
    if ((count.get(h.id) ?? 0) >= 6) { dropped++; continue; }
    count.set(h.id, (count.get(h.id) ?? 0) + 1);
    if (p.hood !== h.id) moved++;
    kept.push({ ...p, hood: h.id });
  }
  fs.writeFileSync(pf, JSON.stringify({ ...doc, places: kept }));
  for (const h of hoods) if ((count.get(h.id) ?? 0) < 2) thin++;
}
console.log({ metros, cells, moved, dropped, hoodsWithFewerThan2Places: thin });
