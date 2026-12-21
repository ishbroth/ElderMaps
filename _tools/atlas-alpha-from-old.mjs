// Lays an EDITED painting (see atlas-add-stalls.mjs) on the OLD finished one so that the old picture stays exactly as it was wherever the sea, the shore, the piers and the ships are: near the see-through sea the
// old picture's own pixels are kept (all of the cut, the piers and ship water stay bit for bit), farther inland the edited picture shows, with a soft change between the two.
//   node _tools/atlas-alpha-from-old.mjs <old finished.png> <edited.png> <out.png>      (REACH = how far the old picture holds round the sea, in pixels: 60 by default)
import sharp from 'sharp';
const [oldF, newF, outF] = process.argv.slice(2);
const o = await sharp(oldF, { limitInputPixels: false }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const W = o.info.width, H = o.info.height;
const e = await sharp(newF, { limitInputPixels: false }).resize(W, H, { fit: 'fill' }).removeAlpha().raw().toBuffer();
const clear = Buffer.alloc(W * H); for (let p = 0; p < W * H; p++) clear[p] = o.data[p * 4 + 3] < 250 ? 255 : 0;
const near = await sharp(clear, { raw: { width: W, height: H, channels: 1 } }).blur(Number(process.env.REACH || 60)).toColourspace('b-w').raw().toBuffer();
const LO = Number(process.env.LO || 3), HI = Number(process.env.HI || 22);
const out = Buffer.alloc(W * H * 4); let edited = 0;
for (let p = 0; p < W * H; p++) {
  // w: 0 beside the sea (the old picture), 1 well inland (the edited one)
  let w = 1 - Math.max(0, Math.min(1, (near[p] - LO) / (HI - LO))); w = w * w * (3 - 2 * w);
  for (let c = 0; c < 3; c++) out[p * 4 + c] = o.data[p * 4 + c] + (e[p * 3 + c] - o.data[p * 4 + c]) * w;
  out[p * 4 + 3] = o.data[p * 4 + 3]; if (w > 0.5) edited++;
}
console.log('edited share', (100 * edited / (W * H)).toFixed(1) + '%');
await sharp(out, { raw: { width: W, height: H, channels: 4 } }).png().toFile(outF);
console.log('wrote', outF);
