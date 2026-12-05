// The pictures whose floor the detector could not measure: a sheet with a grid (every 100 px) to set their corners by eye.   node _tools/floor-bad.mjs <out.png>
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const ROOT = path.resolve(import.meta.dirname, '..');
const bad = ['breton/game', 'breton/garden', 'dwarven/hallway', 'dwarven/garden', 'hlaalu/workshop', 'imperial/hallway', 'imperial/workshop', 'khajiit/workshop', 'oblivion/hallway', 'oblivion/entertainment', 'oblivion/game', 'oblivion/garden', 'orcish/hallway', 'orcish/entry', 'telvanni/workshop', 'telvanni/entry'];
const tiles = [];
for (const b of bad) {
  const file = path.join(ROOT, 'public', 'house', ...b.split('/')) + '.webp';
  const m = await sharp(fs.readFileSync(file)).metadata();
  let g = ''; for (let x = 0; x <= m.width; x += 100) g += `<line x1="${x}" y1="0" x2="${x}" y2="${m.height}" stroke="#0f0" stroke-width="2"/><text x="${x + 4}" y="40" font-size="36" fill="#0f0">${x}</text>`;
  for (let y = 0; y <= m.height; y += 100) g += `<line x1="0" y1="${y}" x2="${m.width}" y2="${y}" stroke="#0af" stroke-width="2"/><text x="4" y="${y - 4}" font-size="36" fill="#0af">${y}</text>`;
  const svg = `<svg width="512" height="${Math.round(m.height * 512 / m.width)}" viewBox="0 0 ${m.width} ${m.height}" xmlns="http://www.w3.org/2000/svg">${g}<text x="${m.width / 2 - 200}" y="${m.height - 20}" font-size="60" fill="#fff">${b}</text></svg>`;
  tiles.push(await sharp(await sharp(fs.readFileSync(file)).flatten({ background: '#303030' }).resize(512).png().toBuffer()).composite([{ input: Buffer.from(svg) }]).png().toBuffer());
  console.log(b, m.width, m.height);
}
const cols = 4, rowsN = Math.ceil(tiles.length / cols), h = 420;
await sharp({ create: { width: 512 * cols, height: h * rowsN, channels: 3, background: '#000' } }).composite(tiles.map((input, i) => ({ input, left: (i % cols) * 512, top: Math.floor(i / cols) * h }))).png().toFile(process.argv[2]);
