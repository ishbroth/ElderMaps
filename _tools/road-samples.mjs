// Close-up samples of the streets and ground a city's downtown was really painted with, to show the painter of its other districts.
//   node _tools/road-samples.mjs <downtown guide.png> <downtown painting.png> <out.png>
// The guide says where the roads are (its cream road colours); the painting is cut there.
import sharp from 'sharp';
const [guide, painting, out] = process.argv.slice(2), S = 2048, T = 72;
const g = await sharp(guide).flatten({ background: '#000000' }).resize(S, S, { fit: 'fill' }).removeAlpha().raw().toBuffer();
const rgba = await sharp(painting).ensureAlpha().resize(S, S, { fit: 'fill' }).raw().toBuffer();
const p = await sharp(rgba, { raw: { width: S, height: S, channels: 4 } }).removeAlpha().png().toBuffer();
const ROAD = [[0xe8, 0xde, 0xc3], [0xd6, 0xc6, 0x97], [0xf6, 0xec, 0xd1], [0xf9, 0xf0, 0xd6]];
const spots = [];
for (let y = 0; y + T <= S; y += 24) for (let x = 0; x + T <= S; x += 24) {
  let road = 0, bad = 0, all = 0;
  for (let j = y; j < y + T; j += 3) for (let i = x; i < x + T; i += 3) {
    const k = (j * S + i) * 3, m = (j * S + i) * 4, r = rgba[m], gr = rgba[m + 1], bl = rgba[m + 2]; all++;
    if (ROAD.some((c) => Math.abs(g[k] - c[0]) + Math.abs(g[k + 1] - c[1]) + Math.abs(g[k + 2] - c[2]) < 14)) road++;
    // (see-through, lawn, water, or the pale of a roof: not street)
    if (rgba[m + 3] < 250 || gr > r + 8 || bl > r + 12 || r + gr + bl > 560 || r + gr + bl < 150) bad++;
  }
  if (road / all > 0.45 && bad / all < 0.12) spots.push({ x, y, n: road - bad * 3 });
}
const pick = [];
for (const s of spots.sort((a, b) => b.n - a.n)) { if (pick.length === 6) break; if (pick.every((q) => Math.abs(q.x - s.x) >= T * 3 || Math.abs(q.y - s.y) >= T * 3)) pick.push(s); }
if (pick.length < 3) { console.log('ROADS too few', pick.length); process.exit(1); }
pick.length -= pick.length % 3;
const tiles = await Promise.all(pick.map(async (s, i) => ({ input: await sharp(p).extract({ left: s.x, top: s.y, width: T, height: T }).resize(384, 384).png().toBuffer(), left: (i % 3) * 384, top: Math.floor(i / 3) * 384 })));
await sharp({ create: { width: 1152, height: (pick.length / 3) * 384, channels: 3, background: '#8a7a68' } }).composite(tiles).png().toFile(out);
console.log('ROADS', pick.length, 'samples');
