// THE SIX TEST SQUARES (San Diego), painted before a change to the renderer goes live: coast, open water, a downtown's neighbour and two other peoples. Nothing is uploaded or charged
// (about $0.25 a square). Results are in _data/render-tests/: the log and a view of each.
//   node _tools/render-tests.mjs [hood id ...]
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import sharp from 'sharp';
const HOODS = process.argv.length > 2 ? process.argv.slice(2) : ['glorietta-bay', 'coronado-beaches', 'coronado-ferry-landing', 'middletown', 'mercado-district', 'five-points'];
const OUT = '_data/render-tests';
fs.mkdirSync(OUT, { recursive: true });
for (const h of HOODS) {
  const r = spawnSync(process.execPath, ['_tools/render-worker.mjs', '--try', 'us-ca-san-diego', h], { env: { ...process.env, GUIDE_ROOFS: '1' }, encoding: 'utf8', maxBuffer: 1 << 28 }), log = (r.stdout ?? '') + (r.stderr ?? '');
  fs.writeFileSync(`${OUT}/${h}.log`, log);
  const f = ['final', 'ai'].map((n) => `_data/atlas-bake/us-ca-san-diego-${h}-${n}.png`).find((x) => fs.existsSync(x));
  if (f) { const pic = await sharp(f).resize(1400, 1400, { fit: 'inside' }).png().toBuffer(), m = await sharp(pic).metadata(); await sharp({ create: { width: m.width, height: m.height, channels: 4, background: '#3a6a7a' } }).composite([{ input: pic }]).jpeg({ quality: 88 }).toFile(`${OUT}/${h}.jpg`); }
  console.log(h, log.split('\n').filter((l) => /^result|^ +(LAYOUT|STYLE|GRID)/.test(l)).map((l) => l.trim().slice(0, 110)).join(' | '));
}
