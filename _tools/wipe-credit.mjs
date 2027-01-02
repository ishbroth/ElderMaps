// Takes the owner's name off every neighbourhood picture that is not a downtown (New York's are Times Square and the Financial District),
// leaving the picture as it is: the first traveller to buy it from then on is credited (supabase/functions/town-legend).
//   node _tools/wipe-credit.mjs "<character name>"        lists what would change
//   node _tools/wipe-credit.mjs "<character name>" go     changes it (the old meta.json files are kept in _data/art-backups/credit-wiped/)
import fs from 'node:fs';
const env = Object.fromEntries(fs.readFileSync('.env.local', 'utf8').split(/\r?\n/).filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim().replace(/"/g, '')]));
const U = env.SUPABASE_URL || env.VITE_SUPABASE_URL, K = env.SUPABASE_SERVICE_KEY, AUTH = { apikey: K, Authorization: 'Bearer ' + K };
const [name, go] = process.argv.slice(2);
if (!name) throw new Error('whose name?');
const keeps = (dir) => (/-downtown$/.test(dir) && !/-(east|west|north|south)-downtown$/.test(dir)) || ['us-ny-new-york-city-times-square', 'us-ny-new-york-city-financial-district'].includes(dir);
const all = await (await fetch(U + '/storage/v1/object/list/gazetteer', { method: 'POST', headers: { ...AUTH, 'Content-Type': 'application/json' }, body: JSON.stringify({ prefix: '', limit: 1000 }) })).json();
const kept = [], wiped = [];
for (const dir of all.filter((x) => !x.id).map((x) => x.name)) {
  const r = await fetch(`${U}/storage/v1/object/public/gazetteer/${dir}/meta.json?t=${Date.now()}`);
  if (!r.ok) continue;
  const raw = await r.text(), meta = JSON.parse(raw);
  if (meta.plottedBy !== name) continue;
  if (keeps(dir)) { kept.push(dir); continue; }
  if (go === 'go') {
    const bk = '_data/art-backups/credit-wiped'; fs.mkdirSync(bk, { recursive: true }); fs.writeFileSync(`${bk}/${dir}-${Date.now()}.json`, raw);
    delete meta.plottedBy;
    const w = await fetch(`${U}/storage/v1/object/gazetteer/${dir}/meta.json`, { method: 'POST', headers: { ...AUTH, 'Content-Type': 'application/json', 'x-upsert': 'true', 'cache-control': 'no-cache' }, body: JSON.stringify(meta) });
    if (!w.ok) { console.log('NOT changed:', dir, w.status); continue; }
  }
  wiped.push(dir);
}
console.log(`${go === 'go' ? 'wiped' : 'would wipe'} ${wiped.length}:\n  ${wiped.join('\n  ')}\nkeeps the name ${kept.length}:\n  ${kept.join('\n  ')}`);
