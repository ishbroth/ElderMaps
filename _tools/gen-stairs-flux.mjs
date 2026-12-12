// Skins the exact clay render of a stairwell with a shape-locking model on Replicate (FLUX depth / canny: it follows the supplied geometry, it does not reinvent it).
//   node _tools/gen-stairs-flux.mjs <style> <variant> [model]     variants: u-back u-front w-back w-front      model: flux-depth-pro (default) | flux-canny-pro
// Writes _data/house/flux/<style>-<variant>-<model>.png (the raw picture) and .webp (cut to the shape); set WRITE=1 to also put the cut one in public/house/<style>/.
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { renderStair } from './stair-render.mjs';
const ROOT = path.resolve(import.meta.dirname, '..');
const OUTD = path.join(ROOT, '_data', 'house', 'flux'); fs.mkdirSync(OUTD, { recursive: true });
const env = Object.fromEntries(fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').split(/\r?\n/).filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]));
const TOKEN = process.env.REPLICATE_API_TOKEN || env.REPLICATE_API_TOKEN;
const src = fs.readFileSync(path.join(ROOT, '_tools', 'gen-house-batch.mjs'), 'utf8');
const STYLES = new Function('return ' + src.slice(src.indexOf('const STYLES = {') + 'const STYLES = '.length, src.indexOf('\n};', src.indexOf('const STYLES = {')) + 2))();
const [style, variant, model = 'flux-depth-pro'] = process.argv.slice(2);
if (!TOKEN || !STYLES[style] || !variant) { console.log('usage: <style> <u-back|u-front|w-back|w-front> [flux-depth-pro|flux-canny-pro]'); process.exit(1); }
const [shape, open] = variant.split('-');
const SEED = process.env.SEED ? Number(process.env.SEED) : undefined;

const { png } = await renderStair(shape, open);
// the control picture: the clay render on a plain dark floor colour instead of the magenta cut-out colour
const { data, info } = await sharp(png).raw().toBuffer({ resolveWithObject: true });
const mask = Buffer.alloc(info.width * info.height);
for (let i = 0; i < mask.length; i++) { const r = data[i * 3], g = data[i * 3 + 1], b = data[i * 3 + 2]; const mag = Math.min(r, b) - g > 120; mask[i] = mag ? 0 : 255; if (mag) { data[i * 3] = data[i * 3 + 1] = data[i * 3 + 2] = 20; } }
const control = await sharp(data, { raw: info }).png().toBuffer();
fs.writeFileSync(path.join(OUTD, `${style}-${variant}-control.png`), control);

const prompt = `Isometric video game render of the inside of a ${shape === 'w' ? 'grand W-shaped' : shape === 'cu' ? 'U-shaped continuous staircase that climbs steadily up and wraps around in a U back toward where it started, with no landing, every step clearly visible as its own separate stone slab with a distinct edge, in BOTH flights, alternating light and dark slabs' : 'U-shaped'} stairwell, cut away, in ${STYLES[style]}. Solid stone, wood and plaster in this style's real materials, carved steps with visible vertical risers and lit treads, worn edges, balustrades and lamps along the existing edges, plain solid walls with no doorways, rich detailed textures, soft warm light, painterly realism like a high-end fantasy game, empty: no furniture, no people, no text. Plain dark background.`;
const call = async (url, init) => { const r = await fetch(url, { ...init, headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json', Prefer: 'wait=60', ...(init?.headers ?? {}) } }); return r.json(); };
let p = await call(`https://api.replicate.com/v1/models/black-forest-labs/${model}/predictions`, { method: 'POST', body: JSON.stringify({ input: { prompt, control_image: 'data:image/png;base64,' + control.toString('base64'), steps: 50, ...(SEED !== undefined ? { seed: SEED } : {}), guidance: model.includes('canny') ? 30 : 15, output_format: 'png', safety_tolerance: 5 } }) });
for (let i = 0; i < 60 && p.status && !['succeeded', 'failed', 'canceled'].includes(p.status); i++) { await new Promise((r) => setTimeout(r, 2000)); p = await call(p.urls.get); }
if (p.status !== 'succeeded') { console.log('failed', JSON.stringify(p).slice(0, 400)); process.exit(1); }
const url = Array.isArray(p.output) ? p.output[0] : p.output;
const raw = Buffer.from(await (await fetch(url)).arrayBuffer());
fs.writeFileSync(path.join(OUTD, `${style}-${variant}${SEED !== undefined ? '-s' + SEED : ''}-${model}.png`), raw);
// cut to the shape of the render (everything outside it becomes see-through)
const pic = await sharp(raw).resize(1024, 820, { fit: 'fill' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const soft = await sharp(mask, { raw: { width: 1024, height: 820, channels: 1 } }).blur(1.2).extractChannel(0).raw().toBuffer();
for (let i = 0; i < soft.length; i++) pic.data[i * 4 + 3] = soft[i];
const webp = await sharp(pic.data, { raw: pic.info }).webp({ quality: 90, alphaQuality: 95 }).toBuffer();
fs.writeFileSync(path.join(OUTD, `${style}-${variant}${SEED !== undefined ? '-s' + SEED : ''}-${model}.webp`), webp);
if (process.env.WRITE) fs.writeFileSync(path.join(ROOT, 'public', 'house', style, `stair-${variant}.webp`), webp);
console.log('done', style, variant, model, 'predict_time', p.metrics?.predict_time);
