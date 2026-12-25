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
// (the Great Lakes are not coastline in OpenStreetMap: their shore is the edge of the lake's own water relation, taken in the same square)
const bbq = `${south - m},${west - m},${north + m},${east + m}`;
const q = `[out:json][timeout:60];(way["natural"="coastline"](${bbq});rel["natural"="water"]["name"~"^Lake (Michigan|Huron|Erie|Ontario|Superior)$"](${bbq})->.lk;way(r.lk)(${bbq}););out geom;`;
const cache = src + '.coast.json';
let json = fs.existsSync(cache) ? JSON.parse(fs.readFileSync(cache, 'utf8')) : null;
for (let t = 0; !json && t < 6; t++) {
  const url = ['https://maps.mail.ru/osm/tools/overpass/api/interpreter', 'https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'][t % 3];
  try {
    const r = await fetch(url, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'elder-atlas-shore-trim/1.0' }, signal: AbortSignal.timeout(90000) });
    const got = r.ok ? await r.json() : null;
    if (got && !got.remark) { json = got; fs.writeFileSync(cache, JSON.stringify(json)); continue; }   // (a remark means the server gave up part way: not an answer)
    console.log('overpass', r.status, 'retrying');
  } catch (e) { console.log('overpass', String(e.message ?? e).slice(0, 60), 'retrying'); }
  await new Promise((res) => setTimeout(res, 8000));
}
if (!json) process.exit(1);
const ways = json.elements.filter((e) => e.geometry);
console.log('coastline ways', ways.length);
const lines = ways.map((w) => `<polyline fill="none" stroke="#fff" stroke-width="${process.env.COAST_W || 3}" stroke-linejoin="round" points="${w.geometry.map((p) => `${((wx(p.lon) - x0) / K).toFixed(1)},${((wy(p.lat) - y0) / K).toFixed(1)}`).join(' ')}"/>`).join('');
const coast = await sharp(Buffer.from(`<svg width="${mw}" height="${mh}" xmlns="http://www.w3.org/2000/svg"><rect width="${mw}" height="${mh}" fill="#000"/>${lines}</svg>`)).greyscale().raw().toBuffer();
// a shore that runs up and down the picture with a gap in OpenStreetMap's line (a lagoon mouth): CLOSE_WEST=<fraction of the width to look in> joins the rows that have no shore to the shore above and below them
if (process.env.CLOSE_WEST) {
  const lim = Math.floor(mw * Number(process.env.CLOSE_WEST)), xs = new Array(mh).fill(-1);
  for (let y = 0; y < mh; y++) for (let x = lim - 1; x >= 0; x--) if (coast[y * mw + x] > 100) { xs[y] = x; break; }
  let last = -1;
  for (let y = 0; y < mh; y++) { if (xs[y] >= 0) { if (last >= 0 && y - last > 1) { for (let k = last + 1; k < y; k++) { const t = (k - last) / (y - last), x = Math.round(xs[last] + (xs[y] - xs[last]) * t); for (let dx = -1; dx <= 1; dx++) coast[k * mw + Math.max(0, x + dx)] = 255; } } last = y; } }
}
// flood fill the sea from the sea point
let sea = new Uint8Array(mw * mh);
const stack = [];
// (several sea points may be given in the lat place, as  lat,lng;lat,lng  : a narrow island has water on both sides)
// (seaLat = 'auto': the sea points are found from the coastline itself. OpenStreetMap draws a coastline with the land on its left, so a point a little to the RIGHT of the line, every so often along it, is in the water. Any number of them, all over the picture, so a harbour of piers and inlets is flooded from every side and nothing depends on one lucky point.)
function autoSeeds() {
  const out = [], STEP = Number(process.env.SEED_STEP || 80), OFF = Number(process.env.SEED_OFF || 110), cl = Math.cos((((south + north) / 2) * Math.PI) / 180);
  for (const w of ways) {
    if (w.tags?.natural !== 'coastline' || w.synthetic || w.shoreproxy) continue;
    let acc = STEP / 2;
    for (let i = 0; i + 1 < w.geometry.length; i++) {
      const a = w.geometry[i], b = w.geometry[i + 1], dx = (b.lon - a.lon) * cl * 111320, dy = (b.lat - a.lat) * 111320, len = Math.hypot(dx, dy); if (len < 1) continue;
      for (; acc <= len; acc += STEP) {
        const t = acc / len, mx = a.lon + (b.lon - a.lon) * t, my = a.lat + (b.lat - a.lat) * t;   // the right of the line's direction (east, north) is (dy, -dx)
        const la = my + ((-dx / len) * OFF) / 111320, ln = mx + ((dy / len) * OFF) / (111320 * cl);
        if (la > south && la < north && ln > west && ln < east) out.push([la, ln]);
      }
      acc -= len;
    }
  }
  const side = sideSea(), mpp = (40075016.686 * cl) / WORLD * K, R = Math.max(2, Math.round(Number(process.env.SEED_CLEAR || 60) / mpp)), keep = [];
  for (const [la, ln] of out) {
    const sx = Math.round((wx(ln) - x0) / K), sy = Math.round((wy(la) - y0) / K); if (sx < 0 || sy < 0 || sx >= mw || sy >= mh) continue;
    if (side && !side[sy * mw + sx]) continue;
    let near = false; for (let yy = Math.max(0, sy - R); yy <= Math.min(mh - 1, sy + R) && !near; yy += 2) for (let xx = Math.max(0, sx - R); xx <= Math.min(mw - 1, sx + R); xx += 2) if (coast[yy * mw + xx] > 100) { near = true; break; }
    if (!near) keep.push([la, ln]);
  }
  console.log('sea points found from the coastline:', out.length, 'in open water:', keep.length);
  return keep;
}
const seeds = String(seaLat) === 'auto' ? autoSeeds() : String(seaLat).includes(';') || String(seaLat).includes(',') ? String(seaLat).split(';').map((p) => p.split(',').map(Number)) : [[Number(seaLat), Number(seaLng)]];
for (const [la, ln] of seeds) {
  const sx = Math.round((wx(ln) - x0) / K), sy = Math.round((wy(la) - y0) / K);
  if (process.env.DEBUG_MASK) console.log('seed', la, ln, '->', sx, sy, 'of', mw, mh);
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
let n = 0; for (const v of sea) n += v; let share = n / sea.length; console.log('sea share', share.toFixed(2));
// THE SIDE METHOD (no sea points): OpenStreetMap draws every coastline with the land on its LEFT and the sea on its RIGHT, so a point is sea if it lies on the right of the coastline nearest to it.
// SEA_MODE=side uses it alone; SEA_MODE=auto uses it only when the flood from the sea points failed (flooded nearly everything, or nothing). Lake shores (not coastline in OpenStreetMap) keep the flood.
function sideSea() {
  const N = mw * mh, nearest = new Int32Array(N).fill(-1), dirx = new Float32Array(N), diry = new Float32Array(N);
  const coastWays = ways.filter((w) => w.tags?.natural === 'coastline' && !w.synthetic && !w.shoreproxy);
  const put = (x, y, dx, dy) => { if (x < 0 || y < 0 || x >= mw || y >= mh) return; const i = y * mw + x; nearest[i] = i; dirx[i] = dx; diry[i] = dy; };
  for (const w of coastWays) {
    const pts = w.geometry.map((p) => [(wx(p.lon) - x0) / K, (wy(p.lat) - y0) / K]);
    for (let i = 0; i + 1 < pts.length; i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[i + 1], len = Math.hypot(bx - ax, by - ay); if (len < 1e-6) continue;
      const dx = (bx - ax) / len, dy = (by - ay) / len, steps = Math.ceil(len * 2);
      for (let t = 0; t <= steps; t++) put(Math.round(ax + (bx - ax) * t / steps), Math.round(ay + (by - ay) * t / steps), dx, dy);
    }
  }
  if (!coastWays.length) return null;
  // jump flooding: every pixel learns which coastline pixel is nearest to it
  const nx = new Int32Array(N), ny = new Int32Array(N); for (let i = 0; i < N; i++) { nx[i] = nearest[i] >= 0 ? i % mw : -1; ny[i] = nearest[i] >= 0 ? (i / mw) | 0 : -1; }
  const seedAt = new Int32Array(N).fill(-1); for (let i = 0; i < N; i++) if (nearest[i] >= 0) seedAt[i] = i;
  for (let step = 1 << Math.floor(Math.log2(Math.max(mw, mh))); step >= 1; step >>= 1) {
    const next = Int32Array.from(seedAt);
    for (let y = 0; y < mh; y++) for (let x = 0; x < mw; x++) {
      const i = y * mw + x; let best = next[i], bd = best >= 0 ? (x - (best % mw)) ** 2 + (y - ((best / mw) | 0)) ** 2 : 1e18;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const X = x + dx * step, Y = y + dy * step; if (X < 0 || Y < 0 || X >= mw || Y >= mh) continue;
        const c = seedAt[Y * mw + X]; if (c < 0) continue;
        const d = (x - (c % mw)) ** 2 + (y - ((c / mw) | 0)) ** 2; if (d < bd) { bd = d; best = c; }
      }
      next[i] = best;
    }
    seedAt.set(next);
  }
  const out = new Uint8Array(N);
  for (let i = 0; i < N; i++) { const c = seedAt[i]; if (c < 0) continue; const px = i % mw, py = (i / mw) | 0, qx = c % mw, qy = (c / mw) | 0; out[i] = (px - qx) * -diry[c] + (py - qy) * dirx[c] > 0 ? 1 : 0; }   // (the right of the line, in a picture whose y runs down)
  // the coastline itself, and what the piers and ships keep, is land
  for (let i = 0; i < N; i++) if (nearest[i] >= 0) out[i] = 0;
  return out;
}
const mode = process.env.SEA_MODE || 'flood';
// (sea points found from the coastline: the flood leaks through gaps in the line into the land, and the side method cuts wedges out of it at those same gaps; each is wrong in a different place, so the sea is only what BOTH agree on)
if (String(seaLat) === 'auto') {
  const alt = sideSea();
  if (alt) {
    // FALSE LAND: where the side method alone calls a patch land (the flood calls it water) and nearly all round it is water both agree on, with no shore between, it is a wedge the side
    // method cut out of open water (it left a long spit across San Diego bay that does not exist). Real land behind a leaky coastline is edged by the shore and by land, not by open water.
    const seen = new Uint8Array(sea.length);
    for (let start = 0; start < sea.length; start++) {
      if (seen[start] || !sea[start] || alt[start]) continue;
      const patch = [start]; seen[start] = 1; let wet = 0, other = 0;
      for (let h = 0; h < patch.length; h++) {
        const i = patch[h], x = i % mw, y = (i - x) / mw;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= mw || ny >= mh) continue;
          const j = ny * mw + nx;
          if (sea[j] && !alt[j]) { if (!seen[j]) { seen[j] = 1; patch.push(j); } } else if (sea[j]) wet++; else other++;
        }
      }
      if (wet > 4 * other) for (const i of patch) alt[i] = 1;
    }
  }
  if (alt) { for (let i = 0; i < sea.length; i++) if (!alt[i]) sea[i] = 0; n = 0; for (const v of sea) n += v; share = n / sea.length; console.log('sea share where the flood and the side of the coastline agree', share.toFixed(2)); }
}
if (String(seaLat) !== 'auto' && (mode === 'side' || (mode === 'auto' && (share > Number(process.env.MAX_SEA || 0.8) || share < 0.003)))) {
  const alt = sideSea();
  // SEA_COLOUR=1 (used on a PAINTING): where the coastline has gaps the side method cuts wedges out of the city, so the sea is kept only where the painting itself shows water (blue), grown a little
  if (alt && process.env.SEA_COLOUR) {
    const rgba = await sharp(src).ensureAlpha().resize(mw, mh, { fit: 'fill' }).raw().toBuffer(), N0 = mw * mh, bl = new Uint8Array(N0), tmp = new Uint8Array(N0), dil = new Uint8Array(N0), RR = 4;
    for (let i = 0; i < N0; i++) { const o = i * 4; bl[i] = rgba[o + 3] < 128 || (rgba[o + 2] - rgba[o] > 18 && rgba[o + 2] >= rgba[o + 1] * 0.8) ? 1 : 0; }
    for (let y = 0; y < mh; y++) { let cn = 0; for (let x = -RR; x < mw; x++) { if (x + RR < mw) cn += bl[y * mw + x + RR]; if (x - RR - 1 >= 0) cn -= bl[y * mw + x - RR - 1]; if (x >= 0) tmp[y * mw + x] = cn > 0 ? 1 : 0; } }
    for (let x = 0; x < mw; x++) { let cn = 0; for (let y = -RR; y < mh; y++) { if (y + RR < mh) cn += tmp[(y + RR) * mw + x]; if (y - RR - 1 >= 0) cn -= tmp[(y - RR - 1) * mw + x]; if (y >= 0) dil[y * mw + x] = cn > 0 ? 1 : 0; } }
    for (let i = 0; i < N0; i++) if (alt[i] && !dil[i]) alt[i] = 0;
  }
  if (alt) { sea = alt; n = 0; for (const v of sea) n += v; share = n / sea.length; console.log('sea share by the side method', share.toFixed(2)); }
}
{ // (what the piers and ships keep: the rings added to the coast file are land)
  const rings = ways.filter((w) => w.synthetic).map((w) => `<polygon fill="#fff" points="${w.geometry.map((p) => `${((wx(p.lon) - x0) / K).toFixed(1)},${((wy(p.lat) - y0) / K).toFixed(1)}`).join(' ')}"/>`).join('');
  if (rings && mode !== 'flood') { const pm = await sharp(Buffer.from(`<svg width="${mw}" height="${mh}" xmlns="http://www.w3.org/2000/svg"><rect width="${mw}" height="${mh}" fill="#000"/>${rings}</svg>`)).greyscale().raw().toBuffer(); for (let i = 0; i < sea.length; i++) if (pm[i] > 100) sea[i] = 0; }
}
// the guard: a cell that is nearly all water is not worth painting, and a share this large almost always means a sea point on land that flooded through the coast line (check before paying for a render)
if (share > Number(process.env.MAX_SEA || 0.8)) { console.log('TOO MUCH WATER: more than', process.env.MAX_SEA || 0.8, 'of this cell would be sea; not written'); process.exit(2); }
// (the coast line itself is kept as land: the sea mask is grown by nothing, and made soft at the edge)
const maskPng = await sharp(Buffer.from(sea.map((v) => v * 255)), { raw: { width: mw, height: mh, channels: 1 } }).resize(meta.width, meta.height, { kernel: 'cubic' }).blur(1.2).extractChannel(0).raw().toBuffer();
const pic = await sharp(src).ensureAlpha().raw().toBuffer();
for (let i = 0; i < meta.width * meta.height; i++) pic[i * 4 + 3] = Math.round(pic[i * 4 + 3] * (1 - maskPng[i] / 255));
await sharp(pic, { raw: { width: meta.width, height: meta.height, channels: 4 } }).png().toFile(out);
console.log('wrote', out);
