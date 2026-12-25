// How much of a shore-cut guide is still land, and whether the cut has drowned the town: the share of the cell's buildings that now stand in the "sea" (a coastline that leaked over land).
//   node _tools/sea-check.mjs <guide-shore.png> <dir> <south> <west> <north> <east>     prints one line of JSON: { land, drowned }
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const [src, dir, S, W, N, E] = process.argv.slice(2), south = Number(S), west = Number(W), north = Number(N), east = Number(E);
const { data, info } = await sharp(src).ensureAlpha().extractChannel(3).resize(500, 500, { fit: 'fill' }).raw().toBuffer({ resolveWithObject: true });
let land = 0; for (const v of data) if (v > 100) land++;
const pack = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, '..', '_data', 'world-packs', dir + '.json'), 'utf8'));
let all = 0, wet = 0;
for (const b of pack.bldg) {
  const lng = (pack.o[1] + b[2]) / 1e5, lat = (pack.o[0] + b[3]) / 1e5; if (lat <= south || lat >= north || lng <= west || lng >= east) continue;
  const x = Math.min(info.width - 1, Math.floor(((lng - west) / (east - west)) * info.width)), y = Math.min(info.height - 1, Math.floor(((north - lat) / (north - south)) * info.height));
  all++; if (data[y * info.width + x] <= 100) wet++;
}
console.log(JSON.stringify({ land: +(land / data.length).toFixed(3), drowned: all >= 20 ? +(wet / all).toFixed(3) : 0 }));
