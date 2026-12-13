// Asks the painter for the SAME finished spiral stairwell seen from a camera turned a quarter turn, so its lowest step lies on another edge:  node _tools/turn-stair.mjs <style> <back|front> [cw|ccw]  -> _data/house/turned/<style>-<open>-<dir>.webp
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const ROOT = path.resolve(import.meta.dirname, '..');
const env = Object.fromEntries(fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').split(/\r?\n/).filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]));
const KEY = process.env.GEMINI_API_KEY || env.GEMINI_API_KEY, model = process.env.GEMINI_MODEL || 'gemini-3-pro-image';
const [style, open = 'back', dir = 'ccw'] = process.argv.slice(2);
const OUT = path.join(ROOT, '_data', 'house', 'turned'); fs.mkdirSync(OUT, { recursive: true });
const f = path.join(ROOT, 'public', 'house', style, `stair-w-${open}.webp`);
const pic = (await sharp(f).flatten({ background: '#202020' }).resize(1024, 820, { fit: 'fill' }).png().toBuffer()).toString('base64');
const prompt = `This picture shows a cut-away square room with a spiral staircase round a central column, seen from a corner at an isometric angle. Draw the SAME room and the SAME staircase (same materials, column, steps, railings, walls, floor and lighting) as seen after the camera has been turned a quarter turn ${dir === 'cw' ? 'clockwise' : 'counter-clockwise'} about the middle of the room, so that the stair's lowest step, which here lies along the lower-left edge of the floor, now lies along the UPPER-LEFT (far-left) edge of the floor instead, and the walls that stood behind are now at the sides. Keep the same size and framing, the same flat magenta background and the same plain walls (no doors, windows or balconies).`;
const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${KEY}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ parts: [{ text: prompt }, { inlineData: { mimeType: 'image/png', data: pic } }] }], generationConfig: { responseModalities: ['IMAGE'] } }) });
const j = await r.json(); const img = j.candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
if (!img) { console.log('no image', JSON.stringify(j).slice(0, 200)); process.exit(1); }
fs.writeFileSync(path.join(OUT, `${style}-${open}-${dir}.png`), Buffer.from(img.inlineData.data, 'base64')); console.log('done');
