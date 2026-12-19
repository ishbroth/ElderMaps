// A corridor stairwell picture with lines of equal distance along the corridor (u, in picture pixels from the back corner A), to choose where to cut:
//   node _tools/stair-grid.mjs <style> <variant ...> -> _data/atlas-bake/check/grid-<style>.jpg   (variants side by side)
import path from 'node:path';
import sharp from 'sharp';
const ROOT = path.resolve(import.meta.dirname, '..');
const [style, ...variants] = process.argv.slice(2);
const A = [311, 232];
const svg = ['<svg width="1024" height="820" xmlns="http://www.w3.org/2000/svg">'];
for (let u = 0; u <= 720; u += 60) { const p0 = [A[0] + u * 0.866, A[1] + u * 0.5], p1 = [p0[0] - 260 * 0.866, p0[1] + 260 * 0.5]; svg.push(`<line x1="${p0[0]}" y1="${p0[1]}" x2="${p1[0]}" y2="${p1[1]}" stroke="#0ff" stroke-width="1"/><text x="${p0[0] + 3}" y="${p0[1] - 3}" fill="#ff0" font-size="16">${u}</text>`); }
svg.push('</svg>');
const grid = await sharp(Buffer.from(svg.join(''))).resize(1024, 820, { fit: 'fill' }).png().toBuffer();
const cells = [];
for (const v of variants) {
  const base = await sharp(path.join(ROOT, 'public', 'house', style, `stair-${v}.webp`)).flatten({ background: '#3a2a1a' }).resize(1024, 820, { fit: 'fill' }).png().toBuffer();
  cells.push(await sharp(base).composite([{ input: grid, left: 0, top: 0 }]).resize(700, 560).jpeg({ quality: 88 }).toBuffer());
}
await sharp({ create: { width: 710 * cells.length, height: 560, channels: 3, background: '#222' } }).composite(cells.map((b, i) => ({ input: b, left: i * 710, top: 0 }))).jpeg({ quality: 88 }).toFile(path.join(ROOT, '_data', 'atlas-bake', 'check', `grid-${style}.jpg`));
console.log('wrote grid-' + style + '.jpg');
