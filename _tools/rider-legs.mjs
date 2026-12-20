// Makes every leg of the rider's horse and of the walking knight move: each leg is stretched and shortened in turn (a diagonal gait: opposite legs together), on top of the painted frames.
//   node _tools/rider-legs.mjs        reads public/rider/<name>-<0..3>.webp, writes public/rider/<name>-m-<0..3>.webp   (names: horse, rider, rider-nc, walker, walker-nc)
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const DIR = path.resolve(import.meta.dirname, '..', 'public', 'rider');
// legs as boxes [x0, y0, x1, y1] in the picture's own pixels, with the end that is fixed to the body ('top' or 'bottom'), and which half of the gait they take (0 or 1)
const HORSE = [
  { box: [3, 26, 24, 72], fix: 'bottom', phase: 0 },    // left fore
  { box: [54, 34, 76, 72], fix: 'bottom', phase: 1 },   // right fore
  { box: [14, 168, 30, 199], fix: 'top', phase: 1 },    // left hind
  { box: [50, 172, 64, 199], fix: 'top', phase: 0 },    // right hind
];
const WALKER = [
  { box: [44, 100, 68, 170], fix: 'top', phase: 0 },    // left leg
  { box: [66, 100, 92, 170], fix: 'top', phase: 1 },    // right leg
];
const SETS = { horse: HORSE, rider: HORSE, 'rider-nc': HORSE, walker: WALKER, 'walker-nc': WALKER };
const SCALE = [[1.2, 1.0, 0.82, 1.0], [0.82, 1.0, 1.2, 1.0]];   // by phase, by frame
for (const [name, legs] of Object.entries(SETS)) {
  for (let i = 0; i < 4; i++) {
    const src = path.join(DIR, `${name}-${i}.webp`);
    const meta = await sharp(src).metadata();
    const { data } = await sharp(src).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const base = Buffer.from(data), comps = [];
    for (const L of legs) {
      const [x0, y0, x1, y1] = L.box, w = x1 - x0, h = y1 - y0, f = SCALE[L.phase][i];
      const crop = await sharp(src).ensureAlpha().extract({ left: x0, top: y0, width: w, height: h }).raw().toBuffer();
      // clear the leg where it was
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) base[(y * meta.width + x) * 4 + 3] = 0;
      const nh = Math.max(4, Math.round(h * f));
      const scaled = await sharp(crop, { raw: { width: w, height: h, channels: 4 } }).resize(w, nh, { fit: 'fill' }).png().toBuffer();
      comps.push({ input: scaled, left: x0, top: L.fix === 'top' ? y0 : y1 - nh });
    }
    const baseImg = await sharp(base, { raw: { width: meta.width, height: meta.height, channels: 4 } }).png().toBuffer();
    // the stretched legs go on, clipped to the picture
    const out = await sharp(baseImg).composite(comps.map((c) => ({ ...c, top: Math.max(0, c.top) }))).webp({ quality: 92, alphaQuality: 100 }).toBuffer();
    fs.writeFileSync(path.join(DIR, `${name}-m-${i}.webp`), out);
  }
  console.log('made', name);
}
