// PUZZLE-PIECE EDGES: a neighbourhood is painted a little past its square and then cut to whole buildings. A building whose middle is inside the square is kept entire,
// roof and all, even where it stands over the line; one whose middle is outside is left out entire (it belongs to the neighbour, which is cut by the same rule, so the
// two fit together). Everything that is not a building is cut on the straight line of the square.
//   node _tools/jigsaw-cut.mjs <picture.png> <world pack.json> '<painted S,W,N,E>' '<square S,W,N,E>' <out.png>
//   node _tools/jigsaw-cut.mjs --extent <world pack.json> '<square S,W,N,E>' <out.json>
// --extent says how much has to be painted: the square, stretched to the far edge (roof included) of every building that belongs to it.
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const extentOnly = process.argv[2] === '--extent';
const [src, packF, paintedArg, squareArg, out] = extentOnly ? [null, process.argv[3], process.argv[4], process.argv[4], process.argv[5]] : process.argv.slice(2);
const [S, W, N, E] = paintedArg.split(',').map(Number), [s, w, n, e] = squareArg.split(',').map(Number);
const pack = JSON.parse(fs.readFileSync(packF, 'utf8')), U = pack.u ?? 1e5;
const { width, height } = extentOnly ? { width: 4096, height: 4096 } : await sharp(src).metadata();
const merc = (lat) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));
const X = (lng) => ((lng - W) / (E - W)) * width, Y = (lat) => ((merc(N) - merc(lat)) / (merc(N) - merc(S))) * height;
const perM = height / ((N - S) * 111320);
const left = X(w), right = X(e), top = Y(n), foot = Y(s);
const hash = (v) => { const x = Math.sin(v * 127.1 + 7 * 311.7) * 43758.5453; return x - Math.floor(x); };
const inside = [], outside = [];
// BIG LANDMARKS can be given to one square whatever side of the line their middle is on (jigsaw-claims.json): that square paints them whole and every other one leaves them out
const dir = path.basename(packF, '.json'), claims = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, 'jigsaw-claims.json'), 'utf8')).filter((c) => dir.startsWith(c.metro + '-'));
// WHAT A NEIGHBOUR HAS ALREADY PAINTED is read from its record (cut.json), not guessed: those buildings are its own. <dir>-taken.json beside the pictures holds them.
const takenF = path.resolve(import.meta.dirname, '..', '_data', 'atlas-bake', dir + '-taken.json');
const taken = fs.existsSync(takenF) ? JSON.parse(fs.readFileSync(takenF, 'utf8')) : [];
const kept = [];
const straightF = path.resolve(import.meta.dirname, '..', '_data', 'atlas-bake', dir + '-straight.json');
const straight = fs.existsSync(straightF) ? JSON.parse(fs.readFileSync(straightF, 'utf8')) : [];
const within = (x, y, r) => { let odd = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < ((r[j][0] - r[i][0]) * (y - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) odd = !odd; return odd; };
const middle = (ring) => [ring.reduce((a, p) => a + p[0], 0) / ring.length, ring.reduce((a, p) => a + p[1], 0) / ring.length];
const latOf = (y) => (Math.atan(Math.exp(merc(N) - (y / height) * (merc(N) - merc(S)))) - Math.PI / 4) * (360 / Math.PI), lngOf = (x) => W + (x / width) * (E - W);
const houses = [];
for (const [id, b] of pack.bldg.entries()) {
  const ring = [];
  for (let i = 2, x = 0, y = 0; i + 1 < b.length; i += 2) { x += b[i]; y += b[i + 1]; ring.push([X((x + pack.o[1]) / U), Y((y + pack.o[0]) / U)]); }
  if (ring.length < 3) continue;
  // how far the roof stands up the picture: the same height the guide was drawn with (atlas-paint/paint.html: height x 1.9 x 0.5)
  let area = 0; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) area += (ring[j][0] + ring[i][0]) * (ring[j][1] - ring[i][1]);
  area = Math.abs(area / 2) / (perM * perM);
  const tall = Math.min(190, b[0] > 0 ? b[0] * 3.3 : 5.5 + hash(id) * 5 + Math.min(area, 1500) / 260), lift = tall * 0.95 * perM;
  houses.push({ ring, lift, mid: middle(ring) });
}
// A BLOCK THE PAINTER SAW AS ONE SHAPE IS CUT AS ONE: the houses under it are one piece, kept or left whole (cut house by house, the compound painted over them was sliced)
const blocksF = path.resolve(import.meta.dirname, '..', '_data', 'atlas-bake', dir + '-guide.png.blocks.json');
const pieces = [];
let loose = houses;
if (!extentOnly && fs.existsSync(blocksF)) for (const block of JSON.parse(fs.readFileSync(blocksF, 'utf8'))) {
  const ring = block.map(([x, y]) => [x * width, y * height]), members = loose.filter((h) => within(h.mid[0], h.mid[1], ring));
  if (!members.length) continue;
  loose = loose.filter((h) => !members.includes(h));
  pieces.push({ ring, lift: Math.max(18 * perM, ...members.map((h) => h.lift)), mid: middle(ring), members });
}
for (const h of loose) pieces.push({ ...h, members: [h] });
for (const { ring, lift, mid: [cx, cy], members } of pieces) {
  const claim = claims.find((c) => members.some((h) => Math.hypot(X(c.lng) - h.mid[0], Y(c.lat) - h.mid[1]) < 15 * perM));
  const theirs = members.filter((h) => taken.some(([la, ln]) => Math.hypot(X(ln) - h.mid[0], Y(la) - h.mid[1]) < 6 * perM)).length * 2 >= members.length;
  const mine = claim ? claim.dir === dir : !theirs && cx >= left && cx <= right && cy >= top && cy <= foot;
  if (mine) for (const h of members) kept.push([+latOf(h.mid[1]).toFixed(5), +lngOf(h.mid[0]).toFixed(5)]);
  const lat = latOf(cy), lng = lngOf(cx);
  const oldSide = !mine && !claim && straight.some(([so, we, no, ea]) => lat >= so && lat <= no && lng >= we && lng <= ea);
  if (!oldSide) (mine ? inside : outside).push({ ring, lift });
}
if (extentOnly) {
  const room = 45 * perM;   // (the margin round a building and its eaves, and the reach of a merged block whose middle is inside)
  let x0 = left, x1 = right, y0 = top, y1 = foot;
  for (const { ring, lift } of inside) for (const [x, y] of ring) { x0 = Math.min(x0, x - room); x1 = Math.max(x1, x + room); y0 = Math.min(y0, y - lift * 1.15 - room); y1 = Math.max(y1, y + room); }
  const lng = (x) => W + (x / width) * (E - W), lat = (y) => (Math.atan(Math.exp(merc(N) - (y / height) * (merc(N) - merc(S)))) - Math.PI / 4) * (360 / Math.PI);
  const ext = { south: lat(y1), west: lng(x0), north: lat(y0), east: lng(x1) };
  fs.writeFileSync(out, JSON.stringify(ext));
  console.log('JIGSAW paints past the square by (m): north', Math.round((ext.north - n) * 111320), 'south', Math.round((s - ext.south) * 111320), 'west', Math.round((w - ext.west) * 111320 * Math.cos((s * Math.PI) / 180)), 'east', Math.round((ext.east - e) * 111320 * Math.cos((s * Math.PI) / 180)));
  process.exit(0);
}
const pts = (r, dy = 0) => r.map(([x, y]) => `${x.toFixed(1)},${(y - dy).toFixed(1)}`).join(' ');
// a building as it stands in the picture: its footprint, its roof, and the walls between, grown by a margin (the painter does not keep to the line exactly)
const solid = (list, colour, margin) => list.map(({ ring, lift }) => {
  const faces = [pts(ring), pts(ring, lift), ...ring.map((p, i) => { const q = ring[(i + 1) % ring.length]; return pts([p, q]) + ' ' + pts([q, p], lift); })];
  return faces.map((f) => `<polygon points="${f}" fill="${colour}" stroke="${colour}" stroke-width="${(2 * margin * perM).toFixed(1)}" stroke-linejoin="round"/>`).join('');
}).join('');
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="black"/>`
  + `<rect x="${left}" y="${top}" width="${right - left}" height="${foot - top}" fill="white"/>${solid(outside, 'black', 1)}${solid(inside, 'white', 6)}</svg>`;
const mask = await sharp(Buffer.from(svg), { limitInputPixels: false }).extractChannel(0).raw().toBuffer();
const pic = await sharp(src).ensureAlpha().raw().toBuffer();
for (let i = 0; i < width * height; i++) pic[i * 4 + 3] = Math.round((pic[i * 4 + 3] * mask[i]) / 255);
await sharp(pic, { raw: { width, height, channels: 4 } }).png().toFile(out);
// the record of what this square took, put up beside its picture for the squares painted after it
fs.writeFileSync(path.resolve(import.meta.dirname, '..', '_data', 'atlas-bake', dir + '-cut.json'), JSON.stringify({ square: [s, w, n, e], painted: [S, W, N, E], kept }));
console.log('JIGSAW kept', inside.length, 'buildings, left', outside.length, 'to the neighbours');
