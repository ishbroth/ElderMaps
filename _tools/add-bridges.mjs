// The real bridges laid over a finished picture, on their true lines (the sea cut takes them out of the map guide, so a painted square would otherwise have none):
// every bridge that stands over the water of this square, the whole of it with its approaches over land, and every very long one.
//   node _tools/add-bridges.mjs <picture.png> <guide-shore.png> <south> <west> <north> <east>     (exit 75: map servers busy)
import fs from 'node:fs';
import sharp from 'sharp';
import { worldOf } from './ocean.mjs';
import { bridgeLayer } from './bridge.mjs';
sharp.cache(false);
const [pic, shore, S, W_, N, E] = process.argv.slice(2);
const south = Number(S), west = Number(W_), north = Number(N), east = Number(E);
const { width: W, height: H } = await sharp(pic).metadata();
const alpha = await sharp(shore).ensureAlpha().extractChannel(3).resize(W, H, { fit: 'fill' }).toColourspace('b-w').raw().toBuffer();
const [x0, y0] = worldOf(north, west), M = (worldOf(north, east)[0] - x0) / ((east - west) * 111320 * Math.cos((north * Math.PI) / 180));
const bb = `${south - 0.003},${west - 0.003},${north + 0.003},${east + 0.003}`;
let ways = null;
for (let t = 0; t < 6 && !ways; t++) {
  const url = ['https://maps.mail.ru/osm/tools/overpass/api/interpreter', 'https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'][t % 3];
  try { const r = await fetch(url, { method: 'POST', body: 'data=' + encodeURIComponent(`[out:json][timeout:60];(way["bridge"]["bridge"!="no"]["highway"](${bb}););out geom;`), headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'atlas-sea/1.0' }, signal: AbortSignal.timeout(90000) }); const j = r.ok ? await r.json() : null; if (j && !j.remark) ways = j.elements.filter((e) => e.geometry); } catch { /* the next mirror */ }
}
if (!ways) { console.log('busy'); process.exit(75); }
// ways that share an end are one bridge
const root = ways.map((_, i) => i), find = (i) => (root[i] === i ? i : (root[i] = find(root[i]))), ends = new Map();
ways.forEach((w, i) => { for (const p of [w.geometry[0], w.geometry[w.geometry.length - 1]]) { const k = p.lat + ',' + p.lon; if (ends.has(k)) root[find(i)] = find(ends.get(k)); else ends.set(k, i); } });
const lines = ways.map((w) => w.geometry.map((p) => { const [x, y] = worldOf(p.lat, p.lon); return [x - x0, y - y0]; }));
const wet = new Set(), length = new Map();
lines.forEach((l, i) => {
  const c = find(i);
  for (let j = 0; j + 1 < l.length; j++) {
    const d = Math.hypot(l[j + 1][0] - l[j][0], l[j + 1][1] - l[j][1]); length.set(c, (length.get(c) ?? 0) + d / M);
    for (let k = 0; k <= d; k += 4) { const x = Math.floor(l[j][0] + ((l[j + 1][0] - l[j][0]) * k) / (d || 1)), y = Math.floor(l[j][1] + ((l[j + 1][1] - l[j][1]) * k) / (d || 1)); if (x >= 0 && y >= 0 && x < W && y < H && alpha[y * W + x] < 100) wet.add(c); }
  }
});
const chosen = lines.filter((_, i) => wet.has(find(i)) || length.get(find(i)) > 800);
if (chosen.length) {
  const br = await bridgeLayer(chosen, W, H, M);
  const out = await sharp(pic).ensureAlpha().raw().toBuffer();
  for (let i = 0; i < W * H * 4; i += 4) { const a = br[i + 3] / 255; if (!a) continue; for (let c = 0; c < 3; c++) out[i + c] = out[i + 3] ? out[i + c] * (1 - a) + br[i + c] * a : br[i + c]; out[i + 3] = Math.max(out[i + 3], br[i + 3]); }
  fs.writeFileSync(pic, await sharp(out, { raw: { width: W, height: H, channels: 4 } }).png().toBuffer());
}
console.log('BRIDGES', chosen.length, 'ways');
