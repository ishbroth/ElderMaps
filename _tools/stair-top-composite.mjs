// Builds a stairwell's TOP view (seen from the floor above) out of the style's own pictures, with no painting:
//   the floor from the style's hallway floor, the walls from its hallway walls, the top steps CUT from the finished bottom picture and moved down one wall height onto the floor (their top meeting the landing
//   at the entrance side), and the rest of the opening dark, as if the stairs went down into it.
//   node _tools/stair-top-composite.mjs <style> back [out.png]       (WRITE=1: public/house/<style>/stair-wd-back.webp, the old one kept in _data/house/old-stairs)
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const ROOT = path.resolve(import.meta.dirname, '..');
const [style, open = 'back', out = path.join(process.env.TEMP || '.', `top-${style}-${open}.png`)] = process.argv.slice(2);
const KX = 0.866, KY = 0.5, CELL = 168, S = 400 / (KX * CELL), OX = 512, OY = 330, WIDTH = 1024, HEIGHT = 820, WALL = 62, LANDTOP = 28, M = 3;
const raw = async (f) => { const r = await sharp(f).ensureAlpha().resize(WIDTH, HEIGHT, { fit: 'fill' }).raw().toBuffer({ resolveWithObject: true }); return r.data; };
const hall = await raw(path.join(ROOT, 'public', 'house', style, 'hallway.webp'));
const bottom = await raw(path.join(ROOT, 'public', 'house', style, `stair-w-${open}.webp`));
const px = Buffer.alloc(WIDTH * HEIGHT * 4);
const put = (x, y, r, g, b, a = 255) => { if (x < 0 || y < 0 || x >= WIDTH || y >= HEIGHT) return; const i = (y * WIDTH + x) * 4; if (a >= 255) { px[i] = r; px[i + 1] = g; px[i + 2] = b; px[i + 3] = 255; } else { const k = a / 255, ka = 1 - k; px[i] = px[i] * ka + r * k; px[i + 1] = px[i + 1] * ka + g * k; px[i + 2] = px[i + 2] * ka + b * k; px[i + 3] = Math.max(px[i + 3], a); } };
const at = (buf, x, y) => { x = Math.max(0, Math.min(WIDTH - 1, Math.round(x))); y = Math.max(0, Math.min(HEIGHT - 1, Math.round(y))); const i = (y * WIDTH + x) * 4; return [buf[i], buf[i + 1], buf[i + 2], buf[i + 3]]; };
const cell = (x, y) => { const a = (x - OX) / (KX * S), b = (y - OY) / (KY * S); return [(a + b) / 2, (b - a) / 2]; };
const mirror = open === 'front';
const mx = (x) => (mirror ? WIDTH - x : x);   // (the front variant is the back one turned about the middle)
// 1. the slab edge and the floor
for (let y = 300; y < HEIGHT; y++) for (let x = 0; x < WIDTH; x++) {
  const [X, Y] = cell(x, y);
  if (X >= 0 && X <= CELL && Y >= 0 && Y <= CELL) { const hx = 512 + (X - Y) * (400 / CELL), hy = 360 + (X + Y) * (200 / CELL), c = at(hall, hx, hy); put(x, y, c[0], c[1], c[2]); }
  else { const [X2, Y2] = cell(x, y - 9 * S * 0.5 * 2 * 0.5); if (X2 >= 0 && X2 <= CELL && Y2 >= 0 && Y2 <= CELL && (X > CELL || Y > CELL)) put(x, y, 58, 50, 44); }
}
// 2. the opening: dark, darker the deeper it goes (toward the far corner), with a lip of floor round it
for (let y = 300; y < HEIGHT; y++) for (let x = 0; x < WIDTH; x++) {
  const [X, Y] = cell(x, y);
  if (X > LANDTOP && X < CELL - 2 && Y > M && Y < CELL - M) { const d = (X + Y) / (2 * CELL); put(x, y, 34 - 20 * d, 30 - 18 * d, 26 - 16 * d); }
}
// 3. the back wall (the upper right edge), from the hallway's own wall, cut to the height of the stairwell's walls
for (let x = 512; x <= 912; x++) {
  const yb = Math.round(330 + (x - 512) * (231 / 400)), yh = 360 + (x - 512) * 0.5, H = Math.round(WALL * S);
  for (let k = 0; k < H; k++) { const c = at(hall, x, yh - k); if (c[3] > 128) put(x, yb - k, c[0], c[1], c[2]); }
}
// 4. the top steps and the column, cut from the finished bottom picture and let down one wall height onto the floor; where they are cut they fade into the dark
const DROP = Math.round(WALL * S), CUT = 300;
const inside = (x, y) => {   // a polygon round the arc of the steps, the column and the railing, leaving the wall behind them out
  const P = [[498, 170], [555, 195], [660, 250], [725, 300], [760, 340], [760, 400], [498, 400]];
  let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > y) !== (P[j][1] > y) && x < ((P[j][0] - P[i][0]) * (y - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c;
};
for (let y = 150; y < 400; y++) for (let x = 480; x < 780; x++) {
  if (!inside(x, y)) continue; const c = at(bottom, x, y); if (c[3] < 128) continue;
  const fade = y < 330 ? 255 : Math.round(255 * Math.max(0, 1 - (y - 330) / 70));
  if (fade > 0) put(x, y + DROP, c[0], c[1], c[2], fade);
}
// 5. the front variant is the back one turned about (the walls are on the other side)
let img = sharp(px, { raw: { width: WIDTH, height: HEIGHT, channels: 4 } });
if (mirror) img = sharp(await img.png().toBuffer()).flop();
await img.png().toFile(out);
console.log('wrote', out);
