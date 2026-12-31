// Cuts the eight-pose gallop sheet (_data/horse8/sheet.png) into public/rider/horse3-<0..7>.webp, lined up on the saddle, and the four-figure traveller sheets (_data/rider4/sheet-<set>.png)
// into public/rider/rider2-<set>-0.webp and walker2-<set>-<0..3>.webp.      node _tools/process-rider-v3.mjs [horse] [race-sex ...]
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const ROOT = path.resolve(import.meta.dirname, '..'), OUT = path.join(ROOT, 'public', 'rider');
// background out: magenta or pink anywhere, and any near-white patch that touches it
const keyed = async (file) => {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height, N = W * H, bg = new Uint8Array(N), q = new Int32Array(N); let tail = 0;
  const mag = (p) => Math.min(data[p * 4], data[p * 4 + 2]) - data[p * 4 + 1];
  const near = (p) => { const x = p % W; return [x > 0 ? p - 1 : -1, x < W - 1 ? p + 1 : -1, p >= W ? p - W : -1, p < N - W ? p + W : -1]; };
  for (let p = 0; p < N; p++) if (mag(p) > 55) { bg[p] = 1; q[tail++] = p; }
  for (let h = 0; h < tail; h++) for (const n of near(q[h])) if (n >= 0 && !bg[n] && Math.min(data[n * 4], data[n * 4 + 1], data[n * 4 + 2]) > 222) { bg[n] = 1; q[tail++] = n; }
  for (let p = 0; p < N; p++) {
    const o = p * 4;
    if (bg[p]) { data[o + 3] = 0; continue; }
    const m = mag(p);
    if (m > 12 && near(p).some((n) => n >= 0 && bg[n])) { data[o] = Math.max(0, data[o] - m); data[o + 2] = Math.max(0, data[o + 2] - m); data[o + 3] = Math.max(60, 255 - m * 4); }
  }
  return { data, W, H };
};
// the biggest separate figures (left to right), each as its own picture: { data, W, H (the whole sheet), box }
const figures = ({ data, W, H }, count, part = false) => {
  // figures that just touch (a tail against a flank) are parted where the least is painted, near each column's edge
  for (let k = 1; part && k < count; k++) {
    let best = 0, least = 1e9;
    for (let x = Math.round(k * W / count - W / count / 6); x <= k * W / count + W / count / 6; x++) { let n = 0; for (let y = 0; y < H; y++) if (data[(y * W + x) * 4 + 3] >= 60) n++; if (n < least) { least = n; best = x; } }
    for (let y = 0; y < H; y++) { data[(y * W + best) * 4 + 3] = 0; data[(y * W + best + 1) * 4 + 3] = 0; }
  }
  const lab = new Int32Array(W * H), comps = [], stack = new Int32Array(W * H);
  for (let p0 = 0; p0 < W * H; p0++) {
    if (lab[p0] || data[p0 * 4 + 3] < 60) continue;
    const c = { id: comps.length + 1, n: 0, x0: 1e9, y0: 1e9, x1: 0, y1: 0 }; let sp = 0; stack[sp++] = p0; lab[p0] = c.id;
    while (sp) {
      const p = stack[--sp], x = p % W, y = (p - x) / W; c.n++; c.x0 = Math.min(c.x0, x); c.x1 = Math.max(c.x1, x); c.y0 = Math.min(c.y0, y); c.y1 = Math.max(c.y1, y);
      for (const n of [x > 0 ? p - 1 : -1, x < W - 1 ? p + 1 : -1, y > 0 ? p - W : -1, y < H - 1 ? p + W : -1]) if (n >= 0 && !lab[n] && data[n * 4 + 3] >= 60) { lab[n] = c.id; stack[sp++] = n; }
    }
    comps.push(c);
  }
  const big = [...comps].sort((a, b) => b.n - a.n).slice(0, count).sort((a, b) => a.x0 - b.x0);
  const touching = big.length < count || big[count - 1].n < big[0].n * 0.3;
  if (touching && !part) return figures({ data, W, H }, count, true);
  if (touching) throw new Error('figures are touching or missing');
  const owner = new Map(big.map((c, i) => [c.id, i]));
  for (const c of comps) if (!owner.has(c.id) && c.n > 40) { // (a loose lock of tail or the end of a bow goes with the figure it lies on)
    const cx = (c.x0 + c.x1) / 2, i = big.findIndex((b) => cx >= b.x0 - 6 && cx <= b.x1 + 6);
    if (i >= 0) owner.set(c.id, i);
  }
  return big.map((_, i) => {
    const d = Buffer.alloc(W * H * 4), box = { x0: 1e9, y0: 1e9, x1: 0, y1: 0 };
    for (let p = 0; p < W * H; p++) if (lab[p] && owner.get(lab[p]) === i) {
      data.copy(d, p * 4, p * 4, p * 4 + 4); const x = p % W, y = (p - x) / W; box.x0 = Math.min(box.x0, x); box.x1 = Math.max(box.x1, x); box.y0 = Math.min(box.y0, y); box.y1 = Math.max(box.y1, y);
    }
    return { data: d, W, H, box };
  });
};
const crop = (f, b) => sharp(f.data, { raw: { width: f.W, height: f.H, channels: 4 } }).extract({ left: b.left, top: b.top, width: b.width, height: b.height }).png().toBuffer();
// the widest reach of the lower third: the legs astride (or the hem of a robe)
const spread = (data, W, box) => {
  let best = 0;
  for (let y = Math.round(box.y0 + (box.y1 - box.y0) * 0.66); y <= box.y1; y++) {
    let a = -1, z = -1; for (let x = box.x0; x <= box.x1; x++) if (data[(y * W + x) * 4 + 3] > 120) { if (a < 0) a = x; z = x; }
    if (a >= 0) best = Math.max(best, z - a);
  }
  return best;
};
const args = process.argv.slice(2);
if (args.includes('horse')) {
  const fr = figures(await keyed(path.join(ROOT, '_data', 'horse8', 'sheet.png')), 8);
  // lined up on the middle of the body: the widest part (the saddle) is at the same place in every pose
  const anchors = fr.map((f) => {
    let best = null;
    for (let y = Math.round(f.box.y0 + (f.box.y1 - f.box.y0) * 0.35); y < f.box.y0 + (f.box.y1 - f.box.y0) * 0.65; y++) {
      let a = -1, z = -1; for (let x = f.box.x0; x <= f.box.x1; x++) if (f.data[(y * f.W + x) * 4 + 3] > 120) { if (a < 0) a = x; z = x; }
      if (a >= 0 && (!best || z - a > best.w)) best = { w: z - a, x: (a + z) >> 1, y };
    }
    let top = 0; // (the top of the saddle: the first row, coming down, nearly as wide as the saddle)
    for (let y = f.box.y0; y <= best.y && !top; y++) { let a = -1, z = -1; for (let x = f.box.x0; x <= f.box.x1; x++) if (f.data[(y * f.W + x) * 4 + 3] > 120) { if (a < 0) a = x; z = x; } if (a >= 0 && z - a > best.w * 0.9) top = y; }
    return { x: best.x, y: top };
  });
  const L = Math.max(...fr.map((f, i) => anchors[i].x - f.box.x0)), R = Math.max(...fr.map((f, i) => f.box.x1 - anchors[i].x)), U = Math.max(...fr.map((f, i) => anchors[i].y - f.box.y0)), D = Math.max(...fr.map((f, i) => f.box.y1 - anchors[i].y));
  const half = Math.max(L, R) + 8, cw = half * 2 + 1, ch = U + D + 17, outH = 420;
  for (const [i, f] of fr.entries()) {
    const b = { left: f.box.x0, top: f.box.y0, width: f.box.x1 - f.box.x0 + 1, height: f.box.y1 - f.box.y0 + 1 };
    const canvas = await sharp({ create: { width: cw, height: ch, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite([{ input: await crop(f, b), left: half - (anchors[i].x - f.box.x0), top: U + 8 - (anchors[i].y - f.box.y0) }]).png().toBuffer();
    await sharp(canvas).resize({ height: outH }).webp({ quality: 90, alphaQuality: 95 }).toFile(path.join(OUT, `horse3-${i}.webp`));
  }
  console.log('horse', cw + 'x' + ch, 'saddle top at', ((U + 8) / ch).toFixed(3));
}
for (const set of args.filter((a) => a !== 'horse')) {
  const [rider, ...walk] = figures(await keyed(path.join(ROOT, '_data', 'rider4', `sheet-${set}.png`)), 4);
  // the rider keeps the size the game had: the legs astride as wide as before
  const old = await sharp(path.join(ROOT, '_data', 'rider-before', `rider2-${set}-0.webp`)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const want = spread(old.data, old.info.width, { x0: 0, y0: 0, x1: old.info.width - 1, y1: old.info.height - 1 }), k = want / spread(rider.data, rider.W, rider.box);
  const rb = { left: rider.box.x0, top: rider.box.y0, width: rider.box.x1 - rider.box.x0 + 1, height: rider.box.y1 - rider.box.y0 + 1 };
  const sized = await sharp(await crop(rider, rb)).resize({ width: Math.round(rb.width * k) }).png().toBuffer(), sw = Math.round(rb.width * k), pad = Math.max(0, 200 - sw); // (every rider on a canvas 200 wide, so the page shows them all to one scale)
  await sharp(sized).extend({ left: pad >> 1, right: pad - (pad >> 1), background: { r: 0, g: 0, b: 0, alpha: 0 } }).webp({ quality: 90, alphaQuality: 95 }).toFile(path.join(OUT, `rider2-${set}-0.webp`));
  // the walker: the three steps in one box, centred each on its own middle
  const w = Math.max(...walk.map((f) => f.box.x1 - f.box.x0 + 1)) + 12, h = Math.max(...walk.map((f) => f.box.y1 - f.box.y0 + 1)) + 12;
  for (const [i, src] of [0, 1, 2, 1].entries()) {
    const f = walk[src], b = { left: f.box.x0, top: f.box.y0, width: f.box.x1 - f.box.x0 + 1, height: f.box.y1 - f.box.y0 + 1 };
    const c = await sharp({ create: { width: w, height: h, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite([{ input: await crop(f, b), left: (w - b.width) >> 1, top: (h - b.height) >> 1 }]).png().toBuffer();
    await sharp(c).resize({ height: 200 }).webp({ quality: 90, alphaQuality: 95 }).toFile(path.join(OUT, `walker2-${set}-${i}.webp`));
  }
  console.log('set', set, 'rider width', Math.round(rb.width * k));
}
