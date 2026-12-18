// Seventeen more downtowns, one after the other (each one 4K image-model call, about $0.24: about $4 in all). The cells are set by hand from where each downtown really is, fitted to its shore or river;
// the style of each is its territory's own (from the districting). After each: the cell goes into _tools/gazetteer-hand.json.
//   node _tools/render-seventeen.mjs [metro id ...]
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
const ROOT = path.resolve(import.meta.dirname, '..');
const CELLS = [
  ['us-oh-cleveland', 'Downtown Cleveland', 41.4989, -81.7000, 41.5101, -81.6851, ''],
  ['us-oh-cincinnati', 'Downtown Cincinnati', 39.0925, -84.5197, 39.1037, -84.5053, ''],
  ['us-pa-pittsburgh', 'Downtown Pittsburgh', 40.4360, -80.0140, 40.4472, -79.9992, ''],
  ['us-pa-philadelphia', 'Downtown Philadelphia', 39.9459, -75.1653, 39.9571, -75.1507, ''],
  ['us-oh-columbus', 'Downtown Columbus', 39.9576, -83.0108, 39.9688, -82.9962, ''],
  ['us-tn-nashville', 'Downtown Nashville', 36.1569, -86.7850, 36.1681, -86.7710, ''],
  ['us-tx-houston', 'Downtown Houston', 29.7524, -95.3705, 29.7636, -95.3575, ''],
  ['us-la-new-orleans', 'French Quarter', 29.9511, -90.0734, 29.9659, -90.0562, '', 'french-quarter'],
  ['us-co-denver', 'Downtown Denver', 39.7444, -105.0043, 39.7556, -104.9897, ''],
  ['us-ut-salt-lake-city', 'Downtown Salt Lake City', 40.7639, -111.9014, 40.7751, -111.8866, ''],
  ['us-ca-san-francisco', 'Downtown San Francisco', 37.7873, -122.4027, 37.7985, -122.3885, '37.7920,-122.3895'],
  ['us-mi-detroit', 'Downtown Detroit', 42.3250, -83.0535, 42.3362, -83.0383, ''],
  ['us-ga-atlanta', 'Downtown Atlanta', 33.7504, -84.3968, 33.7616, -84.3832, ''],
  ['pr-127-san-juan', 'Old San Juan', 18.4612, -66.1249, 18.4724, -66.1131, '18.4720,-66.1190;18.4622,-66.1190'],
  ['us-hi-honolulu', 'Downtown Honolulu', 21.30133, -157.86845, 21.31255, -157.8564, '21.3020,-157.8650;21.3025,-157.8590'],
  ['us-ak-anchorage', 'Downtown Anchorage', 61.21405, -149.90461, 61.22528, -149.88129, ''],
  ['us-mn-minneapolis', 'Downtown Minneapolis', 44.9739, -93.2759, 44.9851, -93.2601, ''],
  ['us-ca-san-jose', 'Downtown San Jose', 37.3299, -121.9001, 37.3411, -121.8859, ''],
  ['us-tx-san-antonio', 'Downtown San Antonio', 29.4189, -98.4944, 29.4301, -98.4816, ''],
];
const only = process.argv.slice(2);
const handFile = path.join(ROOT, '_tools', 'gazetteer-hand.json');
for (const [metro, name, S, W, N, E, seeds, hid = 'downtown'] of CELLS) {
  if (only.length && !only.includes(metro)) continue;
  const hf = path.join(ROOT, '_data', 'hoods2', metro + '.json');
  const style = fs.existsSync(hf) ? JSON.parse(fs.readFileSync(hf, 'utf8')).hoods.find((h) => h.id === 'downtown' || h.style)?.style ?? 'imperial' : 'imperial';
  const dirId = hid === 'downtown' ? 'downtown' : hid;
  const dir = `${metro}-${dirId}`;
  console.log('==', metro, name, style);
  const r = spawnSync('node', ['_tools/render-hood.mjs', metro, dirId, style, String(S), String(W), String(N), String(E), name, seeds, ''], { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28 });
  const out = (r.stdout + r.stderr).trim();
  fs.writeFileSync(`/tmp/r-${metro}.log`.replace('/tmp/', process.env.TEMP ? process.env.TEMP + '/' : '/tmp/'), out);
  if (r.status !== 0 || !out.includes('DONE')) { console.log('FAILED', metro, out.split('\n').slice(-3).join(' | ')); continue; }
  const hand = JSON.parse(fs.readFileSync(handFile, 'utf8'));
  hand[metro] = [{ id: hid, name, south: S, west: W, north: N, east: E, dir, style }];
  fs.writeFileSync(handFile, JSON.stringify(hand, null, 1));
  console.log('DONE', metro);
}
console.log('SEVENTEEN DONE');
