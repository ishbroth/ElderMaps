// Which painted cells were made from shape data that is missing water or parks (the relations the old shape builder dropped)? For each cell: the existing pack against a fresh one built with the fixed builder.
//   node _tools/pack-compare.mjs <dir> [dir ...]          -> one line each: park and water area (km2) old -> new
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
const ROOT = path.resolve(import.meta.dirname, '..');
const hand = JSON.parse(fs.readFileSync(path.join(ROOT, '_tools', 'gazetteer-hand.json'), 'utf8'));
const cells = {}; for (const [m, l] of Object.entries(hand)) for (const c of l) if (c.dir) cells[c.dir] = c;
const areaOf = (pack) => {
  const out = { 1: 0, 5: 0 };
  for (const a of pack.areas) { if (a[0] !== 1 && a[0] !== 5) continue; let x = 0, y = 0, ar = 0; const pts = []; for (let i = 1; i + 1 < a.length; i += 2) { x = i === 1 ? a[i] : x + a[i]; y = i === 1 ? a[i + 1] : y + a[i + 1]; pts.push([x, y]); } for (let i = 0; i < pts.length; i++) { const q = pts[(i + 1) % pts.length]; ar += pts[i][0] * q[1] - q[0] * pts[i][1]; } out[a[0]] += Math.abs(ar / 2); }
  return out;
};
const km2 = (v, lat) => (v / 1e10) * 111.32 * 111.32 * Math.cos(lat * Math.PI / 180);
for (const dir of process.argv.slice(2)) {
  const c = cells[dir]; if (!c) { console.log(dir, 'not in the hand file'); continue; }
  const oldF = path.join(ROOT, '_data', 'world-packs', dir + '.json'); if (!fs.existsSync(oldF)) { console.log(dir, 'no pack'); continue; }
  const before = areaOf(JSON.parse(fs.readFileSync(oldF, 'utf8')));
  const id = 'cmp-' + dir, nf = path.join(ROOT, '_data', 'world-packs', id + '.json'); fs.rmSync(nf, { force: true });
  const r = spawnSync('node', ['_tools/build-world-pack.mjs', id, String(c.south - 0.0025), String(c.west - 0.0025), String(c.north + 0.0025), String(c.east + 0.0025)], { cwd: ROOT, encoding: 'utf8' });
  if (!fs.existsSync(nf)) { console.log(dir, 'could not rebuild', (r.stdout + r.stderr).slice(-100)); continue; }
  const after = areaOf(JSON.parse(fs.readFileSync(nf, 'utf8'))), lat = (c.south + c.north) / 2;
  const d = { park: km2(after[1], lat) - km2(before[1], lat), water: km2(after[5], lat) - km2(before[5], lat) };
  console.log(dir.padEnd(40), `parks ${km2(before[1], lat).toFixed(2)} -> ${km2(after[1], lat).toFixed(2)} km2   water ${km2(before[5], lat).toFixed(2)} -> ${km2(after[5], lat).toFixed(2)} km2`, d.park > 0.15 || d.water > 0.15 ? '  <-- changed' : '');
  fs.rmSync(nf, { force: true });
}
