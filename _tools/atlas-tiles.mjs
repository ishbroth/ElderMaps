// Cuts a baked atlas picture into map tiles on the SAME grid as the Google map (Web Mercator, 256 px, z/x/y), so it can be laid on the map as an overlay: tiles where the neighbourhood was rendered, nothing elsewhere (the plat shows through).
//   node _tools/atlas-tiles.mjs <baked.png> <south> <west> <north> <east> <zoom> <out dir> [lowest zoom=15]     e.g.  _data/atlas-bake/sd-z18.png 32.7030 -117.1800 32.7260 -117.1500 18 public/atlas/tiles/us-ca-san-diego-downtown
// Writes <out>/<z>/<x>/<y>.webp (empty tiles are left out) and <out>/meta.json  { zoom, minZoom, bounds, tiles: { z: [x0, y0, x1, y1] } }.
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const [src, S, W, N, E, ZS, out, lowArg = '15'] = process.argv.slice(2);
const south = Number(S), west = Number(W), north = Number(N), east = Number(E), Z = Number(ZS), LOW = Number(lowArg);
const T = 256;
const WORLD = T * 2 ** Z;
const wx = (lng) => ((lng + 180) / 360) * WORLD;
const wy = (lat) => { const s = Math.sin((lat * Math.PI) / 180); return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * WORLD; };
const x0 = Math.floor(wx(west)), y0 = Math.floor(wy(north));   // (the same corner the bake used)
const meta = await sharp(src).metadata();
// the picture, set on a canvas whose corner is on the tile grid
const tx0 = Math.floor(x0 / T), ty0 = Math.floor(y0 / T), tx1 = Math.floor((x0 + meta.width - 1) / T), ty1 = Math.floor((y0 + meta.height - 1) / T);
const CW = (tx1 - tx0 + 1) * T, CH = (ty1 - ty0 + 1) * T;
let big = await sharp({ create: { width: CW, height: CH, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite([{ input: await sharp(src).png().toBuffer(), left: x0 - tx0 * T, top: y0 - ty0 * T }]).png().toBuffer();
fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
const tiles = {}; let bytes = 0, count = 0;
for (let z = Z; z >= LOW; z--) {
  const f = 2 ** (Z - z), w = Math.ceil(CW / f), h = Math.ceil(CH / f);
  const img = f === 1 ? big : await sharp(big).resize(w, h, { kernel: 'lanczos3' }).png().toBuffer();
  const ax0 = Math.floor(tx0 / f), ay0 = Math.floor(ty0 / f);
  // (at a coarser level the tile grid is aligned to f tiles of the finest: pad so that its corner is a multiple)
  const padL = (tx0 - ax0 * f) * T / f, padT = (ty0 - ay0 * f) * T / f;
  const cols = Math.ceil((padL + w) / T), rows = Math.ceil((padT + h) / T);
  const canvas = await sharp({ create: { width: cols * T, height: rows * T, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite([{ input: img, left: Math.round(padL), top: Math.round(padT) }]).png().toBuffer();
  let mnx = 1e9, mny = 1e9, mxx = -1, mxy = -1;
  for (let ty = 0; ty < rows; ty++) for (let tx = 0; tx < cols; tx++) {
    const raw = await sharp(canvas).extract({ left: tx * T, top: ty * T, width: T, height: T }).ensureAlpha().raw().toBuffer();
    let any = false; for (let i = 3; i < raw.length; i += 4) if (raw[i] > 8) { any = true; break; }
    if (!any) continue;
    const X = ax0 + tx, Y = ay0 + ty, dir = path.join(out, String(z), String(X)); fs.mkdirSync(dir, { recursive: true });
    const b = await sharp(raw, { raw: { width: T, height: T, channels: 4 } }).webp({ quality: 82, alphaQuality: 90 }).toBuffer();
    fs.writeFileSync(path.join(dir, `${Y}.webp`), b); bytes += b.length; count++;
    mnx = Math.min(mnx, X); mny = Math.min(mny, Y); mxx = Math.max(mxx, X); mxy = Math.max(mxy, Y);
  }
  tiles[z] = [mnx, mny, mxx, mxy];
  console.log('zoom', z, 'tiles', tiles[z]);
}
fs.writeFileSync(path.join(out, 'meta.json'), JSON.stringify({ zoom: Z, minZoom: LOW, bounds: { south, west, north, east }, tiles }));
console.log('tiles', count, 'MB', (bytes / 1e6).toFixed(1));
