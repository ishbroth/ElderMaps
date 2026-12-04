// The navigation icon: an armoured rider on a galloping horse, seen from straight above, head to the top, on flat magenta. node _tools/gen-rider.mjs  -> _data/rider/rider-<0..3>.png
// (the first picture is the reference for the other three, so it is the same rider and horse in four steps of the gallop). Needs GEMINI_API_KEY in .env.local
import fs from 'node:fs';
import path from 'node:path';
const ROOT = path.resolve(import.meta.dirname, '..');
const env = Object.fromEntries(fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').split(/\r?\n/).filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]));
const KEY = process.env.GEMINI_API_KEY || env.GEMINI_API_KEY;
const model = process.env.GEMINI_MODEL || 'gemini-3-pro-image';
const BASE = 'A realistic painted high-fantasy video-game sprite seen from STRAIGHT ABOVE (a perfect top-down bird\'s-eye view, like a map marker): a knight in full dark steel plate armour with a crimson cloak streaming out behind, riding a powerful chestnut warhorse in a gallop, the horse\'s head and the knight\'s helmet pointing to the TOP of the picture, the cloak and tail trailing toward the bottom. Realistic materials and lighting, rich detail, soft shadow-free flat lighting. The whole horse and rider fit inside the picture with a margin, centred, on a perfectly flat solid magenta (#FF00FF) background with no ground, no shadow and no text.';
const PHASES = [
  'Gallop phase: the front legs reaching far forward, the back legs pushed far behind.',
  'Gallop phase: all four legs gathered under the body.',
  'Gallop phase: the front legs stretched back under the chest, the back legs reaching forward.',
  'Gallop phase: the legs gathered again but the body slightly raised, the mane and cloak lifted.',
];
const outDir = path.join(ROOT, '_data', 'rider'); fs.mkdirSync(outDir, { recursive: true });
let ref = null;
for (let i = 0; i < PHASES.length; i++) {
  const parts = [{ text: BASE + ' ' + PHASES[i] + (ref ? ' Keep exactly the same horse, rider, armour, colours and proportions as the reference picture; only the legs, the mane and the cloak change.' : '') }];
  if (ref) parts.push({ inlineData: { mimeType: 'image/png', data: ref } });
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${KEY}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ parts }], generationConfig: { responseModalities: ['IMAGE'] } }) });
  const j = await r.json();
  const img = j.candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
  if (!img) { console.log(i, 'no image', JSON.stringify(j).slice(0, 300)); continue; }
  fs.writeFileSync(path.join(outDir, `rider-${i}.png`), Buffer.from(img.inlineData.data, 'base64'));
  if (!ref) ref = img.inlineData.data;
  console.log('wrote', i);
}
