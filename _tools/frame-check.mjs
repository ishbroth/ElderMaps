// Did the painter draw a frame or a dividing line down one side of the picture? (It once painted the reference slice of the neighbour next door into its own picture, behind a line: Columbus, Franklinton.)
// A line is one column (or row) in the outer fifth along which the picture changes sharply nearly all the way. Real streets and walls reached 0.91 on good pictures; the drawn line scored 0.99.
//   node _tools/frame-check.mjs <picture>      prints FRAME <score> <side> <where>, exit 1 when there is one
import sharp from 'sharp';
const W = 1024, LIMIT = 0.96;
const { data } = await sharp(process.argv[2]).flatten({ background: '#86bfcb' }).resize(W, W, { fit: 'fill' }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
let top = { s: 0, side: '', at: 0 };
for (const side of ['east', 'west', 'north', 'south']) {
  const at = (a, b) => { const [x, y] = side === 'east' ? [W - 1 - a, b] : side === 'west' ? [a, b] : side === 'north' ? [b, a] : [b, W - 1 - a]; return (y * W + x) * 3; };
  for (let a = 12; a < W * 0.2; a++) {
    let n = 0;
    for (let b = 0; b < W; b++) { const p = at(a - 2, b), q = at(a + 2, b); if (Math.abs(data[p] - data[q]) + Math.abs(data[p + 1] - data[q + 1]) + Math.abs(data[p + 2] - data[q + 2]) > 36) n++; }
    if (n / W > top.s) top = { s: n / W, side, at: a / W };
  }
}
console.log('FRAME', top.s.toFixed(2), top.side, top.at.toFixed(3));
process.exit(top.s >= LIMIT ? 1 : 0);
