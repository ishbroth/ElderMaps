// Where a little person is hidden behind a building of a Viviograph picture: the buildings of the pack are drawn as tall bodies seen a little from the side (atlas-paint: the roof is lifted up the picture by
// height x 1.9 x 0.5), so the space a building covers is its outline swept up the picture by its height. This bakes that into a small grey picture (2 m a pixel, white = hidden, a little blurred so the
// change is gradual) kept beside the picture as gazetteer/<dir>/hide.png. The paint's height rule is repeated here exactly (storeys x 3.3 m, else a guess from the building's size).
//   node _tools/build-folk-hide.mjs [dir ...]      (none = every folk.json made by build-folk-paths.mjs)  ->  _data/folk/<dir>-hide.png
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { shifter } from './route-shift.mjs';
const ROOT = path.resolve(import.meta.dirname, '..'), OUT = path.join(ROOT, '_data', 'folk');
const only = process.argv.slice(2);
const dirs = (only.length ? only : fs.readdirSync(OUT).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5))).filter((d) => fs.existsSync(path.join(ROOT, '_data', 'world-packs', d + '.json')));
const M = 2;   // metres a pixel
const hash = (n) => { const t = Math.sin(n * 127.1 + 311.7) * 43758.5453; return t - Math.floor(t); };
const areaOf = (p) => { let a = 0; for (let i = 0; i < p.length; i++) { const [x1, y1] = p[i], [x2, y2] = p[(i + 1) % p.length]; a += x1 * y2 - x2 * y1; } return Math.abs(a) / 2; };
/** Fills a polygon (even-odd) into the mask: points in pixel units. */
function fill(mask, W, H, poly) {
  let y0 = Infinity, y1 = -Infinity; for (const p of poly) { y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
  for (let y = Math.max(0, Math.floor(y0)); y <= Math.min(H - 1, Math.ceil(y1)); y++) {
    const xs = []; const yc = y + 0.5;
    for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; if ((a[1] <= yc && b[1] > yc) || (b[1] <= yc && a[1] > yc)) xs.push(a[0] + ((yc - a[1]) / (b[1] - a[1])) * (b[0] - a[0])); }
    xs.sort((p, q) => p - q);
    for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.max(0, Math.ceil(xs[k] - 0.5)); x <= Math.min(W - 1, Math.floor(xs[k + 1] - 0.5)); x++) mask[y * W + x] = 255;
  }
}
for (const dir of dirs) {
  const pack = JSON.parse(fs.readFileSync(path.join(ROOT, '_data', 'world-packs', dir + '.json'), 'utf8')), folk = JSON.parse(fs.readFileSync(path.join(OUT, dir + '.json'), 'utf8'));
  const [S, Wl, N, E] = folk.bounds ?? [pack.o[0] / 1e5, pack.o[1] / 1e5, 0, 0];
  const lat0 = (S + N) / 2, kx = 111320 * Math.cos((lat0 * Math.PI) / 180), ky = 111320;
  const wM = (E - Wl) * kx, hM = (N - S) * ky, W = Math.ceil(wM / M), H = Math.ceil(hM / M), mask = new Uint8Array(W * H);
  // a point of the pack (1e-5 degrees from its origin) in mask pixels: x to the right, y down (north at the top)
  const move = shifter(dir);   // (where the painting shows it)
  const toPx = (x, y) => { const [la, lo] = move((pack.o[0] + y) / 1e5, (pack.o[1] + x) / 1e5); return [(lo - Wl) * kx / M, (N - la) * ky / M]; };
  let n = 0;
  pack.bldg.forEach((r, id) => {
    const levels = r[0], pts = []; let x = r[2], y = r[3]; pts.push([x, y]);
    for (let k = 4; k + 1 < r.length; k += 2) { x += r[k]; y += r[k + 1]; pts.push([x, y]); }
    if (pts.length < 3) return;
    const px = pts.map(([a, b]) => toPx(a, b)), ar = areaOf(px) * M * M;
    if (ar < 12) return;
    const lv = levels > 0 ? levels : 0, h = Math.min(190, lv ? lv * 3.3 : 5.5 + hash(id) * 5 + Math.min(ar, 1500) / 260);
    const up = (h * 1.9 * 0.5) / M;   // how far the roof is lifted up the picture, in pixels
    for (let i = 0; i < px.length; i++) { const a = px[i], c = px[(i + 1) % px.length]; fill(mask, W, H, [a, c, [c[0], c[1] - up], [a[0], a[1] - up]]); }
    fill(mask, W, H, px.map(([a, b]) => [a, b - up]));
    n++;
  });
  // the buildings' own ground is not walked on: it stays hidden too; a little blur so a person fades behind a wall and comes out the other side
  await sharp(mask, { raw: { width: W, height: H, channels: 1 } }).blur(1.6).png({ palette: false }).toFile(path.join(OUT, dir + '-hide.png'));
  let hid = 0; for (let i = 0; i < mask.length; i++) if (mask[i]) hid++;
  console.log(dir, W + 'x' + H, n, 'buildings', (100 * hid / mask.length).toFixed(0) + '% hidden');
}
