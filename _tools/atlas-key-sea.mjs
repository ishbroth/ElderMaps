// Cuts the sea out of an EDITED painting (atlas-add-stalls.mjs leaves the sea as the flat colour the painting was laid on): the flat sea that is joined to the old picture's see-through sea, through pixels of that
// colour, becomes see-through, and so do the last pale-blue pixels at its edge. The picture's own shore, piers and ships are as the edit drew them (no clipped masts, no blue fringe).
//   node _tools/atlas-key-sea.mjs <old finished.png> <edited.png> <out.png>
import sharp from 'sharp';
const [oldF, newF, outF] = process.argv.slice(2);
const o = await sharp(oldF, { limitInputPixels: false }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const W = o.info.width, H = o.info.height;
const e = await sharp(newF, { limitInputPixels: false }).resize(W, H, { fit: 'fill' }).removeAlpha().raw().toBuffer();
const BG = [134, 191, 203], TOL = Number(process.env.TOL || 30), TOL2 = Number(process.env.TOL2 || 52);
const dist = (p) => Math.max(Math.abs(e[p * 3] - BG[0]), Math.abs(e[p * 3 + 1] - BG[1]), Math.abs(e[p * 3 + 2] - BG[2]));
const sea = new Uint8Array(W * H), stack = new Int32Array(W * H); let sp = 0;
for (let p = 0; p < W * H; p++) if (o.data[p * 4 + 3] < 250 && dist(p) < TOL) { sea[p] = 1; stack[sp++] = p; }
while (sp) {
  const p = stack[--sp], x = p % W, y = (p - x) / W;
  for (const q of [x > 0 ? p - 1 : -1, x < W - 1 ? p + 1 : -1, y > 0 ? p - W : -1, y < H - 1 ? p + W : -1]) if (q >= 0 && !sea[q] && dist(q) < TOL) { sea[q] = 1; stack[sp++] = q; }
}
// the last pale-blue pixels at the edge of the sea (two rounds): bluish but not flat-sea
for (let round = 0; round < 3; round++) {
  const add = [];
  for (let p = 0; p < W * H; p++) { if (sea[p] || dist(p) >= TOL2) continue; const x = p % W, y = (p - x) / W; if ((x > 0 && sea[p - 1]) || (x < W - 1 && sea[p + 1]) || (y > 0 && sea[p - W]) || (y < H - 1 && sea[p + W])) add.push(p); }
  for (const p of add) sea[p] = 1;
}
const out = Buffer.alloc(W * H * 4); let cut = 0;
for (let p = 0; p < W * H; p++) { out[p * 4] = e[p * 3]; out[p * 4 + 1] = e[p * 3 + 1]; out[p * 4 + 2] = e[p * 3 + 2]; out[p * 4 + 3] = sea[p] ? 0 : 255; if (sea[p]) cut++; }
console.log('sea cut out:', (100 * cut / (W * H)).toFixed(1) + '%');
await sharp(out, { raw: { width: W, height: H, channels: 4 } }).png().toFile(outF);
console.log('wrote', outF);
