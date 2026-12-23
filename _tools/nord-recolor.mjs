// Recolours the Nordic dragon's texture (no paid call): node _tools/nord-recolor.mjs <in.glb> <out.glb>
import fs from 'node:fs';
import sharp from 'sharp';
const [src, dst] = process.argv.slice(2), b = fs.readFileSync(src);
const jl = b.readUInt32LE(12), j = JSON.parse(b.slice(20, 20 + jl)), bin = b.slice(28 + jl);
const views = j.bufferViews.map((v) => bin.slice(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength));
const iv = j.images[0].bufferView, { data, info } = await sharp(views[iv]).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const sm = (a, c, v) => { const t = Math.min(1, Math.max(0, (v - a) / (c - a))); return t * t * (3 - 2 * t); };
for (let k = 0; k < data.length; k += 4) {
  const r = data[k], g = data[k + 1], bl = data[k + 2], l = 0.3 * r + 0.59 * g + 0.11 * bl;
  const bronze = sm(48, 85, l) * sm(14, 34, r - bl);          // warm, lighter patches: armour plates and horns keep their colour
  const dark = 12 + l * 0.72;                                        // everything else: a cool charcoal
  const ch = [dark * 0.96, dark * 0.99, dark * 1.05], br = [l + (r - l) * 0.85, l + (g - l) * 0.85, l + (bl - l) * 0.85];
  for (let c = 0; c < 3; c++) data[k + c] = Math.min(255, Math.round(ch[c] + (br[c] - ch[c]) * bronze));
}
views[iv] = await sharp(data, { raw: info }).png().toBuffer();
let off = 0; const out = [];
views.forEach((v, i) => { j.bufferViews[i].byteOffset = off; j.bufferViews[i].byteLength = v.length; const pad = (4 - (v.length % 4)) % 4; out.push(v, Buffer.alloc(pad)); off += v.length + pad; });
j.buffers[0].byteLength = off;
let js = Buffer.from(JSON.stringify(j)); js = Buffer.concat([js, Buffer.alloc((4 - (js.length % 4)) % 4, 32)]);
const head = (len, type) => { const h = Buffer.alloc(8); h.writeUInt32LE(len, 0); h.write(type, 4, 'latin1'); return h; };
const body = Buffer.concat([head(js.length, 'JSON'), js, head(off, 'BIN\0'), ...out]);
const top = Buffer.alloc(12); top.write('glTF', 0); top.writeUInt32LE(2, 4); top.writeUInt32LE(12 + body.length, 8);
fs.writeFileSync(dst, Buffer.concat([top, body])); console.log('wrote', dst);
