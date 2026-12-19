// Paints objects out of a picture by copying the picture's own floor over them: each region (a polygon) is covered with the part of the picture a shift away ALONG THE PLANKS (the isometric axis), the shift being the one whose
// surroundings match the surroundings of the region best (and that does not land on another region). Edges are feathered.
//   node _tools/paint-out.mjs <picture.webp> <regions.json> [--restore]      regions.json: [ [[x,y],[x,y],...], ... ]  (picture pixels)
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const [file, regionsFile] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const ROOT = path.resolve(import.meta.dirname, '..');
const bak = path.join(ROOT, '_data', 'art-backups', 'paint-out', path.basename(path.dirname(file)) + '-' + path.basename(file));
fs.mkdirSync(path.dirname(bak), { recursive: true });
if (process.argv.includes('--restore')) { fs.copyFileSync(bak, file); console.log('restored'); process.exit(0); }
if (!fs.existsSync(bak)) fs.copyFileSync(file, bak);
const regions = JSON.parse(fs.readFileSync(regionsFile, 'utf8'));
const { data, info } = await sharp(bak).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const W = info.width, H = info.height, out = Buffer.from(data);
const inPoly = (poly, x, y) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; } return c; };
const masks = regions.map((poly) => { const m = new Uint8Array(W * H); const xs = poly.map((p) => p[0]), ys = poly.map((p) => p[1]); for (let y = Math.max(0, Math.floor(Math.min(...ys))); y < Math.min(H, Math.ceil(Math.max(...ys))); y++) for (let x = Math.max(0, Math.floor(Math.min(...xs))); x < Math.min(W, Math.ceil(Math.max(...xs))); x++) if (inPoly(poly, x, y)) m[y * W + x] = 1; return m; });
const any = new Uint8Array(W * H); for (const m of masks) for (let i = 0; i < m.length; i++) if (m[i]) any[i] = 1;
// a grown copy of everything painted out (the source must keep clear of it)
const grown = new Uint8Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (any[y * W + x]) for (let dy = -14; dy <= 14; dy += 2) for (let dx = -14; dx <= 14; dx += 2) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < W && Y < H) grown[Y * W + X] = 1; }
const lum = (i) => data[i * 4] * 0.3 + data[i * 4 + 1] * 0.59 + data[i * 4 + 2] * 0.11;
const AX = [0.866, 0.5];
for (const [ri, m] of masks.entries()) {
  // the ring of pixels just outside the region (3..9 px away) and the region's own pixels
  const pts = [], ring = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (m[i]) pts.push(i); }
  for (const i of pts) { const x = i % W, y = (i / W) | 0; for (const [dx, dy] of [[-8, 0], [8, 0], [0, -8], [0, 8], [-6, -6], [6, 6], [-6, 6], [6, -6]]) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < W && Y < H && !any[Y * W + X]) ring.push(Y * W + X); } }
  const uniq = [...new Set(ring)];
  let best = null;
  for (let t = -300; t <= 150; t += 2) for (const perp of [-6, -3, 0, 3, 6]) {
    const ox = Math.round(t * AX[0] - perp * AX[1] * 0.5), oy = Math.round(t * AX[1] + perp * AX[0] * 0.5);
    if (!ox && !oy) continue;
    let bad = false, ssd = 0, n = 0;
    for (let k = 0; k < pts.length; k += 7) { const i = pts[k], X = (i % W) + ox, Y = ((i / W) | 0) + oy; if (X < 0 || Y < 0 || X >= W || Y >= H || grown[Y * W + X] || data[(Y * W + X) * 4 + 3] < 200) { bad = true; break; } }
    if (bad) continue;
    for (let k = 0; k < uniq.length; k += 5) { const i = uniq[k], X = (i % W) + ox, Y = ((i / W) | 0) + oy; if (X < 0 || Y < 0 || X >= W || Y >= H) { ssd += 1e5; n++; continue; } const j = Y * W + X; ssd += ((lum(i) - lum(j)) ** 2); n++; }
    // (the copied part must also be the same colour as the surroundings: not a stone rim or a wall for a plank floor)
    let mr = [0, 0, 0], ms = [0, 0, 0], cr = 0, cs = 0;
    for (let k = 0; k < uniq.length; k += 9) { const i = uniq[k]; for (let c = 0; c < 3; c++) mr[c] += data[i * 4 + c]; cr++; }
    for (let k = 0; k < pts.length; k += 9) { const i = pts[k], X = (i % W) + ox, Y = ((i / W) | 0) + oy, j = Y * W + X; for (let c = 0; c < 3; c++) ms[c] += data[j * 4 + c]; cs++; }
    const colour = Math.hypot(mr[0] / Math.max(1, cr) - ms[0] / Math.max(1, cs), mr[1] / Math.max(1, cr) - ms[1] / Math.max(1, cs), mr[2] / Math.max(1, cr) - ms[2] / Math.max(1, cs));
    const score = ssd / Math.max(1, n) + 250 * colour;
    if (!best || score < best.score) best = { ox, oy, score };
  }
  if (!best) { console.log('region', ri, 'no clean source found'); continue; }
  // copy, feathering the edge of the region over 4 px
  const dist = (x, y) => { let d = 99; for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= W || Y >= H || !m[Y * W + X]) d = Math.min(d, Math.hypot(dx, dy)); } return d; };
  for (const i of pts) { const x = i % W, y = (i / W) | 0, j = ((y + best.oy) * W + (x + best.ox)) * 4, a = Math.min(1, dist(x, y) / 4); for (let k = 0; k < 3; k++) out[i * 4 + k] = Math.round(data[i * 4 + k] * (1 - a) + data[j + k] * a); }
  console.log('region', ri, 'painted from a shift of', best.ox, best.oy, '(match', best.score.toFixed(0) + ')');
}
await sharp(out, { raw: { width: W, height: H, channels: 4 } }).webp({ quality: 92, alphaQuality: 100, effort: 5 }).toFile(file);
console.log('written', file);
