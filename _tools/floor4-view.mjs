// One or more pictures at 700 px wide with a 100 px grid in picture pixels (and the current table4 quad), to read corner positions off by eye.  node _tools/floor4-view.mjs out.png style/room [style/room ...]
import fs from 'node:fs';
import sharp from 'sharp';
const [out, ...keys] = process.argv.slice(2);
const T = JSON.parse(fs.readFileSync(new URL('../_data/house/floors2/table4.json', import.meta.url)));
const tiles = [];
for (const k of keys) {
  const f = `public/house/${k}.webp`; const m = await sharp(f).metadata(); const s = 700 / m.width, H = Math.round(m.height * s);
  let g = ''; for (let x = 0; x < m.width; x += 100) g += `<line x1="${x}" y1="0" x2="${x}" y2="${m.height}" stroke="#fff" stroke-width="1" opacity=".5"/><text x="${x + 3}" y="14" font-size="14" fill="#ff0">${x}</text>`;
  for (let y = 0; y < m.height; y += 100) g += `<line x1="0" y1="${y}" x2="${m.width}" y2="${y}" stroke="#fff" stroke-width="1" opacity=".5"/><text x="3" y="${y - 3}" font-size="14" fill="#ff0">${y}</text>`;
  const c = T[k]; const q = c ? `<polygon points="${c[0]},${c[1]} ${c[2]},${c[3]} ${c[4]},${c[5]} ${c[6]},${c[7]}" fill="none" stroke="#0f0" stroke-width="2"/>` : '';
  tiles.push(await sharp(await sharp(f).flatten({ background: '#6a2a6a' }).resize(700, H).png().toBuffer()).composite([{ input: Buffer.from(`<svg width="700" height="${H}" viewBox="0 0 ${m.width} ${m.height}" xmlns="http://www.w3.org/2000/svg">${g}${q}</svg>`) }]).png().toBuffer());
}
const hs = await Promise.all(tiles.map(async (t) => (await sharp(t).metadata()).height));
await sharp({ create: { width: 700 * tiles.length, height: Math.max(...hs), channels: 3, background: '#000' } }).composite(tiles.map((input, i) => ({ input, left: i * 700, top: 0 }))).png().toFile(out);
