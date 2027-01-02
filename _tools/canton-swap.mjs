// A few great cantons among the ordinary buildings (the owner's Velothi downtown): lifts them out of the all-canton painting of a square into its ordinary painting, each in its own shade of stone.
//   node _tools/canton-swap.mjs <ordinary final.png> <canton final.png> <canton guide.png.cantons.json> <out.png>
import fs from 'node:fs';
import sharp from 'sharp';
const [baseF, trialF, listF, out] = process.argv.slice(2);
const SHADES = [[0.98, 0.95, 0.9], [1, 0.86, 0.78], [0.9, 0.93, 0.88], [0.95, 0.93, 0.9], [1, 0.9, 0.86], [0.94, 0.94, 0.96], [1, 0.93, 0.8]];
const { width: W, height: H } = await sharp(baseF, { limitInputPixels: false }).metadata();
const pic = await sharp(baseF, { limitInputPixels: false }).ensureAlpha().raw().toBuffer();
const other = await sharp(trialF, { limitInputPixels: false }).resize(W, H, { fit: 'fill' }).ensureAlpha().raw().toBuffer();
const polys = (list, fill) => list.map((f) => `<polygon points="${f.map(([x, y]) => `${(x * W).toFixed(1)},${(y * H).toFixed(1)}`).join(' ')}" fill="${fill}" stroke="${fill}" stroke-width="10" stroke-linejoin="round"/>`).join('');
const list = JSON.parse(fs.readFileSync(listF, 'utf8'));
for (const [n, c] of list.entries()) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="100%" height="100%" fill="black"/>${polys(c.own, 'white')}${polys(c.front, 'black')}</svg>`;
  const mask = await sharp(Buffer.from(svg), { limitInputPixels: false }).blur(3).extractChannel(0).raw().toBuffer(), tint = SHADES[n % SHADES.length];
  for (let i = 0; i < W * H; i++) {
    const a = (mask[i] / 255) * (other[i * 4 + 3] / 255); if (!a) continue;
    const r = other[i * 4], g = other[i * 4 + 1], t = g <= r + 2 && r - g < 55 ? tint : [1, 1, 1];   // (green domes and red banners keep their colour)
    for (let k = 0; k < 3; k++) pic[i * 4 + k] = Math.round(pic[i * 4 + k] * (1 - a) + Math.min(255, other[i * 4 + k] * t[k] * 0.93) * a);
  }
}
await sharp(pic, { raw: { width: W, height: H, channels: 4 }, limitInputPixels: false }).png().toFile(out);
console.log('cantons swapped in:', list.length);
