// Paints the dragon turning its back to show its tail (the step between the hover and the tail whip), three tries: _data/dragon-anim/poses/turnaway-N.png
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const ROOT = path.resolve(import.meta.dirname, '..');
const env = Object.fromEntries(fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').split(/\r?\n/).filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]));
const KEY = process.env.GEMINI_API_KEY || env.GEMINI_API_KEY;
const model = process.env.GEMINI_MODEL || 'gemini-3-pro-image';
const OUT = path.join(ROOT, '_data', 'dragon-anim', 'poses'); fs.mkdirSync(OUT, { recursive: true });
const pic = async (f) => sharp(path.join(ROOT, 'public', 'combat', 'enemies', f)).resize(800, 700, { fit: 'inside' }).flatten({ background: '#ff00ff' }).png().toBuffer();
const hover = await pic('dragonc-0.webp'), side = await pic('dragonb-2.webp');
const prompt = 'The FIRST picture is a black dragon with red-veined bat wings hovering upright facing the viewer. The SECOND is the same dragon seen from the side with its tail swept out. Paint the same dragon in the moment between them as it turns to whip its tail: its body turned about three-quarters away from the viewer (its back and one shoulder toward the viewer), its head turned back over its shoulder so that it looks at the viewer, both wings spread wide behind it, the long tail curling out to one side at the bottom ready to lash. The same size on the page as the dragon in the first picture, the same painting style and lighting, on a flat pure magenta background (#FF00FF), nothing else, no text, no ground, no shadow, no border.';
for (let i = 0; i < 3; i++) {
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${KEY}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ parts: [{ inlineData: { mimeType: 'image/png', data: hover.toString('base64') } }, { inlineData: { mimeType: 'image/png', data: side.toString('base64') } }, { text: prompt }] }], generationConfig: { responseModalities: ['TEXT', 'IMAGE'] } }) });
  const j = await r.json(); const img = j.candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
  if (!img) { console.log(i, 'no image'); continue; }
  fs.writeFileSync(path.join(OUT, `turnaway-${i}.png`), Buffer.from(img.inlineData.data, 'base64')); console.log('wrote', i);
}
