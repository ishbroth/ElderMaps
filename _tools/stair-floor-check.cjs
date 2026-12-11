// Draws the floor the game assumes (the guide's cell diamond) over the stairwell pictures of a style:  node _tools/stair-floor-check.cjs argonian u-back u-front ud-back ud-front  -> %TEMP%/stairfloors.png
const sharp = require('sharp');
const KX = 0.866, KY = 0.5, CELL = 168, S = 400 / (KX * CELL), OX = 512, OY = 330;
const P = (x, y, z = 0, s = S, o = [OX, OY]) => [o[0] + (x - y) * KX * s, o[1] + (x + y) * KY * s - z * s];
(async () => {
  const [style, ...vars] = process.argv.slice(2), cells = [];
  for (const v of vars) {
    const img = await sharp('public/house/' + style + '/stair-' + v + '.webp').flatten({ background: '#334' }).resize(1024, 820, { fit: 'fill' }).png().toBuffer();
    const corr = /^s[ud]-/.test(v);   // (the straight stairwells: the corridor, 168 by 60, at the corridor scale)
    const fl = (corr ? [P(0, 0, 0, 4.3, [311, 232]), P(168, 0, 0, 4.3, [311, 232]), P(168, 60, 0, 4.3, [311, 232]), P(0, 60, 0, 4.3, [311, 232])] : [P(0, 0), P(CELL, 0), P(CELL, CELL), P(0, CELL)]).map((p) => p.map((n) => n.toFixed(1)).join(',')).join(' ');
    const svg = '<svg width="1024" height="820" xmlns="http://www.w3.org/2000/svg"><polygon points="' + fl + '" fill="none" stroke="#0f0" stroke-width="3"/></svg>';
    const ov = await sharp(Buffer.from(svg)).resize(1024, 820, { fit: 'fill' }).png().toBuffer();
    cells.push(await sharp(await sharp(img).composite([{ input: ov }]).png().toBuffer()).resize(640, 512).png().toBuffer());
  }
  const cols = Math.min(2, cells.length);
  await sharp({ create: { width: 640 * cols, height: 512 * Math.ceil(cells.length / cols), channels: 3, background: '#222' } }).composite(cells.map((b, i) => ({ input: b, left: (i % cols) * 640, top: Math.floor(i / cols) * 512 }))).png().toFile((process.env.TEMP || '.') + '/stairfloors.png');
})();
