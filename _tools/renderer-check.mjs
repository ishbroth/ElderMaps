// Runs the free steps of a player's render (shapes, guide, walkers' files) on a small piece of a city, and says what broke where anyone can read it
// (GitHub shows ::error:: and ::notice:: lines as annotations of the run). Nothing is painted, charged or uploaded.
//   node _tools/renderer-check.mjs
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
const ROOT = path.resolve(import.meta.dirname, '..'), BK = path.join(ROOT, '_data', 'atlas-bake'), dir = 'renderer-check';
const [S, W, N, E] = ['39.977', '-83.012', '39.995', '-82.989'];
fs.mkdirSync(BK, { recursive: true });
const say = (kind, title, text) => console.log(`::${kind} title=${title}::${String(text).replace(/%/g, '%25').replace(/\r/g, '').replace(/\n/g, '%0A').slice(-900)}`);
const step = (name, args) => {
  const t = Date.now(), r = spawnSync('node', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28, timeout: 12 * 60000 });
  const out = ((r.stdout ?? '') + (r.stderr ?? '') + (r.error ? String(r.error) : '')).trim(), ok = r.status === 0;
  say(ok ? 'notice' : 'error', name, `${ok ? 'ok' : 'FAILED (status ' + r.status + ', ' + r.signal + ')'} after ${Math.round((Date.now() - t) / 1000)} s\n${out.slice(-700)}`);
  if (!ok) process.exit(1);
};
step('shapes', ['_tools/build-world-pack.mjs', dir, S, W, N, E]);
step('guide', ['_tools/atlas-paint.mjs', path.join(BK, `${dir}-guide.png`), dir, S, W, N, E, '18']);
step('walker paths', ['_tools/build-folk-paths.mjs', dir]);
step('hiding picture', ['_tools/build-folk-hide.mjs', dir]);
