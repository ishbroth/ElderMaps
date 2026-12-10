// Gives a shape-locked stair picture (from gen-stairs-flux.mjs) the real look of the style's own rooms: Gemini sees the stair picture (shape: fixed) and the style's room pictures (look: to match).
//   node _tools/restyle-stair.mjs <style> <variant>     reads _data/house/flux/<style>-<variant>-flux-depth-pro.png and -control.png; writes -final.png/.webp there; WRITE=1 puts the cut picture in public/house/<style>/stair-<variant>.webp
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const ROOT = path.resolve(import.meta.dirname, '..');
const D = path.join(ROOT, '_data', 'house', 'flux');
const env = Object.fromEntries(fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').split(/\r?\n/).filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]));
const KEY = process.env.GEMINI_API_KEY || env.GEMINI_API_KEY;
const src = fs.readFileSync(path.join(ROOT, '_tools', 'gen-house-batch.mjs'), 'utf8');
const STYLES = new Function('return ' + src.slice(src.indexOf('const STYLES = {') + 'const STYLES = '.length, src.indexOf('\n};', src.indexOf('const STYLES = {')) + 2))();
const [style, variant] = process.argv.slice(2);
if (!KEY || !STYLES[style] || !variant) { console.log('usage: <style> <variant>'); process.exit(1); }
const model = process.env.GEMINI_MODEL || 'gemini-3-pro-image';
const png = async (f, w) => (await sharp(f).flatten({ background: '#202020' }).resize(w, w, { fit: 'inside' }).png().toBuffer()).toString('base64');
const shape = await png(path.join(D, `${style}-${variant}-flux-depth-pro.png`), 1024);
const refs = await Promise.all(['living', 'hallway', 'bedroom'].map((n) => png(path.join(ROOT, 'public', 'house', style, `${n}.webp`), 700)));
const prompt = `The FIRST picture is a stairwell whose GEOMETRY is final: every step, riser, landing, wall and edge, its outline and its proportions. Do NOT move, add, remove, resize, reshape or re-angle any of it; the stairs, flights and landings stay exactly where they are. The OTHER pictures are finished rooms of the very same house in ${STYLES[style]}. Repaint the first picture so it is plainly part of that house: use EXACTLY the same materials, wood, plaster and stone, the same colours, the same lamps and trim, the same painterly rendering and the same lighting as the room pictures; the same level of detail. Remove everything that is not architecture: NO furniture, crates, rugs, pots, props, people or text, and no doorways or openings in the walls. Keep the plain dark background flat. Output one picture of the same size.`;
const parts = [{ text: prompt }, { inlineData: { mimeType: 'image/png', data: shape } }, ...refs.map((d) => ({ inlineData: { mimeType: 'image/png', data: d } }))];
let done = false;
for (let a = 0; a < 3 && !done; a++) {
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${KEY}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ parts }], generationConfig: { responseModalities: ['IMAGE'] } }) });
  const j = await r.json();
  const img = j.candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
  if (!img) { console.log('no image', JSON.stringify(j).slice(0, 200)); continue; }
  const raw = Buffer.from(img.inlineData.data, 'base64');
  fs.writeFileSync(path.join(D, `${style}-${variant}-final.png`), raw);
  // cut to the shape: what the control picture shows as the plain dark colour is background
  const ctl = await sharp(path.join(D, `${style}-${variant}-control.png`)).raw().toBuffer({ resolveWithObject: true });
  const n = 1024 * 820, mask = Buffer.alloc(n);
  for (let i = 0; i < n; i++) mask[i] = ctl.data[i * 3] === 20 && ctl.data[i * 3 + 1] === 20 && ctl.data[i * 3 + 2] === 20 ? 0 : 255;
  const soft = await sharp(mask, { raw: { width: 1024, height: 820, channels: 1 } }).blur(1.2).extractChannel(0).raw().toBuffer();
  const pic = await sharp(raw).resize(1024, 820, { fit: 'fill' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 0; i < n; i++) pic.data[i * 4 + 3] = soft[i];
  const webp = await sharp(pic.data, { raw: pic.info }).webp({ quality: 90, alphaQuality: 95 }).toBuffer();
  fs.writeFileSync(path.join(D, `${style}-${variant}-final.webp`), webp);
  if (process.env.WRITE) fs.writeFileSync(path.join(ROOT, 'public', 'house', style, `stair-${variant}.webp`), webp);
  console.log('done', style, variant); done = true;
}
