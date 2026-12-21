// The navigation figures, the realistic way (the wards' painted look): a plain riding horse, a rider of any people and sex (separate from the horse), and the same person on foot.
//   node _tools/gen-rider-v2.mjs horse                    -> _data/rider2/horse-<0..3>.png   (one riding horse in four steps of the gallop, empty saddle, on flat magenta)
//   node _tools/gen-rider-v2.mjs rider <race> <m|f>       -> _data/rider2/rider-<race>-<sex>-<0..1>.png   (the rider alone, astride, two leanings)
//   node _tools/gen-rider-v2.mjs walker <race> <m|f>      -> _data/rider2/walker-<race>-<sex>-<0..3>.png  (on foot, four steps)
// Seen from straight above, head to the top of the picture, on flat magenta (it is keyed out by _tools/process-rider-v2.mjs). Each is one image-model call at the default size (a few cents).
// The look of a people comes from its ward picture (public/wards/<race>-<sex>-stand.webp): the face, skin, hair and the clothes.
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const ROOT = path.resolve(import.meta.dirname, '..'), OUT = path.join(ROOT, '_data', 'rider2'); fs.mkdirSync(OUT, { recursive: true });
const env = Object.fromEntries(fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').split(/\r?\n/).filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]));
const KEY = process.env.GEMINI_API_KEY || env.GEMINI_API_KEY, model = process.env.GEMINI_MODEL || 'gemini-3-pro-image';
const [what, race = '', sex = 'm'] = process.argv.slice(2);
const LOOK = 'A realistic painted high-fantasy video-game sprite in the style of the reference pictures (a detailed, true-to-life painting with natural muscles, cloth folds and light, NOT cartoonish, NO armour plate), seen from STRAIGHT ABOVE (a perfect top-down bird\'s-eye view like a map marker), on a perfectly flat solid magenta (#ff00ff) background with nothing else in the picture and no shadow on the background.';
const HORSE = `${LOOK} A single realistic riding horse (a sturdy chestnut horse with a dark mane and tail, a plain brown leather saddle with a folded blanket and simple leather bridle and reins, NO armour, NO barding, NO rider, the saddle empty), galloping, the horse's head pointing to the TOP of the picture, its tail trailing toward the bottom, seen from directly above so that the back, the saddle, the neck and the four legs are visible. Tall narrow picture, the horse about twice as long as it is wide.`;
const PHASES = [
  'Gallop phase: the front legs reaching far forward, the back legs pushed far behind.',
  'Gallop phase: all four legs gathered under the body.',
  'Gallop phase: the front legs stretched back under the chest, the back legs reaching forward.',
  'Gallop phase: the legs gathered again but the body slightly raised, the mane lifted.',
];
const who = `${race} ${sex === 'f' ? 'woman' : 'man'}`;
const RIDER = `${LOOK} The reference picture shows a person of the people wanted: keep their face shape, skin, hair and the style and colours of their clothes exactly (but plain travelling clothes, no armour, no cape, no cloak). Paint that ${sex === 'f' ? 'woman' : 'man'} seen from straight above, RIDING: sitting astride with the knees bent and apart as on a horse's back, the feet and legs to the two sides, both hands forward holding reins, the head pointing to the TOP of the picture. Paint ONLY the person: NO horse, NO saddle, nothing beneath them (they will be placed on a horse afterwards). Tall narrow picture.`;
const WALKER = `${LOOK} The reference picture shows a person of the people wanted: keep their face shape, skin, hair and the style and colours of their clothes exactly (plain travelling clothes, no armour, no cape). Paint that ${sex === 'f' ? 'woman' : 'man'} seen from straight above, WALKING forward with a satchel on one shoulder, the head pointing to the TOP of the picture.`;
const STEPS = ['Walking phase: the left foot forward, the right arm swinging forward.', 'Walking phase: the feet together passing, the body upright.', 'Walking phase: the right foot forward, the left arm swinging forward.', 'Walking phase: the feet together passing, the body slightly raised.'];
const LEAN = ['The rider leans very slightly to the left.', 'The rider leans very slightly to the right.'];
const call = async (text, refs) => {
  const parts = [{ text }, ...refs.map((d) => ({ inlineData: { mimeType: 'image/png', data: d } }))];
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${KEY}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ parts }], generationConfig: { responseModalities: ['IMAGE'], imageConfig: { aspectRatio: what === 'walker' ? '1:1' : '9:16' } } }) });
  const j = await r.json(), img = j.candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
  if (!img) { console.log('no image', JSON.stringify(j).slice(0, 300)); return null; }
  return img.inlineData.data;
};
const refOf = async (f) => (await sharp(f).flatten({ background: '#808080' }).resize(768, 768, { fit: 'inside' }).png().toBuffer()).toString('base64');
let first = null;
if (what === 'horse') {
  const existing = await refOf(path.join(ROOT, 'public', 'rider', 'horse-0.webp'));   // (only the scale and the way of seeing it from above: not its armour)
  for (let i = 0; i < 4; i++) {
    const t = HORSE + ' ' + PHASES[i] + (first ? ' Keep exactly the same horse, colours, saddle, mane and proportions as the FIRST reference picture; only the legs and the mane change.' : ' The reference picture is only for the angle (from above) and the size: do NOT copy its armour; this horse has none.');
    const d = await call(t, first ? [first] : [existing]);
    if (!d) continue; fs.writeFileSync(path.join(OUT, `horse-${i}.png`), Buffer.from(d, 'base64')); if (!first) first = d; console.log('wrote horse', i);
  }
} else if (what === 'rider' || what === 'walker') {
  const ward = await refOf(path.join(ROOT, 'public', 'wards', `${race}-${sex}-stand.webp`));
  const list = what === 'rider' ? LEAN : STEPS;
  for (let i = 0; i < list.length; i++) {
    const t = (what === 'rider' ? RIDER : WALKER) + ' ' + list[i] + (first ? ' Keep exactly the same person and clothes as the SECOND reference picture; only the pose changes.' : '');
    const d = await call(t, first ? [ward, first] : [ward]);
    if (!d) continue; fs.writeFileSync(path.join(OUT, `${what}-${race}-${sex}-${i}.png`), Buffer.from(d, 'base64')); if (!first) first = d; console.log('wrote', what, who, i);
  }
} else console.log('usage: horse | rider <race> <m|f> | walker <race> <m|f>');
