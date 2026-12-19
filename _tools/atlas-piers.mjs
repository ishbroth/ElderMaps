// Piers and moored museum ships for a Gazetteer cell (the world pack does not carry them, so the guide missed them, and the sea cut trimmed whatever stood out on the water).
//   node _tools/atlas-piers.mjs ring <guide.png> S W N E      adds their outlines to the guide's coast cache (<guide>.coast.json), so the sea cut keeps them
//   node _tools/atlas-piers.mjs draw <guide-shore.png> <guide.png> S W N E   paints them onto the guide the painting is made from (piers: weathered wood, the carrier: steel grey, sailing ships: dark wood)
// The shapes are asked once from OpenStreetMap and kept in <guide>.piers.json.
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { spawnSync } from 'node:child_process';
const [mode, a, b, c, d, e, f] = process.argv.slice(2);
const guide = mode === 'ring' ? a : b;
const [S, W, N, E] = (mode === 'ring' ? [b, c, d, e] : [c, d, e, f]).map(Number);
const Z = 18, WORLD = 256 * 2 ** Z;
const wx = (lng) => ((lng + 180) / 360) * WORLD;
const wy = (lat) => { const s = Math.sin((lat * Math.PI) / 180); return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * WORLD; };
const x0 = Math.floor(wx(W)), y0 = Math.floor(wy(N));
const cache = guide + '.piers.json', ROOT = path.resolve(import.meta.dirname, '..');
if (!fs.existsSync(cache)) {
  const m = 0.003;
  const q = `[out:json][timeout:60];(way["man_made"="pier"](${S - m},${W - m},${N + m},${E + m});way["historic"="ship"](${S - m},${W - m},${N + m},${E + m}););out geom tags;`;
  const r = spawnSync('node', ['_tools/overpass-ask.mjs', q, cache], { cwd: ROOT, encoding: 'utf8' });
  if (!fs.existsSync(cache)) { console.log('NO PIER DATA', (r.stdout + r.stderr).slice(-200)); process.exit(1); }
}
const els = JSON.parse(fs.readFileSync(cache, 'utf8')).elements.filter((x) => x.geometry && x.geometry.length >= 2);
console.log('piers and ships:', els.length);
if (mode === 'unwater') {
  // node _tools/atlas-piers.mjs unwater <final.png> <guide.png> S W N E   (the final picture is rewritten)
  const fin = a, meta = await sharp(fin).metadata();
  const room = els.filter((x) => x.tags?.historic === 'ship').map((x) => {
    const lats = x.geometry.map((p) => p.lat), lons = x.geometry.map((p) => p.lon), lenM = Math.max((Math.max(...lats) - Math.min(...lats)) * 111000, (Math.max(...lons) - Math.min(...lons)) * 93000);
    const up = Math.min(100, lenM / 2.4) / 111000, pad = 40 / 111000, padLon = 80 / 93000;
    return [Math.min(...lons) - padLon, Math.min(...lats) - pad, Math.max(...lons) + padLon, Math.max(...lats) + up + pad];
  });
  const rects = room.map(([w, s2, e2, n2]) => `<rect x="${(wx(w) - x0).toFixed(1)}" y="${(wy(n2) - y0).toFixed(1)}" width="${(wx(e2) - wx(w)).toFixed(1)}" height="${(wy(s2) - wy(n2)).toFixed(1)}" fill="#fff"/>`).join('');
  const inside = await sharp(Buffer.from(`<svg width="${meta.width}" height="${meta.height}" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="#000"/>${rects}</svg>`)).greyscale().raw().toBuffer();
  const raw = await sharp(fin).ensureAlpha().raw().toBuffer();
  let n = 0;
  for (let i = 0; i < meta.width * meta.height; i++) {
    if (inside[i] < 128 || raw[i * 4 + 3] === 0) continue;
    const r = raw[i * 4], g = raw[i * 4 + 1], b2 = raw[i * 4 + 2], k = Math.max(0, Math.min(1, (b2 - r) / 18));   // (how much like open water: blue-teal, not the grey, brown or cream of a hull or a deck)
    if (k > 0 && g >= r && b2 > 95) { raw[i * 4 + 3] = Math.round(raw[i * 4 + 3] * (1 - k)); n++; }
  }
  await sharp(raw, { raw: { width: meta.width, height: meta.height, channels: 4 } }).png().toFile(fin + '.tmp.png');
  fs.renameSync(fin + '.tmp.png', fin);
  console.log('ship water made see-through:', n, 'pixels in', room.length, 'rooms');
} else if (mode === 'ring') {
  const cf = guide + '.coast.json', cj = JSON.parse(fs.readFileSync(cf, 'utf8'));
  cj.elements = cj.elements.filter((x) => !x.synthetic);
  // a ship keeps room ABOVE its hull in the picture (its tower, masts and rigging stand up over the water, and the picture is seen a little from the side): its outline is stretched north by a third of its length (60 m at most), so the sea cut never trims a mast
  const hull = (pts) => { const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]); const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); const lo = [], up = []; for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); } for (const q of [...p].reverse()) { while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); } return [...lo.slice(0, -1), ...up.slice(0, -1)]; };
  for (const x of els) {
    let geometry = x.geometry;
    if (x.tags?.historic === 'ship') {
      const lats = x.geometry.map((p) => p.lat), lons = x.geometry.map((p) => p.lon);
      const lenM = Math.max((Math.max(...lats) - Math.min(...lats)) * 111000, (Math.max(...lons) - Math.min(...lons)) * 93000);
      const up = Math.min(100, lenM / 2.4) / 111000;
      const pad = 40 / 111000, padLon = 80 / 93000;
      const h = hull(x.geometry.flatMap((p) => [[p.lon - padLon, p.lat - pad], [p.lon + padLon, p.lat - pad], [p.lon - padLon, p.lat + up + pad], [p.lon + padLon, p.lat + up + pad]]));
      geometry = [...h, h[0]].map(([lon, lat]) => ({ lat, lon }));
    }
    cj.elements.push({ type: 'way', id: x.id, synthetic: true, geometry });
  }
  fs.writeFileSync(cf, JSON.stringify(cj));
  console.log('rings added to', cf);
} else {
  const meta = await sharp(a).metadata();
  const pts = (g) => g.map((p) => `${(wx(p.lon) - x0).toFixed(1)},${(wy(p.lat) - y0).toFixed(1)}`).join(' ');
  let svg = '';
  for (const x of els) {
    const t = x.tags ?? {}, closed = x.geometry.length >= 4 && x.geometry[0].lat === x.geometry[x.geometry.length - 1].lat && x.geometry[0].lon === x.geometry[x.geometry.length - 1].lon;
    if (t.historic === 'ship') {
      const carrier = t.ship_type === 'aircraft_carrier' || t['ship:type'] === 'aircraft_carrier';
      svg += `<polygon points="${pts(x.geometry)}" fill="${carrier ? '#7b838b' : '#5a3d28'}" stroke="${carrier ? '#4a5056' : '#2e1d10'}" stroke-width="3"/>`;
    } else if (closed) svg += `<polygon points="${pts(x.geometry)}" fill="#9c7a4e" stroke="#6e5434" stroke-width="2"/>`;
    else svg += `<polyline points="${pts(x.geometry)}" fill="none" stroke="#9c7a4e" stroke-width="12" stroke-linecap="butt" stroke-linejoin="round"/>`;
  }
  const overlay = Buffer.from(`<svg width="${meta.width}" height="${meta.height}" xmlns="http://www.w3.org/2000/svg">${svg}</svg>`);
  const out = await sharp(a).composite([{ input: overlay }]).png().toBuffer();
  fs.writeFileSync(a, out);
  console.log('drawn on', a);
}
