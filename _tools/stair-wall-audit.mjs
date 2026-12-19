// Which painted stairwell pictures have BOTH back walls? (A picture is one image; the game takes the walls from it, so a picture painted with one wall leaves a bare edge.)
//   node _tools/stair-wall-audit.mjs [--json out.json]     -> for every style and picture: the share of the upper-left wall's and the upper-right wall's area that is painted
// The walls stand on the two back edges of the floor diamond (picture 1024 x 820, back corner at about (498,345), left corner (112,565), right corner (912,565), walls about 180 px high).
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const ROOT = path.resolve(import.meta.dirname, '..'), H = path.join(ROOT, 'public', 'house');
const styles = fs.readdirSync(H).filter((d) => fs.existsSync(path.join(H, d, 'stair-wd-front.webp')) || fs.existsSync(path.join(H, d, 'stair-ud-front.webp')) || fs.existsSync(path.join(H, d, 'stair-w-front.webp')));
const B = [498, 345], L = [112, 565], R = [912, 565], WH = 170;
const inPoly = (poly, x, y) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; } return c; };
const quadL = [B, L, [L[0], L[1] - WH], [B[0], B[1] - WH]], quadR = [B, R, [R[0], R[1] - WH], [B[0], B[1] - WH]];
const out = {};
for (const st of styles) for (const v of ['wd-front', 'wd-back', 'ud-front', 'ud-back', 'w-front', 'w-back', 'u-front', 'u-back']) {
  const f = path.join(H, st, `stair-${v}.webp`); if (!fs.existsSync(f)) continue;
  const { data, info } = await sharp(f).ensureAlpha().resize(1024, 820, { fit: 'fill' }).raw().toBuffer({ resolveWithObject: true });
  const cov = (quad) => { let n = 0, k = 0; for (let y = 150; y < 700; y += 3) for (let x = 100; x < 930; x += 3) { if (!inPoly(quad, x, y)) continue; n++; if (data[(y * info.width + x) * 4 + 3] > 200) k++; } return n ? k / n : 0; };
  (out[st] ??= {})[v] = { left: +cov(quadL).toFixed(2), right: +cov(quadR).toFixed(2) };
}
for (const [st, vs] of Object.entries(out)) console.log(st.padEnd(10), Object.entries(vs).map(([v, c]) => `${v}: L ${c.left.toFixed(2)} R ${c.right.toFixed(2)}${c.left < 0.5 || c.right < 0.5 ? ' <-- one wall short' : ''}`).join('   '));
const jf = process.argv.indexOf('--json'); if (jf > 0) fs.writeFileSync(process.argv[jf + 1], JSON.stringify(out, null, 1));

// the table the game reads: for each style and picture, which of the two back walls the picture leaves bare (as the picture is painted, not mirrored)
const ts = ['// Which back walls each painted stairwell picture leaves BARE (as painted, not mirrored): left = the upper-left wall, right = the upper-right wall.',
  '// Made by _tools/stair-wall-audit.mjs --ts (run it again when a picture is painted again). The game puts the style\'s own wall on a bare edge (House.tsx, stairPicture).',
  'export const BARE_WALLS: Record<string, Record<string, { left: boolean; right: boolean }>> = {'];
for (const [st, vs] of Object.entries(out)) ts.push('  ' + st + ': { ' + Object.entries(vs).map(([v, c]) => "'" + v + "': { left: " + (c.left < 0.5) + ', right: ' + (c.right < 0.5) + ' }').join(', ') + ' },');
ts.push('};', '');
if (process.argv.includes('--ts')) { fs.writeFileSync(path.join(ROOT, 'src', 'lib', 'stairWalls.ts'), ts.join('\n')); console.log('wrote src/lib/stairWalls.ts'); }
