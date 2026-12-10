// Prepares the painted Town Atlas art of a style (from _data/atlas-art/<style>/): roofs cut to their own outline (public/atlas/<style>/roof-N.webp + roofs.json), trees cut out of their magenta, and the ground, plaza and road
// pictures made into seamless tiles that replace the style's old swatches (the old ones are kept in _data/art-backups/atlas-<style>-v1).
//   node _tools/process-atlas-art.mjs <style>
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const ROOT = path.resolve(import.meta.dirname, '..');
const [style] = process.argv.slice(2);
const SRC = path.join(ROOT, '_data', 'atlas-art', style);
const OUT = path.join(ROOT, 'public', 'atlas', style); fs.mkdirSync(OUT, { recursive: true });
const GROUND = path.join(ROOT, 'public', 'ground', style);
const BK = path.join(ROOT, '_data', 'art-backups', `atlas-${style}-v1`); fs.mkdirSync(BK, { recursive: true });
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const raw = async (buf) => sharp(buf).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const roofs = [];
for (const f of fs.readdirSync(SRC).filter((x) => /^roof-\d+\.png$/.test(x)).sort((a, b) => Number(a.match(/\d+/)[0]) - Number(b.match(/\d+/)[0]))) {
  const n = Number(f.match(/\d+/)[0]);
  if (process.env.SKIP && process.env.SKIP.split(',').map(Number).includes(n)) continue;
  const { data, info } = await raw(fs.readFileSync(path.join(SRC, f)));
  const W = info.width, H = info.height;
  const px = (x, y) => [data[(y * W + x) * 4], data[(y * W + x) * 4 + 1], data[(y * W + x) * 4 + 2]];
  const corners = [px(2, 2), px(W - 3, 2), px(2, H - 3), px(W - 3, H - 3)];
  const bg = [0, 1, 2].map((c) => Math.round(corners.map((q) => q[c]).sort((a, b) => a - b)[1]));
  // the roof is where the picture differs from its background; the box that holds most of that (ignoring thin stray bits)
  const rows = new Float32Array(H), cols = new Float32Array(W);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (dist(px(x, y), bg) > 42) { rows[y]++; cols[x]++; }
  const first = (arr, lim) => { for (let i = 0; i < arr.length; i++) if (arr[i] > lim) return i; return 0; };
  const last = (arr, lim) => { for (let i = arr.length - 1; i >= 0; i--) if (arr[i] > lim) return i; return arr.length - 1; };
  const x0 = first(cols, H * 0.35), x1 = last(cols, H * 0.35), y0 = first(rows, W * 0.35), y1 = last(rows, W * 0.35);
  const w = x1 - x0 + 1, h = y1 - y0 + 1;
  if (w < W * 0.3 || h < H * 0.3) { console.log('roof', n, 'box too small', w, h, 'kept whole'); }
  const cropBox = w < W * 0.3 || h < H * 0.3 ? { left: 0, top: 0, width: W, height: H } : { left: x0, top: y0, width: w, height: h };
  const scale = Math.min(1, 640 / Math.max(cropBox.width, cropBox.height));
  const buf = await sharp(fs.readFileSync(path.join(SRC, f))).extract(cropBox).resize(Math.round(cropBox.width * scale), Math.round(cropBox.height * scale)).webp({ quality: 90 }).toBuffer();
  fs.writeFileSync(path.join(OUT, `roof-${roofs.length}.webp`), buf);
  const m = await sharp(buf).metadata();
  roofs.push({ src: n, w: m.width, h: m.height });
  console.log('roof', n, '->', roofs.length - 1, m.width, m.height, 'bg', bg.join(','));
}
fs.writeFileSync(path.join(OUT, 'roofs.json'), JSON.stringify({ roofs, rim: 0.1 }));
// trees: cut out of the magenta
const trees = [];
for (const f of fs.readdirSync(SRC).filter((x) => /^tree-\d+\.png$/.test(x)).sort()) {
  const { data, info } = await raw(fs.readFileSync(path.join(SRC, f)));
  let mag = 0; for (let p = 0; p < data.length; p += 4) if (Math.min(data[p], data[p + 2]) - data[p + 1] > 90) mag++;
  if (mag < data.length / 4 * 0.1) { console.log(f, 'has no magenta: kept as a canopy tile'); continue; }   // (a full canopy picture, used as the wood's texture instead)
  for (let p = 0; p < data.length; p += 4) { const r = data[p], g = data[p + 1], b = data[p + 2], m = Math.min(r, b) - g; if (m > 90) data[p + 3] = 0; else if (m > 40) { data[p + 3] = Math.round((255 * (90 - m)) / 50); data[p] = Math.min(r, g + 40); data[p + 2] = Math.min(b, g + 40); } }
  const buf = await sharp(data, { raw: info }).trim().resize({ width: 256, height: 256, fit: 'inside' }).webp({ quality: 90, alphaQuality: 95 }).toBuffer();
  fs.writeFileSync(path.join(OUT, `tree-${trees.length}.webp`), buf); trees.push(f); console.log('tree', f);
}
fs.writeFileSync(path.join(OUT, 'trees.json'), JSON.stringify({ count: trees.length }));
// seamless 512 tiles from the ground pictures (the picture is wrapped by half and its seam blended)
async function seamless(buf) {
  const S = 512;
  const base = await sharp(buf).resize(S, S, { fit: 'cover' }).raw().toBuffer({ resolveWithObject: true });
  const { data, info } = base; const ch = info.channels; const shifted = Buffer.alloc(data.length);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const sx = (x + S / 2) % S, sy = (y + S / 2) % S; for (let c = 0; c < ch; c++) shifted[(y * S + x) * ch + c] = data[(sy * S + sx) * ch + c]; }
  const out = Buffer.alloc(data.length);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const wx = Math.min(x, S - 1 - x) / (S / 2), wy = Math.min(y, S - 1 - y) / (S / 2), w = Math.min(1, Math.min(wx, wy) * 2.2); for (let c = 0; c < ch; c++) out[(y * S + x) * ch + c] = Math.round(data[(y * S + x) * ch + c] * w + shifted[(y * S + x) * ch + c] * (1 - w)); }
  return sharp(out, { raw: { width: S, height: S, channels: ch } }).webp({ quality: 88 }).toBuffer();
}
const put = async (name, buf) => { const f = path.join(GROUND, `${name}.webp`); const bk = path.join(BK, `${name}.webp`); if (fs.existsSync(f) && !fs.existsSync(bk)) fs.copyFileSync(f, bk); fs.writeFileSync(f, await seamless(buf)); console.log('ground', name); };
const g0 = fs.readFileSync(path.join(SRC, 'ground-0.png')), g1 = fs.readFileSync(path.join(SRC, 'ground-1.png'));
await put('earth', g0); await put('scrub', g0); await put('lot', g0); await put('sand', g0);
await put('plaza', g1);
// the street: the cobbles from the side of the road picture (no kerbs, no centre track), as an all-round surface
const r0 = fs.readFileSync(path.join(SRC, 'road-0.png')); const rm = await sharp(r0).metadata();
await put('road', await sharp(r0).extract({ left: Math.round(rm.width * 0.03), top: Math.round(rm.height * 0.1), width: Math.round(rm.width * 0.22), height: Math.round(rm.width * 0.22) }).toBuffer());
const canopy = fs.existsSync(path.join(SRC, 'tree-0.png')) ? fs.readFileSync(path.join(SRC, 'tree-0.png')) : null;
if (canopy) await put('forest', canopy);
