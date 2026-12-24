// Runs a player's render on GitHub's machine exactly as the worker does it, except that the paid painting is stood in for by the guide, and says what broke where anyone can read it
// (GitHub shows ::error:: and ::notice:: lines as annotations of the run). Nothing is charged or uploaded.
//   node _tools/renderer-check.mjs
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
const ROOT = path.resolve(import.meta.dirname, '..'), BK = path.join(ROOT, '_data', 'atlas-bake'), METRO = 'us-ca-san-diego', HOOD = 'downtown', dir = `${METRO}-${HOOD}`;
if (!fs.existsSync(path.join(ROOT, '.env.local'))) fs.writeFileSync(path.join(ROOT, '.env.local'), 'GEMINI_API_KEY=check\n');
const say = (kind, title, text) => console.log(`::${kind} title=${title}::${String(text).replace(/%/g, '%25').replace(/\r/g, '').replace(/\n/g, '%0A').slice(-900)}`);
let failed = false;
const step = (name, args, good = () => true) => {
  const t = Date.now(), env = { ...process.env, SUPABASE_SERVICE_KEY: 'check-only', NODE_OPTIONS: `--import ${pathToFileURL(path.join(ROOT, '_tools', 'renderer-check-stub.mjs')).href}` };
  const r = spawnSync('node', args, { cwd: ROOT, env, encoding: 'utf8', maxBuffer: 1 << 28, timeout: 25 * 60000 });
  const out = ((r.stdout ?? '') + (r.stderr ?? '') + (r.error ? String(r.error) : '')).trim(), ok = r.status === 0 && good(out);
  say(ok ? 'notice' : 'error', name, `${ok ? 'ok' : 'FAILED (status ' + r.status + ')'} after ${Math.round((Date.now() - t) / 1000)} s\n${out.slice(-700)}`);
  if (!ok) failed = true;
  return ok;
};
// (the checks on the finished picture may rightly fail a stand-in painting; what must not happen is a step that cannot run)
const painted = step('render', ['_tools/render-worker.mjs', '--try', METRO, HOOD], (o) => /result \{/.test(o) && !/no shapes|no guide|sea cut|painting failed|final cut failed/.test(o));
if (painted && fs.existsSync(path.join(BK, `${dir}-final.png`))) {
  const meta = JSON.parse(fs.readFileSync(path.join(ROOT, '_data', 'world-packs', dir + '.json'), 'utf8'));
  const [S, W] = [meta.o[0] / 1e5 + 0.0025, meta.o[1] / 1e5 + 0.0025], N = S + 0.018, E = W + 0.021;
  step('tiles', ['_tools/atlas-tiles.mjs', path.join(BK, `${dir}-final.png`), String(S), String(W), String(N), String(E), '18', path.join(BK, 'tiles-' + dir), '15']);
  if (step('walker paths', ['_tools/build-folk-paths.mjs', dir])) {
    const f = path.join(ROOT, '_data', 'folk', dir + '.json'), j = JSON.parse(fs.readFileSync(f, 'utf8')); j.bounds = [S, W, N, E]; fs.writeFileSync(f, JSON.stringify(j));
    step('hiding picture', ['_tools/build-folk-hide.mjs', dir]);
  }
}
process.exit(failed ? 1 : 0);
