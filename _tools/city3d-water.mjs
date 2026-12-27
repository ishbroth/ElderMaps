// The sea of one game-style square, from the real coastline (in OpenStreetMap the sea lies to the right of the way it is drawn).
//   node _tools/city3d-water.mjs <dir>     writes public/city3d/<dir>-water.png (white where water)
import fs from 'node:fs';
import sharp from 'sharp';
const dir = process.argv[2], c = JSON.parse(fs.readFileSync(`public/city3d/${dir}.json`, 'utf8')), N = 1024, [W, H] = c.size;
const segs = c.coast.flatMap((l) => l.slice(1).map((b, i) => [...l[i], b[0] - l[i][0], b[1] - l[i][1]]));
const inside = (p, x, y) => p.reduce((v, [ax, ay], i) => { const [bx, by] = p[(i + 1) % p.length]; return ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax ? !v : v; }, false);
const out = Buffer.alloc(N * N);
for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
  const x = ((i + 0.5) / N) * W, y = (1 - (j + 0.5) / N) * H;
  let best = 1e18, sea = false, lean = -1;
  for (const [ax, ay, dx, dy] of segs) {
    const l2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2)), ex = x - ax - t * dx, ey = y - ay - t * dy, d = ex * ex + ey * ey;
    const cross = (dx * ey - dy * ex) / Math.sqrt(l2), square = Math.abs(cross) / (Math.sqrt(d) || 1);   // (at a shared corner, the segment seen most squarely decides)
    if (d < best - 0.01 || (d < best + 0.01 && square > lean)) { best = Math.min(d, best); lean = square; sea = cross < 0; }
  }
  if (sea || c.water.some((p) => inside(p, x, y))) out[j * N + i] = 255;
}
await sharp(out, { raw: { width: N, height: N, channels: 1 } }).png().toFile(`public/city3d/${dir}-water.png`);
console.log('water', Math.round((out.filter((v) => v).length / out.length) * 100) + '%');
