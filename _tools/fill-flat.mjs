// NOTHING IS LEFT AS THE FLAT MAP DRAWING: where a painting still shows the guide's own plain ground, grass or road, the style's painted ground is laid over it (as the ocean is laid over the water).
// Buildings are never painted over (a picture with many unpainted ones fails layout-check.mjs and is painted again).
//   node _tools/fill-flat.mjs <guide.png> <painted.png> <out.png> <style>     prints "FILLED <percent of the picture>"
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
sharp.cache(false);   // (the picture may be written over itself)
const [guideF, paintedF, outF, style] = process.argv.slice(2);
if (!style) { console.log('usage: fill-flat.mjs <guide> <painted> <out> <style>'); process.exit(1); }
const ROOT = path.resolve(import.meta.dirname, '..');
// the guide's ground colours (atlas-paint/paint.html) and the painted texture that goes over each
const KINDS = [['#dccb9f', 'earth'], ['#d3c295', 'earth'], ['#cdbc92', 'lot'], ['#ead9a9', 'sand'], ['#a3c56f', 'grass'], ['#86ad5c', 'grass'], ['#e6d8b4', 'plaza'], ['#e8dec3', 'road'], ['#d6c697', 'road'], ['#b8a273', 'road'],
  // (freeways come out lighter than any of those; matched closely, so that pale walls are not taken for road)
  ['#f6ecd1', 'road', 14], ['#f9f0d6', 'road', 14], ['#efe3c4', 'road', 14]]
  .map(([h, tex, tol = 30]) => ({ rgb: [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), tex, tol }));
const meta = await sharp(paintedF).metadata(), W = meta.width, H = meta.height;
const raw = (f) => sharp(f).ensureAlpha().resize(W, H, { fit: 'fill' }).raw().toBuffer();
const [g, p] = [await raw(guideF), await raw(paintedF)];
const far = (a, i, c) => Math.abs(a[i] - c[0]) + Math.abs(a[i + 1] - c[1]) + Math.abs(a[i + 2] - c[2]);
const kind = new Int8Array(W * H).fill(-1), flat = Buffer.alloc(W * H);
for (let k = 0, i = 0; k < W * H; k++, i += 4) {
  if (g[i + 3] < 200 || p[i + 3] < 200) continue;   // (cut-out sea stays as it is)
  let best = -1, d = 1e9;
  for (let n = 0; n < KINDS.length; n++) { const q = far(g, i, KINDS[n].rgb); if (q < KINDS[n].tol && q < d) { d = q; best = n; } }
  if (best < 0) continue;
  kind[k] = best;
  if (Math.abs(g[i] - p[i]) + Math.abs(g[i + 1] - p[i + 1]) + Math.abs(g[i + 2] - p[i + 2]) < (KINDS[best].tol === 14 ? 95 : 36)) flat[k] = 255;
}
// UNPAINTED BUILDINGS are not covered up, they are counted: in each of 8 x 8 squares, what is neither plain ground nor water (houses, mostly) and how much of it still looks just like the guide.
// (the fill would otherwise hide them among painted land, so the worker throws a picture away when too many squares have them)
const cells = Array.from({ length: 64 }, () => [0, 0]);
for (let k = 0, i = 0; k < W * H; k++, i += 4) {
  if (g[i + 3] < 200 || kind[k] >= 0 || far(g, i, [134, 191, 203]) < 40) continue;
  const c = cells[Math.floor(((k / W) | 0) * 8 / H) * 8 + Math.floor((k % W) * 8 / W)]; c[0]++;
  if (Math.abs(g[i] - p[i]) + Math.abs(g[i + 1] - p[i + 1]) + Math.abs(g[i + 2] - p[i + 2]) < 36) c[1]++;
}
const bare = cells.filter(([n, same]) => n > (W * H) / 64 / 12 && same / n > 0.55).length;
// only places that are flat over a little distance (a stray painted pixel that happens to match is left alone), with a soft edge
const r = Math.max(2, Math.round(W / 700));
// SMALL SPOTS ARE LEFT ALONE: a bit of pale wall that happens to be the guide's road colour was stamped with little squares of cobbles. Real unpainted ground or road is a large piece.
{
  const least = Math.round((W / 90) ** 2), seenAt = new Uint8Array(W * H), stack = new Int32Array(W * H), part = new Int32Array(W * H);
  for (let k0 = 0; k0 < W * H; k0++) {
    if (!flat[k0] || seenAt[k0]) continue;
    let top = 0, n = 0; stack[top++] = k0; seenAt[k0] = 1;
    while (top) {
      const k = stack[--top]; part[n++] = k; const x = k % W;
      for (const q of [x > 0 ? k - 1 : -1, x < W - 1 ? k + 1 : -1, k - W, k + W]) if (q >= 0 && q < W * H && flat[q] && !seenAt[q]) { seenAt[q] = 1; stack[top++] = q; }
    }
    if (n < least) for (let j = 0; j < n; j++) flat[part[j]] = 0;
  }
}
const soft = await sharp(flat, { raw: { width: W, height: H, channels: 1 } }).blur(r).toColourspace('b-w').raw().toBuffer();
// LAND is grass, bare earth and scrub in uneven patches (never a tiled floor); ROADS are paved in the colour of the streets the painter did paint, with a kerb, so they stay roads.
// (the dwarven grounds are worked metal floors, which over a whole field look like wallpaper: it takes the Imperial earth)
const landStyle = style === 'dwarven' ? 'imperial' : style;
const layer = async (t, part) => {
  let f = path.join(ROOT, 'public', 'ground', landStyle, `${t}.webp`); if (!fs.existsSync(f)) f = path.join(ROOT, 'public', 'ground', 'imperial', `${t}.webp`);
  const src = await sharp(f).metadata(), inset = Math.round(src.width * 0.2), side = src.width - 2 * inset;   // (only the middle: some have blank bars at their edges)
  const size = Math.round(W / part), tile = await sharp(f).extract({ left: inset, top: inset, width: side, height: side }).resize(size, size).removeAlpha().raw().toBuffer();
  return { tile, size };
};
const land = { grass: await layer('grass', 11), earth: await layer('earth', 9), scrub: await layer('scrub', 13), sand: await layer('sand', 9) };
// smooth noise, 0 to 1
const hash = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };
const noise = (x, y) => { const a = Math.floor(x), b = Math.floor(y), u = x - a, v = y - b, e = u * u * (3 - 2 * u), g2 = v * v * (3 - 2 * v);
  return (hash(a, b) * (1 - e) + hash(a + 1, b) * e) * (1 - g2) + (hash(a, b + 1) * (1 - e) + hash(a + 1, b + 1) * e) * g2; };
const at = (l, x, y) => { const m = (v) => { const q = ((v % (2 * l.size)) + 2 * l.size) % (2 * l.size) | 0; return q < l.size ? q : 2 * l.size - 1 - q; }; return (m(y) * l.size + m(x)) * 3; };
// the colour of the painted streets
const seen = [[], [], []];
for (let k = 0, i = 0; k < W * H; k += 5, i += 20) if (kind[k] >= 0 && KINDS[kind[k]].tex === 'road' && !flat[k]) for (let c = 0; c < 3; c++) seen[c].push(p[i + c]);
const street = seen.map((v) => (v.length ? v.sort((x, y) => x - y)[v.length >> 1] : 150));
// (with next to no painted road to take a colour from, or only cream drawing, the paving is a worn sandstone)
if (seen[0].length < 500 || street[2] > 185) street.splice(0, 3, 188, 158, 118);
// where road is, blurred: its rim is the kerb
const roadMask = Buffer.alloc(W * H);
for (let k = 0; k < W * H; k++) if (kind[k] >= 0 && KINDS[kind[k]].tex === 'road') roadMask[k] = 255;
const roadSoft = await sharp(roadMask, { raw: { width: W, height: H, channels: 1 } }).blur(Math.max(2, W / 900)).toColourspace('b-w').raw().toBuffer();
const stone = Math.max(5, W / 420), big = W / 14;
let filled = 0;
const near = (k) => { if (kind[k] >= 0) return kind[k]; for (const o of [-r * W, r * W, -r, r]) if (kind[k + o] >= 0) return kind[k + o]; return -1; };
for (let k = 0, i = 0; k < W * H; k++, i += 4) {
  const a = Math.min(1, Math.max(0, (soft[k] / 255 - 0.45) * 3));
  if (!a) continue;
  const n = near(k); if (n < 0) continue;
  const t = KINDS[n].tex, x = k % W, y = (k / W) | 0, col = [0, 0, 0];
  if (t === 'road') {
    const row = Math.floor(y / stone), sx = x / stone + (row % 2) * 0.5, cx = Math.floor(sx);
    const joint = Math.min(sx - cx, y / stone - row) < 0.16 ? 0.84 : 1;
    const shade = joint * (0.9 + 0.2 * hash(cx, row)) * (0.94 + 0.12 * noise(x / big * 3, y / big * 3)) * (roadSoft[k] < 200 ? 0.7 : 1);
    for (let c = 0; c < 3; c++) col[c] = street[c] * shade;
  } else {
    // the coordinates are bent a little, so that no repeat lines up
    const wx = x + (noise(x / big, y / big) - 0.5) * big * 0.3, wy = y + (noise(x / big + 40, y / big + 40) - 0.5) * big * 0.3;
    const first = t === 'grass' ? land.grass : t === 'sand' ? land.sand : land.earth, second = t === 'grass' ? land.scrub : t === 'sand' ? land.earth : land.grass;
    const m = Math.min(1, Math.max(0, (noise(wx / big * 1.6 + 9, wy / big * 1.6 + 9) - 0.5) * 3));
    const j = at(first, wx, wy), j2 = at(second, wy + 77, wx + 31);
    for (let c = 0; c < 3; c++) col[c] = first.tile[j + c] * (1 - m) + second.tile[j2 + c] * m;
  }
  for (let c = 0; c < 3; c++) p[i + c] = Math.min(255, Math.round(p[i + c] * (1 - a) + col[c] * a));
  if (a > 0.5) filled++;
}
await sharp(p, { raw: { width: W, height: H, channels: 4 } }).png().toFile(outF);
console.log('FILLED', ((filled / (W * H)) * 100).toFixed(1), 'BARE', bare);
