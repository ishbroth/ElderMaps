// Runs atlas-check.mjs over every hand-placed cell (the painting to check: the current final, or with  --old  the saved one from before the oddballs).
//   node _tools/atlas-check-all.mjs [--old] [dir ...]
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
const ROOT = path.resolve(import.meta.dirname, '..');
const args = process.argv.slice(2), old = args.includes('--old'), only = args.filter((a) => !a.startsWith('--'));
const hand = JSON.parse(fs.readFileSync(path.join(ROOT, '_tools', 'gazetteer-hand.json'), 'utf8'));
const dbg = path.join(ROOT, '_data', 'atlas-bake', 'check'); fs.mkdirSync(dbg, { recursive: true });
for (const list of Object.values(hand)) for (const c of list) {
  if (!c.dir || (only.length && !only.includes(c.dir))) continue;
  const f = old ? path.join(ROOT, '_data', 'art-backups', 'gazetteer', `${c.dir}-final-before-variety.png`) : path.join(ROOT, '_data', 'atlas-bake', `${c.dir}-final.png`);
  if (!fs.existsSync(f) || !fs.existsSync(path.join(ROOT, '_data', 'world-packs', c.dir + '.json'))) { console.log(c.dir.padEnd(42), 'no picture or pack'); continue; }
  const r = spawnSync('node', ['_tools/atlas-check.mjs', f, c.dir, String(c.south), String(c.west), String(c.north), String(c.east), path.join(dbg, c.dir + (old ? '-old' : '') + '.png')], { cwd: ROOT, encoding: 'utf8' });
  console.log(c.dir.padEnd(42), (r.stdout || '').trim() || 'ERR ' + (r.stderr || '').split('\n').find((l) => /Error/.test(l)));
}
