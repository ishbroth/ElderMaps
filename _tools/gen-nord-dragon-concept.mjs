// Concept sheet for the original Nordic dragon (a fresh design; nothing from the earlier dragon is used):
//   node _tools/gen-nord-dragon-concept.mjs <n> ["extra direction"]   -> _data/nord-dragon/concept-<n>.png and view-<n>-front|side|back|three.png
// One 2K image-model call each (about $0.13). GEMINI_API_KEY in .env.local.
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const ROOT = path.resolve(import.meta.dirname, '..'), OUT = path.join(ROOT, '_data', 'nord-dragon'); fs.mkdirSync(OUT, { recursive: true });
const env = Object.fromEntries(fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').split(/\r?\n/).filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]));
const KEY = process.env.GEMINI_API_KEY || env.GEMINI_API_KEY, model = process.env.GEMINI_MODEL || 'gemini-3-pro-image';
const [n = '1', extra = ''] = process.argv.slice(2);
const DESIGN = fs.readFileSync(path.join(OUT, process.env.DESIGN_FILE || 'design-2.txt'), 'utf8');
const prompt = `A character turnaround sheet in a 2 x 2 grid on a plain flat mid-grey background, the SAME dragon in all four cells, identical design and proportions, the whole body inside its cell, no text, no labels, nothing else: ${DESIGN} Flying with the body held horizontally, wings extended far outward, head and neck projecting forward, hind legs hanging, mouth closed. The ENTIRE long tail is solid and clearly drawn to its bladed tip in every view where it can be seen, never faded or cut off. Each figure is small enough to leave a wide empty margin inside its quarter; NO frames, boxes, borders or dividing lines. TOP-LEFT: exactly from the FRONT. TOP-RIGHT: exactly from its LEFT SIDE, head to the left. BOTTOM-LEFT: exactly from BEHIND. BOTTOM-RIGHT: three-quarter view from the front-left, slightly from above. ${extra}`;
const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${KEY}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { responseModalities: ['IMAGE'], imageConfig: { aspectRatio: '4:3', imageSize: '2K' } } }) });
const j = await r.json(), img = j.candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
if (!img) { console.log('no image', r.status, JSON.stringify(j).slice(0, 300)); process.exit(1); }
const buf = Buffer.from(img.inlineData.data, 'base64'), m = await sharp(buf).metadata();
await sharp(buf).png().toFile(path.join(OUT, `concept-${n}.png`));
const w = Math.floor(m.width / 2), h = Math.floor(m.height / 2);
for (const [i, name] of ['front', 'side', 'back', 'three'].entries()) await sharp(buf).extract({ left: (i % 2) * w, top: Math.floor(i / 2) * h, width: w, height: h }).png().toFile(path.join(OUT, `view-${n}-${name}.png`));
console.log('wrote concept-' + n, m.width, 'x', m.height);
