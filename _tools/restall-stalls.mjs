// Adds the street life to every finished downtown by feeding the finished picture back (atlas-add-stalls), then matching the colour to the original and keying the sea (atlas-match-colour, atlas-key-sea).
// Each result is written to _data/atlas-bake/<dir>-stalls-final.png (the published picture is not touched), with a check line: how much of the picture changed and how different its overall colour is.
//   node _tools/restall-stalls.mjs <cells.json> [dir ...]      (3 at a time; each about $0.24)
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import sharp from 'sharp';
const ROOT = path.resolve(import.meta.dirname, '..'), BK = path.join(ROOT, '_data', 'atlas-bake'), BAK = path.join(ROOT, '_data', 'art-backups', 'gazetteer-pre-markets');
fs.mkdirSync(BAK, { recursive: true });
const cells = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')), only = process.argv.slice(3);
const run = (args) => new Promise((res) => { const p = spawn('node', args, { cwd: ROOT }); let out = ''; p.stdout.on('data', (d) => (out += d)); p.stderr.on('data', (d) => (out += d)); p.on('close', (c) => res({ ok: c === 0, out })); });
const stats = async (f) => (await sharp(f, { limitInputPixels: false }).flatten({ background: '#000' }).resize(300, 300, { fit: 'fill' }).stats()).channels.slice(0, 3).map((c) => c.mean);
async function one([dir, S, W, N, E, name, style]) {
  const old = path.join(BK, `${dir}-final.png`), saved = path.join(BAK, `${dir}-final.png`);
  if (!fs.existsSync(saved)) fs.copyFileSync(old, saved);
  const edit = path.join(BK, `${dir}-stalls-edit.png`), matched = path.join(BK, `${dir}-stalls-matched.png`), fin = path.join(BK, `${dir}-stalls-final.png`);
  if (fs.existsSync(fin) && !process.env.REDO) return `${dir}: have`;
  let r = { ok: true, out: '' };
  if (!fs.existsSync(edit) || process.env.NEWEDIT) { r = await run(['_tools/atlas-add-stalls.mjs', saved, edit, style]); if (!r.ok) { r = await run(['_tools/atlas-add-stalls.mjs', saved, edit, style]); if (!r.ok) return `${dir}: EDIT FAILED ${r.out.slice(-120)}`; } }   // (an edit already made is kept: only the colour match and the sea cut are done again, free)
  r = await run(['_tools/atlas-match-colour.mjs', saved, edit, matched]); if (!r.ok) return `${dir}: MATCH FAILED ${r.out.slice(-120)}`;
  r = await run(['_tools/atlas-key-sea.mjs', saved, matched, fin]); if (!r.ok) return `${dir}: KEY FAILED ${r.out.slice(-120)}`;
  const a = await stats(saved), b = await stats(fin), d = Math.max(...a.map((v, i) => Math.abs(v - b[i])));
  return `${dir}: done (colour shift ${d.toFixed(1)}) ${r.out.split('\n').find((l) => l.startsWith('sea cut')) ?? ''}`;
}
const list = cells.filter((c) => !only.length || only.includes(c[0]));
let i = 0; const results = [];
await Promise.all([0, 1, 2].map(async () => { while (i < list.length) { const c = list[i++]; const t = await one(c); console.log(t); results.push(t); } }));
console.log('STALLS-DONE', results.filter((t) => /FAILED/.test(t)).length, 'failed');
