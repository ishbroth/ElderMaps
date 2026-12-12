// Repaints a finished stairwell picture of one style in ANOTHER style's materials, keeping its shape exactly (Gemini sees the finished picture and the new style's own rooms):
//   node _tools/restyle-from.mjs <fromStyle> <toStyle> <variant>      e.g. redoran hlaalu u-back      (WRITE=1 puts it in public/house/<toStyle>/; the picture's own outline is the cut)
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const ROOT = path.resolve(import.meta.dirname, '..');
const OUT = path.join(ROOT, '_data', 'house', 'restyle'); fs.mkdirSync(OUT, { recursive: true });
const env = Object.fromEntries(fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').split(/\r?\n/).filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]));
const KEY = process.env.GEMINI_API_KEY || env.GEMINI_API_KEY;
const model = process.env.GEMINI_MODEL || 'gemini-3-pro-image';
const src = fs.readFileSync(path.join(ROOT, '_tools', 'gen-house-batch.mjs'), 'utf8');
const STYLES = new Function('return ' + src.slice(src.indexOf('const STYLES = {') + 'const STYLES = '.length, src.indexOf('\n};', src.indexOf('const STYLES = {')) + 2))();
const [from, to, variant] = process.argv.slice(2);
if (!KEY || !STYLES[to] || !variant) { console.log('usage: <from> <to> <variant>'); process.exit(1); }
const srcFile = path.join(ROOT, 'public', 'house', from, `stair-${variant}.webp`);
const png = async (f, w) => (await sharp(f).flatten({ background: '#202020' }).resize(w, w, { fit: 'inside' }).png().toBuffer()).toString('base64');
const shape = await png(srcFile, 1024);
const refs = await Promise.all(['living', 'hallway', 'bedroom'].map((n) => png(path.join(ROOT, 'public', 'house', to, `${n}.webp`), 700)));
const prompt = `The FIRST picture is a finished stairwell whose SHAPE is final and must not change at all: every step, both flights, the landing, the walls, the railings, the outline, the number of steps and their size stay exactly where they are, from the same viewpoint. The OTHER pictures are finished rooms of a house in ${STYLES[to]}. Repaint the first picture so it is made of THAT style's materials: use exactly the wood, plaster, stone, colours, trim, lamps and painterly rendering of those rooms instead of the first picture's own materials, as though the same architect had built it in that house. Keep it EMPTY: no furniture, no rugs, no crates, no people, no text, no new doors, windows or openings. Keep the flat dark background flat. Output one picture of the same size.`;
const parts = [{ text: prompt }, { inlineData: { mimeType: 'image/png', data: shape } }, ...refs.map((d) => ({ inlineData: { mimeType: 'image/png', data: d } }))];
const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${KEY}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ parts }], generationConfig: { responseModalities: ['IMAGE'] } }) });
const j = await r.json();
const img = j.candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
if (!img) { console.log('no image', JSON.stringify(j).slice(0, 200)); process.exit(1); }
const raw = Buffer.from(img.inlineData.data, 'base64');
const tag = process.env.TAG ? '-' + process.env.TAG : '';
fs.writeFileSync(path.join(OUT, `${to}-${variant}${tag}.png`), raw);
// cut to the finished picture's own outline
const a = await sharp(srcFile).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const pic = await sharp(raw).resize(a.info.width, a.info.height, { fit: 'fill' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
for (let i = 0; i < a.info.width * a.info.height; i++) pic.data[i * 4 + 3] = a.data[i * 4 + 3];
const webp = await sharp(pic.data, { raw: pic.info }).webp({ quality: 90, alphaQuality: 95 }).toBuffer();
fs.writeFileSync(path.join(OUT, `${to}-${variant}${tag}.webp`), webp);
if (process.env.WRITE) fs.writeFileSync(path.join(ROOT, 'public', 'house', to, `stair-${variant}.webp`), webp);
console.log('done', to, variant, tag);
