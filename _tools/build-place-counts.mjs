// Counts the pre-plotted places that are NOT in the metros' own `places` number: each city's landmark quests (public/data/cityquests) and the shops, taverns and halls picked for its neighbourhoods (public/data/hoodplaces).
//   node _tools/build-place-counts.mjs      -> public/data/placecounts.json   { "<metro id>": [quests, neighbourhood places] }
import fs from 'node:fs';
import path from 'node:path';
const ROOT = path.resolve(import.meta.dirname, '..'), D = path.join(ROOT, 'public', 'data');
const out = {};
for (const f of fs.readdirSync(path.join(D, 'cityquests'))) { const q = JSON.parse(fs.readFileSync(path.join(D, 'cityquests', f), 'utf8')).quests?.length ?? 0; if (q) (out[f.slice(0, -5)] ??= [0, 0])[0] = q; }
if (fs.existsSync(path.join(D, 'hoodplaces'))) for (const f of fs.readdirSync(path.join(D, 'hoodplaces'))) { const p = JSON.parse(fs.readFileSync(path.join(D, 'hoodplaces', f), 'utf8')).places?.length ?? 0; if (p) (out[f.slice(0, -5)] ??= [0, 0])[1] = p; }
fs.writeFileSync(path.join(D, 'placecounts.json'), JSON.stringify(out));
console.log('metros with extra places', Object.keys(out).length, 'quests', Object.values(out).reduce((a, b) => a + b[0], 0), 'neighbourhood places', Object.values(out).reduce((a, b) => a + b[1], 0));
