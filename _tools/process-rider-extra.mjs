// Keys the magenta out of _data/rider/extra/*.png and writes public/rider/horse-<i>, rider-nc-<i> (cut with the SAME box as rider-<i>, so they lie over each other) and walker-nc-<i> (lined up and sized like walker-<i>).
import sharp from 'sharp';
const key = async (f) => {
  const { data, info } = await sharp(f).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let p = 0; p < data.length; p += 4) { const r = data[p], g = data[p + 1], b = data[p + 2], mag = Math.min(r, b) - g; const a = mag > 120 ? 0 : mag > 50 ? Math.round(255 * (1 - (mag - 50) / 70)) : 255; if (a < 255) { const k = Math.max(0, mag) * 0.6; data[p] = Math.max(0, r - k); data[p + 2] = Math.max(0, b - k); } data[p + 3] = a; }
  return { data, w: info.width, h: info.height };
};
const bbox = (f, min = 40) => { let x0 = 1e9, y0 = 1e9, x1 = 0, y1 = 0; for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) if (f.data[(y * f.w + x) * 4 + 3] > min) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } return { x0, y0, x1, y1 }; };
// 1. horse and rider without cape: the box of the original four rider pictures
const orig = []; for (let i = 0; i < 4; i++) orig.push(await key(`_data/rider/rider-${i}.png`));
let X0 = 1e9, Y0 = 1e9, X1 = 0, Y1 = 0; for (const f of orig) { const b = bbox(f); X0 = Math.min(X0, b.x0); Y0 = Math.min(Y0, b.y0); X1 = Math.max(X1, b.x1); Y1 = Math.max(Y1, b.y1); }
const pad = 6, box = { left: Math.max(0, X0 - pad), top: Math.max(0, Y0 - pad), width: Math.min(1024, X1 - X0 + 2 * pad), height: Math.min(1024, Y1 - Y0 + 2 * pad) };
for (const n of ['horse', 'rider-nc']) for (let i = 0; i < 4; i++) {
  const f = await key(`_data/rider/extra/${n}-${i}.png`);
  await sharp(f.data, { raw: { width: f.w, height: f.h, channels: 4 } }).extract(box).resize({ height: 200 }).webp({ quality: 88, alphaQuality: 95 }).toFile(`public/rider/${n}-${i}.webp`);
}
// 2. the walker without cape: sized by the width of the shoulders, lined up by the helmet like process-walker
const BW = 560, BH = 600, LEFT = 220, UP = 20;
const ws = []; for (let i = 0; i < 4; i++) {
  const f = await key(`_data/rider/extra/walker-nc-${i}.png`), b = bbox(f, 200);
  const sw = (y0) => { let lo = 1e9, hi = 0; for (let y = y0; y < y0 + 30; y++) for (let x = 0; x < f.w; x++) if (f.data[(y * f.w + x) * 4 + 3] > 200) { lo = Math.min(lo, x); hi = Math.max(hi, x); } return hi - lo; };
  ws.push({ f, b, shoulder: sw(b.y0 + Math.round((b.y1 - b.y0) * 0.12)) });
}
const refF = await key('_data/walker/walker-1.png'), rb = bbox(refF, 200);
let rlo = 1e9, rhi = 0; for (let y = rb.y0 + Math.round((rb.y1 - rb.y0) * 0.12); y < rb.y0 + Math.round((rb.y1 - rb.y0) * 0.12) + 30; y++) for (let x = 0; x < refF.w; x++) if (refF.data[(y * refF.w + x) * 4 + 3] > 200) { rlo = Math.min(rlo, x); rhi = Math.max(rhi, x); }
const ref = rhi - rlo; // (the same shoulder width as the painted walker, so the cape-less one is the same size)
for (let i = 0; i < 4; i++) {
  const { f, b, shoulder } = ws[i], sc = Math.min(1.6, ref / shoulder);
  let sx = 0, n = 0; for (let y = b.y0; y < b.y0 + 40; y++) for (let x = 0; x < f.w; x++) if (f.data[(y * f.w + x) * 4 + 3] > 200) { sx += x; n++; }
  const hx = sx / Math.max(1, n), hy = b.y0;
  const big = await sharp(f.data, { raw: { width: f.w, height: f.h, channels: 4 } }).resize(Math.round(f.w * sc), Math.round(f.h * sc)).png().toBuffer();
  const W = Math.round(f.w * sc), H = Math.round(f.h * sc), left = Math.round(hx * sc) - LEFT, top = Math.round(hy * sc) - UP;
  const padL = Math.max(0, -left), padT = Math.max(0, -top), padR = Math.max(0, left + BW - W), padB = Math.max(0, top + BH - H);
  const padded = await sharp(big).extend({ left: padL, top: padT, right: padR, bottom: padB, background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
  await sharp(padded).extract({ left: left + padL, top: top + padT, width: BW, height: BH }).resize({ width: 160 }).webp({ quality: 90, alphaQuality: 95 }).toFile(`public/rider/walker-nc-${i}.webp`);
  console.log(i, 'scale', sc.toFixed(2));
}
