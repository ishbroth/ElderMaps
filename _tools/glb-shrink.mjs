// Re-encodes a .glb's picture(s) as JPEG (the Trellis model ships a 4 MB PNG texture): node _tools/glb-shrink.mjs in.glb out.glb [size=1536] [quality=86]
import fs from 'node:fs';
import sharp from 'sharp';
const [inF, outF, size = '1536', q = '86'] = process.argv.slice(2);
const b = fs.readFileSync(inF), jl = b.readUInt32LE(12), json = JSON.parse(b.toString('utf8', 20, 20 + jl)), binStart = 20 + jl + 8, bin = b.subarray(binStart, binStart + b.readUInt32LE(20 + jl));
const parts = []; let off = 0; const views = json.bufferViews.map((v) => ({ ...v }));
const imgViews = new Map((json.images ?? []).map((im, i) => [im.bufferView, i]));
for (let i = 0; i < views.length; i++) {
  const v = views[i]; let data = bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength);
  if (imgViews.has(i)) { data = await sharp(data).resize(Number(size), Number(size), { fit: 'inside' }).jpeg({ quality: Number(q), mozjpeg: true }).toBuffer(); json.images[imgViews.get(i)].mimeType = 'image/jpeg'; }
  const pad = (4 - (off % 4)) % 4; if (pad) { parts.push(Buffer.alloc(pad)); off += pad; }
  v.byteOffset = off; v.byteLength = data.length; parts.push(data); off += data.length;
}
const pad = (4 - (off % 4)) % 4; if (pad) { parts.push(Buffer.alloc(pad)); off += pad; }
json.buffers[0].byteLength = off;
let js = Buffer.from(JSON.stringify({ ...json, bufferViews: views })); const jp = (4 - (js.length % 4)) % 4; js = Buffer.concat([js, Buffer.alloc(jp, 0x20)]);
const binB = Buffer.concat(parts), head = Buffer.alloc(12); head.write('glTF', 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(12 + 8 + js.length + 8 + binB.length, 8);
const h1 = Buffer.alloc(8); h1.writeUInt32LE(js.length, 0); h1.write('JSON', 4); const h2 = Buffer.alloc(8); h2.writeUInt32LE(binB.length, 0); h2.write('BIN\0', 4);
fs.writeFileSync(outF, Buffer.concat([head, h1, js, h2, binB]));
console.log(inF, (b.length / 1e6).toFixed(2), 'MB ->', outF, (fs.statSync(outF).size / 1e6).toFixed(2), 'MB');
