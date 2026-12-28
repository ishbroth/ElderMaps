// Re-places or adds Viviograph cells by hand, shore first (each one 4K image-model call, about $0.24), one after the other:
//   node _tools/render-cells.mjs [id ...]
// A cell that REPLACES an old one (the same folder) has its old pieces wiped first, so it is painted again; a cell with a new id is added next to the others in the hand file.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
const ROOT = path.resolve(import.meta.dirname, '..');
// [key, metro, hood id, name, south, west, north, east, sea seeds, style, replaces the old render of that id]
const CELLS = [
  ['boston-a', 'us-ma-boston', 'downtown', 'Downtown Boston', 42.3583, -71.0620, 42.3695, -71.0469, '42.3650,-71.0478;42.3600,-71.0472', 'imperial', true],
  ['boston-b', 'us-ma-boston', 'financial-district', 'Financial District & Seaport', 42.3471, -71.0620, 42.3583, -71.0469, '42.3568,-71.0485', 'imperial', false],
  ['boston-c', 'us-ma-boston', 'beacon-hill', 'Beacon Hill & Boston Common', 42.3530, -71.0771, 42.3642, -71.0620, '', 'imperial', false],
  ['chicago-lake', 'us-il-chicago', 'lakefront', 'Downtown Chicago', 41.8860, -87.6191, 41.8972, -87.6040, '41.8890,-87.6060;41.8965,-87.6060', 'imperial', true],
  ['philadelphia', 'us-pa-philadelphia', 'downtown', 'Downtown Philadelphia', 39.9445, -75.1506, 39.9557, -75.1360, '', 'imperial', true],
  ['anchorage', 'us-ak-anchorage', 'downtown', 'Downtown Anchorage', 61.21405, -149.9148, 61.22528, -149.8915, '61.2190,-149.9143', 'oblivion', true],
  ['miami', 'us-fl-miami', 'downtown', 'Downtown Miami', 25.7689, -80.1965, 25.7801, -80.1840, '25.7750,-80.1845;25.7790,-80.1845', 'argonian', true],
];
const only = process.argv.slice(2);
const handFile = path.join(ROOT, '_tools', 'gazetteer-hand.json');
for (const [key, metro, hid, name, S, W, N, E, seeds, style, replaces] of CELLS) {
  if (only.length && !only.includes(key)) continue;
  const dir = `${metro}-${hid}`;
  if (replaces) {   // (the same folder: its old pack, guide, painting and tiles are wiped, so it is made again)
    for (const f of [path.join('_data', 'world-packs', dir + '.json'), ...['guide', 'guide-shore', 'ai', 'final'].map((k) => path.join('_data', 'atlas-bake', `${dir}-${k}.png`)), path.join('_data', 'atlas-bake', `${dir}-guide.png.coast.json`)]) fs.rmSync(path.join(ROOT, f), { force: true });
    fs.rmSync(path.join(ROOT, '_data', 'atlas-bake', 'tiles-' + dir), { recursive: true, force: true });
  }
  console.log('==', key, name, style);
  const r = spawnSync('node', ['_tools/render-hood.mjs', metro, hid, style, String(S), String(W), String(N), String(E), name, seeds, ''], { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28 });
  const out = (r.stdout + r.stderr).trim();
  fs.writeFileSync(path.join(process.env.TEMP ?? '/tmp', `r-cells-${key}.log`), out);
  if (r.status !== 0 || !out.includes('DONE')) { console.log('FAILED', key, out.split('\n').slice(-3).join(' | ')); continue; }
  const hand = JSON.parse(fs.readFileSync(handFile, 'utf8'));
  const list = (hand[metro] ?? []).filter((h) => h.id !== hid);
  list.push({ id: hid, name, south: S, west: W, north: N, east: E, dir, style });
  hand[metro] = list;
  fs.writeFileSync(handFile, JSON.stringify(hand, null, 1));
  console.log('DONE', key);
}
console.log('CELLS DONE');
