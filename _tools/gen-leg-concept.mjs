// A turnaround sheet of ONE hind leg and foot of the dragon, in the style of the reference pictures (for a 3D model to graft onto a dragon body):
//   node _tools/gen-leg-concept.mjs <n>     -> _data/dragon3d-v2/concept-<n>.png and view-<n>-front|side|back|three.png   (one 2K call, about $0.13)
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const ROOT = path.resolve(import.meta.dirname, '..'), OUT = path.join(ROOT, '_data', 'dragon3d-v2'); fs.mkdirSync(OUT, { recursive: true });
const env = Object.fromEntries(fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').split(/\r?\n/).filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]));
const KEY = process.env.GEMINI_API_KEY || env.GEMINI_API_KEY, model = process.env.GEMINI_MODEL || 'gemini-3-pro-image';
const n = process.argv[2] || '41';
const prompt = `A character turnaround sheet in a 2 x 2 grid on a plain flat mid-grey background, the SAME object in all four cells, exactly the same design in every cell, no text, no labels, nothing else in the picture: the LEFT HIND LEG of a thin, sleek, dark charcoal-scaled dragon, in the style of the reference pictures (scaled dark grey-black skin, spiked ridges): from the hip down. A slender, muscular THIGH, a long thin SHIN, a visible ankle joint, and a long, thin, birdlike FOOT with FOUR separate long, thin, jointed TOES (three forward and one back) that are round and full like real fingers (NOT flat, NOT webbed, NOT paddle-shaped), each ending in a long, thin, curved black talon. The leg hangs straight down in a relaxed flying pose, seen with the thigh at the top of the picture and the toes at the bottom. TOP-LEFT cell: seen exactly from the FRONT. TOP-RIGHT cell: seen exactly from its OUTER SIDE with the toes pointing to the right. BOTTOM-LEFT cell: seen exactly from BEHIND. BOTTOM-RIGHT cell: a three-quarter view from the front, slightly from above. Painted game-concept-art quality, very detailed, sharp focus.`;
const refParts = []; for (const f of fs.readdirSync(path.join(ROOT, '_data', 'dragon-refs')).slice(0, 11)) refParts.push({ inlineData: { mimeType: 'image/png', data: (await sharp(path.join(ROOT, '_data', 'dragon-refs', f)).flatten({ background: '#808080' }).resize(768, 768, { fit: 'inside' }).png().toBuffer()).toString('base64') } });
const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${KEY}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ parts: [{ text: 'REFERENCE PICTURES (the first ' + refParts.length + ' images) show the dragons whose style the leg must match (scales, colour, spikes). ' + prompt }, ...refParts] }], generationConfig: { responseModalities: ['IMAGE'], imageConfig: { aspectRatio: '1:1', imageSize: '2K' } } }) });
const j = await r.json(), img = j.candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
if (!img) { console.log('no image', JSON.stringify(j).slice(0, 300)); process.exit(1); }
const buf = Buffer.from(img.inlineData.data, 'base64'), m = await sharp(buf).metadata();
fs.writeFileSync(path.join(OUT, `concept-${n}.png`), buf);
const w = Math.floor(m.width / 2), h = Math.floor(m.height / 2);
for (const [i, name] of ['front', 'side', 'back', 'three'].entries()) await sharp(buf).extract({ left: (i % 2) * w, top: Math.floor(i / 2) * h, width: w, height: h }).png().toFile(path.join(OUT, `view-${n}-${name}.png`));
console.log('wrote concept-' + n);
