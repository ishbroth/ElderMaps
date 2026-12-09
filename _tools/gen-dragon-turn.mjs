// A test of turning the dragon smoothly: each frame is the dragon turned a few degrees more toward the viewer than the one before (painted from that one and from the dragon's own look).
//   node _tools/gen-dragon-turn.mjs <name> <steps> <degrees per step>      -> _data/dragon-anim/<name>/t<NN>.png (on magenta)
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const ROOT = path.resolve(import.meta.dirname, '..');
const env = Object.fromEntries(fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').split(/\r?\n/).filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]));
const KEY = process.env.GEMINI_API_KEY || env.GEMINI_API_KEY;
const model = process.env.GEMINI_MODEL || 'gemini-3-pro-image';
const [name, stepsS = '5', degS = '15'] = process.argv.slice(2);
const steps = Number(stepsS), deg = Number(degS);
const OUT = path.join(ROOT, '_data', 'dragon-anim', name); fs.mkdirSync(OUT, { recursive: true });
const flat = (buf) => sharp(buf).resize(900, 700, { fit: 'inside' }).flatten({ background: '#ff00ff' }).png().toBuffer();
const first = path.join(OUT, 't00.png');
if (!fs.existsSync(first)) fs.writeFileSync(first, await flat(fs.readFileSync(path.join(ROOT, 'public', 'combat', 'enemies', 'dragonq-11.webp'))));
for (let i = 1; i <= steps; i++) {
  const out = path.join(OUT, `t${String(i).padStart(2, '0')}.png`);
  if (fs.existsSync(out)) continue;
  const prev = await flat(fs.readFileSync(path.join(OUT, `t${String(i - 1).padStart(2, '0')}.png`)));
  const look = await flat(fs.readFileSync(path.join(ROOT, 'public', 'combat', 'enemies', 'dragonq-11.webp')));
  const prompt = `The FIRST picture is the dragon's look to keep (a black dragon with red-veined bat wings). The SECOND picture is the previous frame of a smooth animation of this same dragon flying and slowly turning. Paint the NEXT frame: the very same dragon turned ${deg} degrees MORE about the vertical axis than in the second picture, so that it is flying a little more toward the viewer (its head, which looks to the left in the second picture, swings ${deg} degrees from the left toward the viewer), as a real flying animal turns: the whole body, neck, head, legs and tail turn together in true perspective (foreshortened where they point toward the viewer), the far wing and the near wing keep the same spread, the dragon banks a little into the turn. The same size, the same place in the picture, the same lighting, on a flat pure magenta background (#FF00FF), nothing else. Change nothing but the ${deg} degrees of turn. No text, no ground, no shadow, no border.`;
  let ok = false;
  for (let attempt = 0; attempt < 3 && !ok; attempt++) {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${KEY}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ parts: [{ inlineData: { mimeType: 'image/png', data: look.toString('base64') } }, { inlineData: { mimeType: 'image/png', data: prev.toString('base64') } }, { text: prompt }] }], generationConfig: { responseModalities: ['TEXT', 'IMAGE'] } }) });
    const j = await r.json();
    const img = j.candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
    if (!img) { console.log(i, 'no image, retrying'); continue; }
    fs.writeFileSync(out, Buffer.from(img.inlineData.data, 'base64')); ok = true; console.log('wrote', i);
  }
}
