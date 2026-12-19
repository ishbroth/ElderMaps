// Makes the written border of every neighbourhood ahead of time, so that no buyer waits for a live OpenStreetMap lookup:
//   EM_EMAIL=.. EM_DIGITS=.. node _tools/prewarm-borders.mjs [metro id ...]        (none = the cities that have a painted downtown first, then all the rest)
// It asks the town-legend function for each neighbourhood's border (the function makes it and keeps it in the bucket at borders/<city>/<neighbourhood>.json); ones already kept are skipped.
// Gentle with the map data servers: three at a time, and it can be stopped and run again (it only does what is not yet kept).
import fs from 'node:fs';
import path from 'node:path';
import { sessionItem } from './shots-session.mjs';
const ROOT = path.resolve(import.meta.dirname, '..');
const env = Object.fromEntries(fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').split(/\r?\n/).filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]));
const URL_ = env.VITE_SUPABASE_URL, KEY = env.VITE_SUPABASE_ANON_KEY || env.VITE_SUPABASE_PUBLISHABLE_KEY;
const only = process.argv.slice(2);
const hand = JSON.parse(fs.readFileSync(path.join(ROOT, '_tools', 'gazetteer-hand.json'), 'utf8'));
const painted = Object.entries(hand).filter(([, l]) => l.some((c) => c.dir)).map(([k]) => k);
const all = fs.readdirSync(path.join(ROOT, '_data', 'hoods2')).map((f) => f.slice(0, -5));
const order = only.length ? only : [...painted, ...all.filter((m) => !painted.includes(m))];
let sess = await sessionItem(), token = JSON.parse(sess.value).access_token, t0 = Date.now();
const kept = async (metro, id) => { try { const r = await fetch(`${URL_}/storage/v1/object/public/gazetteer/borders/${metro}/${id}.json`, { method: 'HEAD' }); return r.ok; } catch { return false; } };
const ask = async (metro, id) => {
  if (Date.now() - t0 > 40 * 60 * 1000) { sess = await sessionItem(); token = JSON.parse(sess.value).access_token; t0 = Date.now(); }   // (the sign-in lasts an hour)
  const r = await fetch(`${URL_}/functions/v1/town-legend`, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: KEY, Authorization: `Bearer ${token}` }, body: JSON.stringify({ action: 'border', metroId: `${metro}:${id}` }) });
  const j = await r.json().catch(() => ({})); return r.status === 200 ? (j.text ? 'made' : 'none') : 'fail ' + r.status;
};
let made = 0, skipped = 0, none = 0, fail = 0, n = 0;
for (const metro of order) {
  const f = path.join(ROOT, '_data', 'hoods2', metro + '.json'); if (!fs.existsSync(f)) continue;
  const ids = JSON.parse(fs.readFileSync(f, 'utf8')).hoods.map((h) => h.id);
  const queue = [...ids];
  const worker = async () => { for (;;) { const id = queue.shift(); if (!id) return; n++; if (await kept(metro, id)) { skipped++; continue; } let res = await ask(metro, id); if (res.startsWith('fail')) { await new Promise((r) => setTimeout(r, 4000)); res = await ask(metro, id); } if (res === 'made') made++; else if (res === 'none') none++; else fail++; } };
  await Promise.all([worker(), worker(), worker()]);
  console.log(`${metro}: ${ids.length} neighbourhoods   (so far: made ${made}, already kept ${skipped}, no text ${none}, failed ${fail})`);
}
console.log('done', { made, skipped, none, fail });
