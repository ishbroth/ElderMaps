// Keys the magenta out of _data/rider/rider-<i>.png, crops all four to one box and writes public/rider/rider-<i>.webp (160 px wide).
import sharp from 'sharp';
const frames = [];
for (let i = 0; i < 4; i++) {
  const { data, info } = await sharp(`_data/rider/rider-${i}.png`).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let p = 0; p < data.length; p += 4) {
    const r = data[p], g = data[p + 1], b = data[p + 2];
    const mag = Math.min(r, b) - g;                       // how magenta: red and blue high, green low
    const a = mag > 120 ? 0 : mag > 50 ? Math.round(255 * (1 - (mag - 50) / 70)) : 255;
    if (a < 255) { const k = Math.max(0, mag) * 0.6; data[p] = Math.max(0, r - k); data[p + 2] = Math.max(0, b - k); }
    data[p + 3] = a;
  }
  frames.push({ data, w: info.width, h: info.height });
}
let x0 = 1e9, y0 = 1e9, x1 = 0, y1 = 0;
for (const f of frames) for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) if (f.data[(y * f.w + x) * 4 + 3] > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
const pad = 6, box = { left: Math.max(0, x0 - pad), top: Math.max(0, y0 - pad), width: Math.min(frames[0].w, x1 - x0 + 2 * pad), height: Math.min(frames[0].h, y1 - y0 + 2 * pad) };
for (let i = 0; i < 4; i++) {
  const f = frames[i];
  await sharp(f.data, { raw: { width: f.w, height: f.h, channels: 4 } }).extract(box).resize({ height: 200 }).webp({ quality: 88, alphaQuality: 95 }).toFile(`public/rider/rider-${i}.webp`);
}
console.log('box', box);
