// One picture for the App Store header: the inside wall of an Imperial house, for the far right of the banner.   node _tools/gen-header-wall.mjs      ->  _data/store/imperial-wall.png
import fs from 'node:fs';
import path from 'node:path';
const ROOT = path.resolve(import.meta.dirname, '..');
const env = Object.fromEntries(fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').split(/\r?\n/).filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]));
const KEY = process.env.GEMINI_API_KEY || env.GEMINI_API_KEY;
const prompt = 'Realistic high-fantasy video game render in the style of a modern open-world fantasy RPG, painterly realism, no outline. The inside wall of an Imperial-style house of Cyrodiil seen almost straight on, filling the whole picture: pale carved limestone and cream plaster with dark oak timber framing and a carved stone cornice, a heavy red-and-gold banner hanging from the wall, an iron wall sconce with a lit candle, a deep arched stone window frame at the right, a wooden shelf with a few books and a brass lamp. Warm candle-light falls from the left and the wall falls away into deep shadow toward the right edge. No people, no text.';
const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3-pro-image:generateContent', { method: 'POST', headers: { 'x-goog-api-key': KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { responseModalities: ['TEXT', 'IMAGE'], imageConfig: { aspectRatio: '3:4' } } }) });
const body = await res.json();
const part = (body.candidates?.[0]?.content?.parts ?? []).find((p) => p.inlineData?.data);
if (!part) { console.log('no image', JSON.stringify(body).slice(0, 300)); process.exit(1); }
fs.writeFileSync(path.join(ROOT, '_data', 'store', 'imperial-wall.png'), Buffer.from(part.inlineData.data, 'base64'));
console.log('made');
