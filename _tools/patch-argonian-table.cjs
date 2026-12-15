// Takes the low table (with the bowl and shells) off the rug in the Argonian spiral bottoms and paints the rug over its place, cloned from the clean weave beside it.
//   node _tools/patch-argonian-table.cjs [dir=public/house/argonian] [outdir=%TEMP%]     (both stair-w-back.webp and stair-w-front.webp; the old ones are kept in _data/house/old-stairs/prev)
const sharp = require('sharp'), fs = require('fs'), path = require('path');
const dir = process.argv[2] || 'public/house/argonian', outDir = process.argv[3] || process.env.TEMP;
// outlines read off a 3x enlargement whose corner is at (500, 540) of the picture
const O = [500, 540], K = 3;
const toPic = (poly) => poly.map(([x, y]) => [x / K + O[0], y / K + O[1]]);
const bench = toPic([[335, 285], [420, 262], [545, 185], [620, 118], [668, 118], [778, 182], [775, 236], [708, 290], [722, 306], [665, 336], [566, 366], [506, 408], [474, 450], [418, 428], [382, 402], [340, 330]]);
const rug = toPic([[90, 300], [480, 85], [560, 100], [640, 150], [805, 255], [790, 285], [640, 380], [500, 495], [310, 465], [90, 322]]);
const inPoly = (poly, x, y) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) if ((poly[i][1] > y) !== (poly[j][1] > y) && x < ((poly[j][0] - poly[i][0]) * (y - poly[i][1])) / (poly[j][1] - poly[i][1]) + poly[i][0]) c = !c; return c; };
const near = (poly, x, y, r) => { for (const [dx, dy] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r], [r, r], [-r, -r], [r, -r], [-r, r]]) if (inPoly(poly, x + dx, y + dy)) return true; return false; };
const shifts = [[-80, -13], [-67, -20], [-47, -10], [-33, 20], [-100, -27], [-60, 13], [-20, 27], [-113, 0], [-30, -40], [-90, 30]];
(async () => {
  for (const name of ['stair-w-back', 'stair-w-front']) {
    const file = path.join(dir, name + '.webp');
    const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const W = info.width, H = info.height, out = Buffer.from(data);
    let n = 0, miss = 0;
    for (let y = 520; y < 740; y++) for (let x = 480; x < 820; x++) {
      if (!near(bench, x, y, 4)) continue;
      let pick = null;
      for (const [dx, dy] of shifts) { const sx = x + dx, sy = y + dy; if (inPoly(rug, sx, sy) && !near(bench, sx, sy, 6)) { pick = [sx, sy]; break; } }
      if (!pick) { miss++; continue; }
      const i = (y * W + x) * 4, j = (pick[1] * W + pick[0]) * 4;
      out[i] = data[j]; out[i + 1] = data[j + 1]; out[i + 2] = data[j + 2]; n++;
    }
    await sharp(out, { raw: { width: W, height: H, channels: 4 } }).webp({ quality: 92, alphaQuality: 95 }).toFile(path.join(outDir, name + '-patched.webp'));
    console.log(name, 'painted', n, 'left', miss);
  }
})();
