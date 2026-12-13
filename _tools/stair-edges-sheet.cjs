// Contact sheets of the spiral stairwell pictures with the four floor edges named (UL UR LR LL) on each:  node _tools/stair-edges-sheet.cjs <w|wd> <out.png> <style> <style> ...   (each style's back then front picture)
const sharp = require('sharp');
const KX = 0.866, KY = 0.5, CELL = 168, S = 400 / (KX * CELL), OX = 512, OY = 330;
const P = (x, y, z = 0) => [OX + (x - y) * KX * S, OY + (x + y) * KY * S - z * S];
(async () => {
  const [kind, out, ...styles] = process.argv.slice(2), cells = [];
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const T = P(0, 0), R = P(CELL, 0), B = P(CELL, CELL), L = P(0, CELL);
  const lab = [['UL', mid(T, L)], ['UR', mid(T, R)], ['LR', mid(R, B)], ['LL', mid(L, B)]];
  for (const st of styles) for (const o of ['back', 'front']) {
    const img = await sharp('public/house/' + st + '/stair-' + kind + '-' + o + '.webp').flatten({ background: '#334' }).resize(1024, 820, { fit: 'fill' }).png().toBuffer();
    const svg = '<svg width="1024" height="820" xmlns="http://www.w3.org/2000/svg"><polygon points="' + [T, R, B, L].map((p) => p.join(',')).join(' ') + '" fill="none" stroke="#0f0" stroke-width="3"/>' + lab.map(([n, p]) => '<text x="' + p[0] + '" y="' + p[1] + '" fill="#ff0" stroke="#000" stroke-width="3" paint-order="stroke" font-size="46" font-weight="bold" text-anchor="middle">' + n + '</text>').join('') + '<text x="20" y="50" fill="#fff" stroke="#000" stroke-width="4" paint-order="stroke" font-size="50" font-weight="bold">' + st + ' ' + o + '</text></svg>';
    const ov = await sharp(Buffer.from(svg)).resize(1024, 820).png().toBuffer();
    cells.push(await sharp(await sharp(img).composite([{ input: ov }]).png().toBuffer()).resize(480, 384).png().toBuffer());
  }
  const cols = 4;
  await sharp({ create: { width: 480 * cols, height: 384 * Math.ceil(cells.length / cols), channels: 3, background: '#222' } }).composite(cells.map((b, i) => ({ input: b, left: (i % cols) * 480, top: Math.floor(i / cols) * 384 }))).png().toFile(out);
})();
