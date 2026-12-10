// What the game measures on each style's door picture (the slope of its bottom edge): node _tools/door-slopes.mjs
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const ROOT = path.resolve(import.meta.dirname, '..');
const out = [];
for (const st of fs.readdirSync(path.join(ROOT, 'public', 'house'))) {
  const f = path.join(ROOT, 'public', 'house', st, 'door.webp'); if (!fs.existsSync(f)) continue;
  const { data, info } = await sharp(f).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height, xs = [], ys = [];
  for (let x = Math.round(W * 0.1); x < W * 0.9; x += 2) { let b = -1; for (let y = H - 1; y >= 0; y--) if (data[(y * W + x) * 4 + 3] > 100) { b = y; break; } if (b >= 0) { xs.push(x); ys.push(b); } }
  const n = xs.length, mx = xs.reduce((p, c) => p + c, 0) / n, my = ys.reduce((p, c) => p + c, 0) / n; let nu = 0, de = 0;
  for (let i = 0; i < n; i++) { nu += (xs[i] - mx) * (ys[i] - my); de += (xs[i] - mx) ** 2; }
  // the left and right thirds' lowest points: the slope the doorway's two feet make
  const third = Math.floor(n / 3), lo = (a, b) => ys.slice(a, b).reduce((p, c) => Math.max(p, c), 0);
  out.push({ st, W, H, slope: +(nu / de).toFixed(3), leftFoot: lo(0, third), rightFoot: lo(n - third, n), mid: Math.round(my) });
}
console.log(out.map((o) => `${o.st.padEnd(9)} ${o.W}x${o.H} slope ${o.slope}  feet L${o.leftFoot} R${o.rightFoot} mid ${o.mid}`).join('\n'));
