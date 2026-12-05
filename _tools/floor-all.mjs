// Runs the floor detector over every style and room: writes src/lib/houseFloors.json and one contact sheet per style into _data/house/floors/.   node _tools/floor-all.mjs
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { detect, ALL } from './floor-detect.mjs';
const ROOT = path.resolve(import.meta.dirname, '..');
const styles = fs.readdirSync(path.join(ROOT, 'public', 'house')).filter((d) => fs.existsSync(path.join(ROOT, 'public', 'house', d, 'living.webp')));
const outDir = path.join(ROOT, '_data', 'house', 'floors'); fs.mkdirSync(outDir, { recursive: true });
const table = {};
for (const st of styles) {
  const tiles = [];
  for (const r of ALL) {
    const d = await detect(st, r);
    if (!d || d.bad) { if (d?.bad) console.log('bad', st, r); continue; }
    table[`${st}/${r}`] = [Math.round(d.xl), Math.round(d.xr), Math.round(d.yl), Math.round(d.back)];
    const q = 384 / d.W, Hs = Math.round(d.H * q);
    const svg = `<svg width="384" height="${Hs}" viewBox="0 0 ${d.W} ${d.H}" xmlns="http://www.w3.org/2000/svg"><polygon points="${d.xl},${d.yl} ${d.cx},${d.back} ${d.xr},${d.yl}" fill="none" stroke="#0f0" stroke-width="5"/><text x="20" y="70" font-size="70" fill="#fff">${r}</text></svg>`;
    tiles.push(await sharp(await sharp(fs.readFileSync(path.join(ROOT, 'public', 'house', st, `${r}.webp`))).flatten({ background: '#303030' }).resize(384, Hs).png().toBuffer()).composite([{ input: Buffer.from(svg) }]).png().toBuffer());
  }
  const cols = 4, rowsN = Math.ceil(tiles.length / cols), h = 310;
  await sharp({ create: { width: 384 * cols, height: h * rowsN, channels: 3, background: '#000' } }).composite(tiles.map((input, i) => ({ input, left: (i % cols) * 384, top: Math.floor(i / cols) * h }))).png().toFile(path.join(outDir, `${st}.png`));
  console.log('sheet', st, tiles.length);
}
fs.writeFileSync(path.join(ROOT, '_data', 'house', 'floors', 'table.json'), JSON.stringify(table));
console.log('rooms', Object.keys(table).length);
