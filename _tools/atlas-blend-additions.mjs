// Takes only the ADDITIONS of an edited painting (the little stalls, umbrellas, carts and wells that atlas-add-stalls.mjs asked for) and lays them on the OLD finished painting, so everything else stays exactly as it was,
// pixel for pixel: the shoreline, the piers, the ships, the cut-out sea, the buildings, the paving and the colours.
//   node _tools/atlas-blend-additions.mjs <old finished.png> <edited.png> <out.png> [mask preview.png]
// The additions are found where the edit differs from the old picture over a small area (thin lines of difference along building edges, from a hair's breadth of shift, are not additions); the area is grown a little and
// feathered, and only land that the old picture has (not its see-through sea) can take them.
import sharp from 'sharp';
const [oldF, newF, outF, previewF] = process.argv.slice(2);
if (!oldF || !newF || !outF) { console.log('usage: <old.png> <edited.png> <out.png> [mask preview.png]'); process.exit(1); }
const o = await sharp(oldF, { limitInputPixels: false }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const W = o.info.width, H = o.info.height;
const e = await sharp(newF, { limitInputPixels: false }).resize(W, H, { fit: 'fill' }).ensureAlpha().raw().toBuffer();
const O = o.data;
// the difference of colour at each pixel, then its local average over a small box (a thin line of difference averages away; a stall does not)
const diff = Buffer.alloc(W * H);
for (let p = 0; p < W * H; p++) {
  const d = Math.max(Math.abs(O[p * 4] - e[p * 4]), Math.abs(O[p * 4 + 1] - e[p * 4 + 1]), Math.abs(O[p * 4 + 2] - e[p * 4 + 2]));
  diff[p] = O[p * 4 + 3] < 250 ? 0 : Math.min(255, d * 3);
}
const T = Number(process.env.T || 90), BLUR = Number(process.env.BLUR || 5);
let mask = await sharp(diff, { raw: { width: W, height: H, channels: 1 } }).blur(BLUR).threshold(T).toColourspace('b-w').raw().toBuffer();
// grown, then feathered
const grown = await sharp(mask, { raw: { width: W, height: H, channels: 1 } }).blur(Number(process.env.GROW || 7)).threshold(40).toColourspace('b-w').raw().toBuffer();
const soft = await sharp(grown, { raw: { width: W, height: H, channels: 1 } }).blur(3).toColourspace('b-w').raw().toBuffer();
if (previewF) await sharp(soft, { raw: { width: W, height: H, channels: 1 } }).resize(1200).png().toFile(previewF);
let n = 0;
const out = Buffer.from(O);
for (let p = 0; p < W * H; p++) {
  const a = soft[p] / 255; if (a < 0.02 || O[p * 4 + 3] < 250) continue;
  out[p * 4] = O[p * 4] + (e[p * 4] - O[p * 4]) * a; out[p * 4 + 1] = O[p * 4 + 1] + (e[p * 4 + 1] - O[p * 4 + 1]) * a; out[p * 4 + 2] = O[p * 4 + 2] + (e[p * 4 + 2] - O[p * 4 + 2]) * a; n++;
}
console.log('pixels changed', n, (100 * n / (W * H)).toFixed(2) + '%');
await sharp(out, { raw: { width: W, height: H, channels: 4 } }).png().toFile(outF);
console.log('wrote', outF);
