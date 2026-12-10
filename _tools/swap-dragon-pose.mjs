// Puts a painted pose (on magenta) in place of one of the dragon's pictures: cut out, trimmed and sized to the same width as the picture it replaces (the old one is kept in _data/art-backups/dragon-poses-v1).
//   node _tools/swap-dragon-pose.mjs <painted png> <target file in public/combat/enemies>
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const ROOT = path.resolve(import.meta.dirname, '..');
const [src, targetName] = process.argv.slice(2);
const target = path.join(ROOT, 'public', 'combat', 'enemies', targetName);
const old = await sharp(fs.readFileSync(target)).metadata();
const { data, info } = await sharp(src).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
for (let p = 0; p < data.length; p += 4) { const r = data[p], g = data[p + 1], b = data[p + 2], mag = Math.min(r, b) - g; if (mag > 90) data[p + 3] = 0; else if (mag > 40) { data[p + 3] = Math.round((255 * (90 - mag)) / 50); data[p] = Math.min(r, g + 40); data[p + 2] = Math.min(b, g + 40); } }
const buf = await sharp(data, { raw: info }).trim().resize({ width: old.width }).webp({ quality: 90, alphaQuality: 95 }).toBuffer();
fs.writeFileSync(target, buf);
const m = await sharp(buf).metadata(); console.log(targetName, 'was', old.width, old.height, 'now', m.width, m.height);
