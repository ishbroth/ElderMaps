// The downtowns at 2 km, one after the other (each painting is ONE 4K image-model call, about $0.24; a cell that fails the structural checks gets ONE more try):
//   node _tools/render-downtowns-2km.mjs [metro id ...]      (none = every known downtown whose 2 km cell has been made)
// For each cell (the 2 km downtown cells of _data/hoods2/<metro>.json made by build-gazetteer-hoods2.mjs from the approved downtowns):
//   free:  shapes (build-world-pack) -> guide (atlas-paint) -> sea cut (atlas-shore) -> piers and ships (atlas-piers, atlas-pier-art: drawn in 3D)
//   paid:  the painting (atlas-ai-whole: the whole recipe, detail, roofs, water, piers and ships)
//   free:  the sea cut of the painting, the see-through water round ships (atlas-piers unwater), the checks (bake-qa), the tiles
// Nothing is uploaded here (upload from a plain shell afterwards); the cell is written into _tools/gazetteer-hand.json with its dir once it is made.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
const ROOT = path.resolve(import.meta.dirname, '..'), BK = path.join(ROOT, '_data', 'atlas-bake');
const known = JSON.parse(fs.readFileSync(path.join(ROOT, '_tools', 'gazetteer-known-downtowns.json'), 'utf8'));
const MANUAL = { 'us-wa-seattle:downtown': 'W', 'us-il-chicago:downtown': 'E' };
const notes = fs.existsSync(path.join(ROOT, '_tools', 'gazetteer-notes.json')) ? JSON.parse(fs.readFileSync(path.join(ROOT, '_tools', 'gazetteer-notes.json'), 'utf8')) : {};
const handF = path.join(ROOT, '_tools', 'gazetteer-hand.json');
const FIXES = fs.existsSync(path.join(ROOT, '_tools', 'gazetteer-shore-fixes.json')) ? JSON.parse(fs.readFileSync(path.join(ROOT, '_tools', 'gazetteer-shore-fixes.json'), 'utf8')) : {};   // (per cell: seeds set by hand, a thicker coast line, a road standing for a missing shoreline, a pier that sinks)
const run = (args, env = {}) => { const r = spawnSync('node', args, { cwd: ROOT, env: { ...process.env, ...env }, encoding: 'utf8', maxBuffer: 1 << 28 }); return { ok: r.status === 0, out: ((r.stdout ?? '') + (r.stderr ?? '')).trim() }; };
const only = process.argv.slice(2);
const KM = 111.32;
// the water seeds: a row of points just inside the cell's shore edge (the edge lies past the shore and the piers, so that strip is water)
function seedsFor(side, S, W, N, E) {
  if (!side) return '';
  const cx = Math.cos(((S + N) / 2) * Math.PI / 180), dLat = 0.04 / KM, dLng = 0.04 / (KM * cx), out = [];
  for (let k = 1; k <= 9; k++) {
    const t = k / 10, lat = S + (N - S) * t, lng = W + (E - W) * t;
    if (side === 'W') out.push([lat, W + dLng]); else if (side === 'E') out.push([lat, E - dLng]); else if (side === 'N') out.push([N - dLat, lng]); else if (side === 'S') out.push([S + dLat, lng]);
  }
  return out.map((p) => p[0].toFixed(5) + ',' + p[1].toFixed(5)).join(';');
}
const metros = Object.keys(known).filter((m) => !only.length || only.includes(m));
const summary = [];
for (const metro of metros) {
  const hf = path.join(ROOT, '_data', 'hoods2', metro + '.json');
  if (!fs.existsSync(hf)) { console.log('no district file yet:', metro); continue; }
  const cells = JSON.parse(fs.readFileSync(hf, 'utf8')).hoods.filter((h) => (h.fit || (process.env.ALLOW && h.id === 'downtown')) && (h.north - h.south) * KM > 1.9 && (h.north - h.south) * KM < 2.7);
  for (const c of cells) {
    const dir = `${metro}-${c.id}`, tag = `${metro}:${c.id}`;
    if (dir === 'us-ca-san-diego-downtown') { console.log('San Diego is made by hand (its own run)'); continue; }
    const an = known[metro].find((a) => a.id === c.id) ?? known[metro][0];
    const shore = MANUAL[tag] ?? an?.shore ?? null, style = c.style ?? 'imperial';
    const [S, W, N, E] = [c.south, c.west, c.north, c.east];
    const fx = FIXES[tag] ?? {}, seeds = fx.seeds ?? seedsFor(shore, S, W, N, E), sEnv = { SEA_MODE: fx.seaMode ?? 'auto', MAX_SEA: '0.8', ...(fx.coastW ? { COAST_W: String(fx.coastW) } : {}) };
    console.log('==', dir, style, 'shore', shore ?? '-', [S, W, N, E].join(' '));
    const P = (n) => path.join(BK, `${dir}-${n}`);
    // KEEP=1: a repaint of a picture that already exists keeps its shapes and its guide exactly as they are (only the painting, the cut and the tiles are made again)
    if (process.env.KEEP) { for (const f of ['ai.png', 'final.png', 'best.png', 'guide-shore.png', 'pier-guide.png']) fs.rmSync(P(f), { force: true }); } else
    for (const f of ['ai.png', 'final.png', 'guide.png', 'guide-shore.png', 'guide-clean.png', 'pier-guide.png', 'guide.png.coast.json', 'guide.png.piers.json', 'ai.png.coast.json']) fs.rmSync(P(f), { force: true });   // (the old 1.25 km pieces of this folder are not reused)
    if (!process.env.KEEP) fs.rmSync(path.join(ROOT, '_data', 'world-packs', dir + '.json'), { force: true });
    fs.rmSync(path.join(BK, 'tiles-' + dir), { recursive: true, force: true });
    // 1. shapes (asked up to three times; the painting is never paid for without them)
    let pk = null;
    if (process.env.KEEP && fs.existsSync(path.join(ROOT, '_data', 'world-packs', dir + '.json'))) pk = JSON.parse(fs.readFileSync(path.join(ROOT, '_data', 'world-packs', dir + '.json'), 'utf8'));
    for (let t = 0; t < 3 && !pk; t++) {
      const r = run(['_tools/build-world-pack.mjs', dir, String(S - 0.0025), String(W - 0.0025), String(N + 0.0025), String(E + 0.0025)]);
      const f = path.join(ROOT, '_data', 'world-packs', dir + '.json');
      if (r.ok && fs.existsSync(f)) { const j = JSON.parse(fs.readFileSync(f, 'utf8')); if (j.bldg.length + j.roads.length >= 200) pk = j; else fs.rmSync(f, { force: true }); }
    }
    if (!pk) { console.log('FAILED at shapes: nothing painted, nothing charged'); summary.push([dir, 'no shapes']); continue; }
    // 2. guide
    let r = process.env.KEEP && fs.existsSync(P('guide.png')) ? { ok: true, out: '' } : run(['_tools/atlas-paint.mjs', P('guide.png'), dir, String(S), String(W), String(N), String(E), '18']);
    if (!r.ok) { console.log('FAILED at guide', r.out.slice(-150)); summary.push([dir, 'no guide']); continue; }
    // 3. sea, piers and ships (a shore cell), or the plain guide
    let aiGuide = P('guide.png');
    if (seeds) {
      if (fx.roadProxy) { run(['_tools/atlas-shore.mjs', P('guide.png'), String(S), String(W), String(N), String(E), '18', seeds, '0', P('guide-shore.png')], { MAX_SEA: '1' }); run(['_tools/shore-proxy.mjs', dir, String(S), String(W), String(N), String(E), fx.roadProxy.name, fx.roadProxy.top, fx.roadProxy.bottom]); }
      r = run(['_tools/atlas-shore.mjs', P('guide.png'), String(S), String(W), String(N), String(E), '18', seeds, '0', P('guide-shore.png')], sEnv);
      if (!r.ok) { console.log('FAILED at the sea cut (nothing charged):', r.out.split('\n').slice(-2).join(' | ')); summary.push([dir, 'sea cut failed']); continue; }
      r = run(['_tools/atlas-piers.mjs', 'ring', P('guide.png'), String(S), String(W), String(N), String(E)]);
      if (r.ok) { const pa = run(['_tools/atlas-pier-art.mjs', 'prep', dir, String(S), String(W), String(N), String(E)], { SEEDS: seeds, ...sEnv }); if (pa.ok && fs.existsSync(P('pier-guide.png'))) aiGuide = P('pier-guide.png'); else aiGuide = P('guide-shore.png'); }
      else aiGuide = P('guide-shore.png');
    }
    // 4-6. painting, cut, checks: at most two tries
    let best = null;
    for (let attempt = 1; attempt <= 2; attempt++) {
      fs.rmSync(P('ai.png'), { force: true });
      const ai = run(['_tools/atlas-ai-whole.mjs', aiGuide, P('ai.png'), style, '4K'], { BG: '#86bfcb', NOTE: notes[dir] ?? '', ...(seeds ? {} : { NOSHIPS: '1' }) });
      if (!ai.ok || !fs.existsSync(P('ai.png'))) { console.log('painting failed', ai.out.slice(-150)); continue; }
      if (seeds) {
        if (fs.existsSync(P('guide.png.coast.json'))) fs.copyFileSync(P('guide.png.coast.json'), P('ai.png.coast.json'));
        const cut = run(['_tools/atlas-shore.mjs', P('ai.png'), String(S), String(W), String(N), String(E), '18', seeds, '0', P('final.png')], { ...sEnv, SEA_COLOUR: '1' });
        if (!cut.ok) { console.log('final cut failed', cut.out.slice(-150)); continue; }
        run(['_tools/atlas-piers.mjs', 'unwater', P('final.png'), P('guide.png'), String(S), String(W), String(N), String(E)]);
        if (fx.sink) run(['_tools/atlas-piers.mjs', 'sink', P('final.png'), P('guide.png'), String(S), String(W), String(N), String(E), fx.sink.edge, String(fx.sink.meters)]);   // (a pier the picture cuts off sinks into the water instead)
      } else fs.copyFileSync(P('ai.png'), P('final.png'));
      { const sh = run(['_tools/ship-shrink.mjs', P('final.png'), P('guide.png'), String(S), String(W), String(N), String(E), P('final-shrunk.png')]); if (sh.ok && fs.existsSync(P('final-shrunk.png'))) { fs.copyFileSync(P('final-shrunk.png'), P('final.png')); fs.rmSync(P('final-shrunk.png'), { force: true }); const m = /(d+) ship(s) shrunk/.exec(sh.out); if (m && m[1] !== '0') console.log('  ships shrunk:', m[1]); } }
      const qa = run(['_tools/bake-qa.mjs', 'qa', dir, P('final.png'), path.join(ROOT, '_data', 'style-refs', '_sd-v7.json'), String(S), String(W), String(N), String(E)]);
      // (the tone and greenery lines are for a style that has an approved reference: here only the structural checks count)
      const fails = qa.out.split('\n').filter((l) => l.startsWith('FAIL') && !/tone|greenery/.test(l));
      console.log(`  try ${attempt}: ${fails.length ? 'structural fails: ' + fails.map((l) => l.slice(5, 30).trim()).join(', ') : 'checks ok'}`);
      fs.writeFileSync(P(`qa-${attempt}.txt`), qa.out);
      if (!best || fails.length < best.fails) { fs.copyFileSync(P('final.png'), P('best.png')); best = { fails: fails.length, attempt }; }
      if (!fails.length) break;
    }
    if (!best) { summary.push([dir, 'no painting']); continue; }
    fs.copyFileSync(P('best.png'), P('final.png'));
    // 7. tiles and meta
    const tiles = path.join(BK, 'tiles-' + dir);
    const t = run(['_tools/atlas-tiles.mjs', P('final.png'), String(S), String(W), String(N), String(E), '18', tiles, '15']);
    if (!t.ok) { console.log('tiles failed', t.out.slice(-150)); summary.push([dir, 'tiles failed']); continue; }
    const mf = path.join(tiles, 'meta.json'), meta = JSON.parse(fs.readFileSync(mf, 'utf8')); meta.name = c.name; meta.look = style; meta.plottedBy = 'the ElderMaps Cartographers'; fs.writeFileSync(mf, JSON.stringify(meta));
    // the cell is now a painted one: in the hand file (so the districting keeps it) with its folder
    const hand = fs.existsSync(handF) ? JSON.parse(fs.readFileSync(handF, 'utf8')) : {};
    hand[metro] = (hand[metro] ?? []).filter((h) => h.id !== c.id); hand[metro].push({ id: c.id, name: c.name, south: S, west: W, north: N, east: E, dir, style });
    fs.writeFileSync(handF, JSON.stringify(hand, null, 1));
    console.log('DONE', dir, best.fails ? `(with ${best.fails} structural fail(s) after ${best.attempt} tries)` : '');
    summary.push([dir, best.fails ? `done, ${best.fails} fail(s)` : 'done']);
  }
}
console.log('SUMMARY\n' + summary.map((s) => s.join(': ')).join('\n'));
