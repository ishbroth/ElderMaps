// A turnaround sheet of ONE hind leg and foot, from the teal dragon's own sheet (concept-60), to be made into a small 3D model and grafted below the ankle of the dragon:
//   node _tools/gen-leg2.mjs <n>     -> _data/dragon3d-v2/concept-<n>.png and view-<n>-front|side|back|three.png   (one 2K call, about $0.13)
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const ROOT = path.resolve(import.meta.dirname, '..'), OUT = path.join(ROOT, '_data', 'dragon3d-v2');
const env = Object.fromEntries(fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').split(/\r?\n/).filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]));
const KEY = process.env.GEMINI_API_KEY || env.GEMINI_API_KEY, model = process.env.GEMINI_MODEL || 'gemini-3-pro-image';
const n = process.argv[2] || '61';
const prompt = `A character turnaround sheet in a 2 x 2 grid on a plain flat mid-grey background, the SAME object in all four cells, exactly the same design in every cell, no text, no labels, nothing else in the picture: ONE hind leg of the dragon in the reference picture, from the thigh down. A muscular smooth thigh like a human thigh, a dog-style bent lower leg, and a foot copied exactly from the SECOND reference picture (the close-up of a clawed foot): a long, narrow, strong foot covered in large overlapping plated scales in rows, with exactly THREE long toes fanned forward, each tapering to a big curved claw, plus ONE small dewclaw toe at the back. The foot is long and narrow, not round, not a paw. Dark teal-green scales on the outside, a pale cream underside. Cell 1: seen from the front. Cell 2: seen from the side (the toes pointing to the left). Cell 3: seen from behind. Cell 4: seen from three quarters above. The leg hangs straight down, relaxed.`;
const ref = (await sharp(path.join(OUT, 'concept-60.png')).resize(1024, 1024).png().toBuffer()).toString('base64');
const ref2 = process.env.REF2 ? (await sharp(process.env.REF2).resize(1024, 1024, { fit: 'inside' }).png().toBuffer()).toString('base64') : null;
const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${KEY}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ parts: [{ text: 'REFERENCE PICTURE (the dragon whose leg is to be drawn):' }, { inlineData: { mimeType: 'image/png', data: ref } }, ...(ref2 ? [{ text: 'SECOND REFERENCE (the shape of the foot to copy):' }, { inlineData: { mimeType: 'image/png', data: ref2 } }] : []), { text: prompt }] }], generationConfig: { responseModalities: ['IMAGE'], imageConfig: { aspectRatio: '1:1', imageSize: '2K' } } }), signal: AbortSignal.timeout(240000) });
const j = await r.json(), img = j.candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
if (!img) { console.log('no image', JSON.stringify(j).slice(0, 300)); process.exit(1); }
const buf = Buffer.from(img.inlineData.data, 'base64'), m = await sharp(buf).metadata();
fs.writeFileSync(path.join(OUT, `concept-${n}.png`), buf);
const w = Math.floor(m.width / 2), h = Math.floor(m.height / 2);
for (const [i, name] of ['front', 'side', 'back', 'three'].entries()) await sharp(buf).extract({ left: (i % 2) * w, top: Math.floor(i / 2) * h, width: w, height: h }).png().toFile(path.join(OUT, `view-${n}-${name}.png`));
console.log('wrote concept-' + n);
