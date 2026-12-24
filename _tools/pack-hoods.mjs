// Packs every city's new neighbourhoods (_data/hoods2/<metro>.json) into the small form of src/lib/hoodsPack.ts, checks that each file reads back the same, and writes _data/hoods-pack/<metro>.json.
//   node _tools/pack-hoods.mjs [--since=<ms>] [--upload] [metro id ...]
//   --upload: copies the folder to the bucket (gazetteer/hoods/), where the app and the town-legend function read it.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { balanceFile } from './balance-hoods.mjs';
const ROOT = path.resolve(import.meta.dirname, '..'), IN = path.join(ROOT, '_data', 'hoods2'), OUT = path.join(ROOT, '_data', 'hoods-pack'); fs.mkdirSync(OUT, { recursive: true });
const args = process.argv.slice(2), since = Number((args.find((a) => a.startsWith('--since=')) ?? '--since=0').slice(8)), only = args.filter((a) => !a.startsWith('--'));
const slugOf = (s) => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'hood';
const U = 1e5;
function pack(hoods) {
  const st = [], o = [Math.round(Math.min(...hoods.map((h) => h.south)) * U), Math.round(Math.min(...hoods.map((h) => h.west)) * U)];
  const h = hoods.map((c) => {
    let si = st.indexOf(c.style ?? 'imperial'); if (si < 0) { st.push(c.style ?? 'imperial'); si = st.length - 1; }
    const s = Math.round(c.south * U), w = Math.round(c.west * U), row = [c.name, s - o[0], w - o[1], Math.round(c.north * U) - s, Math.round(c.east * U) - w, si];
    if (c.dir || c.id !== slugOf(c.name)) { row.push(c.dir ?? 0); if (c.id !== slugOf(c.name)) row.push(c.id); }
    return row;
  });
  return { v: 2, st, o, h };
}
function unpack(p) {
  return p.h.map((r) => { const s = (p.o[0] + r[1]) / U, w = (p.o[1] + r[2]) / U; const c = { id: r[7] || slugOf(r[0]), name: r[0], south: +s.toFixed(5), west: +w.toFixed(5), north: +(s + r[3] / U).toFixed(5), east: +(w + r[4] / U).toFixed(5), style: p.st[r[5]] }; if (r[6]) c.dir = r[6]; return c; });
}
let n = 0, before = 0, after = 0, bad = 0;
for (const f of fs.readdirSync(IN)) {
  const id = f.slice(0, -5);
  if (only.length && !only.includes(id)) continue;
  const p = path.join(IN, f), st = fs.statSync(p); if (st.mtimeMs <= since) continue;
  const hoods = JSON.parse(fs.readFileSync(p, 'utf8')).hoods.map(({ shift, fit, ...h }) => h);
  balanceFile({ hoods }, f.replace(/\.json$/, ''));   // (the district rule: at least 60% home style)
  const packed = pack(hoods), back = unpack(packed);
  const same = back.length === hoods.length && hoods.every((h, i) => ['id', 'name', 'south', 'west', 'north', 'east', 'dir', 'style'].every((k) => (h[k] ?? undefined) === (back[i][k] ?? undefined)));
  if (!same) { bad++; console.log('MISMATCH', id); continue; }
  const text = JSON.stringify(packed); fs.writeFileSync(path.join(OUT, f), text);
  n++; before += st.size; after += text.length;
}
console.log({ packed: n, bad, mbBefore: +(before / 1e6).toFixed(1), mbAfter: +(after / 1e6).toFixed(1) });
if (args.includes('--upload') && !bad) {
  const r = spawnSync(`npx --yes supabase storage cp --remote=spzkqfjdbzdbjemolhlx --yes --experimental -r -j 8 "${OUT}" ss:///gazetteer/hoods`, { cwd: ROOT, encoding: 'utf8', shell: true });
  console.log((r.stdout + r.stderr).includes('"uploaded"') ? 'uploaded' : 'UPLOAD FAILED: ' + (r.stdout + r.stderr).trim().slice(-300));
}
