// Keys the magenta out of the pictures made by gen-rider-v2.mjs / gen-rider-sheet.mjs and writes the game's files in public/rider:
//   horse2-<0..3>.webp  rider2-<race>-<sex>-<0|1>.webp  walker2-<race>-<sex>-<0..3>.webp
// (rider 1 is rider 0 turned over, a lean the other way; walker 2 is walker 0 turned over, the other foot forward, and walker 3 is walker 1.)
//   node _tools/process-rider-v2.mjs [horse] [race-sex ...]      (none = everything in _data/rider2)
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const ROOT = path.resolve(import.meta.dirname, '..'), IN = path.join(ROOT, '_data', process.env.RIDER_IN || 'rider2'), OUT = path.join(ROOT, 'public', 'rider');
const keyed = async (file) => {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let p = 0; p < data.length; p += 4) {
    const r = data[p], g = data[p + 1], b = data[p + 2], mag = Math.min(r, b) - g;
    const a = mag > 110 ? 0 : mag > 45 ? Math.round(255 * (1 - (mag - 45) / 65)) : 255;
    if (a < 255) { const k = Math.max(0, mag) * 0.7; data[p] = Math.max(0, r - k); data[p + 2] = Math.max(0, b - k); }
    data[p + 3] = a;
  }
  // loose flecks (bits of the edge that the key left): every separate piece smaller than a fifth of the biggest one is cleared
  const W = info.width, H = info.height, lab = new Int32Array(W * H), sizes = [0]; let next = 1; const stack = new Int32Array(W * H);
  for (let p0 = 0; p0 < W * H; p0++) {
    if (lab[p0] || data[p0 * 4 + 3] < 60) continue;
    let sp = 0, n = 0; stack[sp++] = p0; lab[p0] = next;
    while (sp) { const p = stack[--sp]; n++; const x = p % W, y = (p - x) / W; for (const q of [x > 0 ? p - 1 : -1, x < W - 1 ? p + 1 : -1, y > 0 ? p - W : -1, y < H - 1 ? p + W : -1]) if (q >= 0 && !lab[q] && data[q * 4 + 3] >= 60) { lab[q] = next; stack[sp++] = q; } }
    sizes.push(n); next++;
  }
  const big = Math.max(...sizes);
  for (let p = 0; p < W * H; p++) if (lab[p] && sizes[lab[p]] < big * 0.2) data[p * 4 + 3] = 0;
  return { data, w: W, h: H };
};
const bbox = (f) => {
  let x0 = 1e9, y0 = 1e9, x1 = 0, y1 = 0;
  for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) if (f.data[(y * f.w + x) * 4 + 3] > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return { x0, y0, x1, y1 };
};
const crop = (f, box, flip, outH, outFile) => {
  let im = sharp(f.data, { raw: { width: f.w, height: f.h, channels: 4 } }).extract({ left: box.left, top: box.top, width: box.width, height: box.height });
  if (flip) im = im.flop();
  return im.resize({ height: outH }).webp({ quality: 90, alphaQuality: 95 }).toFile(outFile);
};
const union = (list, pad) => {   // (clamped: the box never leaves the picture)
  let b = { x0: 1e9, y0: 1e9, x1: 0, y1: 0 };
  for (const f of list) { const k = bbox(f); b = { x0: Math.min(b.x0, k.x0), y0: Math.min(b.y0, k.y0), x1: Math.max(b.x1, k.x1), y1: Math.max(b.y1, k.y1) }; }
  const f0 = list[0];
  const left = Math.max(0, b.x0 - pad), top = Math.max(0, b.y0 - pad);
  return { left, top, width: Math.max(1, Math.min(f0.w - left, b.x1 - b.x0 + 2 * pad)), height: Math.max(1, Math.min(f0.h - top, b.y1 - b.y0 + 2 * pad)) };
};
const args = process.argv.slice(2), doAll = !args.length;
if (doAll || args.includes('horse')) {
  const fr = await Promise.all([0, 1, 2, 3].map((i) => keyed(path.join(IN, `horse-${i}.png`)))), box = union(fr, 6);
  for (let i = 0; i < 4; i++) await crop(fr[i], box, false, 200, path.join(OUT, `horse2-${i}.webp`));
  console.log('horse', box);
}
const sets = new Set(fs.readdirSync(IN).filter((n) => /^rider-.*-[mf]-0\.png$/.test(n)).map((n) => n.slice(6, -6)));
for (const set of sets) {
  if (!doAll && !args.includes(set)) continue;
  try {
  const rider = await keyed(path.join(IN, `rider-${set}-0.png`)), rb = union([rider], 6);
  // every rider is drawn at the same size across the shoulders: the picture is scaled so that the person is 150 px wide
  const rh = Math.round(150 * (rb.height / rb.width));
  await crop(rider, rb, false, rh, path.join(OUT, `rider2-${set}-0.webp`));
  const f1 = path.join(IN, `rider-${set}-1.png`);
  if (fs.existsSync(f1)) { const r1 = await keyed(f1), b1 = union([r1], 6); await crop(r1, b1, false, Math.round(150 * (b1.height / b1.width)), path.join(OUT, `rider2-${set}-1.webp`)); }
  else await crop(rider, rb, true, rh, path.join(OUT, `rider2-${set}-1.webp`));
  const w = [];
  for (const i of [0, 1, 2, 3]) { const f = path.join(IN, `walker-${set}-${i}.png`); if (fs.existsSync(f)) w[i] = await keyed(f); }
  const wb = union(w.filter(Boolean), 6);
  for (let i = 0; i < 4; i++) {
    const src = w[i] ?? (i === 2 ? w[0] : i === 3 ? w[1] : null);
    if (src) await crop(src, wb, !w[i] && i === 2, 200, path.join(OUT, `walker2-${set}-${i}.webp`));
  }
  console.log('set', set, 'rider', rb.width + 'x' + rb.height);
  } catch (e) { console.log('FAILED set', set, String(e.message).slice(0, 80)); }
}
// the list of sets the game may use (src/lib/riderSets.json): those with all their pictures made
{ const have = [...sets].filter((set) => [0, 1].every((i) => fs.existsSync(path.join(OUT, `rider2-${set}-${i}.webp`))) && [0, 1, 2, 3].every((i) => fs.existsSync(path.join(OUT, `walker2-${set}-${i}.webp`)))).sort();
  fs.writeFileSync(path.join(ROOT, 'src', 'lib', 'riderSets.json'), JSON.stringify(have)); console.log('sets for the game:', have.join(' ')); }
