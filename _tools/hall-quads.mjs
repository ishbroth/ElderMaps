// Draws the floor quadrilateral the game uses for each style's hallway picture over the picture, to see which are tilted: node _tools/hall-quads.mjs <out.jpg> style [style ...]
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const ROOT = path.resolve(import.meta.dirname, '..');
const [out, ...st] = process.argv.slice(2);
const src = fs.readFileSync(path.join(ROOT, 'src', 'lib', 'houseFloors.ts'), 'utf8');
const W = 400, H = 400, c = [];
for (let i = 0; i < st.length; i++) {
  const m = new RegExp('"' + st[i] + '/hallway": *\\[([^\\]]+)\\]').exec(src); if (!m) { console.log('none', st[i]); continue; }
  const t = m[1].split(',').map(Number), L = [t[0], t[1]], R = [t[4], t[5]], F = [t[6], t[7]], B = [L[0] + R[0] - F[0], L[1] + R[1] - F[1]];
  const file = path.join(ROOT, 'public', 'house', st[i], 'hallway.webp'); const meta = await sharp(file).metadata(); const k = W / meta.width, hh = Math.round(meta.height * k);
  const svg = `<svg width="${W}" height="${hh}" xmlns="http://www.w3.org/2000/svg"><polygon points="${[L, B, R, F].map((p) => p[0] * k + ',' + p[1] * k).join(' ')}" fill="none" stroke="#0f0" stroke-width="3"/><circle cx="${B[0] * k}" cy="${B[1] * k}" r="5" fill="#f0f"/></svg>`;
  const img = await sharp(file).flatten({ background: '#445' }).resize(W, hh).composite([{ input: Buffer.from(svg) }]).png().toBuffer();
  c.push({ input: await sharp(img).resize(W, H, { fit: 'contain', background: '#223' }).toBuffer(), left: (i % 3) * W, top: Math.floor(i / 3) * H });
  console.log(st[i], t.join(','), meta.width, meta.height);
}
await sharp({ create: { width: W * 3, height: H * Math.ceil(st.length / 3), channels: 3, background: '#000' } }).composite(c).jpeg({ quality: 84 }).toFile(out);
