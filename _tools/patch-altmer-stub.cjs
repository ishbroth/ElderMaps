// Paints out the loose stair end and slab at the left of the Altmer spiral bottom (stair-w-back): what lies off the floor becomes clear, what lies on it is floor cloned from the clean floor below.
//   node _tools/patch-altmer-stub.cjs [in.webp out.webp]
const sharp = require('sharp');
const [inF = 'public/house/altmer/stair-w-back.webp', outF = process.env.TEMP + '/alt-patched.webp'] = process.argv.slice(2);
(async () => {
  const { data, info } = await sharp(inF).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height, O = 100, T = 250;   // (the polygon is read off a crop that started at 100, 250)
  const poly = [[205, 182], [300, 134], [392, 100], [392, 205], [335, 228], [282, 238], [258, 238], [252, 264], [176, 268], [128, 244], [136, 226]].map(([x, y]) => [x + O, y + T]);
  const inside = (x, y) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) if ((poly[i][1] > y) !== (poly[j][1] > y) && x < ((poly[j][0] - poly[i][0]) * (y - poly[i][1])) / (poly[j][1] - poly[i][1]) + poly[i][0]) c = !c; return c; };
  const out = Buffer.from(data);
  const onFloor = (x, y) => y > 570 - 0.577 * (x - 115);   // (below the floor's upper-left edge)
  const SHIFT = 96;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!(inside(x, y) || inside(x + 7, y) || inside(x - 7, y) || inside(x, y + 7) || inside(x, y - 7) || inside(x + 5, y - 5) || inside(x - 5, y - 5))) continue;
    const i = (y * W + x) * 4;
    if (!onFloor(x, y)) { out[i + 3] = 0; continue; }
    const sx = x - 30, sy = y + SHIFT, j = (Math.min(H - 1, sy) * W + Math.max(0, sx)) * 4;
    out[i] = data[j]; out[i + 1] = data[j + 1]; out[i + 2] = data[j + 2]; out[i + 3] = 255;
  }
  await sharp(out, { raw: { width: W, height: H, channels: 4 } }).webp({ quality: 92, alphaQuality: 95 }).toFile(outF);
  console.log('wrote', outF);
})();
