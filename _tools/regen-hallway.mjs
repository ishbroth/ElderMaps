// Repaints one style's hallway to the quality of that style's rooms, keeping the old picture's shape (outline, floor edges) so no measurement changes.
//   node _tools/regen-hallway.mjs <style>      the old picture is kept in _data/house/old-hallways
import fs from 'node:fs';
import sharp from 'sharp';
const style = process.argv[2], dir = `public/house/${style}`;
const env = Object.fromEntries(fs.readFileSync('.env.local', 'utf8').split(/\r?\n/).filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]));
fs.mkdirSync('_data/house/old-hallways', { recursive: true });
const keep = `_data/house/old-hallways/${style}-hallway-before.webp`;
if (!fs.existsSync(keep)) fs.copyFileSync(`${dir}/hallway.webp`, keep);
const part = async (f) => ({ inlineData: { mimeType: 'image/png', data: (await sharp(f).flatten({ background: '#ff00ff' }).png().toBuffer()).toString('base64') } });
const text = 'The FIRST picture is an empty corridor shell from a game, seen from above at an angle: two walls and a floor, on solid magenta. Repaint it with the richness, crisp detail and lighting quality of the rooms in the SECOND and THIRD pictures, which are the same building. Keep the FIRST picture\'s shape EXACTLY: the same outline, the same floor corners, the same line where each wall meets the floor, the same wall height, same camera. The walls: sculpted living fungus with fine ridges, veins and gills, small glowing blue and amber mushrooms and a few hanging dried herbs, spread EVENLY along the whole length (the wall is cut into pieces and repeated, so no big centrepiece). The floor: the same finely veined woven fungal floor as the rooms, even all over, running cleanly into the foot of both walls. No doors, no doorways, no windows, no furniture, no people, no text. The background stays flat solid magenta.';
const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-3-pro-image:generateContent?key=${env.GEMINI_API_KEY}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ parts: [await part(keep), await part(`${dir}/living.webp`), await part(`${dir}/entry.webp`), { text }] }], generationConfig: { responseModalities: ['TEXT', 'IMAGE'] } }) });
const j = await res.json(), img = j.candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
if (!img) { console.log('no image', JSON.stringify(j).slice(0, 200)); process.exit(1); }
fs.writeFileSync(`_data/house/raw/${style}-hallway-new.png`, Buffer.from(img.inlineData.data, 'base64'));
const { data, info } = await sharp(Buffer.from(img.inlineData.data, 'base64')).resize(1024, 820, { fit: 'fill' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const old = await sharp(keep).resize(1024, 820, { fit: 'fill' }).ensureAlpha().raw().toBuffer();
for (let i = 0; i < data.length; i += 4) data[i + 3] = old[i + 3];   // (cut to the old outline: the shape cannot drift)
fs.writeFileSync(`${dir}/hallway.webp`, await sharp(data, { raw: info }).webp({ quality: 90, alphaQuality: 95 }).toBuffer());
console.log('wrote', style, 'hallway', (await sharp(keep).metadata()).width);
