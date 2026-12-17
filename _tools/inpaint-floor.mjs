// Paints plain floor into a hole of a finished stairwell picture with Gemini (one call): the area is shown as flat magenta in a crop, the model fills it with the floor, and only the hole (feathered) is taken back.
//   node _tools/inpaint-floor.mjs <in.webp> <out.webp> <left> <top> <width> <height> <poly as x,y;x,y... in the full picture> "<what the floor is>"
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const ROOT = path.resolve(import.meta.dirname, '..');
const env = Object.fromEntries(fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').split(/\r?\n/).filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]));
const KEY = process.env.GEMINI_API_KEY || env.GEMINI_API_KEY, model = process.env.GEMINI_MODEL || 'gemini-3-pro-image';
const [inF, outF, L, T, CW, CH, polyArg, what = 'cream marble floor with thin gold inlay lines'] = process.argv.slice(2);
const [left, top, cw, ch] = [L, T, CW, CH].map(Number);
const poly = polyArg.split(';').map((p) => p.split(',').map(Number));
const inside = (x, y) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) if ((poly[i][1] > y) !== (poly[j][1] > y) && x < ((poly[j][0] - poly[i][0]) * (y - poly[i][1])) / (poly[j][1] - poly[i][1]) + poly[i][0]) c = !c; return c; };
const { data, info } = await sharp(inF).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const W = info.width, H = info.height;
// the crop with the hole flat magenta
const crop = Buffer.alloc(cw * ch * 3), mask = new Uint8Array(cw * ch);
for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) { const i = ((y + top) * W + (x + left)) * 4, o = (y * cw + x) * 3, hole = inside(x + left, y + top); mask[y * cw + x] = hole ? 255 : 0; if (hole) { crop[o] = 255; crop[o + 1] = 0; crop[o + 2] = 255; } else { crop[o] = data[i]; crop[o + 1] = data[i + 1]; crop[o + 2] = data[i + 2]; } }
const png = await sharp(crop, { raw: { width: cw, height: ch, channels: 3 } }).png().toBuffer();
const prompt = `The picture is a crop of a finished isometric room. The flat MAGENTA area is a hole. Paint that hole as plain, flat, empty ${what}, continuing the floor around it exactly (same material, same light, the same perspective, the floor's own lines running on through it), with NOTHING standing on it: no stairs, no rails, no pit, no steps, no objects. Do not change anything outside the magenta area. Output the same picture at the same size.`;
const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${KEY}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ parts: [{ text: prompt }, { inlineData: { mimeType: 'image/png', data: png.toString('base64') } }] }], generationConfig: { responseModalities: ['IMAGE'] } }) });
const j = await r.json(); const img = j.candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
if (!img) { console.log('no image', JSON.stringify(j).slice(0, 200)); process.exit(1); }
const got = await sharp(Buffer.from(img.inlineData.data, 'base64')).resize(cw, ch, { fit: 'fill' }).removeAlpha().raw().toBuffer();
const soft = await sharp(Buffer.from(mask), { raw: { width: cw, height: ch, channels: 1 } }).blur(5).extractChannel(0).raw().toBuffer();
// match the fill's brightness to the floor round the hole
{ let ring = [0, 0, 0], rn = 0, fill = [0, 0, 0], fn = 0;
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) { const o = (y * cw + x) * 3, i = ((y + top) * W + (x + left)) * 4;
    if (mask[y * cw + x]) { for (let k = 0; k < 3; k++) fill[k] += got[o + k]; fn++; }
    else { let near = false; for (let d = 1; d <= 14 && !near; d += 4) if ((x + d < cw && mask[y * cw + x + d]) || (x - d >= 0 && mask[y * cw + x - d]) || (y + d < ch && mask[(y + d) * cw + x]) || (y - d >= 0 && mask[(y - d) * cw + x])) near = true;
      const lum = 0.3 * data[i] + 0.59 * data[i + 1] + 0.11 * data[i + 2]; if (near && lum > 150) { for (let k = 0; k < 3; k++) ring[k] += data[i + k]; rn++; } } }
  if (rn && fn) for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) { const o = (y * cw + x) * 3; for (let k = 0; k < 3; k++) got[o + k] = Math.max(0, Math.min(255, got[o + k] * (ring[k] / rn) / (fill[k] / fn))); } }
const out = Buffer.from(data);
for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) { const a = Math.min(1, soft[y * cw + x] / 255 * 1.3); if (!a) continue; const i = ((y + top) * W + (x + left)) * 4, o = (y * cw + x) * 3; for (let k = 0; k < 3; k++) out[i + k] = data[i + k] * (1 - a) + got[o + k] * a; out[i + 3] = 255; }
await sharp(out, { raw: { width: W, height: H, channels: 4 } }).webp({ quality: 92, alphaQuality: 95 }).toFile(outF);
console.log('wrote', outF);
