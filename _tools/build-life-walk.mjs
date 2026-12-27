// Cuts the clips of _tools/gen-life-walk.mjs into looping strips: public/life/<name>-walk.webp and src/lib/lifeSheets.ts.
//   node _tools/build-life-walk.mjs
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import sharp from 'sharp';
sharp.cache(false);
const DIR = '_data/life-walk/', TMP = DIR + 'raw/', S = 720, H = 180, MOST = 20;
async function key(file) {
  const { data } = await sharp(file).resize(S, S).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i], g = data[i + 1], b = data[i + 2], m = g - Math.max(r, b);
    const a = m > 50 ? 0 : m > 14 ? Math.round((255 * (50 - m)) / 36) : 255;
    if (m > 0) data[i + 1] = Math.max(r, b);
    data[i + 3] = a;
  }
  return data;
}
const diff = (a, b) => { let s = 0; for (let i = 0; i < a.length; i += 16) s += Math.abs(a[i + 3] - b[i + 3]) + (a[i + 3] && b[i + 3] ? Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) : 0); return s / (a.length / 16); };
const meta = {};
for (const name of fs.readdirSync(DIR).filter((f) => f.endsWith('.mp4')).map((f) => f.slice(0, -4))) {
  fs.rmSync(TMP, { recursive: true, force: true }); fs.mkdirSync(TMP);
  if (spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', DIR + name + '.mp4', TMP + '%03d.png'], { stdio: 'inherit' }).status) throw new Error('ffmpeg ' + name);
  const frames = []; for (const f of fs.readdirSync(TMP).sort()) frames.push(await key(TMP + f));
  let best = { d: 1e9 };
  for (let P = 10; P <= 36; P++) for (let s = 10; s + P + 1 < frames.length; s++) { const d = (diff(frames[s], frames[s + P]) + diff(frames[s + 1], frames[s + P + 1])) * (1 + Math.max(0, 16 - P) * 0.04); if (d < best.d) best = { d, s, P }; }
  const n = Math.min(MOST, best.P), use = Array.from({ length: n }, (_, i) => frames[best.s + Math.floor((i * best.P) / n)]);
  let l = S, t = S, r = 0, b = 0;
  for (const f of use) for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (f[(y * S + x) * 4 + 3] > 60) { l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = Math.max(b, y); }
  const bx = { left: l, top: t, width: r - l + 1, height: b - t + 1 }, w = Math.round((bx.width * H) / bx.height), cells = [];
  for (let i = 0; i < n; i++) cells.push({ input: await sharp(use[i], { raw: { width: S, height: S, channels: 4 } }).extract(bx).resize(w, H, { fit: 'fill' }).png().toBuffer(), left: i * w, top: 0 });
  await sharp({ create: { width: w * n, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite(cells).webp({ quality: 84, alphaQuality: 90 }).toFile(`public/life/${name}-walk.webp`);
  meta[name] = { n, w, h: H, seconds: +(best.P / 16).toFixed(2) };
  console.log(name, 'loop', best.P, 'frames from', best.s, 'seam', best.d.toFixed(1), 'kept', n);
}
fs.writeFileSync('src/lib/lifeSheets.ts', `// Made by _tools/build-life-walk.mjs: the walking strips of public/life.\nexport const LIFE_SHEETS: Record<string, { n: number; w: number; h: number; seconds: number }> = ${JSON.stringify(meta)};\n`);
