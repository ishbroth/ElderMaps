// Paints a stairwell TOP as a real room of the style: the floor of an upper room with an opening in it where the stairs go down (you are standing on the floor above, and do not see far down the stairs).
//   node _tools/gen-stair-top-room.mjs <style> <back|front> [bottomVariant=w]      -> public/house/<style>/stair-<bottomVariant>d-<open>.webp   (WRITE=1; the old one is kept in _data/house/old-stairs, a copy goes to _data/house/top-tests/)
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { renderStair } from './stair-render.mjs';
const ROOT = path.resolve(import.meta.dirname, '..');
const env = Object.fromEntries(fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').split(/\r?\n/).filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]));
const KEY = process.env.GEMINI_API_KEY || env.GEMINI_API_KEY;
const model = process.env.GEMINI_MODEL || 'gemini-3-pro-image';
const src = fs.readFileSync(path.join(ROOT, '_tools', 'gen-house-batch.mjs'), 'utf8');
const STYLES = new Function('return ' + src.slice(src.indexOf('const STYLES = {') + 'const STYLES = '.length, src.indexOf('\n};', src.indexOf('const STYLES = {')) + 2))();
const [style, open = 'back', bv = 'w'] = process.argv.slice(2);
if (!KEY || !STYLES[style]) { console.log('usage: <style> <back|front> [w|u]'); process.exit(1); }
const png = async (f, w) => (await sharp(f).flatten({ background: '#202020' }).resize(w, w, { fit: 'inside' }).png().toBuffer()).toString('base64');
const guide = (await renderStair(process.env.CORNER ? 'topc' : 'top', open)).png;
const refs = [await png(path.join(ROOT, 'public', 'house', style, 'hallway.webp'), 760), await png(path.join(ROOT, 'public', 'house', style, `stair-${bv}-${open}.webp`), 760)];
const prompt = `Draw a cut-away isometric room of the upper floor of a house in ${STYLES[style]}, as the second picture's hallway (same walls, same floor, same materials, same light and painterly look). The FIRST picture is the exact shape: a floor with ONE large rectangular opening in it, a small flat landing of floor at the entrance edge, and two plain walls behind. Keep that shape exactly. The staircase comes up out of the opening at the LEFT CORNER of the room, where the two left edges of the floor meet: the flat landing is an L along both left edges, the top step meets the landing in that corner, and the steps descend away from the corner into the opening. STRICT RULE: this is the view from the floor ABOVE, so you only see a PEEK of the top few steps of the stair coming up out of the darkness of the opening, level with or BELOW the floor; NOTHING of the staircase stands above the floor: no central column, no steps, no handrail posts and no spiral rise above the floor line, and the rest of the stair fades down into black shadow. IMPORTANT: no railing, balcony or balustrade is drawn along the landing or across the place where the stair arrives; the railing runs only along the other, far edges of the opening. (Old wording, ignore the side it names:  its top step meets the floor right at the landing strip along the entrance edge (the upper-left edge in this picture when it is the back view, the lower-right edge when it is the front view), so someone climbing the stairs steps off onto the landing facing the same side of the room they entered from on the floor below; the steps descend away from that landing edge into the opening. The opening is where a staircase goes down to the floor below: you stand on the floor above, so you only see the top of the stair at the landing (the first step or two, with the style's railing or balustrade along the edge of the opening, in the style of the THIRD picture's staircase) and then the rest of the opening falls away into shadow; you do not see far down. The walls are plain solid marble-or-stone walls of the style with NO WINDOWS AT ALL and no glass or curtains: no doors, no windows, no balconies, no arches. A few small props at the edge are fine. ${process.env.EXTRA ?? ''} Realistic high-fantasy game render, rich textures, soft warm light. Keep the flat magenta background flat magenta and add nothing outside the outline.`;
const parts = [{ text: prompt }, { inlineData: { mimeType: 'image/png', data: guide.toString('base64') } }, ...refs.map((d) => ({ inlineData: { mimeType: 'image/png', data: d } }))];
const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${KEY}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ parts }], generationConfig: { responseModalities: ['IMAGE'] } }) });
const j = await r.json();
const img = j.candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
if (!img) { console.log('no image', JSON.stringify(j).slice(0, 200)); process.exit(1); }
const rawPic = Buffer.from(img.inlineData.data, 'base64');
const tests = path.join(ROOT, '_data', 'house', 'top-tests'); fs.mkdirSync(tests, { recursive: true });
// cut to the guide's outline
const g = await sharp(guide).resize(1024, 820, { fit: 'fill' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const pic = await sharp(rawPic).resize(1024, 820, { fit: 'fill' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
for (let i = 0; i < 1024 * 820; i++) { const rr = g.data[i * 4], gg = g.data[i * 4 + 1], bb = g.data[i * 4 + 2]; pic.data[i * 4 + 3] = Math.min(rr, bb) - gg > 120 ? 0 : 255; }
const webp = await sharp(pic.data, { raw: pic.info }).webp({ quality: 90, alphaQuality: 95 }).toBuffer();
fs.writeFileSync(path.join(tests, `${style}-${bv}d-${open}.webp`), webp);
if (process.env.WRITE) { const f = path.join(ROOT, 'public', 'house', style, `stair-${bv}d-${open}.webp`), keep = path.join(ROOT, '_data', 'house', 'old-stairs', `${style}-stair-${bv}d-${open}.webp`); if (fs.existsSync(f) && !fs.existsSync(keep)) fs.copyFileSync(f, keep); fs.writeFileSync(f, webp); }
console.log('done', style, open);
