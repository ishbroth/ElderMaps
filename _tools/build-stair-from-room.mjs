// Builds a climbing corridor stairwell ("su-back") with the game's exact shape and dresses it in a style's OWN room art (wall and floor carried onto the faces), for a style the painter will not keep the shape for.
//   node _tools/build-stair-from-room.mjs velothi
import fs from 'node:fs';
import sharp from 'sharp';
const style = process.argv[2] ?? 'velothi';
const t = fs.readFileSync('src/lib/houseFloors.ts', 'utf8');
const [Lx, Ly, , , Rx, Ry, Fx, Fy] = JSON.parse(t.match(new RegExp(`"${style}/living": (\\[.*?\\])`))[1]);
const B = [Lx + Rx - Fx, Ly + Ry - Fy];
const { data: src, info } = await sharp(`public/house/${style}/living.webp`).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const sample = (x, y) => { x = Math.max(0, Math.min(info.width - 2, x)); y = Math.max(0, Math.min(info.height - 2, y)); const x0 = x | 0, y0 = y | 0, fx = x - x0, fy = y - y0, o = (y0 * info.width + x0) * 4, w = info.width * 4; return [0, 1, 2].map((k) => (src[o + k] * (1 - fx) + src[o + 4 + k] * fx) * (1 - fy) + (src[o + w + k] * (1 - fx) + src[o + w + 4 + k] * fx) * fy); };
const W = 168, D = 60, WALL = 54, N = 14, LAND = 10, M = 3, S = 4.3, OX = 311, OY = 232, KX = 0.866, KY = 0.5;
const P = ([x, y, z]) => [OX + (x - y) * KX * S, OY + (x + y) * KY * S - z * S];
// the room's right-hand wall (from its back corner to its right corner), the upright part above the floor line; laid twice along the long corridor
const WALLPX = 245;
const wall = (x, z) => { const u = ((x / W) * 2) % 1, a = 0.03 + 0.94 * u; return sample(B[0] + a * (Rx - B[0]), B[1] + a * (Ry - B[1]) - (z / WALL) * WALLPX); };
// plain polished floor from the middle of the room (clear of the water channels)
const floor = (a, b) => { const u = 0.3 + 0.4 * (((a % 1) + 1) % 1), v = 0.3 + 0.4 * (((b % 1) + 1) % 1); return sample(B[0] + u * (Rx - B[0]) + v * (Lx - B[0]), B[1] + u * (Ry - B[1]) + v * (Ly - B[1])); };
const lit = (c, k) => c.map((v) => v * k);
const faces = [];   // { pts (world), at(x,y,z) -> colour }
const face = (pts, at) => faces.push({ pts, at });
face([[0, 0, 0], [W, 0, 0], [W, 0, WALL], [0, 0, WALL]], (x, y, z) => wall(x, z));
face([[W, 0, 0], [W, D, 0], [W, D, -9], [W, 0, -9]], () => [40, 30, 20]);
face([[0, D, 0], [W, D, 0], [W, D, -9], [0, D, -9]], () => [52, 40, 27]);
face([[0, 0, 0], [W, 0, 0], [W, D, 0], [0, D, 0]], (x, y) => floor(x / 90, y / 90));
for (let i = 0; i < N; i++) {
  const x0 = LAND + (i * (W - LAND)) / N, x1 = LAND + ((i + 1) * (W - LAND)) / N, zt = (WALL * (i + 1)) / N;
  face([[x0, D - M, 0], [x1, D - M, 0], [x1, D - M, zt], [x0, D - M, zt]], (x, y, z) => { const c = wall(x, z * 0.42); return lit(c, z > zt - 1.6 ? 1.05 : 0.6); });   // (the side you see, with a lit string course under the treads)
  face([[x1, M, 0], [x1, D - M, 0], [x1, D - M, zt], [x1, M, zt]], (x, y, z) => lit(floor(y / 80, z / 80), 0.55));
  face([[x0, M, zt], [x1, M, zt], [x1, D - M, zt], [x0, D - M, zt]], (x, y) => lit(floor(x / 70, y / 70), x - x0 < 1.3 ? 1.25 : 1.02 - 0.22 * ((x - x0) / (x1 - x0))));   // (a bright nosing on each step)
  face([[x0, M, zt], [x1, M, zt], [x1, 0, zt], [x0, 0, zt]], (x, y) => lit(floor(x / 70, y / 70), 0.5));   // (the string along the wall)
}
const OUT_W = 1024, OUT_H = 820, SS = 2, out = Buffer.alloc(OUT_W * SS * OUT_H * SS * 4);
for (const f of faces) {
  const q = f.pts.map(P), o = f.pts[0], e1 = f.pts[1].map((v, i) => v - o[i]), e2 = f.pts[3].map((v, i) => v - o[i]);
  const p0 = q[0], a = [q[1][0] - p0[0], q[1][1] - p0[1]], b = [q[3][0] - p0[0], q[3][1] - p0[1]], det = a[0] * b[1] - a[1] * b[0];
  if (Math.abs(det) < 1e-6) continue;
  const xs = q.map((v) => v[0]), ys = q.map((v) => v[1]);
  for (let Y = Math.max(0, Math.floor(Math.min(...ys) * SS)); Y < Math.min(OUT_H * SS, Math.ceil(Math.max(...ys) * SS)); Y++) for (let X = Math.max(0, Math.floor(Math.min(...xs) * SS)); X < Math.min(OUT_W * SS, Math.ceil(Math.max(...xs) * SS)); X++) {
    const dx = (X + 0.5) / SS - p0[0], dy = (Y + 0.5) / SS - p0[1], s = (dx * b[1] - dy * b[0]) / det, r = (a[0] * dy - a[1] * dx) / det;
    if (s < -0.001 || s > 1.001 || r < -0.001 || r > 1.001) continue;
    const w = o.map((v, i) => v + s * e1[i] + r * e2[i]), c = f.at(...w), k = (Y * OUT_W * SS + X) * 4;
    out[k] = Math.min(255, c[0]); out[k + 1] = Math.min(255, c[1]); out[k + 2] = Math.min(255, c[2]); out[k + 3] = 255;
  }
}
const big = await sharp(out, { raw: { width: OUT_W * SS, height: OUT_H * SS, channels: 4 } }).png().toBuffer();
// a bronze balustrade along the open side, one baluster to a step
const L = (a, b, w, c) => '<line x1="' + a[0] + '" y1="' + a[1] + '" x2="' + b[0] + '" y2="' + b[1] + '" stroke="' + c + '" stroke-width="' + w + '" stroke-linecap="round"/>';
const RAIL = 13, tops = [];
let rail = '';
for (let i = 0; i < N; i++) { const x = LAND + ((i + 0.5) * (W - LAND)) / N, z = (WALL * (i + 1)) / N, a = P([x, D - M, z]), b = P([x, D - M, z + RAIL]); tops.push(b); rail += L(a, b, 7, '#2a1c0c') + L(a, b, 4, '#8a6630') + L([a[0] - 1, a[1]], [b[0] - 1, b[1]], 1.4, '#e0b46a'); }
rail += L(tops[0], tops[N - 1], 11, '#2a1c0c') + L(tops[0], tops[N - 1], 7, '#7c5a28') + L([tops[0][0], tops[0][1] - 2], [tops[N - 1][0], tops[N - 1][1] - 2], 2, '#eec27a');
const withRail = await sharp(big).resize(OUT_W, OUT_H).composite([{ input: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="' + OUT_W + '" height="' + OUT_H + '">' + rail + '</svg>') }]).png().toBuffer();
await sharp(withRail).webp({ quality: 92, alphaQuality: 100 }).toFile(`public/house/${style}/stair-su-back.webp`);
console.log('built', style);
