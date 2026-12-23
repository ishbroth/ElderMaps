// The riders and walkers seen FROM BEHIND, so they face the way they travel (-> _data/rider3; the front views in _data/rider2 are the references).
// One call per person: a sheet of three figures on flat magenta (the rider astride, the same person walking with the left foot forward, the same person at the passing step), cut into
// _data/rider3/rider-<race>-<sex>-0.png, walker-<race>-<sex>-0.png and walker-<race>-<sex>-1.png. About 13 cents a person (one 2K image-model call).
//   node _tools/gen-rider-back.mjs <race> <m|f> [more pairs: race sex race sex ...]
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const ROOT = path.resolve(import.meta.dirname, '..'), OUT = path.join(ROOT, '_data', 'rider3'), OLD = path.join(ROOT, '_data', 'rider2'); fs.mkdirSync(OUT, { recursive: true });
const env = Object.fromEntries(fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').split(/\r?\n/).filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]));
const KEY = process.env.GEMINI_API_KEY || env.GEMINI_API_KEY, model = process.env.GEMINI_MODEL || 'gemini-3-pro-image';
const args = process.argv.slice(2);
for (let k = 0; k + 1 < args.length; k += 2) {
  const race = args[k], sex = args[k + 1], man = sex === 'f' ? 'woman' : 'man';
  if (fs.existsSync(path.join(OUT, `walker-${race}-${sex}-1.png`)) && !process.env.REDO) { console.log('have', race, sex); continue; }
  const ward = (await sharp(path.join(ROOT, 'public', 'wards', `${race}-${sex}-stand.webp`)).flatten({ background: '#808080' }).resize(768, 768, { fit: 'inside' }).png().toBuffer()).toString('base64');
  const old = fs.readFileSync(path.join(OLD, `sheet-${race}-${sex}.png`)).toString('base64');
  const text = `IMPORTANT: we are standing BEHIND this traveller. The head is turned away: show only the back of the skull (hair, mane or ears from behind), never a muzzle, tusks, mouth or eyes. every figure is seen FROM BEHIND and above, travelling AWAY from the viewer toward the top of the picture: we see the BACK of the head, the back of the shoulders, the back of the clothes and the heels. NO face, NO eyes, NO chest is visible anywhere. The SECOND reference picture shows these same figures from the front: paint the same three figures, same person, same clothes, same satchel, but turned around to show their backs. A sprite sheet: THREE figures of the SAME person side by side in three equal columns, evenly spaced with clear gaps, on a perfectly flat solid magenta (#ff00ff) background with nothing else and no shadow on the background. Every figure is a realistic painted high-fantasy video-game sprite in the style of the reference picture (a detailed, true-to-life painting with natural muscles, cloth folds and light, NOT cartoonish), seen from above and behind (a steep bird's-eye view like a map marker), the head pointing to the TOP of the picture. The reference picture shows the person: keep their face shape, skin, hair and the style and colours of their clothes exactly (plain travelling clothes, no armour, no cape, no cloak). LEFT column: the ${man} RIDING, sitting astride with the knees bent and apart as on a horse's back, the feet and legs to the two sides, both hands forward holding reins, with NO horse, NO saddle and nothing beneath them (they will be placed on a horse afterwards). MIDDLE column: the ${man} on foot, WALKING forward with a satchel on one shoulder, the left foot forward and the right arm swinging forward. RIGHT column: the same ${man} on foot at the passing step, the feet together, the body upright, the satchel on the same shoulder.`;
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${KEY}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ parts: [{ text }, { inlineData: { mimeType: 'image/png', data: ward } }, { inlineData: { mimeType: 'image/png', data: old } }] }], generationConfig: { responseModalities: ['IMAGE'], imageConfig: { aspectRatio: '16:9', imageSize: '2K' } } }) });
  const j = await r.json(), img = j.candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
  if (!img) { console.log(race, sex, 'no image', JSON.stringify(j).slice(0, 200)); continue; }
  const buf = Buffer.from(img.inlineData.data, 'base64'), m = await sharp(buf).metadata(), w = Math.floor(m.width / 3);
  fs.writeFileSync(path.join(OUT, `sheet-${race}-${sex}.png`), buf);
  const names = [`rider-${race}-${sex}-0`, `walker-${race}-${sex}-0`, `walker-${race}-${sex}-1`];
  for (const [i, name] of names.entries()) await sharp(buf).extract({ left: i * w, top: 0, width: w, height: m.height }).png().toFile(path.join(OUT, name + '.png'));
  console.log('wrote', race, sex, m.width + 'x' + m.height);
}
