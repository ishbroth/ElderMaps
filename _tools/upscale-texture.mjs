// Upscales a texture on Replicate (Real-ESRGAN, about a cent): node _tools/upscale-texture.mjs in.png out.png [scale=2]
import fs from 'node:fs';
import sharp from 'sharp';
import path from 'node:path';
const ROOT = path.resolve(import.meta.dirname, '..');
const env = Object.fromEntries(fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').split(/\r?\n/).filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]));
const TOKEN = process.env.REPLICATE_API_TOKEN || env.REPLICATE_API_TOKEN;
const [inp, out, scale = '2'] = process.argv.slice(2);
const call = async (url, init) => (await fetch(url, { ...init, headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json', Prefer: 'wait=60' } })).json();
const info = await call('https://api.replicate.com/v1/models/nightmareai/real-esrgan');
let p = await call('https://api.replicate.com/v1/predictions', { method: 'POST', body: JSON.stringify({ version: info.latest_version.id, input: { image: 'data:image/png;base64,' + fs.readFileSync(inp).toString('base64'), scale: Number(scale), face_enhance: false } }) });
for (let i = 0; i < 100 && p.status && !['succeeded', 'failed', 'canceled'].includes(p.status); i++) { await new Promise((r) => setTimeout(r, 3000)); p = await call(p.urls.get); }
if (p.status !== 'succeeded') { console.log('failed', JSON.stringify(p).slice(0, 300)); process.exit(1); }
const url = Array.isArray(p.output) ? p.output[0] : p.output;
const buf = Buffer.from(await (await fetch(url)).arrayBuffer());
fs.writeFileSync(out, buf); const m = await sharp(buf).metadata(); console.log('saved', out, m.width, m.height);
