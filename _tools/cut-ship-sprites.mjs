// Cuts the ship sheets of make-ship-sprites.mjs into public/ships/<name>-<view>.webp (views e, se, s, ne, n: the game mirrors e, se and ne for the other side) and public/ships/ships.json
// (size, the point of the hull that sits on the route, and where the sail that carries the city's shield is).   node _tools/cut-ship-sprites.mjs
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const ROOT = path.resolve(import.meta.dirname, '..'), IN = path.join(ROOT, '_data', 'ships'), OUT = path.join(ROOT, 'public', 'ships');
fs.mkdirSync(OUT, { recursive: true });
const CELLS = { e: [0, 0], se: [1, 0], s: [2, 0], ne: [0, 1], n: [1, 1] };
// the mainsail of each view, measured on the sheet shown 1500 wide: [middle x, middle y, width of the shield]
const SAILS = {
  galleon: { e: [213, 305, 62], se: [697, 305, 60], s: [1253, 308, 66], ne: [262, 756, 48], n: [750, 772, 66] },
  cog: { e: [263, 235, 100], se: [755, 228, 105], s: [1254, 195, 115], ne: [268, 655, 92], n: [750, 672, 110] },
};
const SCALE = 0.45, all = {};
for (const [name, sails] of Object.entries(SAILS)) {
  const src = path.join(IN, name + '.png'), meta = await sharp(src).metadata(), up = meta.width / 1500, cw = meta.width / 3, ch = meta.height / 2, inset = Math.round(cw * 0.012);
  all[name] = {};
  for (const [view, [c, r]] of Object.entries(CELLS)) {
    const left = Math.round(c * cw) + inset, top = Math.round(r * ch) + inset, width = Math.floor(cw) - 2 * inset, height = Math.floor(ch) - 2 * inset;
    const px = await sharp(src).extract({ left, top, width, height }).ensureAlpha().raw().toBuffer();
    let x0 = width, x1 = 0, y0 = height, y1 = 0;
    for (let i = 0; i < width * height; i++) {
      const o = i * 4, m = Math.min(px[o], px[o + 2]) - px[o + 1];
      if (m > 25) { px[o + 3] = Math.round(255 * Math.max(0, Math.min(1, 1 - (m - 40) / 130))); const take = Math.min(m, 255) * 0.92; px[o] = Math.max(0, px[o] - take); px[o + 2] = Math.max(0, px[o + 2] - take); }   // (the magenta goes, and its stain on the edges)
      if (px[o + 3] > 60) { const x = i % width, y = (i - x) / width; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1, w = Math.round(bw * SCALE), h = Math.round(bh * SCALE);
    await sharp(px, { raw: { width, height, channels: 4 } }).extract({ left: x0, top: y0, width: bw, height: bh }).resize(w, h).webp({ quality: 90, alphaQuality: 95 }).toFile(path.join(OUT, `${name}-${view}.webp`));
    const [sx, sy, sw] = sails[view];
    all[name][view] = { w, h, sx: Math.round((sx * up - left - x0) * SCALE), sy: Math.round((sy * up - top - y0) * SCALE), sw: Math.round(sw * up * SCALE) };
  }
}
fs.writeFileSync(path.join(OUT, 'ships.json'), JSON.stringify(all));
console.log(JSON.stringify(all));
