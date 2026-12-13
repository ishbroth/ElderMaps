// Paints a doorway out of a stairwell picture's wall by copying the wall beside it along the wall's own slope:  node _tools/patch-door.cjs <in.webp> <out.webp> <x0,y0,x1,y1 search box> <dx,dy shift> [grow=7]
// The pixels in the box that are the door's colour (blue/purple tones standing out from the warm wall) are replaced, a little grown, by the pixels shifted by (dx, dy).
const sharp = require('sharp');
(async () => {
  const [inp, out, box, shift, grow = '7'] = process.argv.slice(2);
  const [x0, y0, x1, y1] = box.split(',').map(Number), [dx, dy] = shift.split(',').map(Number), G = Number(grow);
  const { data, info } = await sharp(inp).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height, mask = new Uint8Array(W * H);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const i = (y * W + x) * 4, r = data[i], g = data[i + 1], b = data[i + 2]; if (data[i + 3] > 128 && b > g + 8 && b > r - 25 && r > g) mask[y * W + x] = 1; if (data[i + 3] > 128 && b > r + 10) mask[y * W + x] = 1; }
  const grown = new Uint8Array(W * H);
  for (let y = y0 - G; y <= y1 + G; y++) for (let x = x0 - G; x <= x1 + G; x++) { let on = 0; for (let j = -G; j <= G && !on; j++) for (let k = -G; k <= G; k++) if (mask[(y + j) * W + x + k]) { on = 1; break; } grown[y * W + x] = on; }
  let n = 0; const res = Buffer.from(data);
  for (let y = y0 - G; y <= y1 + G; y++) for (let x = x0 - G; x <= x1 + G; x++) if (grown[y * W + x]) { const s = ((y + dy) * W + (x + dx)) * 4, d = (y * W + x) * 4; if (data[s + 3] > 128) { res[d] = data[s]; res[d + 1] = data[s + 1]; res[d + 2] = data[s + 2]; n++; } }
  await sharp(res, { raw: info }).webp({ quality: 92, alphaQuality: 95 }).toFile(out); console.log('patched', n, 'pixels');
})();
