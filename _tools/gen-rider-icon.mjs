// The horse and rider silhouette of the EMBARK button (a man's and a woman's): painted as a solid black silhouette on white by the image model, then cut to a mask (white where the silhouette is,
// transparent elsewhere), trimmed, turned to face RIGHT, and written to public/rider/icon-m.webp and icon-f.webp. The button colours it with CSS (mask-image), so it takes the button's own colour.
//   node _tools/gen-rider-icon.mjs [m] [f]      (REDO=1 paints again). Needs GEMINI_API_KEY in .env.local
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const ROOT = path.resolve(import.meta.dirname, '..');
const env = Object.fromEntries(fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').split(/\r?\n/).filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]));
const KEY = process.env.GEMINI_API_KEY || env.GEMINI_API_KEY;
const model = process.env.GEMINI_MODEL || 'gemini-3-pro-image';
const RIDER = {
  m: 'a man sitting upright in a riding cap and jacket and boots, one hand on the reins',
  f: 'a woman sitting upright with her long hair tied back and flowing, in a fitted riding jacket and a long skirt, one hand on the reins',
};
const raw = path.join(ROOT, '_data', 'rider'); fs.mkdirSync(raw, { recursive: true });
for (const sex of process.argv.slice(2).length ? process.argv.slice(2) : ['m', 'f']) {
  const file = path.join(raw, `icon-${sex}.png`);
  if (!fs.existsSync(file) || process.env.REDO) {
    const prompt = `A solid pure black silhouette on a plain pure white background: ${RIDER[sex]}, riding a horse at an elegant trot, seen exactly from the side, the horse facing LEFT with its head carried a little low and its neck arched, one front leg lifted and bent, the other legs mid-stride, the mane and the tail flowing, realistic natural proportions and anatomy, like the best classic equestrian clip-art silhouette. Completely flat black fill with no inner detail and no outline, no ground, no shadow, no text, no border. The figure fills most of the picture.`;
    let done = false;
    for (let attempt = 0; attempt < 3 && !done; attempt++) {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${KEY}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { responseModalities: ['IMAGE'] } }) });
      const j = await r.json();
      const img = j.candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
      if (!img) { console.log(sex, 'no image, retrying'); continue; }
      fs.writeFileSync(file, Buffer.from(img.inlineData.data, 'base64')); done = true; console.log('painted', sex);
    }
  }
  if (!fs.existsSync(file)) continue;
  // black on white -> white where the silhouette is (alpha), soft edge kept; trimmed to the figure; turned to face right
  const { data, info } = await sharp(fs.readFileSync(file)).greyscale().raw().toBuffer({ resolveWithObject: true });
  const out = Buffer.alloc(info.width * info.height * 4);
  for (let i = 0; i < data.length; i++) { const a = Math.max(0, Math.min(255, Math.round((200 - data[i]) * 255 / 120))); out[i * 4] = out[i * 4 + 1] = out[i * 4 + 2] = 255; out[i * 4 + 3] = a; }
  const png = await sharp(out, { raw: { width: info.width, height: info.height, channels: 4 } }).trim({ threshold: 8 }).flop().resize({ height: 260 }).webp({ quality: 92, alphaQuality: 100 }).toBuffer();
  fs.writeFileSync(path.join(ROOT, 'public', 'rider', `icon-${sex}.webp`), png);
  console.log('wrote', sex);
}
