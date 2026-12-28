// Checks a finished Viviograph painting against the REAL water of its cell, in both directions (read-only: it never changes the picture, so it costs nothing in size, load time or money):
//   node _tools/atlas-check.mjs <final.png> <packId> <south> <west> <north> <east> [debug.png]
//   - real water painted as land (sand, pavement, ground): the share of the real water that does not look like water in the painting
//   - land painted as water (a lake or pond where there is none): large connected patches of water-looking paint that are not real water
// Prints one line: CHECK <ok|FAIL> missing=<share of real water not painted as water> invented=<share of the picture that is invented water in big patches>
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const [src, packId, S, W, N, E, debug] = process.argv.slice(2);
const south = Number(S), west = Number(W), north = Number(N), east = Number(E), Z = 18, UNIT = 1e5;
const WORLD = 256 * 2 ** Z;
const wx = (lng) => ((lng + 180) / 360) * WORLD;
const wy = (lat) => { const s = Math.sin((lat * Math.PI) / 180); return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * WORLD; };
const x0 = wx(west), y0 = wy(north);
const meta = await sharp(src).metadata();
const K = 8, mw = Math.ceil(meta.width / K), mh = Math.ceil(meta.height / K);
const pack = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, '..', '_data', 'world-packs', packId + '.json'), 'utf8'));
// the real water: the water areas of the pack (kind 5), drawn as filled shapes
const polys = [];
for (const a of pack.areas) {
  if (a[0] !== 5) continue;
  let x = 0, y = 0; const pts = [];
  for (let i = 1; i + 1 < a.length; i += 2) { x = i === 1 ? a[i] : x + a[i]; y = i === 1 ? a[i + 1] : y + a[i + 1]; pts.push([(pack.o[1] + x) / UNIT, (pack.o[0] + y) / UNIT]); }
  if (pts.length >= 3) polys.push(pts.map(([lon, lat]) => `${((wx(lon) - x0) / K).toFixed(1)},${((wy(lat) - y0) / K).toFixed(1)}`).join(' '));
}
const maskSvg = `<svg width="${mw}" height="${mh}" xmlns="http://www.w3.org/2000/svg"><rect width="${mw}" height="${mh}" fill="#000"/>${polys.map((p) => `<polygon points="${p}" fill="#fff" stroke="#fff" stroke-width="1"/>`).join('')}</svg>`;
const real = await sharp(Buffer.from(maskSvg)).greyscale().raw().toBuffer();
// the painting, at the same small size; water looks like water when it is blue or blue-green and not dark
const px = await sharp(src).resize(mw, mh, { fit: 'fill' }).removeAlpha().raw().toBuffer();
const wet = new Uint8Array(mw * mh);
for (let i = 0; i < mw * mh; i++) { const r = px[i * 3], g = px[i * 3 + 1], b = px[i * 3 + 2]; wet[i] = b > r + 14 && b > 90 && g > r - 4 && b >= g - 30 ? 1 : 0; }
let realN = 0, missing = 0;
for (let i = 0; i < mw * mh; i++) if (real[i] > 128) { realN++; if (!wet[i]) missing++; }
// invented water: connected patches of water-looking paint that are not real water, only the big ones (a roof, a pool or a fountain is small)
const BIG = 56;   // (a patch of about 60 x 60 painted pixels at full size)
const lab = new Int32Array(mw * mh); let invented = 0; const bigIdx = [];
for (let i = 0; i < mw * mh; i++) {
  if (!wet[i] || real[i] > 128 || lab[i]) continue;
  const st = [i]; lab[i] = 1; const mem = [];
  while (st.length) { const c = st.pop(); mem.push(c); const cx = c % mw, cy = (c / mw) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = cx + dx, ny = cy + dy; if (nx < 0 || ny < 0 || nx >= mw || ny >= mh) continue; const n = ny * mw + nx; if (wet[n] && real[n] <= 128 && !lab[n]) { lab[n] = 1; st.push(n); } } }
  if (mem.length >= BIG) { invented += mem.length; bigIdx.push(...mem); }
}
const missShare = realN ? missing / realN : 0, invShare = invented / (mw * mh), realShare = realN / (mw * mh);
const bad = (realShare > 0.01 && missShare > 0.35) || invShare > 0.02;
console.log(`CHECK ${bad ? 'FAIL' : 'ok'} real=${(realShare * 100).toFixed(1)}% missing=${(missShare * 100).toFixed(0)}% invented=${(invShare * 100).toFixed(1)}%`);
if (debug) {
  // red: real water painted as land; yellow: invented water; blue tint: real water painted as water
  const out = Buffer.from(px);
  for (let i = 0; i < mw * mh; i++) if (real[i] > 128) { const j = i * 3; if (wet[i]) { out[j] = out[j] * 0.5; out[j + 2] = Math.min(255, out[j + 2] + 90); } else { out[j] = 255; out[j + 1] = 0; out[j + 2] = 0; } }
  for (const i of bigIdx) { const j = i * 3; out[j] = 255; out[j + 1] = 230; out[j + 2] = 0; }
  await sharp(out, { raw: { width: mw, height: mh, channels: 3 } }).resize(mw * 2, mh * 2, { kernel: 'nearest' }).png().toFile(debug);
}
