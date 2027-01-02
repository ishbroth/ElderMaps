// Puts the painted ocean, shallows and surf under an already published neighbourhood picture: only where it is see-through AND the coastline says sea. Nothing painted is changed.
// The sea's place is kept beside the picture (gazetteer/<dir>/sea.png) for the ships and waves, and so that it can be laid again. The tiles as they were are saved in _data/ocean-backup/<dir>/.
//   node _tools/add-ocean.mjs <dir> [dir ...] | --all       (DRY=1: writes _data/ocean-preview/<dir>.jpg and uploads nothing)
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import sharp from 'sharp';
import { seaAround, seaUnder } from './ocean.mjs';
const ROOT = path.resolve(import.meta.dirname, '..');
const file = path.join(ROOT, '.env.local'), env = fs.existsSync(file) ? Object.fromEntries(fs.readFileSync(file, 'utf8').split(/\r?\n/).filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()])) : {};
const URL_ = process.env.VITE_SUPABASE_URL || env.VITE_SUPABASE_URL || 'https://spzkqfjdbzdbjemolhlx.supabase.co', KEY = process.env.SUPABASE_SERVICE_KEY || env.SUPABASE_SERVICE_KEY, DRY = !!process.env.DRY;
if (!KEY) { console.log('no SUPABASE_SERVICE_KEY'); process.exit(1); }
const auth = { apikey: KEY, ...(KEY.startsWith('sb_') ? {} : { Authorization: `Bearer ${KEY}` }) }, PUB = `${URL_}/storage/v1/object/public/gazetteer/`;
const get = async (name) => { const r = await fetch(`${PUB}${name}?t=${Date.now()}`); if (r.ok) return Buffer.from(await r.arrayBuffer()); if (r.status === 400 || r.status === 404) return null; throw new Error(`${name}: ${r.status}`); };
/** An upload, tried again when the server is busy or the line drops (one lost tile used to fail a whole picture). */
const send = async (url, init) => { for (let i = 1; ; i++) { try { const r = await fetch(url, init); if (r.ok || i >= 4 || (r.status < 500 && r.status !== 429)) return r; } catch (e) { if (i >= 4) throw e; } await new Promise((s) => setTimeout(s, 3000 * i)); } };
const put = async (name, body, type) => { const r = await send(`${URL_}/storage/v1/object/gazetteer/${name}`, { method: 'POST', headers: { ...auth, 'Content-Type': type, 'x-upsert': 'true' }, body }); if (!r.ok) throw new Error(`upload ${name}: ${r.status}`); };
const dirsInBucket = async () => (await (await fetch(`${URL_}/storage/v1/object/list/gazetteer`, { method: 'POST', headers: { ...auth, 'Content-Type': 'application/json' }, body: JSON.stringify({ prefix: '', limit: 1000 }) })).json()).filter((x) => !x.id && !['hoods', 'status', 'borders'].includes(x.name)).map((x) => x.name);
/** World pixels at a picture's own finest zoom. */
const world = (Z) => { const WORLD = 256 * 2 ** Z; return [(lng) => ((lng + 180) / 360) * WORLD, (lat) => { const s = Math.sin((lat * Math.PI) / 180); return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * WORLD; }]; };
let metas = null;
const allMetas = async () => metas ??= (await Promise.all((await dirsInBucket()).map(async (d) => { const m = await get(`${d}/meta.json`); return m ? { dir: d, ...JSON.parse(m) } : null; }))).filter((m) => m?.bounds);
/** The sides on which the sea fades into the map: all but those where another picture lies along it. */
async function openSides(dir, b) {
  const others = (await allMetas()).filter((m) => m.dir !== dir).map((m) => (m.square ? { ...m, bounds: m.square } : m)), tol = 0.0008;
  const along = (test, lo, hi, mid) => others.some((m) => test(m.bounds) && m.bounds[lo] < mid && m.bounds[hi] > mid);
  const midLat = (b.south + b.north) / 2, midLng = (b.west + b.east) / 2;
  return { n: !along((o) => Math.abs(o.south - b.north) < tol, 'west', 'east', midLng), s: !along((o) => Math.abs(o.north - b.south) < tol, 'west', 'east', midLng), w: !along((o) => Math.abs(o.east - b.west) < tol, 'south', 'north', midLat), e: !along((o) => Math.abs(o.west - b.east) < tol, 'south', 'north', midLat) };
}

async function lay(dir) {
  const mb = process.env.META_FILE ? fs.readFileSync(process.env.META_FILE) : await get(`${dir}/meta.json`); if (!mb) return console.log(dir, 'skipped: no picture');
  const meta = JSON.parse(mb), Z = meta.zoom, [wx, wy] = world(Z), box = meta.tiles[String(Z)];
  let b = meta.bounds;
  if (!box) return console.log(dir, 'skipped: no finest tiles');
  let x0 = Math.floor(wx(b.west)), y0 = Math.floor(wy(b.north)), W = Math.floor(wx(b.east)) - x0, H = Math.floor(wy(b.south)) - y0;
  // the picture as published, put back together
  const parts = [];
  // (tiles that reach past the square, a landmark standing over its edge, hold no sea and are left alone)
  const inside = [Math.max(box[0], Math.floor(x0 / 256)), Math.max(box[1], Math.floor(y0 / 256)), Math.min(box[2], Math.floor((x0 + W - 1) / 256)), Math.min(box[3], Math.floor((y0 + H - 1) / 256))];
  for (let tx = inside[0]; tx <= inside[2]; tx++) for (let ty = inside[1]; ty <= inside[3]; ty++) {
    const t = await get(`${dir}/${Z}/${tx}/${ty}.webp`); if (!t) continue;
    if (!DRY && !fs.existsSync(path.join(ROOT, '_data', 'ocean-backup', dir, 'sea-done'))) { const f = path.join(ROOT, '_data', 'ocean-backup', dir, String(Z), String(tx), `${ty}.webp`); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, t); }
    parts.push({ input: t, left: (tx - inside[0]) * 256, top: (ty - inside[1]) * 256 });
  }
  const big = await sharp({ create: { width: (inside[2] - inside[0] + 1) * 256, height: (inside[3] - inside[1] + 1) * 256, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite(parts).png().toBuffer();
  // (laid on a sheet with room round it, so that the picture's own box can be cut out wherever the tiles fall)
  const room = await sharp({ create: { width: W + 1024, height: H + 1024, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite([{ input: big, left: inside[0] * 256 - x0 + 512, top: inside[1] * 256 - y0 + 512 }]).png().toBuffer();
  let pic = await sharp(room).extract({ left: 512, top: 512, width: W, height: H }).ensureAlpha().raw().toBuffer();
  const before = await get(`${dir}/sea.png`);
  let land = Buffer.alloc(W * H); let open = 0;
  if (before) { const m = await sharp(before).extractChannel(0).resize(W, H, { fit: 'fill' }).raw().toBuffer(); for (let i = 0; i < W * H; i++) { land[i] = 255 - m[i]; if (m[i] === 255) pic[i * 4 + 3] = 0; if (m[i] > 128) open++; } }   // (laid before: its sea is taken off again first)
  else {
    for (let i = 0; i < W * H; i++) { land[i] = pic[i * 4 + 3]; if (land[i] < 100) open++; }
  }
  if (open < W * H * 0.0002) return console.log(dir, 'no sea in it');   // (even a few small gaps are filled: the map must never show through)
  // NEIGHBOURING SQUARES ARE WRITTEN DOWN ABOUT A METRE APART, which showed as a hairline down the water: a puzzle picture's sea is laid a few pixels past its square, under its neighbour
  const q0 = meta.square, PAD = 4;
  if (q0 && !meta.pad) {
    const lng = (px) => (px / (256 * 2 ** Z)) * 360 - 180, lat = (py) => (Math.atan(Math.sinh(Math.PI * (1 - (2 * py) / (256 * 2 ** Z)))) * 180) / Math.PI;
    land = await sharp(land, { raw: { width: W, height: H, channels: 1 } }).extend({ top: PAD, bottom: PAD, left: PAD, right: PAD, extendWith: 'copy' }).extractChannel(0).raw().toBuffer();
    x0 -= PAD; y0 -= PAD; W += 2 * PAD; H += 2 * PAD;
    b = { north: lat(y0 + 0.01), west: lng(x0 + 0.01), south: lat(y0 + H + 0.01), east: lng(x0 + W + 0.01) };
    pic = await sharp(room).extract({ left: 512 - PAD, top: 512 - PAD, width: W, height: H }).ensureAlpha().raw().toBuffer();
    if (before) { for (let i = 0; i < W * H; i++) if (land[i] === 0) pic[i * 4 + 3] = 0; }
  }
  // only what the coastline calls sea (a picture may be see-through for other reasons)
  let guard = null;
  if (!before) {
    const g = await seaAround([b.south, b.west, b.north, b.east], 1000, 1000);
    const near = await sharp(Buffer.from(g.map((v) => (v < 40 ? 255 : 0))), { raw: { width: 1000, height: 1000, channels: 1 } }).blur(12).extractChannel(0).raw().toBuffer();
    guard = await sharp(near, { raw: { width: 1000, height: 1000, channels: 1 } }).resize(W, H, { fit: 'fill' }).extractChannel(0).raw().toBuffer();
    for (let i = 0; i < W * H; i++) if (guard[i] < 12) land[i] = 255;
  }
  const M = (wx(b.east) - wx(b.west)) / ((b.east - b.west) * 111320 * Math.cos((b.north * Math.PI) / 180));
  // A PUZZLE-SHAPED PICTURE (meta.square) is painted past its square: the sea is laid inside the square only, ending on the straight line, while buildings and towers that stand past it stay whole
  const q = meta.square;
  const over = PAD;   // (the square in these pixels, widened so that the two seas overlap)
  let sea;
  if (!q) sea = await seaUnder({ W, H, x0, y0, M, land, open: await openSides(dir, b) });
  else {
    const L = Math.max(0, Math.floor(wx(q.west)) - x0 - over), T = Math.max(0, Math.floor(wy(q.north)) - y0 - over), w = Math.min(W, Math.floor(wx(q.east)) - x0 + over) - L, h = Math.min(H, Math.floor(wy(q.south)) - y0 + over) - T;
    const part = Buffer.alloc(w * h); // (the few pixels past the square take their land or sea from just inside it: read as they stand they count as land, and surf was drawn all round the edge)
    const ix0 = Math.max(L, Math.floor(wx(q.west)) - x0 + 1), ix1 = Math.min(L + w, Math.floor(wx(q.east)) - x0 - 1) - 1, iy0 = Math.max(T, Math.floor(wy(q.north)) - y0 + 1), iy1 = Math.min(T + h, Math.floor(wy(q.south)) - y0 - 1) - 1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) part[y * w + x] = land[Math.max(iy0, Math.min(iy1, T + y)) * W + Math.max(ix0, Math.min(ix1, L + x))];
    for (let y = iy0; y <= iy1; y++) land.copy(part, (y - T) * w + (ix0 - L), y * W + ix0, y * W + ix1 + 1);
    // (solid to the edge on every side: a sea faded toward a side not yet painted stayed faded when the neighbour came, an open seam between them)
    const inner = await seaUnder({ W: w, H: h, x0: x0 + L, y0: y0 + T, M, land: part, open: { n: false, s: false, e: false, w: false } });
    sea = Buffer.alloc(W * H * 4); for (let y = 0; y < h; y++) inner.copy(sea, ((T + y) * W + L) * 4, y * w * 4, (y + 1) * w * 4);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (x < L || x >= L + w || y < T || y >= T + h) land[y * W + x] = 255;
  }
  if (guard) for (let i = 0; i < W * H; i++) if (guard[i] < 12) sea[i * 4 + 3] = 0;
  const out = await sharp(sea, { raw: { width: W, height: H, channels: 4 } }).composite([{ input: pic, raw: { width: W, height: H, channels: 4 } }]).png().toBuffer();
  fs.mkdirSync(path.join(ROOT, '_data', 'ocean-preview'), { recursive: true });
  await sharp(out).flatten({ background: '#3a6a7a' }).resize(1200).jpeg({ quality: 88 }).toFile(path.join(ROOT, '_data', 'ocean-preview', dir + '.jpg'));
  if (DRY) return console.log(dir, 'preview made');
  const work = path.join(ROOT, '_data', 'ocean-work', dir), png = work + '.png';
  fs.mkdirSync(path.dirname(work), { recursive: true }); fs.writeFileSync(png, out);
  const r = spawnSync(process.execPath, ['_tools/atlas-tiles.mjs', png, String(b.south), String(b.west), String(b.north), String(b.east), String(Z), work, String(meta.minZoom ?? 15)], { cwd: ROOT, encoding: 'utf8', timeout: 20 * 60000 });
  if (r.status !== 0) throw new Error('tiles failed ' + String(r.stderr).slice(-120));
  const made = JSON.parse(fs.readFileSync(path.join(work, 'meta.json'), 'utf8'));
  // the sea's place first, so that a run cut short can be laid again from it
  const mask = Buffer.alloc(W * H); for (let i = 0; i < W * H; i++) mask[i] = land[i] === 255 ? 0 : 255 - land[i];
  await put(`${dir}/sea.png`, await sharp(mask, { raw: { width: W, height: H, channels: 1 } }).png({ compressionLevel: 9 }).toBuffer(), 'image/png');
  // (the app reads a small copy of it for the waves: the full one is some 60 MB once unpacked, which restarts a phone)
  await put(`${dir}/swell.png`, await sharp(mask, { raw: { width: W, height: H, channels: 1 } }).resize(400, 400, { fit: 'fill' }).png({ compressionLevel: 9 }).toBuffer(), 'image/png');
  // only the tiles with sea in them are replaced: the rest stay exactly as they were
  let n = 0;
  for (const z of Object.keys(made.tiles)) {
    const f = 2 ** (Z - Number(z)), [ax, ay, bx, by] = made.tiles[z];
    for (let tx = ax; tx <= bx; tx++) for (let ty = ay; ty <= by; ty++) {
      const p = path.join(work, z, String(tx), `${ty}.webp`); if (!fs.existsSync(p)) continue;
      let wet = false; const size = 256 * f;
      for (let y = Math.max(0, ty * size - y0); !wet && y < Math.min(H, (ty + 1) * size - y0); y += 4) for (let x = Math.max(0, tx * size - x0); x < Math.min(W, (tx + 1) * size - x0); x += 4) if (mask[y * W + x] > 20) { wet = true; break; }
      if (!wet) continue;
      await put(`${dir}/${z}/${tx}/${ty}.webp`, fs.readFileSync(p), 'image/webp'); n++;
    }
  }
  if (before && !meta.stamp) { const h = await fetch(`${PUB}${dir}/meta.json?t=${Date.now()}`, { method: 'HEAD' }); meta.stamp = Date.parse(h.headers.get('last-modified') ?? '') || 0; }
  await put(`${dir}/meta.json`, JSON.stringify({ ...meta, bounds: b, ...(meta.square ? { pad: PAD } : {}), tiles: Object.fromEntries(Object.entries(made.tiles).map(([z, [a, c, d, e]]) => { const [p, q, r, t] = meta.tiles[z] ?? [a, c, d, e]; return [z, [Math.min(a, p), Math.min(c, q), Math.max(d, r), Math.max(e, t)]]; })), laid: Date.now() }), 'application/json');
  fs.mkdirSync(path.join(ROOT, '_data', 'ocean-backup', dir), { recursive: true }); fs.writeFileSync(path.join(ROOT, '_data', 'ocean-backup', dir, 'sea-done'), '1');
  fs.writeFileSync(path.join(ROOT, '_data', 'ocean-backup', dir, 'meta.json'), mb);
  fs.rmSync(work, { recursive: true, force: true }); fs.rmSync(png, { force: true });
  console.log(dir, 'ocean laid,', n, 'tiles');
}

let dirs = process.argv.slice(2);
if (dirs[0] === '--all') dirs = await dirsInBucket();
let failed = 0;
for (const dir of dirs) { try { await lay(dir); } catch (e) { failed++; console.log(dir, 'FAILED', String(e.message ?? e).slice(0, 140)); } }
process.exit(failed ? 1 : 0);
