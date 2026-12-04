// Keys the magenta out of _data/walker/walker-<i>.png, lines the four steps up by the helmet, and writes public/rider/walker-<i>.webp (all one size: 560 x 600 picture pixels, 160 px wide).
import sharp from 'sharp';
const frames = [];
for (let i = 0; i < 4; i++) {
  const { data, info } = await sharp(`_data/walker/walker-${i}.png`).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let p = 0; p < data.length; p += 4) {
    const r = data[p], g = data[p + 1], b = data[p + 2];
    const mag = Math.min(r, b) - g;
    const a = mag > 120 ? 0 : mag > 50 ? Math.round(255 * (1 - (mag - 50) / 70)) : 255;
    if (a < 255) { const k = Math.max(0, mag) * 0.6; data[p] = Math.max(0, r - k); data[p + 2] = Math.max(0, b - k); }
    data[p + 3] = a;
  }
  const w = info.width, h = info.height;
  let top = h;
  for (let y = 0; y < h && top === h; y++) for (let x = 0; x < w; x++) if (data[(y * w + x) * 4 + 3] > 200) { top = y; break; }
  let sx = 0, n = 0;
  for (let y = top; y < top + 40; y++) for (let x = 0; x < w; x++) if (data[(y * w + x) * 4 + 3] > 200) { sx += x; n++; }
  frames.push({ data, w, h, hx: Math.round(sx / Math.max(1, n)), hy: top });
}
const BW = 560, BH = 600, LEFT = 220, UP = 20;
for (let i = 0; i < 4; i++) {
  const f = frames[i];
  const img = sharp(f.data, { raw: { width: f.w, height: f.h, channels: 4 } });
  const left = f.hx - LEFT, top = f.hy - UP;
  // (the box can run past the picture's edge: it is padded with nothing)
  const padL = Math.max(0, -left), padT = Math.max(0, -top), padR = Math.max(0, left + BW - f.w), padB = Math.max(0, top + BH - f.h);
  const padded = await img.extend({ left: padL, top: padT, right: padR, bottom: padB, background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
  await sharp(padded).extract({ left: left + padL, top: top + padT, width: BW, height: BH }).resize({ width: 160 }).webp({ quality: 90, alphaQuality: 95 }).toFile(`public/rider/walker-${i}.webp`);
  console.log(i, 'helmet', f.hx, f.hy);
}
