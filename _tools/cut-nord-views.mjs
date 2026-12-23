// Cuts each dragon off the sheet by its own outline (wingtips may cross the quarter lines): node _tools/cut-nord-views.mjs <n>
import path from 'node:path';
import sharp from 'sharp';
const OUT = path.resolve(import.meta.dirname, '..', '_data', 'nord-dragon'), n = process.argv[2] || '2';
const { data, info } = await sharp(path.join(OUT, `concept-${n}.png`)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const W = info.width, H = info.height, c = [data[0], data[1], data[2]];
const dist = (i) => { const r = (i - (i % W)) * 4; return Math.hypot(data[i * 4] - data[r], data[i * 4 + 1] - data[r + 1], data[i * 4 + 2] - data[r + 2]); };   // against the background at the left edge of the same row
// sheet 2: the two lower wingtips touch, so the outline is not followed across this dividing line
const sideOf = (j) => n === '2' && j >= W * (H >> 1) && j % W > (((j / W) | 0) < 1080 ? 1230 : 1272);
const label = new Int32Array(W * H), parts = [], stack = [];
for (let s = 0; s < W * H; s++) {
  if (label[s] || dist(s) < 30) continue;
  const p = { id: parts.length + 1, size: 0, x0: W, y0: H, x1: 0, y1: 0 }; parts.push(p); label[s] = p.id; stack.push(s);
  while (stack.length) {
    const i = stack.pop(), x = i % W, y = (i / W) | 0; p.size++;
    p.x0 = Math.min(p.x0, x); p.x1 = Math.max(p.x1, x); p.y0 = Math.min(p.y0, y); p.y1 = Math.max(p.y1, y);
    for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < W * H && !label[j] && sideOf(j) === sideOf(i) && dist(j) >= 30) { label[j] = p.id; stack.push(j); }
  }
}
const big = parts.sort((a, b) => b.size - a.size).slice(0, 4);
for (const p of big) {
  const name = [['front', 'side'], ['back', 'three']][(p.y0 + p.y1) / 2 > H / 2 ? 1 : 0][(p.x0 + p.x1) / 2 > W / 2 ? 1 : 0];
  const w = p.x1 - p.x0 + 9, h = p.y1 - p.y0 + 9, buf = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const sx = p.x0 - 4 + x, sy = p.y0 - 4 + y, o = (y * w + x) * 4, i = sy * W + sx;
    const mine = sx >= 0 && sx < W && sy >= 0 && sy < H && label[i] === p.id;
    for (let k = 0; k < 3; k++) buf[o + k] = mine ? data[i * 4 + k] : c[k];
    buf[o + 3] = 255;
  }
  await sharp(buf, { raw: { width: w, height: h, channels: 4 } }).png().toFile(path.join(OUT, `view-${n}-${name}.png`));
  console.log(name, w, 'x', h, p.size);
}
