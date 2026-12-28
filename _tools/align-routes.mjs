// Where the painted roads actually lie: a painting can sit a few metres to one side of the map it was painted from, which puts the walkers (who follow the map's streets) on the roofs.
// For each part of the picture this slides the guide (the plain drawing it was painted over) about over the painting and keeps the slide where their edges fall on one another.
//   node _tools/align-routes.mjs <dir>            writes _data/folk/<dir>-shift.json (used by build-folk-paths and build-folk-hide)
//   node _tools/align-routes.mjs --look <dir>     also a picture of the streets before (red) and after (cyan) in _data/folk/
// Needs the neighbourhood's shapes (_data/world-packs/<dir>.json). No AI and no cost: a few seconds.
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { spawnSync } from 'node:child_process';

const ROOT = path.resolve(import.meta.dirname, '..'), OUT = path.join(ROOT, '_data', 'folk');
const file = path.join(ROOT, '.env.local'), env = fs.existsSync(file) ? Object.fromEntries(fs.readFileSync(file, 'utf8').split(/\r?\n/).filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()])) : {};
const PUB = `${process.env.VITE_SUPABASE_URL || env.VITE_SUPABASE_URL || 'https://spzkqfjdbzdbjemolhlx.supabase.co'}/storage/v1/object/public/gazetteer/`;
/** The farthest a painting is looked for from where the map has it, the size of the part measured at a time, and the step between parts (all metres). */
const REACH = 22, PART = 420, STEP = 210;

const merc = (lat) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));

const look = process.argv.includes('--look'), dir = process.argv.slice(2).find((a) => !a.startsWith('--'));
const meta = await (await fetch(`${PUB}${dir}/meta.json?t=${Date.now()}`)).json();
const pack = JSON.parse(fs.readFileSync(path.join(ROOT, '_data', 'world-packs', dir + '.json'), 'utf8'));
// the picture at the level nearest one metre a pixel
const Z = meta.tiles['17'] ? 17 : meta.zoom, [x0, y0, x1, y1] = meta.tiles[Z], W = (x1 - x0 + 1) * 256, H = (y1 - y0 + 1) * 256, size = 256 * 2 ** Z;
const want = []; for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) want.push([x, y]);
const tiles = [];
for (let i = 0; i < want.length; i += 12) await Promise.all(want.slice(i, i + 12).map(async ([x, y]) => { const t = await fetch(`${PUB}${dir}/${Z}/${x}/${y}.webp?t=${Date.now()}`); if (t.ok) tiles.push({ input: Buffer.from(await t.arrayBuffer()), left: (x - x0) * 256, top: (y - y0) * 256 }); }));
const rgba = await sharp({ create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite(tiles).raw().toBuffer();
const mpp = (40075016.686 / size) * Math.cos((meta.bounds.south * Math.PI) / 180);
const lum = new Float32Array(W * H);
for (let i = 0; i < W * H; i++) lum[i] = rgba[i * 4 + 3] > 200 ? 0.3 * rgba[i * 4] + 0.6 * rgba[i * 4 + 1] + 0.1 * rgba[i * 4 + 2] : -1;
// the edges of a picture (roof lines, walls, kerbs, tree crowns), at this level's size
const edges = (l) => { const e = new Float32Array(W * H); for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; if (l[i] < 0 || l[i - 1] < 0 || l[i + 1] < 0 || l[i - W] < 0 || l[i + W] < 0) continue; e[i] = Math.min(60, Math.abs(l[i + 1] - l[i - 1]) + Math.abs(l[i + W] - l[i - W])); } return e; };
const painted = edges(lum);
// THE GUIDE: the plain drawing the picture was painted over, which lies exactly where the map has everything. It is drawn again if it is not at hand.
const guideFile = path.join(ROOT, '_data', 'atlas-bake', dir + '-guide.png');
if (!fs.existsSync(guideFile)) { const b = meta.bounds, r = spawnSync('node', ['_tools/atlas-paint.mjs', guideFile, dir, String(b.south), String(b.west), String(b.north), String(b.east), '18'], { cwd: ROOT, encoding: 'utf8', timeout: 10 * 60000 }); if (r.status !== 0) { console.log(dir, 'no guide to measure by'); process.exit(1); } }
const b0 = meta.bounds, px = (lng) => ((lng + 180) / 360) * size - x0 * 256, py = (lat) => (0.5 - merc(lat) / (2 * Math.PI)) * size - y0 * 256;
const gl = Math.round(px(b0.west)), gt = Math.round(py(b0.north)), gw = Math.round(px(b0.east)) - gl, gh = Math.round(py(b0.south)) - gt;
const g = await sharp(guideFile).flatten({ background: '#dccb9f' }).resize(gw, gh, { fit: 'fill' }).greyscale().raw().toBuffer();
const gLum = new Float32Array(W * H).fill(-1);
for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) { const X = x + gl, Y = y + gt; if (X >= 0 && Y >= 0 && X < W && Y < H) gLum[Y * W + X] = g[y * gw + x]; }
const guide = edges(gLum);
const marks = [];
for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 1) { const v = guide[y * W + x]; if (v > 18) marks.push([x, y, v]); }

// points along the streets (not motorways, lanes or footpaths), in picture pixels, three abreast
const toPx = (x, y) => [(((pack.o[1] + x) / 1e5 + 180) / 360) * size - x0 * 256, (0.5 - merc((pack.o[0] + y) / 1e5) / (2 * Math.PI)) * size - y0 * 256];
const pts = [], lines = [];
for (const r of pack.roads) {
  if (r[0] === 1 || r[0] === 6 || r[0] === 7 || r.length < 5) continue;
  let x = 0, y = 0, last = null; const line = [];
  for (let i = 1; i + 1 < r.length; i += 2) {
    x += r[i]; y += r[i + 1]; const p = toPx(x, y); line.push(p);
    if (last) { const d = Math.hypot(p[0] - last[0], p[1] - last[1]), n = Math.ceil((d * mpp) / 4), nx = -(p[1] - last[1]) / (d || 1), ny = (p[0] - last[0]) / (d || 1);
      for (let k = 0; k < n; k++) { const t = (k + 0.5) / n, cx = last[0] + (p[0] - last[0]) * t, cy = last[1] + (p[1] - last[1]) * t; for (const o of [-2 / mpp, 0, 2 / mpp]) pts.push([cx + nx * o, cy + ny * o]); } }
    last = p;
  }
  lines.push(line);
}

const reach = Math.round(REACH / mpp), part = PART / mpp, step = STEP / mpp;
/** The slide of one part: the one that lays the guide's edges best on the painting's; how sure says how much better it is than the usual slide. */
function slide(cx, cy) {
  const mine = marks.filter((p) => Math.abs(p[0] - cx) < part / 2 && Math.abs(p[1] - cy) < part / 2);
  if (mine.length < 500) return null;
  const every = Math.max(1, Math.floor(mine.length / 2500)), few = mine.filter((_, i) => i % every === 0);
  const all = [];
  for (let dy = -reach; dy <= reach; dy += 1) for (let dx = -reach; dx <= reach; dx += 1) {
    let n = 0, sum = 0;
    for (const [mx, my, v] of few) { const x = mx + dx, y = my + dy; if (x < 0 || y < 0 || x >= W || y >= H) continue; sum += v * painted[y * W + x]; n += v; }
    if (n) all.push({ dx, dy, v: sum / n });
  }
  if (!all.length) return null;
  const sorted = [...all].sort((a, b) => b.v - a.v), best = sorted[0], usual = sorted[Math.floor(sorted.length / 2)].v;
  return { dx: best.dx, dy: best.dy, sure: (best.v - usual) / usual };
}
const nx = Math.max(1, Math.round(W / step)), ny = Math.max(1, Math.round(H / step)), raw = [];
for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) raw.push(slide(((i + 0.5) * W) / nx, ((j + 0.5) * H) / ny));
// each part agrees with its neighbours: the middle value of the sure ones round it
const mid = (a) => a.sort((p, q) => p - q)[Math.floor(a.length / 2)];
const good = raw.filter((r) => r && r.sure > 0.08);
const whole = good.length >= 12 ? { dx: mid(good.map((r) => r.dx)), dy: mid(good.map((r) => r.dy)) } : { dx: 0, dy: 0 };
const field = [];
for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
  const round = [];
  for (let b = j - 1; b <= j + 1; b++) for (let a = i - 1; a <= i + 1; a++) { const r = a >= 0 && b >= 0 && a < nx && b < ny ? raw[b * nx + a] : null; if (r && r.sure > 0.08) round.push(r); }
  const v = good.length >= 12 && round.length >= 3 ? { dx: mid(round.map((r) => r.dx)), dy: mid(round.map((r) => r.dy)) } : whole;
  field.push([+(v.dx * mpp).toFixed(1), +(v.dy * mpp).toFixed(1)]);   // metres east, metres south
}
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, dir + '-shift.json'), JSON.stringify({ bounds: meta.bounds, nx, ny, field }));
console.log(dir, 'painted roads lie', `${(whole.dx * mpp).toFixed(1)} m east, ${(whole.dy * mpp).toFixed(1)} m south`, `of the map (${good.length} of ${raw.length} parts measured surely)`);
if (look) {
  const at = (p) => { const i = Math.min(nx - 1, Math.max(0, Math.floor((p[0] / W) * nx))), j = Math.min(ny - 1, Math.max(0, Math.floor((p[1] / H) * ny))), f = field[j * nx + i]; return [p[0] + f[0] / mpp, p[1] + f[1] / mpp]; };
  const draw = (ls, c) => ls.map((l) => `<polyline points="${l.map((p) => p.map((v) => v.toFixed(0)).join(',')).join(' ')}" fill="none" stroke="${c}" stroke-width="1.5"/>`).join('');
  const svg = Buffer.from(`<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">${draw(lines, '#ff2020')}${draw(lines.map((l) => l.map(at)), '#00ffff')}</svg>`);
  const over = await sharp(rgba, { raw: { width: W, height: H, channels: 4 } }).composite([{ input: svg, left: 0, top: 0 }]).png().toBuffer();
  await sharp(over).extract({ left: Math.round(W * 0.4), top: Math.round(H * 0.4), width: Math.round(W * 0.2), height: Math.round(H * 0.2) }).resize(1200).png().toFile(path.join(OUT, dir + '-shift.png'));
}
