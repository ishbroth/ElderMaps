// Three plots (front x-y, side z-y, top x-z) of the vertices of a .glb, with a 0.1 grid, to find the joints of a model:   node _tools/glb-plot.mjs <model.glb> <outPrefix>
import fs from 'node:fs';
import sharp from 'sharp';
const [file, prefix] = process.argv.slice(2);
const b = fs.readFileSync(file), jl = b.readUInt32LE(12), json = JSON.parse(b.slice(20, 20 + jl).toString()), binOff = 20 + jl + 8;
const prim = json.meshes[0].primitives[0], acc = json.accessors[prim.attributes.POSITION], bv = json.bufferViews[acc.bufferView];
const pos = new Float32Array(b.buffer.slice(b.byteOffset + binOff + (bv.byteOffset || 0), b.byteOffset + binOff + (bv.byteOffset || 0) + acc.count * 12));
const N = acc.count, S = 900, M = 0.6, px = (v) => Math.round(((v + M) / (2 * M)) * S);
async function view(name, ax, ay) {
  const svg = [`<svg width="${S}" height="${S}" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="#111"/>`];
  for (let g = -0.5; g <= 0.51; g += 0.1) { const p = px(g); svg.push(`<line x1="${p}" y1="0" x2="${p}" y2="${S}" stroke="${Math.abs(g) < 0.01 ? '#666' : '#2a2a2a'}"/><line x1="0" y1="${S - p}" x2="${S}" y2="${S - p}" stroke="${Math.abs(g) < 0.01 ? '#666' : '#2a2a2a'}"/><text x="${p + 2}" y="12" fill="#999" font-size="11">${g.toFixed(1)}</text><text x="2" y="${S - p + 12}" fill="#999" font-size="11">${g.toFixed(1)}</text>`); }
  for (let i = 0; i < N; i++) svg.push(`<rect x="${px(pos[i * 3 + ax])}" y="${S - px(pos[i * 3 + ay])}" width="2" height="2" fill="#e6a06a"/>`);
  svg.push('</svg>');
  await sharp(Buffer.from(svg.join(''))).png().toFile(`${prefix}-${name}.png`);
}
await view('front', 0, 1); await view('side', 2, 1); await view('top', 0, 2);
console.log('plots written', prefix);
