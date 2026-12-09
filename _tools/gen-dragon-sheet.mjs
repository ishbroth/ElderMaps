// Paints a sprite sheet of the dragon animated (a looping flight), from one of the dragon's own pictures as the look: _data/dragon-anim/<name>-<n>.png
//   node _tools/gen-dragon-sheet.mjs <name> <reference picture number in dragonq-N> <cols> <rows> "<what the frames show>"   [attempts]
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const ROOT = path.resolve(import.meta.dirname, '..');
const env = Object.fromEntries(fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').split(/\r?\n/).filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]));
const KEY = process.env.GEMINI_API_KEY || env.GEMINI_API_KEY;
const model = process.env.GEMINI_MODEL || 'gemini-3-pro-image';
const [name, refN, colsS, rowsS, what, attemptsS] = process.argv.slice(2);
const cols = Number(colsS), rows = Number(rowsS), attempts = Number(attemptsS || 1);
const OUT = path.join(ROOT, '_data', 'dragon-anim'); fs.mkdirSync(OUT, { recursive: true });
const ref = await sharp(path.join(ROOT, 'public', 'combat', 'enemies', `dragonq-${refN}.webp`)).resize(900, 700, { fit: 'inside' }).flatten({ background: '#ff00ff' }).png().toBuffer();
const prompt = `The attached picture is a black dragon with red-veined bat wings. Paint a SPRITE SHEET of this SAME dragon (exactly the same look: black scaled body, long neck, horned head, red-veined wing membranes, long tail) as ${cols * rows} animation frames in a grid of ${cols} columns by ${rows} rows of EQUAL square cells, read left to right then top to bottom, on a flat pure magenta background (#FF00FF), with no lines or borders between the cells. ${what} Every frame has the dragon the SAME size, in the SAME place in its cell, in the SAME three-quarter side view as the attached picture (flying toward the left, its head on the left), with the same lighting. Only the wings, neck, legs and tail change from frame to frame, a little at a time, so that played in order the frames are one smooth flying motion, and the last frame leads smoothly back into the first. No text, no numbers, no ground, no shadow.`;
for (let i = 0; i < attempts; i++) {
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${KEY}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ parts: [{ inlineData: { mimeType: 'image/png', data: ref.toString('base64') } }, { text: prompt }] }], generationConfig: { responseModalities: ['TEXT', 'IMAGE'] } }) });
  const j = await r.json();
  const img = j.candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
  if (!img) { console.log('no image', JSON.stringify(j).slice(0, 200)); continue; }
  const file = path.join(OUT, `${name}-${i}.png`);
  fs.writeFileSync(file, Buffer.from(img.inlineData.data, 'base64'));
  const m = await sharp(file).metadata(); console.log('wrote', file, m.width, m.height);
}
