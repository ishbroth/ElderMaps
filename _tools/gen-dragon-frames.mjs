// Paints the frames of a looping dragon wingbeat one at a time: each frame from the dragon's own picture (the look) and the frame before it (the continuity), told exactly where the wings are.
//   node _tools/gen-dragon-frames.mjs <name> [first] [last]      -> _data/dragon-anim/<name>/f<NN>.png (raw, on magenta)
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const ROOT = path.resolve(import.meta.dirname, '..');
const env = Object.fromEntries(fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').split(/\r?\n/).filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]));
const KEY = process.env.GEMINI_API_KEY || env.GEMINI_API_KEY;
const model = process.env.GEMINI_MODEL || 'gemini-3-pro-image';
const [name, firstS = '0', lastS = '11'] = process.argv.slice(2);
const OUT = path.join(ROOT, '_data', 'dragon-anim', name); fs.mkdirSync(OUT, { recursive: true });
const flat = (buf) => sharp(buf).resize(900, 700, { fit: 'inside' }).flatten({ background: '#ff00ff' }).png().toBuffer();
const look = await flat(fs.readFileSync(path.join(ROOT, 'public', 'combat', 'enemies', 'dragonq-11.webp')));
// twelve moments of one wingbeat (a slow glide-and-flap): the wings and what they trail
const STAGES = [
  'the wings raised high above the back, both nearly vertical, membranes taut (the top of the beat)',
  'the wings just past the top, tipping outward, about 70 degrees above level, the wingtips beginning to lag',
  'the wings coming down, about 40 degrees above level, the membranes pulled flat by the air',
  'the wings level, straight out to the sides (horizontal), fully spread',
  'the wings below level, about 25 degrees down, the wingtips sweeping down and trailing behind',
  'the wings at the bottom of the beat, swept down about 55 degrees, the tips pointing down and slightly back, the body lifted a little by it',
  'the wings starting back up: the wrists lifting first, the wingtips still hanging down, the membranes slack and folding a little, about 35 degrees down',
  'the wings coming up, about 10 degrees down, the wrists high and the tips following, the membranes slightly folded',
  'the wings level again, the tips still curling up behind, spreading out',
  'the wings about 30 degrees above level, rising and opening',
  'the wings about 55 degrees above level, almost at the top, opening fully',
  'the wings nearly at the top again, about 80 degrees above level, just before the first picture of the beat',
];
for (let i = Number(firstS); i <= Number(lastS); i++) {
  const prevFile = path.join(OUT, `f${String(i - 1).padStart(2, '0')}.png`);
  const prev = i > 0 && fs.existsSync(prevFile) ? await flat(fs.readFileSync(prevFile)) : null;
  const prompt = `The FIRST picture is a black dragon with red-veined bat wings flying to the left: it is the LOOK to keep.${prev ? ' The SECOND picture is the previous frame of the same animation: keep the dragon exactly as it is there (same size, same place in the picture, same head, neck, body, legs and tail), changing only what the new moment below needs.' : ''} Paint frame ${i + 1} of 12 of a smooth looping wingbeat of this SAME dragon, in the SAME three-quarter side view, the SAME size and the SAME place in the picture, the SAME lighting, on a flat pure magenta background (#FF00FF), nothing else in the picture. In this frame: ${STAGES[i]}. The body, head and legs stay almost exactly as in the other pictures (a tiny rise or fall of the body with the wingbeat is fine). No text, no ground, no shadow, no border.`;
  let ok = false;
  for (let attempt = 0; attempt < 3 && !ok; attempt++) {
    const parts = [{ inlineData: { mimeType: 'image/png', data: look.toString('base64') } }, ...(prev ? [{ inlineData: { mimeType: 'image/png', data: prev.toString('base64') } }] : []), { text: prompt }];
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${KEY}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ parts }], generationConfig: { responseModalities: ['TEXT', 'IMAGE'] } }) });
    const j = await r.json();
    const img = j.candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
    if (!img) { console.log(i, 'no image, retrying'); continue; }
    fs.writeFileSync(path.join(OUT, `f${String(i).padStart(2, '0')}.png`), Buffer.from(img.inlineData.data, 'base64')); ok = true; console.log('wrote frame', i);
  }
}
