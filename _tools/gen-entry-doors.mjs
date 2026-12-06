// The grand entrance door of every style, one picture each (public/house/<style>/entrydoor.webp): a solid, closed, double door in its frame, seen straight on, standing on the floor line, grander than the style's
// ordinary doorway; it is set in the lower-left side of the entrance hall (the side that has no wall, where the house is entered from).   node _tools/gen-entry-doors.mjs [style ...]     (REDO=1 paints again)
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const ROOT = path.resolve(import.meta.dirname, '..');
const RAW = path.join(ROOT, '_data', 'house', 'raw');
const env = Object.fromEntries(fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').split(/\r?\n/).filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]));
const KEY = process.env.GEMINI_API_KEY || env.GEMINI_API_KEY;
const model = process.env.GEMINI_MODEL || 'gemini-3-pro-image';
const src = fs.readFileSync(path.join(ROOT, '_tools', 'gen-house-batch.mjs'), 'utf8');
const a = src.indexOf('const STYLES = {'), b = src.indexOf('\n};', a);
const STYLES = new Function(`return ${src.slice(a + 'const STYLES = '.length, b + 2)}`)();
const styles = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(STYLES);
async function cut(buf) {
  const { data, info } = await sharp(buf).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let x0 = info.width, y0 = info.height, x1 = 0, y1 = 0;
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i], g = data[i + 1], bl = data[i + 2], mag = Math.min(r, bl) - g;
    if (mag > 90) data[i + 3] = 0; else if (mag > 50) { data[i + 3] = Math.round(255 * (90 - mag) / 40); data[i] = Math.min(r, g + 40); data[i + 2] = Math.min(bl, g + 40); }
    if (data[i + 3] > 60) { const p = i / 4, x = p % info.width, y = Math.floor(p / info.width); if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  return sharp(data, { raw: info }).extract({ left: x0, top: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 }).webp({ quality: 90, alphaQuality: 95 }).toBuffer();
}
async function one(style) {
  const out = path.join(ROOT, 'public', 'house', style, 'entrydoor.webp');
  if (fs.existsSync(out) && !process.env.REDO) { console.log(style, 'exists'); return; }
  const doorFile = path.join(ROOT, 'public', 'house', style, 'door.webp');
  const ref = fs.existsSync(doorFile) ? [{ inlineData: { mimeType: 'image/png', data: (await sharp(fs.readFileSync(doorFile)).flatten({ background: '#ff00ff' }).png().toBuffer()).toString('base64') } }] : [];
  const note = ref.length ? ' The picture shows an ordinary interior doorway of this same style: take its materials, colours, metalwork and carving from it, but this one is a grander, bigger, SOLID entrance door.' : '';
  const prompt = `The grand front entrance door of a house in ${STYLES[style]}, seen straight on from the front: a tall, SOLID, CLOSED double door in a strong frame or arch of the style's own material and shape, with its own handles or rings, hinges and carved or inlaid decoration, the door leaves fully shut (not an opening, nothing seen beyond it), standing on a plain flat threshold at its foot. ONLY the door and its frame, centred, standing alone on a flat solid magenta (#ff00ff) background: no wall around it beyond its own frame and arch, no floor, no steps, no people, no furniture, no text, no shadow. The bottom edge of the frame is a straight horizontal line. Realistic high-fantasy video game render, painterly realism, no outline, the whole door visible with a small margin of magenta all round.${note}`;
  for (let attempt = 0; attempt < 3; attempt++) {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${KEY}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ parts: [...ref, { text: prompt }] }], generationConfig: { responseModalities: ['IMAGE'], imageConfig: { aspectRatio: '3:4' } } }) });
    const j = await r.json();
    const img = j.candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
    if (img) { const raw = Buffer.from(img.inlineData.data, 'base64'); fs.writeFileSync(path.join(RAW, `${style}-entrydoor.png`), raw); fs.writeFileSync(out, await cut(raw)); console.log('wrote', style); return; }
  }
  console.log('FAILED', style);
}
let next = 0;
await Promise.all([0, 1, 2].map(async () => { while (next < styles.length) { const s = styles[next++]; try { await one(s); } catch (e) { console.log(s, 'error', e.message); } } }));
console.log('DONE');
