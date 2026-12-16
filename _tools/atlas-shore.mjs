// Trims a baked atlas picture to the REAL shoreline: the live painting lays land a long way out round anything built, so the baked picture has a wide sand border running out over the water.
// The coastline comes from OpenStreetMap (open data); the sea is what can be reached from a sea point without crossing the coastline; it is made transparent.
//   node _tools/atlas-shore.mjs <baked.png> <south> <west> <north> <east> <zoom> <seaLat> <seaLng> <out.png>
import fs from 'node:fs';
import sharp from 'sharp';
const [src, S, W, N, E, ZS, seaLat, seaLng, out] = process.argv.slice(2);
const south = Number(S), west = Number(W), north = Number(N), east = Number(E), Z = Number(ZS);
const WORLD = 256 * 2 ** Z;
const wx = (lng) => ((lng + 180) / 360) * WORLD;
const wy = (lat) => { const s = Math.sin((lat * Math.PI) / 180); return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * WORLD; };
const x0 = Math.floor(wx(west)), y0 = Math.floor(wy(north));
const meta = await sharp(src).metadata();
const K = 4;   // the mask is made at a quarter of the size
const mw = Math.ceil(meta.width / K), mh = Math.ceil(meta.height / K);
// the coastline, a little beyond the picture on every side
const m = 0.004;
const q = `[out:json][timeout:60];way["natural"="coastline"](${south - m},${west - m},${north + m},${east + m});out geom;`;
const cache = src + '.coast.json';
let json = fs.existsSync(cache) ? JSON.parse(fs.readFileSync(cache, 'utf8')) : null;
for (let t = 0; !json && t < 6; t++) {
  const r = await fetch('https://maps.mail.ru/osm/tools/overpass/api/interpreter', { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'elder-atlas-shore-trim/1.0' } });
  if (r.ok) { json = await r.json(); fs.writeFileSync(cache, JSON.stringify(json)); } else { console.log('overpass', r.status, 'retrying'); await new Promise((res) => setTimeout(res, 8000)); }
}
if (!json) process.exit(1);
const ways = json.elements.filter((e) => e.geometry);
console.log('coastline ways', ways.length);
const lines = ways.map((w) => `<polyline fill="none" stroke="#fff" stroke-width="3" stroke-linejoin="round" points="${w.geometry.map((p) => `${((wx(p.lon) - x0) / K).toFixed(1)},${((wy(p.lat) - y0) / K).toFixed(1)}`).join(' ')}"/>`).join('');
const coast = await sharp(Buffer.from(`<svg width="${mw}" height="${mh}" xmlns="http://www.w3.org/2000/svg"><rect width="${mw}" height="${mh}" fill="#000"/>${lines}</svg>`)).greyscale().raw().toBuffer();
// flood fill the sea from the sea point
const sea = new Uint8Array(mw * mh), stack = [];
// (several sea points may be given in the lat place, as  lat,lng;lat,lng  : a narrow island has water on both sides)
const seeds = String(seaLat).includes(';') || String(seaLat).includes(',') ? String(seaLat).split(';').map((p) => p.split(',').map(Number)) : [[Number(seaLat), Number(seaLng)]];
for (const [la, ln] of seeds) {
  const sx = Math.round((wx(ln) - x0) / K), sy = Math.round((wy(la) - y0) / K);
  if (coast[sy * mw + sx] > 100) { console.log('sea point on the coastline, skipped', la, ln); continue; }
  if (!sea[sy * mw + sx]) { stack.push(sy * mw + sx); sea[sy * mw + sx] = 1; }
}
while (stack.length) {
  const i = stack.pop(), x = i % mw, y = (i - x) / mw;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= mw || ny >= mh) continue;
    const j = ny * mw + nx; if (sea[j] || coast[j] > 100) continue; sea[j] = 1; stack.push(j);
  }
}
if (process.env.DEBUG_MASK) { await sharp(Buffer.from(coast.map((v, i) => Math.max(v, sea[i] * 90))), { raw: { width: mw, height: mh, channels: 1 } }).png().toFile(process.env.DEBUG_MASK); }
let n = 0; for (const v of sea) n += v; const share = n / sea.length; console.log('sea share', share.toFixed(2));
// the guard: a cell that is nearly all water is not worth painting, and a share this large almost always means a sea point on land that flooded through the coast line (check before paying for a render)
if (share > Number(process.env.MAX_SEA || 0.8)) { console.log('TOO MUCH WATER: more than', process.env.MAX_SEA || 0.8, 'of this cell would be sea; not written'); process.exit(2); }
// (the coast line itself is kept as land: the sea mask is grown by nothing, and made soft at the edge)
const maskPng = await sharp(Buffer.from(sea.map((v) => v * 255)), { raw: { width: mw, height: mh, channels: 1 } }).resize(meta.width, meta.height, { kernel: 'cubic' }).blur(1.2).extractChannel(0).raw().toBuffer();
const pic = await sharp(src).ensureAlpha().raw().toBuffer();
for (let i = 0; i < meta.width * meta.height; i++) pic[i * 4 + 3] = Math.round(pic[i * 4 + 3] * (1 - maskPng[i] / 255));
await sharp(pic, { raw: { width: meta.width, height: meta.height, channels: 4 } }).png().toFile(out);
console.log('wrote', out);
