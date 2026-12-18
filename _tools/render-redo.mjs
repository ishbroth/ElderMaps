// Repaints the hand-placed downtown cells with the current recipe (the 15% oddballs per style, shore first ...), one after the other (each one 4K image-model call, about $0.24).
// The cell, its style, its shapes and its guide stay as they are (read from _tools/gazetteer-hand.json and _data/atlas-bake); only the painting, its sea cut, the tiles and the upload are made again.
// The old painting of each is kept in _data/art-backups/gazetteer/<dir>-final-before-variety.png (made before this is run).
//   node _tools/render-redo.mjs [dir ...]
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
const ROOT = path.resolve(import.meta.dirname, '..');
const BK = path.join(ROOT, '_data', 'atlas-bake');
// cells already painted with the oddballs (not repainted)
const DONE = new Set(['us-ca-san-diego-downtown', 'us-ny-new-york-city-times-square', 'us-ny-new-york-city-financial-district']);
// the sea seeds of the cells at a shore (as they were given when each was first made)
const SEEDS = {
  'us-wa-seattle-downtown': '47.6045,-122.3490;47.6140,-122.3490',
  'us-ma-boston-downtown': '42.3650,-71.0478;42.3600,-71.0472',
  'us-il-chicago-lakefront': '41.8890,-87.6060;41.8965,-87.6060',
  'us-ak-anchorage-downtown': '61.2190,-149.9143',
  'us-fl-miami-downtown': '25.7750,-80.1845;25.7790,-80.1845',
  'us-ca-san-francisco-downtown': '37.7920,-122.3895',
  'pr-127-san-juan-downtown': '18.4720,-66.1190;18.4622,-66.1190',
  'us-hi-honolulu-downtown': '21.3020,-157.8650;21.3025,-157.8590',
};
const hand = JSON.parse(fs.readFileSync(path.join(ROOT, '_tools', 'gazetteer-hand.json'), 'utf8'));
const only = process.argv.slice(2);
const cells = [];
for (const [metro, list] of Object.entries(hand)) for (const c of list) if (c.dir && !DONE.has(c.dir) && (!only.length || only.includes(c.dir))) cells.push({ metro, ...c });
console.log(cells.length, 'cells');
for (const c of cells) {
  const backup = path.join(ROOT, '_data', 'art-backups', 'gazetteer', `${c.dir}-final-before-variety.png`);
  if (!fs.existsSync(backup)) { console.log('NO BACKUP, skipped', c.dir); continue; }
  for (const k of ['ai', 'final']) fs.rmSync(path.join(BK, `${c.dir}-${k}.png`), { force: true });
  fs.rmSync(path.join(BK, 'tiles-' + c.dir), { recursive: true, force: true });
  console.log('==', c.dir, c.style);
  const r = spawnSync('node', ['_tools/render-hood.mjs', c.metro, c.id, c.style ?? 'imperial', String(c.south), String(c.west), String(c.north), String(c.east), c.name, SEEDS[c.dir] ?? '', ''], { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28 });
  const out = (r.stdout + r.stderr).trim();
  fs.writeFileSync(path.join(process.env.TEMP ?? '/tmp', `r-redo-${c.dir}.log`), out);
  if (r.status !== 0 || !out.includes('DONE')) { console.log('FAILED', c.dir, out.split('\n').slice(-3).join(' | ')); continue; }
  console.log(out.includes('UPLOAD PENDING') ? 'DONE (upload pending)' : 'DONE', c.dir);
}
console.log('REDO DONE');
