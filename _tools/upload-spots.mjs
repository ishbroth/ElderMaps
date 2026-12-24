// Puts the lists of gathering places (_data/spots/<dir>.json, from _tools/find-spots.mjs) beside their pictures in the bucket, as gazetteer/<dir>/spots.json, where the app reads them.
// node _tools/upload-spots.mjs [dir ...]      (no names: every list)
import fs from 'node:fs';
const env = Object.fromEntries(fs.readFileSync('.env.local', 'utf8').split(/\r?\n/).filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim().replace(/"/g, '')]));
const URL_ = env.VITE_SUPABASE_URL.replace(/\/$/, ''), KEY = env.SUPABASE_SERVICE_KEY;
const names = process.argv.length > 2 ? process.argv.slice(2) : fs.readdirSync('_data/spots').filter((f) => /^(us|pr)-.*\.json$/.test(f) && !f.endsWith('-planned.json')).map((f) => f.slice(0, -5));
let ok = 0, total = 0;
for (const dir of names) {
  const body = fs.readFileSync(`_data/spots/${dir}.json`);
  const r = await fetch(`${URL_}/storage/v1/object/gazetteer/${dir}/spots.json`, { method: 'POST', headers: { apikey: KEY, ...(KEY.startsWith('sb_') ? {} : { Authorization: `Bearer ${KEY}` }), 'Content-Type': 'application/json', 'x-upsert': 'true' }, body });
  const n = JSON.parse(body).spots.length; total += n;
  if (r.ok) ok++; else console.log(dir, r.status, (await r.text()).slice(0, 200));
  console.log(dir, n);
}
console.log(`${ok} of ${names.length} uploaded, ${total} places`);
