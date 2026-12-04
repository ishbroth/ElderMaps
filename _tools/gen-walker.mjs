// The traveller on foot: the same armoured knight as the rider, seen from straight above, walking, on flat magenta. node _tools/gen-walker.mjs  -> _data/walker/walker-<0..3>.png
// (the painted rider is the reference for the look; each step after the first also has the first walker as reference). Needs GEMINI_API_KEY in .env.local
import fs from 'node:fs';
import path from 'node:path';
const ROOT = path.resolve(import.meta.dirname, '..');
const env = Object.fromEntries(fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').split(/\r?\n/).filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]));
const KEY = process.env.GEMINI_API_KEY || env.GEMINI_API_KEY;
const model = process.env.GEMINI_MODEL || 'gemini-3-pro-image';
const BASE = "The first reference picture is a painted video-game sprite of a knight on a horse, seen from straight above. Paint the SAME KNIGHT ON FOOT, WITHOUT THE HORSE, in exactly the same painted style, seen from STRAIGHT ABOVE (a perfect top-down bird's-eye view, like a map marker): the same dark steel plate armour, the same helmet with the crimson plume, the same pauldrons and gauntlets, the same crimson cloak hanging down his back and streaming slightly behind him, the same sword at his hip. He is WALKING, facing the TOP of the picture, shoulders level, his helmet at the top-middle of the figure and the cloak trailing toward the bottom, with his steel-booted feet showing below the cloak. Entire figure inside the picture with empty space round it. Flat solid pure magenta (#FF00FF) background, no shadow on the ground, no ground, no text, no horse.";
const PHASES = [
  'Walking phase: his left boot stepped far forward (toward the top) and his right boot behind, the right arm swung forward and the left arm back.',
  'Walking phase: his feet together under him mid-stride, arms at his sides, the body at its highest.',
  'Walking phase: his right boot stepped far forward (toward the top) and his left boot behind, the left arm swung forward and the right arm back.',
  'Walking phase: his feet together under him mid-stride, arms at his sides, the cloak lifted a little by the wind.',
];
const outDir = path.join(ROOT, '_data', 'walker'); fs.mkdirSync(outDir, { recursive: true });
const rider = fs.readFileSync(path.join(ROOT, '_data', 'rider', 'rider-1.png')).toString('base64');
let first = null;
for (let i = 0; i < PHASES.length; i++) {
  const file = path.join(outDir, `walker-${i}.png`);
  if (fs.existsSync(file) && !process.env.REDO) { if (i === 0) first = fs.readFileSync(file).toString('base64'); continue; }
  const parts = [{ text: BASE + ' ' + PHASES[i] + (first ? ' The second reference picture is the first walker: keep exactly the same figure, armour, colours and proportions; only the legs, arms and cloak change.' : '') }, { inlineData: { mimeType: 'image/png', data: rider } }];
  if (first) parts.push({ inlineData: { mimeType: 'image/png', data: first } });
  let done = false;
  for (let attempt = 0; attempt < 3 && !done; attempt++) {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${KEY}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ parts }], generationConfig: { responseModalities: ['IMAGE'] } }) });
    const j = await r.json();
    const img = j.candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
    if (!img) { console.log(i, 'no image, retrying', JSON.stringify(j).slice(0, 200)); continue; }
    fs.writeFileSync(file, Buffer.from(img.inlineData.data, 'base64'));
    if (i === 0) first = img.inlineData.data;
    console.log('wrote', i); done = true;
  }
}
