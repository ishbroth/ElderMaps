// The Viviograph renderer for players: draws a neighbourhood somebody has bought that has no picture yet.
//   node _tools/render-worker.mjs [--once]          (loops forever, polling every 20 s; --once = take at most one job)
// Needs in the environment: SUPABASE_URL (default: the ElderMaps project), SUPABASE_SERVICE_KEY, and the keys the painting steps already use (GEMINI_API_KEY ...).
// For each job taken from render_jobs (claim_render_job, one at a time):
//   up to 3 tries: write status/<dir>.json {attempt:N} (the app's bar says "Re-scribing..." from 2) -> shapes -> guide -> sea cut (SEA_MODE=auto) -> piers/ships -> painting -> cut -> checks (bake-qa)
//   a try that passes the structural checks is graded to the style's colour reference (when one exists), tiled and uploaded, and the job is 'done'
//   three tries that all fail: the best picture is NOT shown; the job is 'needs_look' and the buyer is refunded (refund_gazetteer)
// The same steps as _tools/render-downtowns-2km.mjs (which is the by-hand version for the approved downtowns).
import { BUILT, GROUND } from './atlas-ground.mjs';
import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
const ROOT = path.resolve(import.meta.dirname, '..'), BK = path.join(ROOT, '_data', 'atlas-bake');
{ const ef = path.join(ROOT, '.env.local'); if (fs.existsSync(ef)) for (const l of fs.readFileSync(ef, 'utf8').split('\n')) { const i = l.indexOf('='); if (i > 0 && !l.startsWith('#')) { const k = l.slice(0, i).trim(); if (!(k in process.env)) process.env[k] = l.slice(i + 1).trim().replace(/\r$/, ''); } } }
const URL_ = (process.env.SUPABASE_URL || 'https://spzkqfjdbzdbjemolhlx.supabase.co').replace(/\/$/, ''), KEY = process.env.SUPABASE_SERVICE_KEY;
if (!KEY) { console.error('SUPABASE_SERVICE_KEY is not set'); process.exit(1); }
// EVERY REQUEST IS ASKED AGAIN when the line drops: a painting step keeps this program busy for minutes, the old connection dies meanwhile, and the next request failed on it. That once counted as a
// failed publish, and the order was painted again at full price.
const rawFetch = globalThis.fetch;
globalThis.fetch = async (url, init) => { for (let i = 1; ; i++) { try { return await rawFetch(url, init); } catch (e) { if (i >= 4) throw e; await new Promise((s) => setTimeout(s, 1500 * i)); } } };
const KM = 111.32, TRIES = 3;
// (peoples who build flat: the guide draws no ridged roofs for them, or the painter keeps the ridges)
const FLAT_ROOFED = ['hlaalu', 'redguard', 'dwarven'];
fs.mkdirSync(BK, { recursive: true });
const AUTH = KEY && KEY.startsWith('sb_') ? {} : { Authorization: `Bearer ${KEY}` };   // (a new secret key goes in apikey only; the old service key in both)
const H = { apikey: KEY, ...AUTH, 'Content-Type': 'application/json' };
const rpc = async (fn, body) => { const r = await fetch(`${URL_}/rest/v1/rpc/${fn}`, { method: 'POST', headers: H, body: JSON.stringify(body ?? {}) }); if (!r.ok) throw new Error(`${fn}: ${r.status} ${await r.text()}`); const t = await r.text(); return t ? JSON.parse(t) : null; };
const patch = (id, body) => fetch(`${URL_}/rest/v1/render_jobs?id=eq.${id}`, { method: 'PATCH', headers: H, body: JSON.stringify({ ...body, updated_at: new Date().toISOString() }) });
// a purchase given back: the order is marked, and the buyer is told by email (refund-notice). Called only when refund_gazetteer really returned the septims, so never twice.
// (why: 'mead' when the pictures were made and refused; 'wells' when nothing could be painted at all, a paid service having stopped)
const gaveBack = async (job, name, why = 'wells') => {
  await patch(job.id, { status: 'refunded' });
  const r = await fetch(`${URL_}/functions/v1/refund-notice`, { method: 'POST', headers: H, body: JSON.stringify({ user: job.requested_by, name, why }) }).then((x) => x.json()).catch(() => null);
  console.log(`refund letter ${r?.sent ? 'sent' : 'not sent'}`);
};
/** An upload, tried again when the server is busy or the line drops (one lost tile used to fail a whole picture). */
const send = async (url, init) => { for (let i = 1; ; i++) { try { const r = await fetch(url, init); if (r.ok || i >= 4 || (r.status < 500 && r.status !== 429)) return r; } catch (e) { if (i >= 4) throw e; } await new Promise((s) => setTimeout(s, 3000 * i)); } };
const put = async (key, buf, type) => { const r = await send(`${URL_}/storage/v1/object/gazetteer/${key}`, { method: 'POST', headers: { apikey: KEY, ...AUTH, 'Content-Type': type, 'x-upsert': 'true', 'cache-control': 'max-age=3600' }, body: buf }); if (!r.ok) throw new Error(`upload ${key}: ${r.status} ${await r.text()}`); };
const run = (args, env = {}) => { const r = spawnSync('node', args, { cwd: ROOT, env: { ...process.env, ...env }, encoding: 'utf8', maxBuffer: 1 << 28 }); return { ok: r.status === 0, status: r.status, out: ((r.stdout ?? '') + (r.stderr ?? '')).trim() }; };
process.env.MASSES ??= '1';   // (the small houses of a block are painted as one detailed building; inherited by the guide and painting tools)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** A city's downtown square: the one called so, except where another district is the true downtown. */
const CORE = { 'us-ny-new-york-city': 'financial-district' };
const coreOf = (metro) => CORE[metro] ?? 'downtown';
async function hoodOf(metro, hoodId) {
  // (the live list first: it holds the districts as they stand now; a local copy only for a neighbourhood it does not have yet)
  const r = await fetch(`${URL_}/storage/v1/object/public/gazetteer/hoods/${metro}.json?t=${Date.now()}`);
  const live = r.ok ? unpackHoods(await r.json()).find((x) => x.id === hoodId) : null;
  if (live) return live;
  const local = path.join(ROOT, '_data', 'hoods2', metro + '.json');
  return fs.existsSync(local) ? JSON.parse(fs.readFileSync(local, 'utf8')).hoods.find((x) => x.id === hoodId) ?? null : null;
}
/** Every neighbourhood of a city (from the bucket's list). */
async function hoodsOfMetro(metro) {
  try { const r = await fetch(`${URL_}/storage/v1/object/public/gazetteer/hoods/${metro}.json`); if (!r.ok) return []; return unpackHoods(await r.json()); } catch { return []; }
}
/** THE SKYLINES of this people, shown to the painter for the design of its buildings: up to three, the city's own first when it has one in this style, then the strongest of the style, then the
 *  nearest. Returns the files joined by "|", or null (painted from words alone). Oblivion is shown the Ayleid views of Brisbane and Sydney (the owner prefers their look for it). */
const BEST_SKYLINES = {
  imperial: ['us-ny-buffalo', 'us-tx-austin', 'us-oh-columbus'], argonian: ['us-fl-miami', 'cu-02-havana', 'us-fl-jacksonville'], breton: ['ca-10-montre-al', 'us-ma-boston', 'us-ri-providence'],
  nordic: ['us-mn-minneapolis', 'ca-03-winnipeg', 'us-wi-milwaukee'], hlaalu: ['us-ca-san-diego', 'us-az-phoenix'], oblivion: ['au-04-brisbane', 'au-02-sydney'],
};
async function skylineFor(metro, h, dir, style) {
  try {
    const kit = style === 'oblivion' ? 'ayleid' : style, best = BEST_SKYLINES[style] ?? [];
    const r = await fetch(`${URL_}/rest/v1/renders?select=metro_id,place_name,storage_path,lat,lng&status=eq.ready&kind=in.(crest,town)&kit=eq.${kit}`, { headers: H });
    if (!r.ok) return null;
    const lat = (h.south + h.north) / 2, lng = (h.west + h.east) / 2;
    const rank = (x) => (x.metro_id === metro ? -100000 : best.includes(x.metro_id) ? -1000 + best.indexOf(x.metro_id) : Math.hypot((x.lat ?? 99) - lat, ((x.lng ?? 999) - lng) * Math.cos((lat * Math.PI) / 180)));
    const seen = new Set(), pick = (await r.json()).filter((x) => x.storage_path).sort((a, b) => rank(a) - rank(b)).filter((x) => !seen.has(x.metro_id) && seen.add(x.metro_id)).slice(0, 3);
    if (!pick.length) { console.log('  no skyline in this style yet:', style); return null; }
    const files = [];
    for (const [i, x] of pick.entries()) {
      const p = await fetch(`${URL_}/storage/v1/object/renders/${x.storage_path}`, { headers: H });
      if (!p.ok) continue;
      const file = path.join(BK, `${dir}-skyline${i ? '-' + (i + 1) : ''}.png`);
      fs.writeFileSync(file, Buffer.from(await p.arrayBuffer()));
      files.push(file);
    }
    console.log('  skylines shown:', pick.map((x) => x.place_name).join(', '));
    return files.length ? files.join('|') : null;
  } catch { return null; }
}
/** A reference picture of a painted neighbourhood, put together again from its tiles in the bucket (the level-16 tiles, laid in their grid; the see-through sea stays see-through). Cached in _data/atlas-bake/ref-<dir>.png. */
async function refPicture(dir) {
  const out = path.join(BK, `ref-${dir}.png`);
  if (fs.existsSync(out)) return out;
  try {
    const mr = await fetch(`${URL_}/storage/v1/object/public/gazetteer/${dir}/meta.json`); if (!mr.ok) return null;
    const meta = await mr.json(), z = meta.tiles?.['16'] ? '16' : meta.tiles?.['15'] ? '15' : null; if (!z) return null;
    const [x0, y0, x1, y1] = meta.tiles[z], comps = [];
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) {
      const tr = await fetch(`${URL_}/storage/v1/object/public/gazetteer/${dir}/${z}/${x}/${y}.webp`); if (!tr.ok) continue;
      comps.push({ input: Buffer.from(await tr.arrayBuffer()), left: (x - x0) * 256, top: (y - y0) * 256 });
    }
    if (!comps.length) return null;
    const sharp = (await import('sharp')).default;
    await sharp({ create: { width: (x1 - x0 + 1) * 256, height: (y1 - y0 + 1) * 256, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite(comps).png().toFile(out);
    return out;
  } catch (e) { console.log('  reference picture failed', dir, String(e.message ?? e).slice(0, 80)); return null; }
}
/** The best finished downtown of each style, as the guide to its tone and motif for a neighbourhood of that style (Redoran has Amarillo; Dwarven has none yet). */
const EXEMPLAR = { imperial: 'us-dc-washington-downtown', argonian: 'us-fl-miami-downtown', breton: 'us-ma-boston-downtown', nordic: 'us-mn-minneapolis-downtown', redguard: 'us-tx-san-antonio-downtown', khajiit: 'pr-127-san-juan-downtown', hlaalu: 'us-ca-san-diego-downtown', telvanni: 'us-wa-seattle-downtown', velothi: 'us-ca-los-angeles-downtown', bosmer: 'us-or-portland-downtown', altmer: 'us-hi-honolulu-downtown', oblivion: 'us-ak-anchorage-downtown', orcish: 'us-ga-atlanta-downtown', redoran: 'us-tx-amarillo-downtown' };
/** What a new neighbourhood is shown of what is already painted: the finished neighbours of its own city (up to three, the nearest, as the pictures to continue from: the ones that touch it by their side) and
 *  the best downtown of its style in another city (tone and motif). Returns { NEIGHBOURS, EXTRA_REF } for the painter (either may be missing). */
async function referencesFor(job, h, dir, style) {
  const sky = await skylineFor(job.metro, h, dir, style);
  const core = coreOf(job.metro), roads = h.id === core ? null : await roadSamples(job.metro);
  const env = { ...(sky ? { SKYLINE: sky } : {}), ...(roads ? { ROAD_SAMPLES: roads } : {}) }, centre = (x) => ({ lat: (x.south + x.north) / 2, lng: (x.west + x.east) / 2 });
  try {
    const all = await hoodsOfMetro(job.metro), me = centre(h), cs = Math.cos((me.lat * Math.PI) / 180);
    const painted = all.filter((x) => x.dir && x.dir !== dir).map((x) => { const c = centre(x); return { x, c, d: Math.hypot((c.lat - me.lat) * 111.32, (c.lng - me.lng) * 111.32 * cs) }; }).sort((a, b) => a.d - b.d);
    const size = Math.max((h.north - h.south) * 111.32, (h.east - h.west) * 111.32 * cs);
    // WHICH NEIGHBOURS ARE PAINTED is asked of the bucket: a picture bought in the game is not written into the city's list, so going by the list alone missed every one of them
    await Promise.all(all.filter((x) => !x.dir && x.id !== h.id && Math.abs(centre(x).lat - me.lat) < 0.05 && Math.abs(centre(x).lng - me.lng) < 0.06).map((x) => fetch(`${URL_}/storage/v1/object/public/gazetteer/${job.metro}-${x.id}/meta.json?t=${Date.now()}`, { method: 'HEAD' }).then((r) => { if (r.ok) { x.dir = `${job.metro}-${x.id}`; const c = centre(x); painted.push({ x, c, d: Math.hypot((c.lat - me.lat) * 111.32, (c.lng - me.lng) * 111.32 * cs) }); } }).catch(() => undefined)));
    painted.sort((a, b) => a.d - b.d);
    // A DISTRICT OF ANOTHER PEOPLE takes in a little of the city's own (the people of the territory, as its downtown is built), creeping over from the sides that face them, and a little of any
    // other people's district it borders (which takes in a little of this one in turn), so that districts run into one another. A downtown, and every district of the city's own people, stays wholly its own.
    const home = all.find((x) => x.id === core)?.style;
    // THE GROUND AND ROADS BELONG TO THE CITY: every district is painted on the ground of the city's own people, whatever people build there
    if (home) env.CITY = home;
    env.NEARBY = JSON.stringify(all.filter((x) => x.id !== h.id && Math.abs(centre(x).lat - me.lat) < 0.05 && Math.abs(centre(x).lng - me.lng) < 0.06).map((x) => ({ south: x.south, west: x.west, north: x.north, east: x.east, style: x.style })));
    if (home && h.id !== core && home !== style) {
      const side = (x) => { const c = centre(x), dLat = (c.lat - me.lat) * 111.32, dLng = (c.lng - me.lng) * 111.32 * cs; return { d: Math.hypot(dLat, dLng), at: Math.abs(dLat) > Math.abs(dLng) ? (dLat > 0 ? 'north' : 'south') : (dLng > 0 ? 'east' : 'west') }; };
      const creep = new Map([[home, new Set()]]);
      for (const x of all) {
        const s = x.style ?? 'imperial';
        if (x.id === h.id || s === style) continue;
        const { d, at } = side(x);
        if (d >= size * (s === home ? 1.6 : 1.2)) continue;   // (the city's own may creep in at a corner; another people only over a shared border)
        if (!creep.has(s)) creep.set(s, new Set());
        creep.get(s).add(at);
      }
      if (!creep.get(home).size) creep.get(home).add(side(all.find((x) => x.id === core)).at);   // (none touches: the side toward downtown)
      env.CREEP = [...creep].map(([s, at]) => s + ':' + [...at].join('+')).join(',');   // the city's own first
    }
    // AND WHAT IS ALREADY PAINTED NEXT DOOR creeps in, whatever this district is: a painted neighbour of another style that shares a side lends a few buildings along that side
    {
      const creep = new Map((env.CREEP ?? '').split(',').filter(Boolean).map((c) => { const [s, at] = c.split(':'); return [s, new Set(at.split('+'))]; }));
      for (const p of painted) {
        const s = p.x.style ?? 'imperial'; if (s === style || p.d > size * 1.2) continue;
        const dLat = (p.c.lat - me.lat) * 111.32, dLng = (p.c.lng - me.lng) * 111.32 * cs;
        if (!creep.has(s)) creep.set(s, new Set());
        creep.get(s).add(Math.abs(dLat) > Math.abs(dLng) ? (dLat > 0 ? 'north' : 'south') : (dLng > 0 ? 'east' : 'west'));
      }
      if (creep.size) env.CREEP = [...creep].map(([s, at]) => s + ':' + [...at].join('+')).join(',');
    }
    const neigh = [];
    for (const p of painted.filter((q) => q.d < size * 1.6).slice(0, 3)) {
      const f = await refPicture(p.x.dir); if (!f) continue;
      const dLat = (p.c.lat - me.lat) * 111.32, dLng = (p.c.lng - me.lng) * 111.32 * cs;
      neigh.push(`${f}|${Math.abs(dLat) > Math.abs(dLng) ? (dLat > 0 ? 'north' : 'south') : (dLng > 0 ? 'east' : 'west')}|${(p.x.style ?? 'imperial') === style ? 'same' : 'other'}`);
    }
    if (neigh.length) env.NEIGHBOURS = neigh.join(',');
    const refs = [];
    // a district of the city's own people is always shown the city's downtown, unless it is already among the neighbours
    const own = home === style && h.id !== core ? painted.find((q) => q.x.id === core) : null;
    const shown = own && painted.filter((q) => q.d < size * 1.6).slice(0, 3).includes(own);
    if (own && !shown) { const f = await refPicture(own.x.dir); if (f) { refs.push(f); env.EXAMPLE = f; } }
    const near = painted[0] && !neigh.length && painted[0] !== own ? await refPicture(painted[0].x.dir) : null;   // (a city's own painting, even if it does not touch)
    if (near) { refs.push(near); if ((painted[0].x.style ?? 'imperial') !== style) env.EXTRA_OTHER = '1'; }   // (the city goes on, another people's district)
    const ex = EXEMPLAR[style]; if (ex && ex !== dir) { const f = await refPicture(ex); if (f) { refs.push(f); env.EXAMPLE ??= f; } }   // (EXAMPLE: the finished town of this people the painter copies the style from, instead of the pictures of rooms)
    if (refs.length) env.EXTRA_REF = refs.slice(0, 2).join(',');
    // any picture of this same city is shown only as a close-up of part of it, so that its streets cannot be painted again here
    const local = [env.EXAMPLE, ...refs].filter((f) => f && path.basename(f).includes(job.metro));
    if (local.length) env.CLOSEUP = [...new Set(local)].join(',');
  } catch (e) { console.log('  references skipped', String(e.message ?? e).slice(0, 80)); }
  return env;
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
// (the sea points are found by atlas-shore.mjs itself from the coastline: 'auto' = points in open water well off every shore, on the sea side of the line, all along it; the flood from them and the side of the coastline must agree)
const seedsFor = () => 'auto';

/** The painted pieces and the spending count of a watery square (compose-sea.mjs): cleared once for each order, so that its tries keep what already passed. */
const fresh = (dir) => { for (const f of fs.existsSync(BK) ? fs.readdirSync(BK) : []) if (f.startsWith(`${dir}-final-`)) fs.rmSync(path.join(BK, f), { force: true }); };

/** Close-up samples of the roads and ground of a city's downtown as painted (road-samples.mjs), made once per run and kept. Null when the city has no painted downtown. */
async function roadSamples(metro) {
  const out = path.join(BK, `roads-${metro}.png`);
  if (fs.existsSync(out)) return out;
  try {
    const d = (await hoodsOfMetro(metro)).find((x) => x.id === coreOf(metro)); if (!d) return null;
    const painted = await refPicture(`${metro}-${coreOf(metro)}`); if (!painted) return null;
    const dir = `${metro}-${coreOf(metro)}`, guide = path.join(BK, `${dir}-roadguide.png`), at = [d.south, d.west, d.north, d.east].map(String);
    if (!fs.existsSync(path.join(ROOT, '_data', 'world-packs', dir + '.json')) && !run(['_tools/build-world-pack.mjs', dir, String(d.south - 0.0025), String(d.west - 0.0025), String(d.north + 0.0025), String(d.east + 0.0025)]).ok) return null;
    if (!run(['_tools/atlas-paint.mjs', guide, dir, ...at, '18']).ok) return null;
    const r = run(['_tools/road-samples.mjs', guide, painted, out]); console.log(' ', r.out.split('\n').slice(-1)[0]);
    return r.ok ? out : null;
  } catch (e) { console.log('  road samples skipped', String(e.message ?? e).slice(0, 80)); return null; }
}

/** One try at one cell. Returns { ok, fails, note }. */
function tryCell(dir, h, attempt, notes, refs = {}, inlandOnly = false) {
  const [S, W, N, E] = [h.south, h.west, h.north, h.east], style = h.style ?? 'imperial', P = (n) => path.join(BK, `${dir}-${n}`);
  for (const f of ['ai.png', 'final.png', 'guide.png', 'guide-shore.png', 'pier-guide.png', 'guide.png.coast.json', 'guide.png.piers.json', 'ai.png.coast.json', 'plain.png', 'plain.png.coast.json', 'cut.json']) fs.rmSync(P(f), { force: true });
  const sEnv = { SEA_MODE: 'auto', MAX_SEA: '0.995', COAST_W: '7' };   // (a square may be nearly all water: a harbour crossing. A cut that leaked over land is caught below, by the buildings it drowned)
  let pk = false, sparse = false;   // (sparse: the map was read and has next to nothing in it, as over open water)
  for (let t = 0; t < 3 && !pk; t++) {
    const r = run(['_tools/build-world-pack.mjs', dir, String(S - 0.0025), String(W - 0.0025), String(N + 0.0025), String(E + 0.0025)]);
    const f = path.join(ROOT, '_data', 'world-packs', dir + '.json');
    if (r.ok && fs.existsSync(f)) { const j = JSON.parse(fs.readFileSync(f, 'utf8')); if (j.bldg.length + j.roads.length >= 40) pk = true; else if (t === 2) pk = sparse = true; else fs.rmSync(f, { force: true }); }
  }
  if (!pk) return { ok: false, busy: true, fails: 99, note: 'no shapes' };   // (nearly always the map servers turning requests away)
  const built = BUILT[style] ? { ROOFS: BUILT[style][0].join(','), WALLS: BUILT[style][1].join(','), ...(FLAT_ROOFED.includes(style) ? { FLAT: '1' } : {}) } : {};
  // THE VELOTHI RULE, part one: the few great cantons of a square are marked for the painter in the guide (part two, the colour, is at the end)
  if (style === 'velothi') built.CANTON = 'mark';   // (on every try: one that fails them all is held and sent to the owner like any other)
  if (process.env.MASSES || h.id !== coreOf(dir.slice(0, -(h.id.length + 1)))) built.ROWS = '1';   // (block masses are for a downtown's houses too: smaller towns have them there)
  //   // (a residential district's house blocks are drawn as one building each)
  if (!run(['_tools/atlas-paint.mjs', P('guide.png'), dir, String(S), String(W), String(N), String(E), '18'], built).ok) return { ok: false, fails: 99, note: 'no guide' };
  // (house blocks as one building: every district but downtown)
  const seeds = seedsFor();
  // THE SHORE: atlas-shore.mjs fetches the coastline (into <guide>.coast.json) and cuts the sea out of the guide, so it always runs first; asking for that file before it had run
  // found no coast anywhere, and coastal neighbourhoods were painted without their water. A cell with no coastline in it keeps the plain guide.
  let aiGuide = P('guide.png'), shore = false;
  const cut = run(['_tools/atlas-shore.mjs', P('guide.png'), String(S), String(W), String(N), String(E), '18', seeds, '0', P('guide-shore.png')], sEnv);
  if (!cut.ok) return { ok: false, busy: cut.status !== 2, fails: 99, note: 'sea cut: ' + cut.out.split('\n').slice(-1)[0] };   // (nothing painted: the sea is wrong, or the coastline could not be fetched)
  // (puzzle-piece edges are for inland squares so far: a square with sea in it is painted on its straight edges)
  if (inlandOnly && Number([...cut.out.matchAll(/sea share[^\n]*?(\d\.\d+)/g)].pop()?.[1] ?? 0) > 0.005) return { wet: true };
  const hasCoast = JSON.parse(fs.readFileSync(P('guide.png.coast.json'), 'utf8')).elements?.some((e) => e.tags?.natural === 'coastline' || e.tags?.natural === 'water' || e.tags?.waterway);
  if (sparse && !hasCoast) return { ok: false, busy: true, fails: 99, note: 'no shapes' };   // (nothing there and no coast either: not to be painted on guesswork)
  let land = 1;
  if (hasCoast) {
    console.log(' ', cut.out.split('\n').filter((l) => l.startsWith('sea share')).join('; '));
    shore = true; aiGuide = P('guide-shore.png');
    const sc = run(['_tools/sea-check.mjs', P('guide-shore.png'), dir, String(S), String(W), String(N), String(E)]);
    if (!sc.ok) return { ok: false, fails: 99, note: 'sea check failed' };
    const sea = JSON.parse(sc.out.split('\n').pop()); land = sea.land;
    if (land < 0.2 && sea.drowned > 0.08) return { ok: false, fails: 99, note: 'sea cut drowned the buildings' };
    // nearly all water: put together in layers (compose-sea.mjs): each piece of land, pier and bridge painted in its own right, the sea left for add-ocean.mjs. Never the plain map drawing: if a piece will not paint, the try fails
    if (land < 0.15) {
      const c = run(['_tools/compose-sea.mjs', P('guide-shore.png'), P('final.png'), String(S), String(W), String(N), String(E), style], { NEARBY: refs.NEARBY ?? '[]', ...(refs.CITY ? { CITY: refs.CITY } : {}), ...(refs.EXAMPLE ? { EXAMPLE: refs.EXAMPLE } : {}) }); console.log(' ', c.out.split('\n').filter((l) => /^(town|harbour|FAILED|OK)/.test(l)).join('; '));
      if (!c.ok || !fs.existsSync(P('final.png'))) return { ok: false, busy: c.status === 75, fails: 99, note: c.status === 75 ? 'painting service busy' : 'painting failed' };
      if (!run(['_tools/fill-flat.mjs', P('guide-shore.png'), P('final.png'), P('final.png'), refs.CITY ?? style]).ok) return { ok: false, fails: 99, note: 'fill failed' };
      const br = run(['_tools/add-bridges.mjs', P('final.png'), P('guide-shore.png'), String(S), String(W), String(N), String(E)]); if (!br.ok) return { ok: false, busy: true, fails: 99, note: 'bridges unknown: map servers busy' };
      return { ok: true, fails: 0, note: 'open water' };
    }
    if (run(['_tools/atlas-piers.mjs', 'ring', P('guide.png'), String(S), String(W), String(N), String(E)]).ok) { const pa = run(['_tools/atlas-pier-art.mjs', 'prep', dir, String(S), String(W), String(N), String(E)], { SEEDS: seeds, ...sEnv }); if (pa.ok && fs.existsSync(P('pier-guide.png'))) aiGuide = P('pier-guide.png'); }
  }
  // what of a harbour is really inside this cell (the pier list reaches past its edges): the painter is told of ships and piers only if they are
  let inCell = [];
  try { inCell = JSON.parse(fs.readFileSync(P('guide.png.piers.json'), 'utf8')).elements.filter((e) => (e.geometry ?? []).some((g) => g.lat > S && g.lat < N && g.lon > W && g.lon < E)); } catch { /* (no list: no piers) */ }
  const harbour = !shore ? { NOSHIPS: '1' } : !inCell.length ? { NOPIERS: '1' } : !inCell.some((e) => e.tags?.historic === 'ship') ? { NOHULLS: '1' } : {};
  // buildings cut by the edge of the square: the style each must have, so that it matches its other half (edge-styles.mjs)
  const kit = refs.CITY && refs.CITY !== style ? GROUND[refs.CITY] : null;
  if (kit && run(['_tools/atlas-paint.mjs', P('guide-city.png'), dir, String(S), String(W), String(N), String(E), '18'], { ...built, CITY_ROAD: kit.road, CITY_GROUND: kit.ground }).ok) refs = { ...refs, CITY_GUIDE: P('guide-city.png') };
  const marks = run(['_tools/edge-marks.mjs', dir, JSON.stringify(h), P('marks.json')], { CREEP: refs.CREEP ?? '' }); console.log(' ', marks.out.split('\n').slice(-1)[0]);
  if (marks.ok) refs = { ...refs, MARKS: P('marks.json') };
  const blocks = fs.existsSync(P('guide.png.rows')) ? { ROWS: '1' } : {};
  const ai = run(['_tools/atlas-ai-whole.mjs', aiGuide, P('ai.png'), style, '4K'], { BG: '#86bfcb', NOTE: notes[dir] ?? '', ...refs, ...harbour, ...blocks });
  if (!ai.ok || !fs.existsSync(P('ai.png'))) return { ok: false, busy: ai.status === 75, fails: 99, note: ai.status === 75 ? 'painting service busy' : 'painting failed' };
  // ground or road the painter left as the flat map drawing is painted over with land and paving (fill-flat.mjs), as the sea is painted under the water
  // (the painter still lays a sunrise in the upper left corner now and then: where four squares meet it reads as a quarter circle of light)
  const dg = run(['_tools/deglow.mjs', P('ai.png'), P('ai.png')]); console.log(' ', dg.out.trim().split('\n').pop());
  const fill = run(['_tools/fill-flat.mjs', aiGuide, P('ai.png'), P('ai.png'), refs.CITY ?? style]); console.log(' ', fill.out.split('\n').slice(-1)[0]);
  if (!fill.ok) return { ok: false, fails: 99, note: 'fill failed' };
  if (Number(/BARE (\d+)/.exec(fill.out)?.[1] ?? 0) > 6) return { ok: false, fails: 60, note: 'buildings left unpainted' };
  // THE WATER IS CUT FIRST, and what is checked is what will be shown: a painter's strays onto open water are taken away by this cut, and used to fail the whole picture
  if (shore) {
    if (fs.existsSync(P('guide.png.coast.json'))) fs.copyFileSync(P('guide.png.coast.json'), P('ai.png.coast.json'));
    if (!run(['_tools/atlas-shore.mjs', P('ai.png'), String(S), String(W), String(N), String(E), '18', seeds, '0', P('final.png')], { ...sEnv, SEA_COLOUR: '1' }).ok) return { ok: false, fails: 99, note: 'final cut failed' };
    console.log(' ', run(['_tools/keep-towers.mjs', P('final.png')]).out.split('\n').slice(-1)[0]);   // (a tower the shoreline sliced is made whole again; a failure leaves the picture as it was cut)
  }
  const seen = shore ? P('final.png') : P('ai.png');
  // no frame or dividing line with a slice of something else beside it (frame-check.mjs)
  const fr = run(['_tools/frame-check.mjs', seen]); console.log(' ', fr.out.split('\n').slice(-1)[0]);
  if (!fr.ok && /FRAME /.test(fr.out)) return { ok: false, fails: 58, note: 'a dividing line was painted down one side' };
  // the streets must be where the guide has them (see layout-check.mjs); a picture that fails is painted again
  const lay = run(['_tools/layout-check.mjs', aiGuide, seen]); console.log(' ', lay.out.split('\n').slice(-1)[0]);
  if (!lay.ok) return { ok: false, fails: 50, note: [/STREETS \d+ FAIL|FLAT-DRAWING/.test(lay.out) && 'streets do not match the map', /OPEN-LAND GRIDDED/.test(lay.out) && 'a street grid was painted over open land'].filter(Boolean).join(', ') || 'layout check failed' };
  // and the streets are measured against the guide (grid-check.mjs): a pasted block of another town's plan looks fine to the eye that judged it
  const grid = run(['_tools/grid-check.mjs', aiGuide, seen]); console.log(' ', grid.out.split('\n').slice(-1)[0]);
  if (!grid.ok) return { ok: false, fails: 55, note: 'streets are not where the map has them' };
  // and the buildings must be in this people's architecture (style-check.mjs): a picture with the guide's own red roofs left on it passes every street check
  if (refs.EXAMPLE) {   // (open country too: Glorietta Bay counts as open country, and it was the one that came out in the wrong style)
    const st = run(['_tools/style-check.mjs', seen, refs.EXAMPLE, style]); console.log(' ', st.out.split('\n').slice(-1)[0]);
    if (!st.ok && /STYLE \d/.test(st.out)) return { ok: false, fails: 52, note: 'buildings are not in the right style' };
  }
  if (shore) {
    run(['_tools/atlas-piers.mjs', 'unwater', P('final.png'), P('guide.png'), String(S), String(W), String(N), String(E)]);
    try {   // piers and wharves that run past the edge of the cell are cut off: they sink into the water over the last 60 m before that edge
      const pj = JSON.parse(fs.readFileSync(P('guide.png.piers.json'), 'utf8')), cut = new Set();
      for (const e of pj.elements ?? []) if (e.tags?.man_made === 'pier') for (const g of e.geometry ?? []) { if (g.lat > N) cut.add('N'); if (g.lat < S) cut.add('S'); if (g.lon > E) cut.add('E'); if (g.lon < W) cut.add('W'); }
      for (const edge of cut) run(['_tools/atlas-piers.mjs', 'sink', P('final.png'), P('guide.png'), String(S), String(W), String(N), String(E), edge, '60']);
    } catch { /* (no pier list: nothing to sink) */ }
  } else fs.copyFileSync(P('ai.png'), P('final.png'));
  const spanIt = () => { if (!shore) return true; const br = run(['_tools/add-bridges.mjs', P('final.png'), P('guide-shore.png'), String(S), String(W), String(N), String(E)]); console.log(' ', br.out.split('\n').slice(-1)[0]); return br.ok; };
  { const sh = run(['_tools/ship-shrink.mjs', P('final.png'), P('guide.png'), String(S), String(W), String(N), String(E), P('final-shrunk.png')]); if (sh.ok && fs.existsSync(P('final-shrunk.png'))) { fs.copyFileSync(P('final-shrunk.png'), P('final.png')); fs.rmSync(P('final-shrunk.png'), { force: true }); } }
  if (!spanIt()) return { ok: false, busy: true, fails: 99, note: 'bridges unknown: map servers busy' };
  const refDirs = [path.join(ROOT, '_tools', 'style-refs'), path.join(ROOT, '_data', 'style-refs')], ref = refDirs.map((d) => path.join(d, `${style}.json`)).find((f) => fs.existsSync(f)) ?? path.join(refDirs[0], `${style}.json`), refArg = fs.existsSync(ref) ? ref : (refDirs.map((d) => path.join(d, '_sd-v7.json')).find((f) => fs.existsSync(f)) ?? path.join(refDirs[0], '_sd-v7.json'));
  const thin = fs.existsSync(P('guide.png.thin'));   // (open country: see bake-qa.mjs; its colours are its fields', so tone and greenery are not held against it)
  const qa = run(['_tools/bake-qa.mjs', 'qa', dir, P('final.png'), refArg, String(S), String(W), String(N), String(E)], { ...(thin ? { THIN: '1' } : {}), ...(style === 'argonian' ? { MARSH: '1' } : {}) });
  const strict = fs.existsSync(ref);   // (tone and greenery count only against a style's own approved reference)
  const fails = qa.out.split('\n').filter((l) => l.startsWith('FAIL') && ((strict && !thin) || !/tone|greenery/.test(l)));
  fs.writeFileSync(P(`qa-w${attempt}.txt`), qa.out);
  // THE VELOTHI RULE, part two: the palette of the Los Angeles downtown, with gold cantons and verdigris domes (velothi-tone.mjs). A failed try is coloured too: the owner may choose it from the letter
  if (style === 'velothi' && !thin) { const t = run(['_tools/velothi-tone.mjs', P('final.png'), P('final.png'), P('guide.png')]); if (!t.ok) console.log('  velothi colour skipped:', t.out.slice(-200)); }
  if (fails.length) return { ok: false, fails: fails.length, note: fails.map((l) => l.slice(5, 30).trim()).join(', ') };
  // colour match to the style's reference, when it has one
  if (strict && !thin) { const g = run(['_tools/bake-qa.mjs', 'grade', P('final.png'), ref, P('final.png')]); if (!g.ok) console.log('  grade skipped:', g.out.slice(-100)); }
  return { ok: true, fails: 0, note: 'ok' };
}

/** PUZZLE-PIECE EDGES for every purchase: painted out to the far edge of every building that is this square's, then cut to whole buildings. Open water ends on the square's straight line
 *  (add-ocean.mjs lays the sea inside the square only). The picture that comes back is cut whether or not it passed, so that one held for the owner is the same shape as one put up. */
function paint(dir, h, attempt, notes, refs) {
  let big;
  try { big = measure(dir, h); } catch (e) { console.log(' ', String(e.message ?? e)); return { ok: false, busy: true, fails: 99, note: 'no shapes' }; }
  const r = tryCell(dir, big, attempt, notes, refs);
  const P = (n) => path.join(BK, `${dir}-${n}`);
  if (!fs.existsSync(P('final.png')) && fs.existsSync(P('ai.png'))) fs.copyFileSync(P('ai.png'), P('final.png'));
  if (fs.existsSync(P('final.png')) && !jigsawCut(dir, h)) return { ok: false, fails: 99, note: 'edge cut failed' };
  return r;
}
/** The box a picture was painted in: wider than the square when it was cut to puzzle edges. */
const boxFor = (dir, h) => (fs.existsSync(path.join(BK, `${dir}-cut.json`)) ? padded(dir, h) : h);
/** What the neighbours that are already painted took as their own, written down beside the pictures for jigsaw-cut.mjs. */
async function neighboursTook(metro, h, dir) {
  const near = (await hoodsOfMetro(metro)).filter((x) => x.id !== h.id && x.south < h.north + 0.004 && x.north > h.south - 0.004 && x.west < h.east + 0.004 && x.east > h.west - 0.004);
  const took = [], straight = [];
  for (const x of near) { const q = await fetch(`${URL_}/storage/v1/object/public/gazetteer/${x.dir ?? `${metro}-${x.id}`}/cut.json?t=${Date.now()}`); if (q.ok) took.push(...(await q.json()).kept);
    else if ((await fetch(`${URL_}/storage/v1/object/public/gazetteer/${x.dir ?? `${metro}-${x.id}`}/meta.json?t=${Date.now()}`, { method: 'HEAD' })).ok) straight.push([x.south, x.west, x.north, x.east]); }
  fs.writeFileSync(path.join(BK, `${dir}-straight.json`), JSON.stringify(straight));
  fs.writeFileSync(path.join(BK, `${dir}-taken.json`), JSON.stringify(took));
}

/** The credit on a picture: the character name of the account that paid to have it painted. A picture nobody ordered keeps the Cartographers. */
async function creditFor(key, userId) {
  const get = async (q) => { const r = await fetch(`${URL_}/rest/v1/${q}`, { headers: H }); if (!r.ok) throw new Error(`credit: ${r.status}`); return (await r.json())[0]; };
  const id = userId ?? (await get(`render_jobs?unlock_key=eq.${encodeURIComponent(key)}&select=requested_by`))?.requested_by;
  if (!id) return 'the ElderMaps Cartographers';
  return (await get(`profiles?user_id=eq.${id}&select=character_name`))?.character_name || 'a Traveller';
}

async function publish(dir, h, job) {
  const [S, W, N, E] = [h.south, h.west, h.north, h.east], tiles = path.join(BK, 'tiles-' + dir), style = h.style ?? 'imperial';
  fs.rmSync(tiles, { recursive: true, force: true });
  const t = run(['_tools/atlas-tiles.mjs', path.join(BK, `${dir}-final.png`), String(S), String(W), String(N), String(E), '18', tiles, '15']);
  if (!t.ok) throw new Error('tiles failed ' + t.out.slice(-120));
  const mf = path.join(tiles, 'meta.json'), meta = JSON.parse(fs.readFileSync(mf, 'utf8')); meta.seam = 1; if (fs.existsSync(path.join(BK, `${dir}-cut.json`))) { meta.puzzle = 1; const [s, w, n, e] = JSON.parse(fs.readFileSync(path.join(BK, `${dir}-cut.json`), 'utf8')).square; meta.square = { south: s, west: w, north: n, east: e }; } meta.name = h.name; meta.look = style; meta.stamp = Date.now(); meta.plottedBy = await creditFor(job.unlock_key ?? `${job.metro}:${h.id}`, job.requested_by); fs.writeFileSync(mf, JSON.stringify(meta));
  const files = []; (function walk(d, rel) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { if (e.isDirectory()) walk(path.join(d, e.name), rel + e.name + '/'); else files.push(rel + e.name); } })(tiles, '');
  // A PICTURE PAINTED AGAIN starts clean: the old water outline (add-ocean.mjs would lay the sea by it, and leave the new water bare) and any old tile the new picture has nothing in are taken away first
  const stale = ['meta.json', 'cut.json', 'sea.png', 'swell.png', 'trees.json', 'trees.webp', 'rustle.json', 'rustle.webp'];
  for (const [z, [x0, y0, x1, y1]] of Object.entries(meta.tiles)) for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) if (!files.includes(`${z}/${x}/${y}.webp`)) stale.push(`${z}/${x}/${y}.webp`);
  for (const k of stale) await fetch(`${URL_}/storage/v1/object/gazetteer/${dir}/${k}`, { method: 'DELETE', headers: { apikey: KEY, ...AUTH } }).catch(() => undefined);
  for (const f of files) if (f !== 'meta.json') await put(`${dir}/${f}`, fs.readFileSync(path.join(tiles, f)), 'image/webp');
  const record = path.join(BK, `${dir}-cut.json`); if (fs.existsSync(record)) await put(`${dir}/cut.json`, fs.readFileSync(record), 'application/json');
  // meta.json makes the picture appear, so it goes up last: after the walkers and the sea. (Shown before the sea was laid, a phone kept the bare tiles and the water stayed unpainted.)
  const env = { META_FILE: mf };
  const fk = run(['_tools/folk-publish.mjs', dir], env); console.log(`${dir}: walkers ${fk.ok ? 'ready' : 'files failed ' + fk.out.slice(-200)}`);
  const o = run(['_tools/add-ocean.mjs', dir], env); console.log(' ', o.out.trim().split('\n').pop());
  const oh = run(['_tools/overhang.mjs', dir]); console.log(' ', oh.out.split('\n').pop());   // (a landmark that stands past the square is laid on again)
  if (!(await fetch(`${URL_}/storage/v1/object/public/gazetteer/${dir}/meta.json?t=${Date.now()}`)).ok) await put(`${dir}/meta.json`, fs.readFileSync(mf), 'application/json');
}

/** The seas of the pictures that touch a new one are laid again: each had faded its sea out on that side while nothing lay there, which left a strip of bare blue between the two. */
async function joinSeas(metro, h) {
  try {
    const near = (await hoodsOfMetro(metro)).filter((x) => x.id !== h.id && x.south < h.north + 0.001 && x.north > h.south - 0.001 && x.west < h.east + 0.001 && x.east > h.west - 0.001);
    for (const x of near) {
      const d = x.dir ?? `${metro}-${x.id}`;
      if (!(await fetch(`${URL_}/storage/v1/object/public/gazetteer/${d}/sea.png?t=${Date.now()}`, { method: 'HEAD' })).ok) continue;
      const o = run(['_tools/add-ocean.mjs', d]); console.log(' ', o.out.trim().split('\n').pop());
    }
  } catch (e) { console.log('  seas not joined', String(e.message ?? e).slice(0, 80)); }
}

/** Gathering places still being picked out: a painter does not wait for them, it takes the next order. */
const gathering = [];
/** Where the little folk gather: the stalls, carts, fountains and benches the painting put in, picked out of the finished picture. Run after the purchase is done; a failure changes nothing for the buyer. */
async function gatherSpots(dir) {
  try {
    // (run beside the painter, not in its way)
    const sp = await new Promise((done) => { const c = spawn('node', ['_tools/find-spots.mjs', dir], { cwd: ROOT, env: process.env, stdio: ['ignore', 'ignore', 'pipe'], timeout: 8 * 60000 }); let err = ''; c.stderr.on('data', (d) => (err = (err + d).slice(-400))); c.on('error', (e) => done({ status: 1, error: e })); c.on('close', (status) => done({ status, stderr: err })); }), f = path.join(ROOT, '_data', 'spots', dir + '.json');
    if (sp.status === 0 && fs.existsSync(f)) { await put(`${dir}/spots.json`, fs.readFileSync(f), 'application/json'); console.log(`${dir}: gathering places ready`); }
    else console.log(`${dir}: no gathering places`, String(sp.stderr ?? sp.error ?? '').slice(-160));
  } catch (e) { console.log(`${dir}: gathering places failed`, String(e.message ?? e).slice(0, 100)); }
}
/** The sailing ships of a picture with much open water (build-ships.mjs); a failure changes nothing for the buyer. */
// the leaves that rustle: found in the finished picture itself (no AI, a few seconds), after the walkers' building mask and the sea are there
const trees = (dir) => { const r = run(['_tools/trees-publish.mjs', dir]); console.log(' ', r.out.trim().split('\n').pop()); };
const ships = (dir) => { const r = run(['_tools/build-ships.mjs', dir]); console.log(' ', r.out.trim().split('\n').pop()); };
/** The attempt count of a finished order is taken away, or the next purchase of the same neighbourhood would open on "Re-scribing". */
const clearStatus = (dir) => fetch(`${URL_}/storage/v1/object/gazetteer/status/${dir}.json`, { method: 'DELETE', headers: { apikey: KEY, ...AUTH } }).catch(() => undefined);
/** A painting that failed its checks is kept (the private bucket: renders/failed/), named by when and why, so that the fault can be looked at. */
async function keepFailed(dir, attempt, note) {
  try {
    const f = path.join(BK, `${dir}-ai.png`); if (!fs.existsSync(f)) return;
    const sharp = (await import('sharp')).default, pic = await sharp(f).flatten({ background: '#86bfcb' }).resize(1600, 1600, { fit: 'inside' }).jpeg({ quality: 82 }).toBuffer();
    const name = `failed/${dir}-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}-try${attempt}-${slugOf(note).slice(0, 50)}.jpg`;
    const r = await send(`${URL_}/storage/v1/object/renders/${name}`, { method: 'POST', headers: { apikey: KEY, ...AUTH, 'Content-Type': 'image/jpeg', 'x-upsert': 'true' }, body: pic });
    console.log(r.ok ? `  kept as renders/${name}` : `  failed picture not kept: ${r.status}`);
  } catch (e) { console.log('  failed picture not kept', String(e.message ?? e).slice(0, 80)); }
}
// A NEIGHBOURHOOD THAT FAILS EVERY TRY IS HELD (the owner's rule): it is closed to buyers (gazetteer/paused/<dir>.json), the failed pictures are kept full size in the private bucket, and the
// owner is emailed them to choose one or ask for another go (supabase/functions/viviograph-review).
const putPrivate = (key, buf, type) => send(`${URL_}/storage/v1/object/renders/${key}`, { method: 'POST', headers: { apikey: KEY, ...AUTH, 'Content-Type': type, 'x-upsert': 'true' }, body: buf });
const getPrivate = async (key) => { const r = await send(`${URL_}/storage/v1/object/renders/${key}`, { headers: { apikey: KEY, ...AUTH } }); return r.ok ? Buffer.from(await r.arrayBuffer()) : null; };
const holdOf = async (dir) => { const b = await getPrivate(`holds/${dir}.json`).catch(() => null); try { return b ? JSON.parse(b) : null; } catch { return null; } };
const saveHold = (h) => putPrivate(`holds/${h.dir}.json`, Buffer.from(JSON.stringify(h)), 'application/json');
const tellOwner = async (dir) => { const r = await fetch(`${URL_}/functions/v1/viviograph-review`, { method: 'POST', headers: H, body: JSON.stringify({ action: 'held', dir }) }).then((x) => x.json()).catch(() => null); console.log(`${dir}: letter to the owner ${r?.sent ? 'sent' : 'NOT sent'}`); };
/** The failed picture of one try, kept full size (and small, for the letter). Null when the try made no picture. */
async function holdCopy(dir, stamp, attempt, why) {
  try {
    const f = [`${dir}-final.png`, `${dir}-ai.png`].map((n) => path.join(BK, n)).find((p) => fs.existsSync(p)); if (!f) return null;
    const sharp = (await import('sharp')).default, full = `held/${dir}/${stamp}-${attempt}.webp`, preview = `held/${dir}/${stamp}-${attempt}.jpg`;
    const a = await putPrivate(full, await sharp(f).webp({ quality: 92, alphaQuality: 95 }).toBuffer(), 'image/webp');
    const b = await putPrivate(preview, await sharp(f).flatten({ background: '#86bfcb' }).resize(1400, 1400, { fit: 'inside' }).jpeg({ quality: 82 }).toBuffer(), 'image/jpeg');
    const rec = path.join(BK, `${dir}-cut.json`), cut = fs.existsSync(rec) ? { record: JSON.parse(fs.readFileSync(rec, 'utf8')), box: JSON.parse(fs.readFileSync(path.join(BK, `${dir}-jigsaw.json`), 'utf8')) } : {};
    return a.ok && b.ok ? { why: why.slice(0, 160), full, preview, ...cut } : null;
  } catch (e) { console.log('  picture not held', String(e.message ?? e).slice(0, 80)); return null; }
}
async function hold(dir, job, h, kept) {
  await saveHold({ dir, name: h.name, unlockKey: job.unlock_key, token: crypto.randomBytes(24).toString('hex'), status: 'held', at: new Date().toISOString(), attempts: kept.map((k, i) => ({ n: i + 1, ...k })) });
  await put(`paused/${dir}.json`, JSON.stringify({ since: new Date().toISOString() }), 'application/json');
  await tellOwner(dir);
}
async function unhold(dir) {
  await fetch(`${URL_}/storage/v1/object/gazetteer/paused/${dir}.json`, { method: 'DELETE', headers: { apikey: KEY, ...AUTH } }).catch(() => undefined);
  const h = await holdOf(dir); if (h && h.status !== 'resolved') await saveHold({ ...h, status: 'resolved' });
}
/** The owner chose one of the held pictures: it is put in the game as it is. Nobody is charged; a buyer who was given their septims back finds it there when they buy again. */
async function placeChosen(job, h, dir, n) {
  try {
    const a = (await holdOf(dir))?.attempts.find((x) => x.n === n), pic = a && (await getPrivate(a.full));
    if (!pic) throw new Error('the chosen picture is not there');
    const sharp = (await import('sharp')).default;
    await sharp(pic).png().toFile(path.join(BK, `${dir}-final.png`));
    const rec = path.join(BK, `${dir}-cut.json`); fs.rmSync(rec, { force: true }); if (a.record) fs.writeFileSync(rec, JSON.stringify(a.record));
    await publish(dir, a.box ? { ...h, ...a.box } : h, job); await unhold(dir);   // (the square opens as soon as its picture is up; the seas round it take longer)
    await joinSeas(job.metro, h).catch((e) => console.log(`${dir}: seas not relaid: ${String(e.message ?? e)}`)); ships(dir); trees(dir);
    await patch(job.id, { status: 'done', last_note: `owner chose picture ${n}` }); console.log(`${dir}: done`); gathering.push(gatherSpots(dir));
  } catch (e) {   // (never painted over: it goes back to being held, and the owner can press again)
    console.log(`${dir}: the chosen picture could not be placed: ${String(e.message ?? e)}`);
    await patch(job.id, { status: 'needs_look', last_note: String(e.message ?? e).slice(0, 300) });
    const held = await holdOf(dir); if (held) { await saveHold({ ...held, status: 'held' }); await tellOwner(dir); }
  }
}
const WAITS = [1, 3, 8], BACKS = 8;   // (minutes to wait while a service is busy; how many times an order may go back in the queue before it is given up)
/** Puts an order back in the queue after trouble that is not its own. False once it has been put back too often. */
async function putBack(job, why) {
  const n = Number(/^busy (\d+)/.exec(job.last_note ?? '')?.[1] ?? 0) + 1;
  if (n > BACKS) return false;
  await patch(job.id, { status: 'queued', last_note: `busy ${n}: ${why}`.slice(0, 300) });
  console.log(`${job.metro}-${job.hood_id}: back in the queue (${why})`);
  return true;
}
/** An order left 'working' by a run that died (no word for 45 minutes) goes back in the queue. */
async function rescue() {
  const before = new Date(Date.now() - 45 * 60000).toISOString();
  await fetch(`${URL_}/rest/v1/render_jobs?status=eq.working&updated_at=lt.${before}`, { method: 'PATCH', headers: H, body: JSON.stringify({ status: 'queued', updated_at: new Date().toISOString() }) }).catch(() => undefined);
}
async function work(job) {
  const dir = `${job.metro}-${job.hood_id}`, notes = fs.existsSync(path.join(ROOT, '_tools', 'gazetteer-notes.json')) ? JSON.parse(fs.readFileSync(path.join(ROOT, '_tools', 'gazetteer-notes.json'), 'utf8')) : {};
  const h = await hoodOf(job.metro, job.hood_id);
  if (!h) { await patch(job.id, { status: 'needs_look', last_note: 'neighbourhood not found' }); if ((await rpc('refund_gazetteer', { p_user: job.requested_by, p_unlock_key: job.unlock_key })) === 'refunded') await gaveBack(job); return; }
  await clearStatus(dir);   // (a note left by a run that died would open this order on "Re-scribing")
  const chosen = /^review:(\d)$/.exec(job.last_note ?? '')?.[1];
  if (chosen) return placeChosen(job, h, dir, Number(chosen));
  const again = job.last_note === 'review:none', kept = [], stamp = Date.now();
  // A PLACE ALREADY PAINTED is never painted over by another purchase: the buyer has it as it stands (a fresh painting is made by hand: --try, then --publish)
  if (!again && (await fetch(`${URL_}/storage/v1/object/public/gazetteer/${dir}/meta.json?t=${Date.now()}`, { method: 'HEAD' })).ok) { await patch(job.id, { status: 'done', last_note: 'already painted' }); console.log(`${dir}: already painted`); return; }
  const refs = await referencesFor(job, h, dir, h.style ?? 'imperial');
  console.log(`${dir}: references`, refs.NEIGHBOURS ? 'neighbours ' + refs.NEIGHBOURS.split(',').length : 'no neighbours', refs.EXTRA_REF ? '+ ' + refs.EXTRA_REF.split(',').length + ' guide(s)' : '');
  let last = '';
  fresh(dir);
  await neighboursTook(job.metro, h, dir);
  for (let a = 1; a <= TRIES; a++) {
    await patch(job.id, { attempt: a });
    await put(`status/${dir}.json`, JSON.stringify({ attempt: a }), 'application/json');
    console.log(`${dir}: try ${a}`);
    // a busy service is not a failed painting: wait and ask again, and if it stays busy put the order back in the queue for a later run
    let r = paint(dir, h, a, notes, refs);
    for (let w = 0; r.busy && w < WAITS.length; w++) { console.log(`${dir}: ${r.note}, waiting ${WAITS[w]} min`); await sleep(WAITS[w] * 60000); await patch(job.id, { attempt: a }); r = paint(dir, h, a, notes, refs); }
    last = r.note;
    if (r.busy && await putBack(job, r.note)) return 'busy';
    if (r.busy) break;
    if (r.ok) {
      try { await publish(dir, boxFor(dir, h), job); await joinSeas(job.metro, h); ships(dir); trees(dir); await unhold(dir); await patch(job.id, { status: 'done', last_note: `ok on try ${a}` }); console.log(`${dir}: done`); gathering.push(gatherSpots(dir)); return; }
      catch (e) { last = String(e.message ?? e); console.log(`${dir}: publish failed ${last}`); }
    } else { console.log(`${dir}: try ${a} failed: ${r.note}`); await keepFailed(dir, a, r.note); const k = await holdCopy(dir, stamp, a, r.note); if (k) kept.push(k); }
  }
  // every try failed its checks: hold it, give EVERY buyer of it their credits back (others may have bought it while it was being drawn)
  if (kept.length) await hold(dir, job, h, kept).catch((e) => console.log(`${dir}: not held: ${String(e.message ?? e)}`));
  else if (again) { const old = await holdOf(dir); if (old) { await saveHold({ ...old, status: 'held' }); await tellOwner(dir); } }   // (nothing new could be painted: the last pictures are offered again)
  await patch(job.id, { status: 'needs_look', last_note: last.slice(0, 300) });
  const buyers = await fetch(`${URL_}/rest/v1/metro_unlocks?metro_id=eq.${encodeURIComponent(job.unlock_key)}&select=user_id`, { headers: H }).then((x) => (x.ok ? x.json() : [])).catch(() => []);
  for (const user of new Set([job.requested_by, ...buyers.map((b) => b.user_id)].filter(Boolean))) {
    const res = await rpc('refund_gazetteer', { p_user: user, p_unlock_key: job.unlock_key });
    if (res === 'refunded') await gaveBack({ ...job, requested_by: user }, h.name, kept.length ? 'mead' : 'wells');
  }
  console.log(`${dir}: held and refunded (${last})`);
}

// node _tools/render-worker.mjs --refs <metro> <hood id>: shows which finished pictures a neighbourhood would be given (nothing is painted or charged)
if (process.argv.includes('--refs')) { const [m, hid] = process.argv.slice(process.argv.indexOf('--refs') + 1); const hh = await hoodOf(m, hid); if (!hh) { console.log('no such neighbourhood'); process.exit(1); } const r = await referencesFor({ metro: m }, hh, `${m}-${hid}`, hh.style ?? 'imperial'); console.log(JSON.stringify(r, null, 1)); process.exit(0); }
// --jigsaw (with --try or --publish, by hand only): the square is painted out to the far edge of every building that belongs to it, and cut to whole buildings (jigsaw-cut.mjs)
const JIGSAW = process.argv.includes('--jigsaw');
const boxOf = (x) => [x.south, x.west, x.north, x.east].join(',');
const padded = (dir, h) => ({ ...h, ...JSON.parse(fs.readFileSync(path.join(BK, `${dir}-jigsaw.json`), 'utf8')) });   // (measured by measure() before the painting; --publish lays it down where it was painted)
function measure(dir, h) {
  const m = 0.0025, pack = path.join(ROOT, '_data', 'world-packs', dir + '.json');
  const built = run(['_tools/build-world-pack.mjs', dir, String(h.south - m), String(h.west - m), String(h.north + m), String(h.east + m)]);
  if (!built.ok || !fs.existsSync(pack) || JSON.parse(fs.readFileSync(pack, 'utf8')).bldg.length < 1) throw new Error('jigsaw: no buildings to measure');
  const r = run(['_tools/jigsaw-cut.mjs', '--extent', pack, boxOf(h), path.join(BK, `${dir}-jigsaw.json`)]); console.log(' ', r.out.trim().split('\n').pop());
  if (!r.ok) throw new Error('jigsaw: could not measure');
  return padded(dir, h);
}
function jigsawCut(dir, h) {
  const big = padded(dir, h), P = (n) => path.join(BK, `${dir}-${n}`);
  fs.copyFileSync(P('final.png'), P('uncut.png'));
  const r = run(['_tools/jigsaw-cut.mjs', P('uncut.png'), path.join(ROOT, '_data', 'world-packs', dir + '.json'), boxOf(big), boxOf(h), P('final.png')]); console.log(' ', r.out.trim().split('\n').pop());
  return r.ok;
}
// node _tools/render-worker.mjs --try <metro> <hood id>: ONE try of a neighbourhood exactly as the worker does it (the references, the painting, the checks), written to _data/atlas-bake/<dir>-final.png and NOT uploaded (one painting, about $0.24)
if (process.argv.includes('--try')) { const [m, hid] = process.argv.slice(process.argv.indexOf('--try') + 1); const hh = await hoodOf(m, hid); if (!hh) { console.log('no such neighbourhood'); process.exit(1); } const dir = `${m}-${hid}`, notes = fs.existsSync(path.join(ROOT, '_tools', 'gazetteer-notes.json')) ? JSON.parse(fs.readFileSync(path.join(ROOT, '_tools', 'gazetteer-notes.json'), 'utf8')) : {}; const refs = await referencesFor({ metro: m }, hh, dir, hh.style ?? 'imperial'); console.log('references', JSON.stringify(refs)); fresh(dir); if (JIGSAW) await neighboursTook(m, hh, dir); const r = tryCell(dir, JIGSAW ? measure(dir, hh) : hh, 1, notes, refs); if (JIGSAW && fs.existsSync(path.join(BK, dir + '-final.png'))) jigsawCut(dir, hh); console.log('result', JSON.stringify(r)); process.exit(0); }
// node _tools/render-worker.mjs --publish <metro> <hood id>: put up the picture already in _data/atlas-bake/<dir>-final.png (from a --try that was looked over), with its walkers and gathering places; nothing is painted
if (process.argv.includes('--publish')) { const [m, hid] = process.argv.slice(process.argv.indexOf('--publish') + 1); if (fs.existsSync(path.join(ROOT, '_data', 'bits', `hold-${m}-${hid}`))) { console.log('held back for the owner to look at'); process.exit(0); } const h = await hoodOf(m, hid), dir = `${m}-${hid}`; if (!h || !fs.existsSync(path.join(BK, dir + '-final.png'))) { console.log('no such neighbourhood or picture'); process.exit(1); } await publish(dir, JIGSAW ? padded(dir, h) : h, { metro: m }); console.log('published', dir); await joinSeas(m, h); ships(dir); trees(dir); await gatherSpots(dir); process.exit(0); }
// --drain (the live renderer): paint order after order until none is waiting. No new order is taken after 4 1/2 hours (the run would be cut off); --once paints one.
const once = process.argv.includes('--once'), drain = process.argv.includes('--drain'), started = Date.now();
if (drain) await rescue();
for (;;) {
  if (drain && Date.now() - started > 270 * 60000) break;
  let job = null;
  try { job = await rpc('claim_render_job'); } catch (e) { console.error(String(e.message ?? e)); }
  if (job?.id) {
    let res;
    try { res = await work(job); if (res !== 'busy') await clearStatus(`${job.metro}-${job.hood_id}`); }
    catch (e) {   // (most often the network: back in the queue, and only after many such does it count as failed)
      const why = String(e.message ?? e); console.error('job failed', why);
      if (await putBack(job, why).catch(() => false)) res = 'busy';
      else { await patch(job.id, { status: 'needs_look', last_note: why.slice(0, 300) }).catch(() => undefined); if (job.requested_by) await rpc('refund_gazetteer', { p_user: job.requested_by, p_unlock_key: job.unlock_key }).then(async (x) => (x === 'refunded' ? gaveBack(job, (await hoodOf(job.metro, job.hood_id).catch(() => null))?.name) : null)).catch(() => undefined); }
    }
    if (once || (drain && res === 'busy')) break;
    continue;
  }
  if (once || drain) break;
  await sleep(20000);
}
await Promise.all(gathering);   // (the last gathering places are finished before the run ends)
