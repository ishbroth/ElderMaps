// Gives the places already in public/data/hoodplaces/<metro>.json names in the voice of their neighbourhood's style:   node _tools/rename-hood-places.mjs <metro id> ...
import fs from 'node:fs';
import path from 'node:path';
import { loreNameFor } from './hood-names.mjs';
const ROOT = path.resolve(import.meta.dirname, '..');
for (const metro of process.argv.slice(2)) {
  const f = path.join(ROOT, 'public', 'data', 'hoodplaces', metro + '.json'), data = JSON.parse(fs.readFileSync(f, 'utf8'));
  const hoods = JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'atlas', 'hoods', metro + '.json'), 'utf8')).hoods;
  const used = new Set();
  for (const p of data.places) { const h = hoods.find((x) => x.id === p.hood); if (!h) continue; p.name = loreNameFor(h.style, p.cat, p.real + h.id, used); console.log(metro, h.style.padEnd(9), p.cat.padEnd(8), p.name, '<-', p.real); }
  fs.writeFileSync(f, JSON.stringify(data));
}
