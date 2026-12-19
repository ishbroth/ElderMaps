// Tests the side method of the sea cut against the cells where the flood from sea points worked (and shows what it gives for the cells where the flood failed):
//   node _tools/sea-compare.mjs <dir> ...        for each: the sea share by the flood (the existing guide-shore picture) and by the side method, and how much of the picture they agree on
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { spawnSync } from 'node:child_process';
const ROOT = path.resolve(import.meta.dirname, '..'), BK = path.join(ROOT, '_data', 'atlas-bake');
const hand = JSON.parse(fs.readFileSync(path.join(ROOT, '_tools', 'gazetteer-hand.json'), 'utf8'));
const cells = {}; for (const l of Object.values(hand)) for (const c of l) if (c.dir) cells[c.dir] = c;
const extra = { 'us-wa-seattle-downtown': [47.60055, -122.35518, 47.61851, -122.32854], 'us-ak-anchorage-downtown': [61.21068, -149.91704, 61.22865, -149.87972], 'us-ca-san-diego-downtown-2km': [32.7070, -117.1782, 32.7250, -117.15686] };
for (const dir of process.argv.slice(2)) {
  const c = cells[dir], b = c ? [c.south, c.west, c.north, c.east] : extra[dir]; if (!b) { console.log(dir, 'no bounds'); continue; }
  const guide = path.join(BK, `${dir}-guide.png`), coast = guide + '.coast.json';
  if (!fs.existsSync(guide) || !fs.existsSync(coast)) { console.log(dir, 'no guide or coast file'); continue; }
  const out = path.join(BK, `${dir}-side-test.png`);
  const r = spawnSync('node', ['_tools/atlas-shore.mjs', guide, ...b.map(String), '18', `${(b[0] + b[2]) / 2},${(b[1] + b[3]) / 2}`, '0', out], { cwd: ROOT, encoding: 'utf8', env: { ...process.env, SEA_MODE: 'side', MAX_SEA: '1' } });
  const share = /by the side method ([0-9.]+)/.exec(r.stdout)?.[1] ?? '?';
  if (!fs.existsSync(out)) { console.log(dir.padEnd(44), 'side method wrote nothing', (r.stdout + r.stderr).slice(-120)); continue; }
  const flood = path.join(BK, `${dir}-guide-shore.png`);
  let agree = '-', fshare = '-';
  if (fs.existsSync(flood)) {
    const A = await sharp(flood).ensureAlpha().extractChannel(3).resize(400, 400, { fit: 'fill' }).raw().toBuffer(), B = await sharp(out).ensureAlpha().extractChannel(3).resize(400, 400, { fit: 'fill' }).raw().toBuffer();
    let same = 0, fs2 = 0; for (let i = 0; i < A.length; i++) { const a = A[i] < 128, bb = B[i] < 128; if (a === bb) same++; if (a) fs2++; }
    agree = (same / A.length * 100).toFixed(0) + '%'; fshare = (fs2 / A.length).toFixed(2);
  }
  console.log(dir.padEnd(44), 'sea share: flood', fshare, ' side', share, ' agree', agree);
}
