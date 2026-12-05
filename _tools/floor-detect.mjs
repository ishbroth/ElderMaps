// Finds, in each painted room picture, where the floor really meets the two back walls (the back corner of the painted floor), by looking for the strongest change of colour along the two floor-to-wall lines,
// and draws it over the picture to be checked.   node _tools/floor-detect.mjs <style> <out.png> [room ...]    (with JSON=1 prints the results as JSON for all rooms of the style)
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const ROOT = path.resolve(import.meta.dirname, '..');
const [style, out, ...rooms0] = process.argv.slice(2);
export const ALL = ['hallway', 'living', 'bedroom', 'kitchen', 'dining', 'bathroom', 'study', 'laundry', 'entertainment', 'game', 'workshop', 'garden', 'entry'];
const rooms = rooms0.length ? rooms0 : ALL;
const HAND = JSON.parse(fs.readFileSync(path.join(ROOT, '_tools', 'floor-by-hand.json'), 'utf8'));
export async function detect(style, r) {
  const file = path.join(ROOT, 'public', 'house', style, `${r}.webp`);
  if (!fs.existsSync(file)) return null;
  const { data, info } = await sharp(fs.readFileSync(file)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height;
  const low = new Int16Array(W).fill(-1);
  for (let x = 0; x < W; x++) for (let y = H - 1; y >= 0; y--) if (data[(y * W + x) * 4 + 3] > 128) { low[x] = y; break; }
  let xm = Math.round(W / 2), yb = -1;
  for (let x = xm - 72; x <= xm + 72; x++) if (low[x] > yb) { yb = low[x]; xm = x; }
  let xl, xr, yl, cx, wp, how = 'auto';
  let TOL = 7, MISS = 6;
  const walk = (dir) => { let x = xm, miss = 0; for (;;) { const nx = x + dir; if (nx < 0 || nx >= W) break; const ok = low[nx] >= 0 && Math.abs(low[nx] - (yb - Math.abs(nx - xm) / 2)) < TOL; if (ok) { x = nx; miss = 0; } else { miss++; if (miss > MISS) break; x = nx; } } return x - dir * miss; };
  const hand = HAND[`${style}/${r}`];
  if (hand) { [xl, xr, yl] = hand; how = 'hand'; wp = xr - xl; cx = (xl + xr) / 2; }
  else { xl = walk(-1); xr = walk(1); wp = xr - xl; if (yb >= 0 && yb < H - 4 && (wp < 640 || wp > 1000)) { TOL = 16; MISS = 24; xl = walk(-1); xr = walk(1); wp = xr - xl; } if (yb < 0 || yb >= H - 4 || wp < 600 || wp > 1040) return { r, bad: true }; const yf = yb - 0.05 * wp; yl = yf - wp / 4; cx = (xl + xr) / 2; }
  const lum = (x, y) => { x = Math.max(0, Math.min(W - 1, Math.round(x))); y = Math.max(0, Math.min(H - 1, Math.round(y))); const i = (y * W + x) * 4; return [data[i], data[i + 1], data[i + 2]]; };
  const avg = (x, y, dy) => { let a = [0, 0, 0]; for (let k = 3; k <= 9; k++) { const p = lum(x, y + dy * k); a[0] += p[0]; a[1] += p[1]; a[2] += p[2]; } return a.map((v) => v / 7); };
  const nominal = yl - wp / 4;
  let best = nominal, bestScore = -1;
  for (let yk = nominal - 25; yk <= nominal + 150; yk += 2) {
    let score = 0, n = 0;
    for (const [sx, sy] of [[xl, yl], [xr, yl]]) for (let t = 0.12; t <= 0.9; t += 0.02) {
      const x = cx + (sx - cx) * t, y = yk + (sy - yk) * t;
      const a = avg(x, y, -1), b = avg(x, y, 1);
      score += Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]); n++;
    }
    score /= n;
    if (score > bestScore) { bestScore = score; best = yk; }
  }
  return { r, how, xl, xr, yl, cx, wp, nominal, back: best, score: bestScore, W, H };
}
if (process.argv[1] === import.meta.filename) {
  const tiles = [], res = [];
  for (const r of rooms) {
    const d = await detect(style, r);
    if (!d || d.bad) { console.log(r, d ? 'bad' : 'missing'); continue; }
    res.push(d);
    const q = 512 / d.W, Hs = Math.round(d.H * q);
    const svg = `<svg width="512" height="${Hs}" viewBox="0 0 ${d.W} ${d.H}" xmlns="http://www.w3.org/2000/svg"><polygon points="${d.xl},${d.yl} ${d.cx},${d.back} ${d.xr},${d.yl}" fill="none" stroke="#0f0" stroke-width="4"/><polygon points="${d.xl},${d.yl} ${d.cx},${d.nominal} ${d.xr},${d.yl}" fill="none" stroke="#f60" stroke-width="2"/><text x="20" y="60" font-size="60" fill="#fff">${r} ${Math.round(d.back - d.nominal)}</text></svg>`;
    tiles.push(await sharp(await sharp(fs.readFileSync(path.join(ROOT, 'public', 'house', style, `${r}.webp`))).flatten({ background: '#303030' }).resize(512, Hs).png().toBuffer()).composite([{ input: Buffer.from(svg) }]).png().toBuffer());
    console.log(r, d.how, 'nominal', Math.round(d.nominal), 'found', d.back, 'off', Math.round(d.back - d.nominal));
  }
  if (!process.env.JSON && tiles.length) {
    const cols = 3, rowsN = Math.ceil(tiles.length / cols), h = 410;
    await sharp({ create: { width: 512 * cols, height: h * rowsN, channels: 3, background: '#000' } }).composite(tiles.map((input, i) => ({ input, left: (i % cols) * 512, top: Math.floor(i / cols) * h }))).png().toFile(out);
  }
}
