// A fresh hallway and a painted doorway for every style of the house (the old painted hallway is the reference for the look).
//   node _tools/gen-house-extras.mjs [style ...]   -> public/house/<style>/hallway.webp (plain corridor in the room template) and public/house/<style>/door.webp (a doorway on its own, transparent)
// Needs GEMINI_API_KEY in .env.local. Skips what exists unless REDO=1.
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const ROOT = path.resolve(import.meta.dirname, '..');
const RAW = path.join(ROOT, '_data', 'house', 'raw');
const env = Object.fromEntries(fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').split(/\r?\n/).filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]));
const KEY = process.env.GEMINI_API_KEY || env.GEMINI_API_KEY;
const model = process.env.GEMINI_MODEL || 'gemini-3-pro-image';
// the style descriptions are the ones the rooms were painted from
const src = fs.readFileSync(path.join(ROOT, '_tools', 'gen-house-batch.mjs'), 'utf8');
const a = src.indexOf('const STYLES = {'), b = src.indexOf('\n};', a);
const STYLES = new Function(`return ${src.slice(a + 'const STYLES = '.length, b + 2)}`)();
const template = fs.readFileSync(path.join(ROOT, '_data', 'house', 'template.png')).toString('base64');
const styles = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(STYLES);

async function cut(buf, w, h) {
  const { data, info } = await sharp(buf).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i], g = data[i + 1], bl = data[i + 2];
    const mag = Math.min(r, bl) - g;
    if (mag > 90) data[i + 3] = 0;
    else if (mag > 50) { data[i + 3] = Math.round(255 * (90 - mag) / 40); data[i] = Math.min(r, g + 40); data[i + 2] = Math.min(bl, g + 40); }
  }
  let img = sharp(data, { raw: info });
  if (w) img = img.resize(w, h, { fit: 'fill' });
  return img.webp({ quality: 88, alphaQuality: 95 }).toBuffer();
}
async function ask(parts, aspect) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${KEY}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ parts }], generationConfig: { responseModalities: ['TEXT', 'IMAGE'], ...(aspect ? { imageConfig: { aspectRatio: aspect } } : {}) } }) });
    const j = await r.json();
    const img = j.candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
    if (img) return Buffer.from(img.inlineData.data, 'base64');
  }
  return null;
}
async function one(style) {
  const dir = path.join(ROOT, 'public', 'house', style); fs.mkdirSync(dir, { recursive: true });
  const refFile = path.join(RAW, `${style}-hallway.png`);
  const ref = fs.existsSync(refFile) ? [{ inlineData: { mimeType: 'image/png', data: fs.readFileSync(refFile).toString('base64') } }] : [];
  const refNote = ref.length ? ' The second picture is an older painting of this same style: take its materials, colours, finishes and the look of its doorways from it.' : '';
  const hall = path.join(dir, 'hallway.webp');
  if (!fs.existsSync(hall) || process.env.REDO) {
    const raw = await ask([{ inlineData: { mimeType: 'image/png', data: template } }, ...ref, { text: `Keep this exact isometric cutaway silhouette (the floor diamond and the two back walls, the magenta stays flat magenta) and paint it as a plain, empty corridor of a house in ${STYLES[style]}. Realistic high-fantasy video game render, rich detailed textures, soft warm light, painterly realism, no outline. The corridor is EMPTY and PLAIN: one continuous floor material, and two back walls each of one continuous plain wall material along their whole length, with only a very simple repeating pattern, a low skirting at the foot and a cornice at the top. NO doorways, NO archways, NO windows, NO niches, NO shelves, NO furniture, NO lamps, NO people and nothing on the floor: it has to join other rooms seamlessly, so keep it quiet and even.${refNote}` }]);
    if (raw) { fs.writeFileSync(path.join(RAW, `${style}-hallway.new.png`), raw); fs.writeFileSync(hall, await cut(raw, 1024, 820)); console.log('wrote', style, 'hallway'); } else console.log('FAILED', style, 'hallway');
  }
  const door = path.join(dir, 'door.webp');
  if (!fs.existsSync(door) || process.env.REDO) {
    const raw = await ask([...ref, { text: `A single doorway of a house in ${STYLES[style]}, seen straight on from the front, the way the doorway openings look in the reference painting: its frame or arch in the style's own material and shape, the opening dark and warmly lit beyond, a plain threshold at the foot. ONLY the doorway, centred, standing alone on a flat solid magenta (#ff00ff) background: no wall around it beyond its own frame and arch, no floor, no furniture, no people, no text. Realistic high-fantasy video game render, painterly realism, no outline, the whole doorway visible with a margin of magenta all round.${refNote}` }], '3:4');
    if (raw) { fs.writeFileSync(path.join(RAW, `${style}-door.png`), raw); fs.writeFileSync(door, await cut(raw)); console.log('wrote', style, 'door'); } else console.log('FAILED', style, 'door');
  }
}
let next = 0;
await Promise.all([0, 1, 2].map(async () => { while (next < styles.length) { const s = styles[next++]; try { await one(s); } catch (e) { console.log(s, 'error', e.message); } } }));
console.log('DONE');
