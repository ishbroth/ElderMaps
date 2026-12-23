// The 3D "modeler" (image-to-3D on Replicate) on the views of the NEW dragon's concept sheet:
//   node _tools/gen-nord-dragon-3d.mjs trellis|hunyuan <concept n> [seed]      -> _data/nord-dragon/glb/<model>-c<n>[-s<seed>]-*.(glb|mp4|png)
// The grey background of the sheet is cut away first; the right side is the left side mirrored. REPLICATE_API_TOKEN in .env.local.
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const ROOT = path.resolve(import.meta.dirname, '..'), SRC = path.join(ROOT, '_data', 'nord-dragon'), OUT = path.join(SRC, 'glb'); fs.mkdirSync(OUT, { recursive: true });
const env = Object.fromEntries(fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').split(/\r?\n/).filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]));
const TOKEN = process.env.REPLICATE_API_TOKEN || env.REPLICATE_API_TOKEN;
const [which = 'trellis', n = '2', seedArg] = process.argv.slice(2);
const SEED = seedArg !== undefined ? Number(seedArg) : undefined;
// one view, on its own transparent background (the flat grey is keyed out by its distance from the corner colour), on a square canvas
const uri = async (name, mirror = false) => {
  const { data, info } = await sharp(path.join(SRC, `view-${n}-${name}.png`)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height, c = [data[0], data[1], data[2]];
  for (let i = 0; i < W * H; i++) { const d = Math.hypot(data[i * 4] - c[0], data[i * 4 + 1] - c[1], data[i * 4 + 2] - c[2]); data[i * 4 + 3] = d < 22 ? 0 : d < 40 ? Math.round(((d - 22) / 18) * 255) : 255; }
  let im = sharp(data, { raw: info }); if (mirror) im = im.flop();
  const side = Math.max(W, H) + 40, buf = await im.png().toBuffer();
  const sq = await sharp({ create: { width: side, height: side, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite([{ input: buf, gravity: 'centre' }]).png().toBuffer();
  fs.writeFileSync(path.join(OUT, `in-c${n}-${name}${mirror ? '-m' : ''}.png`), sq);
  return 'data:image/png;base64,' + sq.toString('base64');
};
const imgs = { front: await uri('front'), back: await uri('back'), left: await uri('side'), right: await uri('side', true) };
const call = async (url, init) => (await fetch(url, { ...init, headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json', Prefer: 'wait=60' } })).json();
const model = which === 'hunyuan' ? 'tencent/hunyuan3d-2mv' : 'firtoz/trellis';
const input = which === 'hunyuan'
  ? { front_image: imgs.front, back_image: imgs.back, left_image: imgs.left, right_image: imgs.right, steps: 30, guidance_scale: 5, octree_resolution: 256, remove_background: false, file_type: 'glb' }
  : { images: [imgs.front, imgs.back, imgs.left, imgs.right], texture_size: Number(process.env.TEX || 2048), mesh_simplify: 0.95, generate_color: true, generate_model: true, return_no_background: false, ...(SEED !== undefined ? { seed: SEED, randomize_seed: false } : {}) };
const info = await call(`https://api.replicate.com/v1/models/${model}`);
let p = await call('https://api.replicate.com/v1/predictions', { method: 'POST', body: JSON.stringify({ version: info.latest_version?.id, input }) });
if (p.error || p.detail) { console.log('start failed', JSON.stringify(p).slice(0, 400)); process.exit(1); }
for (let i = 0; i < 180 && !['succeeded', 'failed', 'canceled'].includes(p.status); i++) { await new Promise((r) => setTimeout(r, 4000)); p = await call(p.urls.get); }
console.log(which, p.status, 'predict_time', p.metrics?.predict_time, p.error ?? '');
if (p.status !== 'succeeded') { console.log(JSON.stringify(p).slice(0, 500)); process.exit(1); }
const files = [];
const walk = (v, key) => { if (typeof v === 'string' && /^https?:/.test(v)) files.push([key, v]); else if (Array.isArray(v)) v.forEach((x, i) => walk(x, key + i)); else if (v && typeof v === 'object') Object.entries(v).forEach(([k, x]) => walk(x, k)); };
walk(p.output, 'out');
for (const [k, u] of files) { const ext = path.extname(new URL(u).pathname) || '.bin'; const f = path.join(OUT, `${which}-c${n}${SEED !== undefined ? '-s' + SEED : ''}-${k}${ext}`); fs.writeFileSync(f, Buffer.from(await (await fetch(u)).arrayBuffer())); console.log('wrote', path.basename(f), (fs.statSync(f).size / 1e6).toFixed(1), 'MB'); }
