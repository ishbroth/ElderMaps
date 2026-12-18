// One Gazetteer neighbourhood, start to finish (one 4K image-model call, about $0.24):
//   node _tools/render-hood.mjs <metroId> <hoodId> <style> <south> <west> <north> <east> "<name>" "<sea seeds lat,lng;lat,lng>" [neighbours "file|side,file|side"]
//   1. the shapes of the area from OpenStreetMap (build-world-pack.mjs)          2. the guide picture (atlas-paint.mjs, headless Chrome)
//   3. the sea cut out of the guide (atlas-shore.mjs, if there are sea seeds)    4. ONE painting of the whole neighbourhood (atlas-ai-whole.mjs)
//   5. the sea cut out of the painting                                           6. map tiles (atlas-tiles.mjs)       7. meta.json, upload to the bucket
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
const ROOT = path.resolve(import.meta.dirname, '..');
const [metro, hood, style, S, W, N, E, name, seeds = '', neighbours = ''] = process.argv.slice(2);
if (!metro || !hood || !E) { console.log('usage: <metroId> <hoodId> <style> S W N E "<name>" ["seeds"] ["neighbours"]'); process.exit(1); }
const dir = `${metro}-${hood}`, BK = path.join(ROOT, '_data', 'atlas-bake'); fs.mkdirSync(BK, { recursive: true });
const ref = 'spzkqfjdbzdbjemolhlx', Z = '18';
const run = (label, args, env = {}) => {
  console.log('==', label);
  const r = spawnSync('node', args, { cwd: ROOT, env: { ...process.env, ...env }, encoding: 'utf8', maxBuffer: 1 << 28 });
  const tail = ((r.stdout ?? '') + (r.stderr ?? '')).trim().split('\n').slice(-4).join('\n');
  console.log(tail);
  if (r.status !== 0) { console.log('FAILED at', label); process.exit(1); }
};
const pad = 0.0025, s = Number(S), w = Number(W), n = Number(N), e = Number(E);
const pack = path.join(ROOT, '_data', 'world-packs', dir + '.json');
// (the shapes of the place are asked for up to three times, and the painting is NEVER paid for without them: a place painted from an empty pack is only an invented scene, not the real streets and buildings)
for (let attempt = 0; attempt < 3; attempt++) {
  if (!fs.existsSync(pack)) {
    const sp = spawnSync('node', ['_tools/build-world-pack.mjs', dir, String(s - pad), String(w - pad), String(n + pad), String(e + pad)], { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28 });
    console.log(((sp.stdout ?? '') + (sp.stderr ?? '')).trim().split('\n').slice(-2).join('\n'));
    if (sp.status !== 0) { if (attempt === 2) { console.log('FAILED at shapes: nothing was painted and nothing was charged'); process.exit(1); } continue; }
  }
  const pk = JSON.parse(fs.readFileSync(pack, 'utf8'));
  if (pk.bldg.length + pk.roads.length >= 200) break;
  console.log('SHAPES EMPTY OR PARTIAL (' + pk.bldg.length + ' buildings, ' + pk.roads.length + ' roads): trying again');
  fs.rmSync(pack, { force: true });
  if (attempt === 2) { console.log('FAILED at shapes: nothing was painted and nothing was charged'); process.exit(1); }
}
// (a note for one cell's painting, e.g. which water it has: _tools/gazetteer-notes.json)
const NOTES = fs.existsSync(path.join(ROOT, '_tools', 'gazetteer-notes.json')) ? JSON.parse(fs.readFileSync(path.join(ROOT, '_tools', 'gazetteer-notes.json'), 'utf8')) : {};
const guide = path.join(BK, dir + '-guide.png'), guideShore = path.join(BK, dir + '-guide-shore.png'), ai = path.join(BK, dir + '-ai.png'), fin = path.join(BK, dir + '-final.png'), tiles = path.join(BK, 'tiles-' + dir);
if (!fs.existsSync(guide)) run('guide', ['_tools/atlas-paint.mjs', guide, dir, S, W, N, E, Z]);
let useGuide = guide;
if (seeds) { run('sea out of the guide', ['_tools/atlas-shore.mjs', guide, S, W, N, E, Z, seeds, '0', guideShore]); useGuide = guideShore; }
if (!fs.existsSync(ai)) run('painting (paid, one call)', ['_tools/atlas-ai-whole.mjs', useGuide, ai, style, '4K'], { BG: '#86bfcb', NEIGHBOURS: neighbours, NOTE: NOTES[dir] ?? '' });
if (seeds) {
  if (fs.existsSync(guide + '.coast.json')) fs.copyFileSync(guide + '.coast.json', ai + '.coast.json');
  run('sea out of the painting', ['_tools/atlas-shore.mjs', ai, S, W, N, E, Z, seeds, '0', fin]);
} else fs.copyFileSync(ai, fin);
run('tiles', ['_tools/atlas-tiles.mjs', fin, S, W, N, E, Z, tiles, '15']);
const mf = path.join(tiles, 'meta.json'), meta = JSON.parse(fs.readFileSync(mf, 'utf8'));
meta.name = name; meta.look = style; meta.plottedBy = 'the ElderMaps Cartographers'; fs.writeFileSync(mf, JSON.stringify(meta));
// (the bucket refuses to overwrite a file that is there: "Duplicate". A neighbourhood re-rendered in the same folder is removed first.)
spawnSync(`npx --yes supabase storage rm --remote=${ref} --yes --experimental -r ss:///gazetteer/${dir}`, { cwd: ROOT, encoding: 'utf8', shell: true });
const up = spawnSync(`npx --yes supabase storage cp --remote=${ref} --yes --experimental -r -j 8 "${tiles}" ss:///gazetteer/${dir}`, { cwd: ROOT, encoding: 'utf8', shell: true });
// (the storage tool refuses to upload from a program running in the background: the picture is made and cut either way, and is uploaded afterwards from a plain command)
if (!(up.stdout + up.stderr).includes('"uploaded"')) { console.log('UPLOAD PENDING: upload ' + tiles + ' to ss:///gazetteer/' + dir + ' by hand'); }
console.log((up.stdout + up.stderr).trim().split('\n').slice(-1)[0]?.slice(0, 100));
console.log('DONE', dir);
