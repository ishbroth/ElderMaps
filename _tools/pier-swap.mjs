// Option B: the land of one finished Viviograph picture with the PIERS and SHIPS of another (both cut from the same guide, so the same size and place).
//   node _tools/pier-swap.mjs <dir> <land-final.png> <piers-final.png> <out.png> S W N E
// Only inside the piers' and ships' own outlines (and the room round each ship) the second picture is used; everywhere else the first one. Stray sails left on a wide pier slab are painted out with the slab's own planks.
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const [dir, landF, artF, outF, S, W, N, E] = process.argv.slice(2);
const ROOT = path.resolve(import.meta.dirname, '..'), BK = path.join(ROOT, '_data', 'atlas-bake');
const south = Number(S), west = Number(W), north = Number(N), east = Number(E);
const WORLD = 256 * 2 ** 18;
const wx = (lng) => ((lng + 180) / 360) * WORLD;
const wy = (lat) => { const s = Math.sin((lat * Math.PI) / 180); return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * WORLD; };
const x0 = Math.floor(wx(west)), y0 = Math.floor(wy(north));
const els = JSON.parse(fs.readFileSync(path.join(BK, `${dir}-guide.png.piers.json`), 'utf8')).elements.filter((x) => x.geometry && x.geometry.length >= 2);
const px = (g) => g.map((p) => [wx(p.lon) - x0, wy(p.lat) - y0]);
const closedOf = (g) => g.length >= 4 && g[0].lat === g[g.length - 1].lat && g[0].lon === g[g.length - 1].lon;
const pts = (a) => a.map((p) => p.map((v) => v.toFixed(1)).join(',')).join(' ');
const land = await sharp(landF).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const art = await sharp(artF).ensureAlpha().raw().toBuffer();
const W2 = land.info.width, H2 = land.info.height;
// ---- the mask: every pier and ship outline (grown by 12 px) and the room round each ship ----
let svg = '';
const slabs = [];
for (const x of els) {
  const g = px(x.geometry), ship = x.tags?.historic === 'ship';
  if (ship) {
    const lats = x.geometry.map((p) => p.lat), lons = x.geometry.map((p) => p.lon), lenM = Math.max((Math.max(...lats) - Math.min(...lats)) * 111000, (Math.max(...lons) - Math.min(...lons)) * 93000);
    const up = Math.min(100, lenM / 2.4) / 111000, pad = 40 / 111000, padLon = 80 / 93000;
    const [a, b2, c, d] = [Math.min(...lons) - padLon, Math.min(...lats) - pad, Math.max(...lons) + padLon, Math.max(...lats) + up + pad];
    svg += `<rect x="${(wx(a) - x0).toFixed(1)}" y="${(wy(d) - y0).toFixed(1)}" width="${(wx(c) - wx(a)).toFixed(1)}" height="${(wy(b2) - wy(d)).toFixed(1)}" fill="#fff"/>`;
  } else if (closedOf(x.geometry)) {
    svg += `<polygon points="${pts(g)}" fill="#fff" stroke="#fff" stroke-width="24" stroke-linejoin="round"/>`;
    const xs = g.map((p) => p[0]), ys = g.map((p) => p[1]);
    if (/Broadway|B Street/.test(x.tags?.name ?? '') && Math.min(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) > 60) slabs.push({ g, box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] });
  } else svg += `<polyline points="${pts(g)}" fill="none" stroke="#fff" stroke-width="38" stroke-linejoin="round"/>`;
}
const mask = await sharp(Buffer.from(`<svg width="${W2}" height="${H2}" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="#000"/>${svg}</svg>`)).blur(2.5).greyscale().raw().toBuffer();
// ---- the blend (premultiplied, so the see-through water stays see-through) ----
const out = Buffer.alloc(land.data.length);
let swapped = 0;
for (let i = 0; i < W2 * H2; i++) {
  const m = mask[i] / 255, o = i * 4;
  const la = land.data[o + 3] / 255, aa = art[o + 3] / 255;
  const a = la * (1 - m) + aa * m;
  for (let k = 0; k < 3; k++) out[o + k] = a > 0.001 ? Math.round((land.data[o + k] * la * (1 - m) + art[o + k] * aa * m) / a) : 0;
  out[o + 3] = Math.round(a * 255);
  if (m > 0.5) swapped++;
}
// ---- stray sails on a wide slab: cream, grey-ish and bright pixels on a brown deck; each blob is covered with the deck just above it ----
let fixed = 0;
for (const sl of slabs) {
  const [bx, by, bX, bY] = sl.box.map(Math.round);
  const isSail = (x, y) => { const o = (y * W2 + x) * 4, r = out[o], g = out[o + 1], b = out[o + 2], sat = Math.max(r, g, b) - Math.min(r, g, b); return out[o + 3] > 200 && Math.max(r, g, b) > 185 && sat < 95 && r >= b; };
  const seen = new Uint8Array(W2 * H2);
  for (let y = by + 8; y < bY - 8; y++) for (let x = bx + 8; x < bX - 8; x++) {
    if (seen[y * W2 + x] || !isSail(x, y)) continue;
    const st = [[x, y]], blob = []; seen[y * W2 + x] = 1;
    while (st.length) { const [cx, cy] = st.pop(); blob.push([cx, cy]); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = cx + dx, ny = cy + dy; if (nx < bx + 4 || nx >= bX - 4 || ny < by + 4 || ny >= bY - 4 || seen[ny * W2 + nx] || !isSail(nx, ny)) continue; seen[ny * W2 + nx] = 1; st.push([nx, ny]); } }
    if (blob.length < 60) continue;
    const ys = blob.map((p) => p[1]), top = Math.min(...ys), bottom = Math.max(...ys), h = bottom - top + 14;
    for (const [cx, cy] of blob) for (let dy = -6; dy <= 6; dy++) for (let dx = -6; dx <= 6; dx++) {   // (grown by 6 px, to take the sail's edge too)
      const tx = cx + dx, ty = cy + dy; if (tx < bx || tx >= bX || ty < by || ty >= bY) continue;
      const sy = ty - h; if (sy < by + 6) continue;
      const o = (ty * W2 + tx) * 4, s2 = (sy * W2 + tx) * 4;
      if (isSail(tx, sy)) continue;
      out[o] = out[s2]; out[o + 1] = out[s2 + 1]; out[o + 2] = out[s2 + 2]; fixed++;
    }
  }
}
await sharp(out, { raw: { width: W2, height: H2, channels: 4 } }).png().toFile(outF);
console.log('swapped', swapped, 'pixels; sail pixels painted out', fixed, 'on', slabs.length, 'wide slabs ->', outF);
