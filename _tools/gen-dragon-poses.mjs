// Paints in-between poses for the dragon's swoop into its hover and its withdrawal before an attack, from its own pictures: _data/dragon-anim/poses/<name>-<n>.png (on magenta)
//   node _tools/gen-dragon-poses.mjs
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const ROOT = path.resolve(import.meta.dirname, '..');
const env = Object.fromEntries(fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').split(/\r?\n/).filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]));
const KEY = process.env.GEMINI_API_KEY || env.GEMINI_API_KEY;
const model = process.env.GEMINI_MODEL || 'gemini-3-pro-image';
const OUT = path.join(ROOT, '_data', 'dragon-anim', 'poses'); fs.mkdirSync(OUT, { recursive: true });
const pic = async (f) => sharp(path.join(ROOT, 'public', 'combat', 'enemies', f)).resize(800, 700, { fit: 'inside' }).flatten({ background: '#ff00ff' }).png().toBuffer();
const dive = await pic('dragonq-5.webp'), hover = await pic('dragonc-0.webp');
const COMMON = 'The same black dragon with red-veined bat wings as in the pictures, the same painting style and lighting, on a flat pure magenta background (#FF00FF), nothing else, no text, no ground, no shadow, no border. The dragon is the same size on the page as the dragon in the second picture.';
const JOBS = [
  ['flare1', [dive, hover], `The FIRST picture is the dragon diving toward the viewer, wings swept back. The SECOND is the same dragon hovering upright facing the viewer, wings spread wide. Paint the moment in between, as it pulls out of the dive and begins to flare: the body pitched up about 30 degrees from the dive (still leaning forward, head low and toward the viewer, both eyes visible), the wings opening out and forward, the legs and claws reaching down and forward, the tail trailing below. A single natural moment of a real flying creature braking, seen from in front of it. ${COMMON}`],
  ['flare2', [dive, hover], `The FIRST picture is the dragon diving toward the viewer. The SECOND is the same dragon hovering upright facing the viewer. Paint the moment very close to the hover: the body about 20 degrees from upright and leaning slightly back as it brakes hard, the wings thrown wide and swept FORWARD against the air, the head up and level looking straight at the viewer, the claws reaching toward the viewer, the tail curling below. Seen from directly in front of it. ${COMMON}`],
  ['withdraw', [hover], `The picture is the dragon hovering upright facing the viewer. Paint the same dragon in the same place and the same size drawing its head and neck back in a tight S-curve for a strike (as a snake or a swan does before it lunges): the chest pushed out, the head pulled back and a little down, both eyes on the viewer, the mouth closed, the wings spread as in the picture (a little further back), the body hardly changing. Seen from directly in front of it. ${COMMON}`],
];
for (const [name, refs, prompt] of JOBS) {
  for (let i = 0; i < 2; i++) {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${KEY}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ parts: [...refs.map((b) => ({ inlineData: { mimeType: 'image/png', data: b.toString('base64') } })), { text: prompt }] }], generationConfig: { responseModalities: ['TEXT', 'IMAGE'] } }) });
    const j = await r.json();
    const img = j.candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
    if (!img) { console.log(name, i, 'no image'); continue; }
    fs.writeFileSync(path.join(OUT, `${name}-${i}.png`), Buffer.from(img.inlineData.data, 'base64')); console.log('wrote', name, i);
  }
}
