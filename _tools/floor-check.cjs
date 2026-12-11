// Draws the measured floor of room pictures over them (green: the floor as measured; dashed magenta: the guide's square diamond):  node _tools/floor-check.cjs breton/bedroom breton/bathroom ...  -> %TEMP%/floors.png
const sharp = require('sharp'), fs = require('fs');
const src = fs.readFileSync('src/lib/houseFloors.ts', 'utf8');
(async () => {
  const names = process.argv.slice(2), cells = [];
  for (const n of names) {
    const m = new RegExp('"' + n + '": \\[([^\\]]+)\\]').exec(src);
    if (!m) { console.log('none', n); continue; }
    const t = m[1].split(',').map(Number);
    const L = [t[0], t[1]], R = [t[4], t[5]], F = [t[6], t[7]], B = [t[0] + t[4] - t[6], t[1] + t[5] - t[7]];
    const img = await sharp('public/house/' + n + '.webp').flatten({ background: '#334' }).resize(1024, 820, { fit: 'fill' }).png().toBuffer();
    const pts = [L, B, R, F].map((p) => p.join(',')).join(' ');
    const svg = `<svg width="1024" height="820" xmlns="http://www.w3.org/2000/svg"><polygon points="${pts}" fill="none" stroke="#0f0" stroke-width="3"/><polygon points="112,560 512,360 912,560 512,760" fill="none" stroke="#f0f" stroke-width="2" stroke-dasharray="8 6"/></svg>`;
    cells.push(await sharp(await sharp(img).composite([{ input: await sharp(Buffer.from(svg)).resize(1024, 820, { fit: 'fill' }).png().toBuffer() }]).png().toBuffer()).resize(640, 512).png().toBuffer());
  }
  const cols = Math.min(3, cells.length);
  await sharp({ create: { width: 640 * cols, height: 512 * Math.ceil(cells.length / cols), channels: 3, background: '#222' } }).composite(cells.map((b, i) => ({ input: b, left: (i % cols) * 640, top: Math.floor(i / cols) * 512 }))).png().toFile((process.env.TEMP || '.') + '/floors.png');
})();
