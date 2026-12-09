// Cuts the painted wingbeat frames (_data/dragon-anim/<name>/fNN.png, on magenta) out of their background, crops all of them to one common box (so the dragon stays put from frame to frame) at the same
// size as the dragon's side picture (dragonq-11), and writes public/combat/enemies/dragonf-N.webp; adds the set "dragonf" to public/combat/manifest.json.
//   node _tools/process-dragon-flap.mjs <name> <skip frame numbers, comma separated>
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const ROOT = path.resolve(import.meta.dirname, '..');
const [name, skipS = ''] = process.argv.slice(2);
const skip = new Set(skipS.split(',').filter(Boolean).map(Number));
const dir = path.join(ROOT, '_data', 'dragon-anim', name);
const files = fs.readdirSync(dir).filter((f) => /^f\d+\.png$/.test(f)).sort().filter((f) => !skip.has(Number(f.slice(1, 3))));
const keyed = [];
for (const f of files) {
  const { data, info } = await sharp(path.join(dir, f)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let p = 0; p < data.length; p += 4) {
    const r = data[p], g = data[p + 1], b = data[p + 2], mag = Math.min(r, b) - g;
    if (mag > 90) data[p + 3] = 0;
    else if (mag > 40) { data[p + 3] = Math.round((255 * (90 - mag)) / 50); data[p] = Math.min(r, g + 40); data[p + 2] = Math.min(b, g + 40); }
  }
  keyed.push({ data, info });
}
const W = keyed[0].info.width, H = keyed[0].info.height;
const bbox = (d) => { let x0 = W, y0 = H, x1 = 0, y1 = 0; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } return { x0, y0, x1, y1 }; };
const boxes = keyed.map((k) => bbox(k.data));
const u = { x0: Math.min(...boxes.map((b) => b.x0)), y0: Math.min(...boxes.map((b) => b.y0)), x1: Math.max(...boxes.map((b) => b.x1)), y1: Math.max(...boxes.map((b) => b.y1)) };
const ref = path.join(ROOT, 'public', 'combat', 'enemies', 'dragonq-11.webp');
const nw = (await sharp(ref).metadata()).width;
const mid = boxes[Math.min(3, boxes.length - 1)];
const s = nw / (mid.x1 - mid.x0 + 1);
const outW = Math.round((u.x1 - u.x0 + 1) * s);
const frames = [];
for (let i = 0; i < keyed.length; i++) {
  const file = `enemies/dragonf-${i}.webp`;
  const buf = await sharp(keyed[i].data, { raw: keyed[i].info }).extract({ left: u.x0, top: u.y0, width: u.x1 - u.x0 + 1, height: u.y1 - u.y0 + 1 }).resize({ width: outW }).webp({ quality: 88, alphaQuality: 95 }).toBuffer();
  fs.writeFileSync(path.join(ROOT, 'public', 'combat', file), buf);
  const m = await sharp(buf).metadata(); frames.push({ file, w: m.width, h: m.height });
}
const mf = path.join(ROOT, 'public', 'combat', 'manifest.json');
const man = JSON.parse(fs.readFileSync(mf, 'utf8')); man.enemies.dragonf = { frames };
fs.writeFileSync(mf, JSON.stringify(man));
console.log('frames', frames.length, outW, frames[0].h);
