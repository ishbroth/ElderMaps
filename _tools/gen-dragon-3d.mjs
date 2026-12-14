// Tries a 3D model of the dragon from the pictures we already have (front, back, side, other side) on Replicate.
//   node _tools/gen-dragon-3d.mjs trellis|hunyuan [front back left right]     (the pictures default to dragonc-5 dragonc-0 dragonf-0 and dragonf-0 mirrored)
// Writes _data/dragon3d/<model>-*.(glb|mp4|png). The token is REPLICATE_API_TOKEN in .env.local.
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const ROOT = path.resolve(import.meta.dirname, '..');
const OUT = path.join(ROOT, '_data', 'dragon3d'); fs.mkdirSync(OUT, { recursive: true });
const env = Object.fromEntries(fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').split(/\r?\n/).filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]));
const TOKEN = process.env.REPLICATE_API_TOKEN || env.REPLICATE_API_TOKEN;
const [which = 'trellis', ...names] = process.argv.slice(2);
const [fN = 'dragonc-5', bN = 'dragonc-0', lN = 'dragonf-0'] = names;
const E = path.join(ROOT, 'public', 'combat', 'enemies');
const uri = async (name, mirror = false) => {
  let im = sharp(path.join(E, name + '.webp')).ensureAlpha();
  const m = await im.metadata();
  // a square canvas with the dragon centred, on its own transparent background
  const side = Math.max(m.width, m.height) + 40;
  let buf = await im.png().toBuffer();
  if (mirror) buf = await sharp(buf).flop().png().toBuffer();
  const sq = await sharp({ create: { width: side, height: side, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite([{ input: buf, gravity: 'centre' }]).png().toBuffer();
  fs.writeFileSync(path.join(OUT, `in-${name}${mirror ? '-m' : ''}.png`), sq);
  return 'data:image/png;base64,' + sq.toString('base64');
};
const imgs = { front: await uri(fN), back: await uri(bN), left: await uri(lN), right: await uri(lN, true) };
const call = async (url, init) => (await fetch(url, { ...init, headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json', Prefer: 'wait=60' } })).json();
const model = which === 'hunyuan' ? 'tencent/hunyuan3d-2mv' : 'firtoz/trellis';
const SEED = process.env.SEED ? Number(process.env.SEED) : undefined;
const input = which === 'hunyuan'
  ? { front_image: imgs.front, back_image: imgs.back, left_image: imgs.left, right_image: imgs.right, steps: 30, guidance_scale: 5, octree_resolution: 256, remove_background: true, file_type: 'glb' }
  : { images: [imgs.front, imgs.back, imgs.left, imgs.right], texture_size: Number(process.env.TEX || 1024), mesh_simplify: 0.95, generate_color: true, generate_model: true, return_no_background: false, ...(SEED !== undefined ? { seed: SEED, randomize_seed: false } : {}) };
// (a community model is started by its version)
const info = await call(`https://api.replicate.com/v1/models/${model}`);
let p = await call('https://api.replicate.com/v1/predictions', { method: 'POST', body: JSON.stringify({ version: info.latest_version?.id, input }) });
if (p.error || p.detail) { console.log('start failed', JSON.stringify(p).slice(0, 400)); process.exit(1); }
for (let i = 0; i < 150 && !['succeeded', 'failed', 'canceled'].includes(p.status); i++) { await new Promise((r) => setTimeout(r, 4000)); p = await call(p.urls.get); }
console.log(p.status, 'predict_time', p.metrics?.predict_time, p.error ?? '');
if (p.status !== 'succeeded') { console.log(JSON.stringify(p).slice(0, 500)); process.exit(1); }
const files = [];
const walk = (v, key) => { if (typeof v === 'string' && /^https?:/.test(v)) files.push([key, v]); else if (Array.isArray(v)) v.forEach((x, i) => walk(x, key + i)); else if (v && typeof v === 'object') Object.entries(v).forEach(([k, x]) => walk(x, k)); };
walk(p.output, 'out');
for (const [k, u] of files) { const ext = path.extname(new URL(u).pathname) || '.bin'; const f = path.join(OUT, `${which}${SEED !== undefined ? '-s' + SEED : ''}${process.env.TEX ? '-t' + process.env.TEX : ''}-${k}${ext}`); fs.writeFileSync(f, Buffer.from(await (await fetch(u)).arrayBuffer())); console.log('saved', f); }
