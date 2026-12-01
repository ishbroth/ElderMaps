// Paints the wards (the folk who come to live in the house): one sheet per race and sex, six poses each (stand, two steps of a walk, sit, lie, work), on flat magenta; made from the portrait of that race and sex so the face matches the one in the picker.
//   node _tools/gen-wards.mjs [race-sex ...]       e.g. frostkin-m scalekin-f       none = everything missing        REDO=1 makes new ones
//   node _tools/gen-wards.mjs --cut                cuts the sheets into public/wards/<race>-<sex>-<pose>.webp and wards.json
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const ROOT = path.resolve(import.meta.dirname, '..');
const OUT = path.join(ROOT, '_data', 'wards');
const PUB = path.join(ROOT, 'public', 'wards');
fs.mkdirSync(OUT, { recursive: true }); fs.mkdirSync(PUB, { recursive: true });
const RACES = {
  frostkin: 'a Nord of Skyrim: tall, broad and fair, in plain homespun wool and leather house clothes with fur trim',
  highmarcher: 'a Breton of High Rock: fair, slender, in a plain linen shirt and a long houserobe or doublet in grey and dark blue',
  sunblade: 'a Redguard of Hammerfell: dark-skinned, lean and strong, in light loose cotton house clothes in sand and white with a sash',
  maned: 'a Khajiit of Elsweyr: an upright cat-person with fur, a feline face, ears, a tail and digitigrade legs, in simple light silk house clothes with a sash',
  scalekin: 'an Argonian of Black Marsh: an upright lizard-person with scales, a reptilian snout and head frills and a tail, wearing only a simple cloth wrap and a plain tunic',
  emberkin: 'a Dunmer of Morrowind: an ash-grey-skinned dark elf with red eyes and pointed ears, in plain dark-red and brown house robes',
  gilded: 'an Altmer of Summerset: a tall golden-skinned high elf with long pointed ears, in simple pale gold-and-white house robes',
  greenkin: 'a Bosmer of Valenwood: a small, light, bronze-skinned wood elf with pointed ears, in simple green and brown leather and cloth house clothes',
  tuskborn: 'an Orsimer: a huge, powerful green-grey-skinned orc with small tusks, in plain rough leather and cloth house clothes',
  aurelian: 'an Imperial of Cyrodiil: a person of the marble cities, in a plain tunic and a long robe in red-brown and cream',
};
const STYLE = 'Realistic high-fantasy video game render in the visual style of a modern open-world fantasy RPG: rich detailed textures, natural soft light from the upper left, painterly realism, no outline, no cartoon look, an original design.';
const SHEET = (who, sex) => `${STYLE} A game character sprite sheet of ${sex === 'f' ? 'a woman' : 'a man'}, ${who}. The face and look are the person in the reference portrait. Six frames in a grid of 3 columns by 2 rows, each frame in its own equal cell of the image, on a perfectly flat solid magenta (#FF00FF) background with no floor, no shadow, no text, no border, no overlap between frames, the person drawn at the same scale in every frame and fully inside the cell with a margin all round. Seen in isometric three-quarter view from above-front-right, facing toward the right and toward the viewer. Top row, left to right: (1) standing relaxed, full body; (2) walking, left foot forward, arms swinging; (3) walking, right foot forward, arms swinging. Bottom row, left to right: (4) sitting upright on an invisible chair, hands resting on the thighs, the legs bent at the knee (NO chair drawn); (5) lying flat on the back on an invisible bed, seen from above-front, the head to the left and the feet to the right (NO bed, NO pillow drawn); (6) standing and working at waist height, both hands forward holding nothing, as if stirring a pot.`;
const POSES = ['stand', 'walk1', 'walk2', 'sit', 'lie', 'work'];
const env = Object.fromEntries(fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').split(/\r?\n/).filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]));
const KEY = process.env.GEMINI_API_KEY || env.GEMINI_API_KEY;
const model = process.env.GEMINI_MODEL || 'gemini-3-pro-image';
const args = process.argv.slice(2);

async function keyed(input) {
  const { data, info } = await sharp(input).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i], g = data[i + 1], b = data[i + 2], m = Math.min(r, b) - g;
    let a = 255;
    if (m > 40) a = 0; else if (m > 12) a = Math.round(255 * (40 - m) / 28);
    if (a < 255) { data[i] = Math.min(r, g + 24); data[i + 2] = Math.min(b, g + 24); }
    data[i + 3] = a;
  }
  return { data, width: info.width, height: info.height };
}

if (args[0] === '--cut') {
  const manifest = {};
  for (const f of fs.readdirSync(OUT).filter((n) => /^[a-z]+-[mf]\.png$/.test(n))) {
    const key = f.replace('.png', '');
    const { data, width, height } = await keyed(path.join(OUT, f));
    const cw = Math.floor(width / 3), ch = Math.floor(height / 2);
    manifest[key] = {};
    for (let p = 0; p < 6; p++) {
      const cx = (p % 3) * cw, cy = Math.floor(p / 3) * ch;
      const cell = await sharp(data, { raw: { width, height, channels: 4 } }).extract({ left: cx + Math.round(cw * 0.04), top: cy + Math.round(ch * 0.03), width: cw - 2 * Math.round(cw * 0.04), height: ch - 2 * Math.round(ch * 0.03) }).png().toBuffer();
      const trimmed = await sharp(cell).trim({ threshold: 8 }).toBuffer({ resolveWithObject: true });
      const out = await sharp(trimmed.data).webp({ quality: 88, alphaQuality: 95 }).toBuffer();
      fs.writeFileSync(path.join(PUB, `${key}-${POSES[p]}.webp`), out);
      manifest[key][POSES[p]] = { w: trimmed.info.width, h: trimmed.info.height };
    }
    console.log('cut', key, JSON.stringify(manifest[key].stand));
  }
  fs.writeFileSync(path.join(PUB, 'wards.json'), JSON.stringify(manifest));
  process.exit(0);
}

if (!KEY) { console.log('no GEMINI_API_KEY'); process.exit(1); }
const all = Object.keys(RACES).flatMap((r) => ['m', 'f'].map((s) => `${r}-${s}`));
const want = args.length ? args : all;
let next = 0;
async function worker() {
  while (next < want.length) {
    const key = want[next++];
    const [race, sex] = key.split('-');
    const file = path.join(OUT, `${key}.png`);
    if (!RACES[race]) { console.log('unknown', key); continue; }
    if (fs.existsSync(file) && !process.env.REDO) { console.log(key, 'done already'); continue; }
    const portrait = path.join(ROOT, 'public', 'portraits', `${race}${sex === 'f' ? '-f' : ''}.jpg`);
    const parts = [...(fs.existsSync(portrait) ? [{ inlineData: { mimeType: 'image/jpeg', data: fs.readFileSync(portrait).toString('base64') } }, { text: '(reference portrait)' }] : []), { text: SHEET(RACES[race], sex) }];
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, { method: 'POST', headers: { 'x-goog-api-key': KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ parts }], generationConfig: { responseModalities: ['TEXT', 'IMAGE'], imageConfig: { aspectRatio: '3:2' } } }) });
        if (!res.ok) { console.log(key, 'failed', res.status); continue; }
        const body = await res.json();
        const part = (body.candidates?.[0]?.content?.parts ?? []).find((p) => p.inlineData?.data || p.inline_data?.data);
        const b64 = part?.inlineData?.data ?? part?.inline_data?.data;
        if (!b64) { console.log(key, 'no image'); continue; }
        fs.writeFileSync(file, Buffer.from(b64, 'base64')); console.log(key, 'made'); break;
      } catch (e) { console.log(key, 'error', e.message); }
    }
    await new Promise((r) => setTimeout(r, 1500));
  }
}
await Promise.all([worker(), worker(), worker(), worker()]);
