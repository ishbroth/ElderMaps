// PUZZLE-PIECE EDGES: a neighbourhood is painted a little past its square and then cut to whole buildings. A building whose middle is inside the square is kept entire,
// roof and all, even where it stands over the line; one whose middle is outside is left out entire (it belongs to the neighbour, which is cut by the same rule, so the
// two fit together). Everything that is not a building is cut on the straight line of the square.
//   node _tools/jigsaw-cut.mjs <picture.png> <world pack.json> '<painted S,W,N,E>' '<square S,W,N,E>' <out.png>
import fs from 'node:fs';
import sharp from 'sharp';
const [src, packF, paintedArg, squareArg, out] = process.argv.slice(2);
const [S, W, N, E] = paintedArg.split(',').map(Number), [s, w, n, e] = squareArg.split(',').map(Number);
const pack = JSON.parse(fs.readFileSync(packF, 'utf8')), U = pack.u ?? 1e5;
const { width, height } = await sharp(src).metadata();
const merc = (lat) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));
const X = (lng) => ((lng - W) / (E - W)) * width, Y = (lat) => ((merc(N) - merc(lat)) / (merc(N) - merc(S))) * height;
const perM = height / ((N - S) * 111320);
const left = X(w), right = X(e), top = Y(n), foot = Y(s);
const hash = (v) => { const x = Math.sin(v * 127.1 + 7 * 311.7) * 43758.5453; return x - Math.floor(x); };
const inside = [], outside = [];
for (const [id, b] of pack.bldg.entries()) {
  const ring = [];
  for (let i = 2, x = 0, y = 0; i + 1 < b.length; i += 2) { x += b[i]; y += b[i + 1]; ring.push([X((x + pack.o[1]) / U), Y((y + pack.o[0]) / U)]); }
  if (ring.length < 3) continue;
  const cx = ring.reduce((a, p) => a + p[0], 0) / ring.length, cy = ring.reduce((a, p) => a + p[1], 0) / ring.length;
  // how far the roof stands up the picture: the same height the guide was drawn with (atlas-paint/paint.html: height x 1.9 x 0.5)
  let area = 0; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) area += (ring[j][0] + ring[i][0]) * (ring[j][1] - ring[i][1]);
  area = Math.abs(area / 2) / (perM * perM);
  const tall = Math.min(190, b[0] > 0 ? b[0] * 3.3 : 5.5 + hash(id) * 5 + Math.min(area, 1500) / 260), lift = tall * 0.95 * perM;
  (cx >= left && cx <= right && cy >= top && cy <= foot ? inside : outside).push({ ring, lift });
}
const pts = (r, dy = 0) => r.map(([x, y]) => `${x.toFixed(1)},${(y - dy).toFixed(1)}`).join(' ');
// a building as it stands in the picture: its footprint, its roof, and the walls between, grown by a margin (the painter does not keep to the line exactly)
const solid = (list, colour, margin) => list.map(({ ring, lift }) => {
  const faces = [pts(ring), pts(ring, lift), ...ring.map((p, i) => { const q = ring[(i + 1) % ring.length]; return pts([p, q]) + ' ' + pts([q, p], lift); })];
  return faces.map((f) => `<polygon points="${f}" fill="${colour}" stroke="${colour}" stroke-width="${(2 * margin * perM).toFixed(1)}" stroke-linejoin="round"/>`).join('');
}).join('');
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="black"/>`
  + `<rect x="${left}" y="${top}" width="${right - left}" height="${foot - top}" fill="white"/>${solid(outside, 'black', 1)}${solid(inside, 'white', 4)}</svg>`;
const mask = await sharp(Buffer.from(svg), { limitInputPixels: false }).extractChannel(0).raw().toBuffer();
const pic = await sharp(src).ensureAlpha().raw().toBuffer();
for (let i = 0; i < width * height; i++) pic[i * 4 + 3] = Math.round((pic[i * 4 + 3] * mask[i]) / 255);
await sharp(pic, { raw: { width, height, channels: 4 } }).png().toFile(out);
console.log('JIGSAW kept', inside.length, 'buildings, left', outside.length, 'to the neighbours');
