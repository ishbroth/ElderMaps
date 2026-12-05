// Draws the measured floor diamond (as House.tsx floorOf measures it) over room pictures, to see where the painted floor really is.   node _tools/floor-overlay.mjs <style> <out.png> [room ...]
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const ROOT = path.resolve(import.meta.dirname, '..');
const [style, out, ...rooms0] = process.argv.slice(2);
const rooms = rooms0.length ? rooms0 : ['living', 'bedroom', 'kitchen', 'dining', 'bathroom', 'study'];
const tiles = [];
for (const r of rooms) {
  const file = path.join(ROOT, 'public', 'house', style, `${r}.webp`);
  const { data, info } = await sharp(fs.readFileSync(file)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height;
  const low = new Int16Array(W).fill(-1);
  for (let x = 0; x < W; x++) for (let y = H - 1; y >= 0; y--) if (data[(y * W + x) * 4 + 3] > 128) { low[x] = y; break; }
  let xm = Math.round(W / 2), yb = -1;
  for (let x = xm - 72; x <= xm + 72; x++) if (low[x] > yb) { yb = low[x]; xm = x; }
  const walk = (dir) => { let x = xm, miss = 0; for (;;) { const nx = x + dir; if (nx < 0 || nx >= W) break; const ok = low[nx] >= 0 && Math.abs(low[nx] - (yb - Math.abs(nx - xm) / 2)) < 7; if (ok) { x = nx; miss = 0; } else { miss++; if (miss > 6) break; x = nx; } } return x - dir * miss; };
  const xl = walk(-1), xr = walk(1), wp = xr - xl, cx = (xl + xr) / 2, yf = yb - 0.05 * wp, yl = yf - wp / 4, yk = yl - wp / 4;
  const q = 512 / W, Hs = Math.round(H * q);
  const svg = `<svg width="512" height="${Hs}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg"><polygon points="${xl},${yl} ${cx},${yk} ${xr},${yl} ${cx},${yf}" fill="none" stroke="#0f0" stroke-width="3"/><line x1="${cx}" y1="${yk}" x2="${cx}" y2="${yk - 280 * 0.55}" stroke="#f0f" stroke-width="2"/></svg>`;
  tiles.push(await sharp(await sharp(fs.readFileSync(file)).flatten({ background: '#303030' }).resize(512, Hs).png().toBuffer()).composite([{ input: Buffer.from(svg) }]).png().toBuffer());
  console.log(r, { xl, xr, wp, yb, back: [cx, yk] });
}
const cols = 3, rows = Math.ceil(tiles.length / cols), h = 410;
await sharp({ create: { width: 512 * cols, height: h * rows, channels: 3, background: '#000' } }).composite(tiles.map((input, i) => ({ input, left: (i % cols) * 512, top: Math.floor(i / cols) * h }))).png().toFile(out);
