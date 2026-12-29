// The walkers' two files for a drawn neighbourhood, built and put beside its picture in the bucket: folk.json (the streets they walk) and hide.png (where buildings hide them).
// Both are made with the neighbourhood's own bounds from the bucket's list, the same bounds the game lays them over.
//   node _tools/folk-publish.mjs <dir> [dir ...]      node _tools/folk-publish.mjs --all   (every drawn neighbourhood)
// Needs VITE_SUPABASE_URL (or the project's address below) and SUPABASE_SERVICE_KEY, from the environment or .env.local.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { crowdOf } from './crowd.mjs';
const ROOT = path.resolve(import.meta.dirname, '..'), OUT = path.join(ROOT, '_data', 'folk');
const file = path.join(ROOT, '.env.local'), env = fs.existsSync(file) ? Object.fromEntries(fs.readFileSync(file, 'utf8').split(/\r?\n/).filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()])) : {};
const URL_ = process.env.VITE_SUPABASE_URL || env.VITE_SUPABASE_URL || 'https://spzkqfjdbzdbjemolhlx.supabase.co', KEY = process.env.SUPABASE_SERVICE_KEY || env.SUPABASE_SERVICE_KEY;
if (!KEY) { console.log('no SUPABASE_SERVICE_KEY'); process.exit(1); }
const auth = { apikey: KEY, ...(KEY.startsWith('sb_') ? {} : { Authorization: `Bearer ${KEY}` }) };
const list = async (prefix) => (await fetch(`${URL_}/storage/v1/object/list/gazetteer`, { method: 'POST', headers: { ...auth, 'Content-Type': 'application/json' }, body: JSON.stringify({ prefix, limit: 1000 }) })).json();
/** An upload, tried again when the server is busy or the line drops (one lost tile used to fail a whole picture). */
const send = async (url, init) => { for (let i = 1; ; i++) { try { const r = await fetch(url, init); if (r.ok || i >= 4 || (r.status < 500 && r.status !== 429)) return r; } catch (e) { if (i >= 4) throw e; } await new Promise((s) => setTimeout(s, 3000 * i)); } };
const put = async (name, body, type) => { const r = await send(`${URL_}/storage/v1/object/gazetteer/${name}`, { method: 'POST', headers: { ...auth, 'Content-Type': type, 'x-upsert': 'true' }, body }); if (!r.ok) throw new Error(`upload ${name}: ${r.status}`); };
const U = 1e5, slug = (t) => t.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'hood';
const unpack = (j) => (j?.v !== 2 ? j?.hoods ?? [] : j.h.map((r) => { const s = (j.o[0] + r[1]) / U, w = (j.o[1] + r[2]) / U; return { id: r[7] || slug(r[0]), south: +s.toFixed(5), west: +w.toFixed(5), north: +(s + r[3] / U).toFixed(5), east: +(w + r[4] / U).toFixed(5), dir: r[6] }; }));
// (the city is named by the start of the folder's name, the longest first: listing them all stops at 1,000 of some 3,700)
const metrosOf = (dir) => dir.split('-').map((_, i, p) => p.slice(0, p.length - i).join('-')).filter((x) => x.length > 2);
const hoodOf = async (dir) => {
  for (const m of metrosOf(dir)) {
    const r = await fetch(`${URL_}/storage/v1/object/public/gazetteer/hoods/${m}.json?t=${Date.now()}`); if (!r.ok) continue;
    const all = unpack(await r.json()), h = all.find((x) => x.dir === dir) ?? all.find((x) => `${m}-${x.id}` === dir); if (h) return h;
  }
  return null;
};
// (a picture that is in no list, such as an early one, carries its own bounds)
const ownBounds = async (dir) => { const r = await fetch(`${URL_}/storage/v1/object/public/gazetteer/${dir}/meta.json?t=${Date.now()}`); return r.ok ? (await r.json()).bounds ?? null : null; };
const run = (args) => { const r = spawnSync(process.execPath, args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 26 }); return r.status === 0; };
let dirs = process.argv.slice(2);
if (dirs[0] === '--all') dirs = (await list('')).filter((x) => !x.id && !['hoods', 'status', 'borders'].includes(x.name) && !x.name.startsWith('example-')).map((x) => x.name);
let failed = 0;
fs.mkdirSync(OUT, { recursive: true });
// routes traced by hand along a painting's own paths (the painting does not follow the real streets): not rebuilt from the map (see trace-new-orleans.mjs)
const TRACED = ['us-la-new-orleans-french-quarter'];
for (const dir of dirs) {
  try {
    if (TRACED.includes(dir)) {   // (its routes stay as traced: only the size of its crowd is set)
      const h = await hoodOf(dir), r = await fetch(`${URL_}/storage/v1/object/public/gazetteer/${dir}/folk.json?t=${Date.now()}`), pack = path.join(ROOT, '_data', 'world-packs', dir + '.json');
      if (!h || !r.ok) throw new Error('no routes');
      if (!fs.existsSync(pack) && !run(['_tools/build-world-pack.mjs', dir, String(h.south - 0.0025), String(h.west - 0.0025), String(h.north + 0.0025), String(h.east + 0.0025)])) throw new Error('no shapes');
      const j = await r.json(); j.crowd = (await crowdOf(dir, [h.south, h.west, h.north, h.east])).crowd;
      await put(`${dir}/folk.json`, JSON.stringify(j), 'application/json'); console.log(dir, 'crowd', j.crowd, '(routes traced by hand kept)'); continue;
    }
    if (!process.env.META_FILE && !(await list(dir)).some((f) => f.name === 'meta.json')) { console.log(dir, 'skipped: no picture'); continue; }
    const h = (await hoodOf(dir)) ?? (await ownBounds(dir)); if (!h) throw new Error('not in the neighbourhood lists and has no bounds of its own');
    const pack = path.join(ROOT, '_data', 'world-packs', dir + '.json');
    if (!fs.existsSync(pack) && !run(['_tools/build-world-pack.mjs', dir, String(h.south - 0.0025), String(h.west - 0.0025), String(h.north + 0.0025), String(h.east + 0.0025)])) throw new Error('no shapes');
    const json = path.join(OUT, dir + '.json');
    // where the painted roads lie (a painting may sit a few metres off its map): the walkers and their hiding places go by it
    fs.rmSync(path.join(OUT, dir + '-shift.json'), { force: true });
    run(['_tools/align-routes.mjs', dir]);
    if (!run(['_tools/build-folk-paths.mjs', dir]) || !fs.existsSync(json)) throw new Error('paths failed');
    const j = JSON.parse(fs.readFileSync(json, 'utf8')); j.bounds = [h.south, h.west, h.north, h.east]; j.crowd = (await crowdOf(dir, j.bounds)).crowd; fs.writeFileSync(json, JSON.stringify(j));
    if (!run(['_tools/build-folk-hide.mjs', dir])) throw new Error('hiding picture failed');
    await put(`${dir}/folk.json`, fs.readFileSync(json), 'application/json');
    await put(`${dir}/hide.png`, fs.readFileSync(path.join(OUT, dir + '-hide.png')), 'image/png');
    console.log(dir, 'published, crowd', j.crowd);
  } catch (e) { failed++; console.log(dir, 'FAILED', String(e.message ?? e).slice(0, 120)); }
}
process.exit(failed ? 1 : 0);
