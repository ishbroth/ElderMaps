// The Gazetteer renderer for players: draws a neighbourhood somebody has bought that has no picture yet.
//   node _tools/render-worker.mjs [--once]          (loops forever, polling every 20 s; --once = take at most one job)
// Needs in the environment: SUPABASE_URL (default: the ElderMaps project), SUPABASE_SERVICE_KEY, and the keys the painting steps already use (GEMINI_API_KEY ...).
// For each job taken from render_jobs (claim_render_job, one at a time):
//   up to 3 tries: write status/<dir>.json {attempt:N} (the app's bar says "Re-scribing..." from 2) -> shapes -> guide -> sea cut (SEA_MODE=auto) -> piers/ships -> painting -> cut -> checks (bake-qa)
//   a try that passes the structural checks is graded to the style's colour reference (when one exists), tiled and uploaded, and the job is 'done'
//   three tries that all fail: the best picture is NOT shown; the job is 'needs_look' and the buyer is refunded (refund_gazetteer)
// The same steps as _tools/render-downtowns-2km.mjs (which is the by-hand version for the approved downtowns).
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
const ROOT = path.resolve(import.meta.dirname, '..'), BK = path.join(ROOT, '_data', 'atlas-bake');
{ const ef = path.join(ROOT, '.env.local'); if (fs.existsSync(ef)) for (const l of fs.readFileSync(ef, 'utf8').split('\n')) { const i = l.indexOf('='); if (i > 0 && !l.startsWith('#')) { const k = l.slice(0, i).trim(); if (!(k in process.env)) process.env[k] = l.slice(i + 1).trim().replace(/\r$/, ''); } } }
const URL_ = (process.env.SUPABASE_URL || 'https://spzkqfjdbzdbjemolhlx.supabase.co').replace(/\/$/, ''), KEY = process.env.SUPABASE_SERVICE_KEY;
if (!KEY) { console.error('SUPABASE_SERVICE_KEY is not set'); process.exit(1); }
const KM = 111.32, TRIES = 3;
fs.mkdirSync(BK, { recursive: true });
const AUTH = KEY && KEY.startsWith('sb_') ? {} : { Authorization: `Bearer ${KEY}` };   // (a new secret key goes in apikey only; the old service key in both)
const H = { apikey: KEY, ...AUTH, 'Content-Type': 'application/json' };
const rpc = async (fn, body) => { const r = await fetch(`${URL_}/rest/v1/rpc/${fn}`, { method: 'POST', headers: H, body: JSON.stringify(body ?? {}) }); if (!r.ok) throw new Error(`${fn}: ${r.status} ${await r.text()}`); const t = await r.text(); return t ? JSON.parse(t) : null; };
const patch = (id, body) => fetch(`${URL_}/rest/v1/render_jobs?id=eq.${id}`, { method: 'PATCH', headers: H, body: JSON.stringify({ ...body, updated_at: new Date().toISOString() }) });
const put = async (key, buf, type) => { const r = await fetch(`${URL_}/storage/v1/object/gazetteer/${key}`, { method: 'POST', headers: { apikey: KEY, ...AUTH, 'Content-Type': type, 'x-upsert': 'true', 'cache-control': 'max-age=3600' }, body: buf }); if (!r.ok) throw new Error(`upload ${key}: ${r.status} ${await r.text()}`); };
const run = (args, env = {}) => { const r = spawnSync('node', args, { cwd: ROOT, env: { ...process.env, ...env }, encoding: 'utf8', maxBuffer: 1 << 28 }); return { ok: r.status === 0, out: ((r.stdout ?? '') + (r.stderr ?? '')).trim() }; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function hoodOf(metro, hoodId) {
  const local = path.join(ROOT, '_data', 'hoods2', metro + '.json');
  if (fs.existsSync(local)) { const h = JSON.parse(fs.readFileSync(local, 'utf8')).hoods.find((x) => x.id === hoodId); if (h) return h; }
  const r = await fetch(`${URL_}/storage/v1/object/public/gazetteer/hoods/${metro}.json`); if (!r.ok) return null;
  return unpackHoods(await r.json()).find((x) => x.id === hoodId) ?? null;
}
/** The bucket keeps a city's neighbourhoods packed (src/lib/hoodsPack.ts: { v: 2, st, o, h }); the older plain list { hoods: [...] } is read too. */
const slugOf = (t) => t.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'hood';
function unpackHoods(j) {
  if (j?.v !== 2) return j?.hoods ?? [];
  const U = 1e5;
  return j.h.map((r) => {
    const s0 = (j.o[0] + r[1]) / U, w0 = (j.o[1] + r[2]) / U;
    const c = { id: r[7] || slugOf(r[0]), name: r[0], south: +s0.toFixed(5), west: +w0.toFixed(5), north: +(s0 + r[3] / U).toFixed(5), east: +(w0 + r[4] / U).toFixed(5), style: j.st[r[5]] };
    if (r[6]) c.dir = r[6];
    return c;
  });
}
// the water seeds for a shore cell come from the coastline itself (SEA_MODE=auto: the side of the coastline decides when the flood from seeds fails), so a middle point is enough
const seedsFor = (S, W, N, E) => `${((S + N) / 2).toFixed(5)},${((W + E) / 2).toFixed(5)}`;

/** One try at one cell. Returns { ok, fails, note }. */
function tryCell(dir, h, attempt, notes) {
  const [S, W, N, E] = [h.south, h.west, h.north, h.east], style = h.style ?? 'imperial', P = (n) => path.join(BK, `${dir}-${n}`);
  for (const f of ['ai.png', 'final.png', 'guide.png', 'guide-shore.png', 'pier-guide.png', 'guide.png.coast.json', 'guide.png.piers.json', 'ai.png.coast.json']) fs.rmSync(P(f), { force: true });
  const sEnv = { SEA_MODE: 'auto', MAX_SEA: '0.8' };
  let pk = false;
  for (let t = 0; t < 3 && !pk; t++) {
    const r = run(['_tools/build-world-pack.mjs', dir, String(S - 0.0025), String(W - 0.0025), String(N + 0.0025), String(E + 0.0025)]);
    const f = path.join(ROOT, '_data', 'world-packs', dir + '.json');
    if (r.ok && fs.existsSync(f)) { const j = JSON.parse(fs.readFileSync(f, 'utf8')); if (j.bldg.length + j.roads.length >= 40) pk = true; else fs.rmSync(f, { force: true }); }
  }
  if (!pk) return { ok: false, fails: 99, note: 'no shapes' };
  if (!run(['_tools/atlas-paint.mjs', P('guide.png'), dir, String(S), String(W), String(N), String(E), '18']).ok) return { ok: false, fails: 99, note: 'no guide' };
  const seeds = seedsFor(S, W, N, E);
  // a cell with no coastline in it keeps the plain guide (atlas-shore finds no coast and the cut is skipped)
  const hasCoast = (() => { try { return JSON.parse(fs.readFileSync(P('guide.png.coast.json'), 'utf8')).elements?.some((e) => e.tags?.natural === 'coastline' || e.tags?.natural === 'water' || e.tags?.waterway); } catch { return false; } })();
  let aiGuide = P('guide.png'), shore = false;
  if (hasCoast) {
    const r = run(['_tools/atlas-shore.mjs', P('guide.png'), String(S), String(W), String(N), String(E), '18', seeds, '0', P('guide-shore.png')], sEnv);
    if (r.ok) { shore = true; aiGuide = P('guide-shore.png'); if (run(['_tools/atlas-piers.mjs', 'ring', P('guide.png'), String(S), String(W), String(N), String(E)]).ok) { const pa = run(['_tools/atlas-pier-art.mjs', 'prep', dir, String(S), String(W), String(N), String(E)], { SEEDS: seeds, ...sEnv }); if (pa.ok && fs.existsSync(P('pier-guide.png'))) aiGuide = P('pier-guide.png'); } }
    else return { ok: false, fails: 99, note: 'sea cut: ' + r.out.split('\n').slice(-1)[0] };   // (nothing painted: the sea is wrong)
  }
  const ai = run(['_tools/atlas-ai-whole.mjs', aiGuide, P('ai.png'), style, '4K'], { BG: '#86bfcb', NOTE: notes[dir] ?? '', ...(shore ? {} : { NOSHIPS: '1' }) });
  if (!ai.ok || !fs.existsSync(P('ai.png'))) return { ok: false, fails: 99, note: 'painting failed' };
  if (shore) {
    if (fs.existsSync(P('guide.png.coast.json'))) fs.copyFileSync(P('guide.png.coast.json'), P('ai.png.coast.json'));
    if (!run(['_tools/atlas-shore.mjs', P('ai.png'), String(S), String(W), String(N), String(E), '18', seeds, '0', P('final.png')], { ...sEnv, SEA_COLOUR: '1' }).ok) return { ok: false, fails: 99, note: 'final cut failed' };
    run(['_tools/atlas-piers.mjs', 'unwater', P('final.png'), P('guide.png'), String(S), String(W), String(N), String(E)]);
  } else fs.copyFileSync(P('ai.png'), P('final.png'));
  { const sh = run(['_tools/ship-shrink.mjs', P('final.png'), P('guide.png'), String(S), String(W), String(N), String(E), P('final-shrunk.png')]); if (sh.ok && fs.existsSync(P('final-shrunk.png'))) { fs.copyFileSync(P('final-shrunk.png'), P('final.png')); fs.rmSync(P('final-shrunk.png'), { force: true }); } }
  const refDirs = [path.join(ROOT, '_tools', 'style-refs'), path.join(ROOT, '_data', 'style-refs')], ref = refDirs.map((d) => path.join(d, `${style}.json`)).find((f) => fs.existsSync(f)) ?? path.join(refDirs[0], `${style}.json`), refArg = fs.existsSync(ref) ? ref : (refDirs.map((d) => path.join(d, '_sd-v7.json')).find((f) => fs.existsSync(f)) ?? path.join(refDirs[0], '_sd-v7.json'));
  const qa = run(['_tools/bake-qa.mjs', 'qa', dir, P('final.png'), refArg, String(S), String(W), String(N), String(E)]);
  const strict = fs.existsSync(ref);   // (tone and greenery count only against a style's own approved reference)
  const fails = qa.out.split('\n').filter((l) => l.startsWith('FAIL') && (strict || !/tone|greenery/.test(l)));
  fs.writeFileSync(P(`qa-w${attempt}.txt`), qa.out);
  if (fails.length) return { ok: false, fails: fails.length, note: fails.map((l) => l.slice(5, 30).trim()).join(', ') };
  // colour match to the style's reference, when it has one
  if (strict) { const g = run(['_tools/bake-qa.mjs', 'grade', P('final.png'), ref, P('final.png')]); if (!g.ok) console.log('  grade skipped:', g.out.slice(-100)); }
  return { ok: true, fails: 0, note: 'ok' };
}

async function publish(dir, h, job) {
  const [S, W, N, E] = [h.south, h.west, h.north, h.east], tiles = path.join(BK, 'tiles-' + dir), style = h.style ?? 'imperial';
  fs.rmSync(tiles, { recursive: true, force: true });
  const t = run(['_tools/atlas-tiles.mjs', path.join(BK, `${dir}-final.png`), String(S), String(W), String(N), String(E), '18', tiles, '15']);
  if (!t.ok) throw new Error('tiles failed ' + t.out.slice(-120));
  const mf = path.join(tiles, 'meta.json'), meta = JSON.parse(fs.readFileSync(mf, 'utf8')); meta.name = h.name; meta.look = style; meta.plottedBy = 'the ElderMaps Cartographers'; fs.writeFileSync(mf, JSON.stringify(meta));
  const files = []; (function walk(d, rel) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { if (e.isDirectory()) walk(path.join(d, e.name), rel + e.name + '/'); else files.push(rel + e.name); } })(tiles, '');
  files.sort((a, b) => (a === 'meta.json') - (b === 'meta.json'));   // (meta.json last: the picture appears only once every tile is there)
  for (const f of files) await put(`${dir}/${f}`, fs.readFileSync(path.join(tiles, f)), f.endsWith('.json') ? 'application/json' : 'image/webp');
}

async function work(job) {
  const dir = `${job.metro}-${job.hood_id}`, notes = fs.existsSync(path.join(ROOT, '_tools', 'gazetteer-notes.json')) ? JSON.parse(fs.readFileSync(path.join(ROOT, '_tools', 'gazetteer-notes.json'), 'utf8')) : {};
  const h = await hoodOf(job.metro, job.hood_id);
  if (!h) { await patch(job.id, { status: 'needs_look', last_note: 'neighbourhood not found' }); await rpc('refund_gazetteer', { p_user: job.requested_by, p_unlock_key: job.unlock_key }); await patch(job.id, { status: 'refunded' }); return; }
  let last = '';
  for (let a = 1; a <= TRIES; a++) {
    await patch(job.id, { attempt: a });
    await put(`status/${dir}.json`, JSON.stringify({ attempt: a }), 'application/json');
    console.log(`${dir}: try ${a}`);
    const r = tryCell(dir, h, a, notes); last = r.note;
    if (r.ok) {
      try { await publish(dir, h, job); await patch(job.id, { status: 'done', last_note: `ok on try ${a}` }); console.log(`${dir}: done`); return; }
      catch (e) { last = String(e.message ?? e); console.log(`${dir}: publish failed ${last}`); }
    } else console.log(`${dir}: try ${a} failed: ${r.note}`);
  }
  // every try failed its checks: hold it, give the buyer their credits back
  await patch(job.id, { status: 'needs_look', last_note: last.slice(0, 300) });
  if (job.requested_by) { const res = await rpc('refund_gazetteer', { p_user: job.requested_by, p_unlock_key: job.unlock_key }); if (res === 'refunded') await patch(job.id, { status: 'refunded' }); }
  console.log(`${dir}: held and refunded (${last})`);
}

const once = process.argv.includes('--once');
for (;;) {
  let job = null;
  try { job = await rpc('claim_render_job'); } catch (e) { console.error(String(e.message ?? e)); }
  if (job?.id) { try { await work(job); } catch (e) { console.error('job failed', String(e.message ?? e)); await patch(job.id, { status: 'needs_look', last_note: String(e.message ?? e).slice(0, 300) }).catch(() => undefined); } if (once) break; continue; }
  if (once) break;
  await sleep(20000);
}
