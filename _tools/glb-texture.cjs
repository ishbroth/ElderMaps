// Pulls the colour texture out of a GLB:  node _tools/glb-texture.cjs in.glb out.(png|jpg)
const fs = require('fs');
const b = fs.readFileSync(process.argv[2]);
const jl = b.readUInt32LE(12), json = JSON.parse(b.slice(20, 20 + jl).toString('utf8'));
const binStart = 20 + jl + 8;
const im = json.images[0], bv = json.bufferViews[im.bufferView];
const data = b.slice(binStart + (bv.byteOffset || 0), binStart + (bv.byteOffset || 0) + bv.byteLength);
fs.writeFileSync(process.argv[3], data); console.log(im.mimeType, data.length);
