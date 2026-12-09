// Paints the dead dragon's picture (public/combat/enemies/dragon-3.webp, the pose it dies in) again as its bare skeleton in exactly the same pose: public/combat/enemies/dragonbones.webp
//   node _tools/gen-dragon-bones.mjs [attempts]     (the raw pictures go to _data/dragon-bones/; the first good one is cut out on its flat magenta and written)
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const ROOT = path.resolve(import.meta.dirname, '..');
const env = Object.fromEntries(fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').split(/\r?\n/).filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]));
const KEY = process.env.GEMINI_API_KEY || env.GEMINI_API_KEY;
const model = process.env.GEMINI_MODEL || 'gemini-3-pro-image';
const n = Number(process.argv[2] || 2);
const OUT = path.join(ROOT, '_data', 'dragon-bones'); fs.mkdirSync(OUT, { recursive: true });
const src = path.join(ROOT, 'public', 'combat', 'enemies', 'dragon-3.webp');
const meta = await sharp(src).metadata();
const W = meta.width * 4, H = meta.height * 4;
const input = await sharp(src).resize(W, H).flatten({ background: '#ff00ff' }).png().toBuffer();
const prompt = 'Repaint this exact dragon picture as the dragon\'s BARE SKELETON, keeping the pose, the angle, the proportions and the outline EXACTLY as they are: the same head angle and open jaw direction, the same neck, the same spread of both wings, the same tail, the same legs. Remove all skin, scales, flesh and the wing membranes completely: show only the bones: a long skull with teeth and eye sockets, the spine and tail as a row of vertebrae, ribs, the shoulder and hip bones, the leg bones and claws, and the wings as long finger bones and arm bones fanned out with NOTHING stretched between them. Aged ivory and grey-brown bone with dark shadow in the joints and sockets, realistic high-fantasy video game render like the original, lit the same way as the original. Keep the background the exact same flat magenta. No ground, no shadow on the ground, no glow, no text.';
for (let i = 0; i < n; i++) {
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${KEY}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ parts: [{ inlineData: { mimeType: 'image/png', data: input.toString('base64') } }, { text: prompt }] }], generationConfig: { responseModalities: ['TEXT', 'IMAGE'] } }) });
  const j = await r.json();
  const img = j.candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
  if (!img) { console.log('no image', JSON.stringify(j).slice(0, 200)); continue; }
  const raw = Buffer.from(img.inlineData.data, 'base64');
  fs.writeFileSync(path.join(OUT, `raw-${i}.png`), raw);
  // cut out the magenta (and its blended edge) and trim to the bones
  const { data, info } = await sharp(raw).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let p = 0; p < data.length; p += 4) {
    const rr = data[p], gg = data[p + 1], bb = data[p + 2], mag = Math.min(rr, bb) - gg;
    if (mag > 90) data[p + 3] = 0;
    else if (mag > 40) { data[p + 3] = Math.round((255 * (90 - mag)) / 50); data[p] = Math.min(rr, gg + 40); data[p + 2] = Math.min(bb, gg + 40); }
  }
  await sharp(data, { raw: info }).trim().webp({ quality: 90, alphaQuality: 95 }).toFile(path.join(OUT, `bones-${i}.webp`));
  await sharp(path.join(OUT, `bones-${i}.webp`)).flatten({ background: '#445' }).jpeg().toFile(path.join(OUT, `bones-${i}.jpg`));
  console.log('wrote', i);
}
