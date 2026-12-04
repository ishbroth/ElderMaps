// Cuts the knight (helm, pauldrons, arms, cloak) out of the painted rider, without the horse, for the traveller on foot: public/rider/walker.webp
//   node _tools/make-walker.mjs      (reads _data/rider/rider-1.png; the same painting as the horse and rider, so the two match exactly)
import sharp from 'sharp';
const { data, info } = await sharp('_data/rider/rider-1.png').ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const W = info.width, H = info.height;
const X0 = 366, X1 = 748, Y0 = 352, Y1 = 700;      // the knight's box in the picture
const w = X1 - X0, h = Y1 - Y0;
const out = Buffer.alloc(w * h * 4);
const hsv = (r, g, b) => {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let hue = 0;
  if (d > 0) { if (mx === r) hue = ((g - b) / d) % 6; else if (mx === g) hue = (b - r) / d + 2; else hue = (r - g) / d + 4; hue *= 60; if (hue < 0) hue += 360; }
  return [hue, mx === 0 ? 0 : d / mx, mx / 255];
};
for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
  const si = ((y + Y0) * W + (x + X0)) * 4, di = (y * w + x) * 4;
  const r = data[si], g = data[si + 1], b = data[si + 2];
  const mag = Math.min(r, b) - g;
  let a = mag > 120 ? 0 : mag > 50 ? Math.round(255 * (1 - (mag - 50) / 70)) : 255;
  const [hue, sat, val] = hsv(r, g, b);
  const chestnut = hue > 14 && hue < 42 && sat > 0.42 && val > 0.28;           // the horse's coat and mane
  const cloak = (hue < 16 || hue > 335) && sat > 0.35;
  const gx = x + X0, gy = y + Y0;
  if (chestnut) a = 0;
  // below the saddle only the cloak belongs to him (the horse's armour and rump are there)
  if (gy > 600 && !cloak) a = 0;
  // above the shoulders only the helm (the horse's neck plates are above it)
  if (gy < 372 && (gx < 462 || gx > 560)) a = 0;
  if (gy < 362) a = 0;
  out[di] = r; out[di + 1] = g; out[di + 2] = b; out[di + 3] = a;
}
// a clean edge: alpha cut back one pixel and softened, and loose specks dropped
let alpha = await sharp(out, { raw: { width: w, height: h, channels: 4 } }).extractChannel(3).blur(1.2).threshold(140).blur(0.8).raw().toBuffer();
for (let i = 0; i < w * h; i++) out[i * 4 + 3] = Math.min(out[i * 4 + 3], alpha[i]);
await sharp(out, { raw: { width: w, height: h, channels: 4 } }).resize({ width: 192 }).webp({ quality: 90, alphaQuality: 95 }).toFile('public/rider/walker.webp');
console.log('walker', w, h);
