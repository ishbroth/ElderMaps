// Cuts one stride out of the film of gen-horse-film.mjs into public/rider/horse-gallop.webp: a strip of cells the same shape as horse3-0.webp, the saddle held still,
// the first cell the horse at its longest (so that the rider's motion in index.css is in time with it).
//   node _tools/build-horse-film.mjs [take]
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import sharp from 'sharp';
sharp.cache(false);
const DIR = '_data/horse-film/', TMP = DIR + 'raw/', take = process.argv[2] || 'take1', S = 720;
fs.rmSync(TMP, { recursive: true, force: true }); fs.mkdirSync(TMP, { recursive: true });
if (spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', `${DIR}${take}.mp4`, TMP + '%03d.png'], { stdio: 'inherit' }).status) throw new Error('ffmpeg');
const fr = [];
for (const f of fs.readdirSync(TMP).sort()) {
  const d = await sharp(TMP + f).resize(S, S).ensureAlpha().raw().toBuffer();
  for (let i = 0; i < d.length; i += 4) { const m = d[i + 1] - Math.max(d[i], d[i + 2]); if (m > 0) d[i + 1] = Math.max(d[i], d[i + 2]); d[i + 3] = m > 60 ? 0 : m > 20 ? Math.round((255 * (60 - m)) / 40) : 255; }
  fr.push(d);
}
// where the still picture lay in the film (see gen-horse-film.mjs)
const base = await sharp('public/rider/horse3-0.webp').metadata(), { info: t } = await sharp('public/rider/horse3-0.webp').trim().toBuffer({ resolveWithObject: true });
const k = 520 / t.height, ox = Math.round((S - t.width * k) / 2 + t.trimOffsetLeft * k), oy = Math.round((S - 520) / 2 + t.trimOffsetTop * k), W = Math.round(base.width * k), H = Math.round(base.height * k);
// the saddle is found again in every picture and held where it was in the first
const sy = Math.round(oy + H * 0.376), sx = Math.round(ox + W * 0.5), px = (d, x, y, c) => d[(y * S + x) * 4 + c];
const off = fr.map((d) => { let best = [0, 0], bv = Infinity; for (let dy = -30; dy <= 30; dy++) for (let dx = -20; dx <= 20; dx++) { let v = 0; for (let y = -40; y <= 40; y += 3) for (let x = -30; x <= 30; x += 3) for (let c = 0; c < 4; c++) v += Math.abs(px(fr[0], sx + x, sy + y, c) - px(d, sx + x + dx, sy + y + dy, c)); if (v < bv) { bv = v; best = [dx, dy]; } } return best; });
const cell = async (i) => sharp(await sharp(fr[i], { raw: { width: S, height: S, channels: 4 } }).extend({ top: S, bottom: S, left: S, right: S, background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer()).extract({ left: S + ox + off[i][0], top: S + oy + off[i][1], width: W, height: H }).png().toBuffer();
const small = []; for (let i = 0; i < fr.length; i++) small.push(await sharp(await cell(i)).resize(90, Math.round((90 * H) / W)).raw().toBuffer());
const diff = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]); return s / a.length; };
// one stride: the shortest length after which the pictures come round again, then the start where the join is least seen
const lens = []; for (let n = 8; n <= 28; n++) { let s = 0, c = 0; for (let i = 8; i + n < fr.length; i++) { s += diff(small[i], small[i + n]); c++; } lens.push([n, s / c]); }
const low = Math.min(...lens.map((x) => x[1])), n = lens.find((x) => x[1] <= low * 1.08)[0];
let start = 8, sv = Infinity; for (let i = 8; i + n < fr.length; i++) { const v = diff(small[i], small[i + n]) + diff(small[i + 1] ?? small[i], small[i + n + 1] ?? small[i + n]); if (v < sv) { sv = v; start = i; } }
const use = []; for (let i = 0; i < n; i++) use.push(await cell(start + i));
const len = []; for (const b of use) { const d = await sharp(b).raw().toBuffer(); let a = H, z = 0; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > 120) { a = Math.min(a, y); z = Math.max(z, y); } len.push(z - a); }
const first = len.indexOf(Math.max(...len)), order = use.map((_, i) => use[(first + i) % n]);
const w = 180, h = Math.round((w * H) / W), cells = []; for (let i = 0; i < n; i++) cells.push({ input: await sharp(order[i]).resize(w, h, { fit: 'fill' }).png().toBuffer(), left: i * w, top: 0 });
await sharp({ create: { width: w * n, height: h, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite(cells).webp({ quality: 86, alphaQuality: 90 }).toFile('public/rider/horse-gallop.webp');
await sharp('public/rider/horse-gallop.webp').flatten({ background: '#557744' }).jpeg().toFile(DIR + 'strip.jpg');
console.log('stride', n, 'pictures from', start, 'first', first, 'cell', w, h, 'lengths', len.join(' '), 'saddle drift', JSON.stringify(off.slice(start, start + n)));
