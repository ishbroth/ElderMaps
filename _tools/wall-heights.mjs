// Measures how high each room picture's wall stands above its floor's back corner (picture pixels) and what that is on screen at the game's wall scale: node _tools/wall-heights.mjs
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const ROOT = path.resolve(import.meta.dirname, '..');
const src = fs.readFileSync(path.join(ROOT, 'src', 'lib', 'houseFloors.ts'), 'utf8');
const re = /"([a-z]+)\/([a-z]+)": *\[([^\]]+)\]/g; const out = []; let m;
while ((m = re.exec(src))) {
  const [, st, room, nums] = m; const t = nums.split(',').map(Number);
  const file = path.join(ROOT, 'public', 'house', st, `${room}.webp`); if (!fs.existsSync(file)) continue;
  const L = [t[0], t[1]], R = [t[4], t[5]], F = [t[6], t[7]], B = [L[0] + R[0] - F[0], L[1] + R[1] - F[1]];
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height, bx = Math.round(B[0]);
  let top = H; for (let x = Math.max(0, bx - 14); x <= Math.min(W - 1, bx + 14); x++) for (let y = 0; y < H; y++) if (data[(y * W + x) * 4 + 3] > 128) { if (y < top) top = y; break; }
  const hw = B[1] - top, k = (R[0] - L[0]) / 2 / 400;
  out.push({ st, room, hw: Math.round(hw), screen: Math.round(hw * 0.42 / k) });
}
out.sort((a, b) => a.screen - b.screen);
const vals = out.map((o) => o.screen); console.log('n', out.length, 'min', vals[0], 'median', vals[Math.floor(vals.length / 2)], 'max', vals[vals.length - 1]);
console.log('lowest', out.slice(0, 8).map((o) => `${o.st}/${o.room}:${o.screen}`).join(' '));
console.log('highest', out.slice(-8).map((o) => `${o.st}/${o.room}:${o.screen}`).join(' '));
fs.writeFileSync(path.join(ROOT, '_data', 'house', 'wall-heights.json'), JSON.stringify(out));
