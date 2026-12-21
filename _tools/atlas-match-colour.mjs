// An edited painting (atlas-add-stalls.mjs) comes back a little dimmer or greyer than the original. This puts the original's colour field back: the edit keeps all of its own detail, but its broad colour (the average
// colour of every patch about 80 px across, on land only) is set to the old picture's, so greens stay green and the light stays as it was.
//   node _tools/atlas-match-colour.mjs <old finished.png> <edited.png> <out.png>      (SIGMA = the size of a patch in pixels, 40 by default)
import sharp from 'sharp';
const [oldF, newF, outF] = process.argv.slice(2);
const o = await sharp(oldF, { limitInputPixels: false }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const W = o.info.width, H = o.info.height;
const e = await sharp(newF, { limitInputPixels: false }).resize(W, H, { fit: 'fill' }).removeAlpha().raw().toBuffer();
const SIGMA = Number(process.env.SIGMA || 40);
// land only: weights from the old picture's alpha (an inland picture is all land)
const wgt = Buffer.alloc(W * H); for (let p = 0; p < W * H; p++) wgt[p] = o.data[p * 4 + 3] > 250 ? 255 : 0;
const blur1 = async (buf, ch) => { const im = sharp(buf, { raw: { width: W, height: H, channels: ch } }).blur(SIGMA); return (ch === 1 ? im.toColourspace('b-w') : im).raw().toBuffer(); };   // (a one-channel picture is kept one channel: it came back as three, and every pixel was then read from the wrong place, which showed as coloured bands and ghosts)
const wb = await blur1(wgt, 1);
const planes = (src, stride) => { const b = Buffer.alloc(W * H * 3); for (let p = 0; p < W * H; p++) { const w = wgt[p] / 255; for (let c = 0; c < 3; c++) b[p * 3 + c] = Math.round(src[p * stride + c] * w); } return b; };
const ob = await blur1(planes(o.data, 4), 3), eb = await blur1(planes(e, 3), 3);
const out = Buffer.alloc(W * H * 4);
for (let p = 0; p < W * H; p++) {
  const w = wb[p] / 255;
  for (let c = 0; c < 3; c++) {
    let v = e[p * 3 + c];
    if (w > 0.03) { const lo = ob[p * 3 + c] / w, le = eb[p * 3 + c] / w; v = e[p * 3 + c] + (lo - le); }
    out[p * 4 + c] = Math.max(0, Math.min(255, v));
  }
  out[p * 4 + 3] = 255;
}
await sharp(out, { raw: { width: W, height: H, channels: 4 } }).png().toFile(outF);
console.log('wrote', outF);
