// Turns the dragon's paintings (_data/skin/paint-<view>.png) into the maps its shader lays on it, public/combat/dragon3d/skin-<view>.webp: the grey ground round each painting is replaced by
// the colour of the nearest painted point, so that nothing grey can show at an edge. Where the model is comes from the clay view the painting was made over. Usage: node _tools/build-dragon-skin.mjs
import sharp from 'sharp';
sharp.cache(false);
const OUT = { side: [2048, 1152], top: [1536, 864], belly: [1536, 864], head: [1600, 1194], wing: [1536, 1536] };
for (const [v, [W, H]] of Object.entries(OUT)) {
  const clay = await sharp(`_data/skin/clay-${v}-0.png`).resize(W, H, { fit: 'fill' }).removeAlpha().raw().toBuffer();
  const d = await sharp(`_data/skin/paint-${v}.png`).resize(W, H, { fit: 'fill' }).removeAlpha().raw().toBuffer();
  const n = W * H, ok = new Uint8Array(n), grey = (b, i) => Math.abs(b[i * 3] - 128) < 9 && Math.abs(b[i * 3 + 1] - 128) < 9 && Math.abs(b[i * 3 + 2] - 128) < 9;
  for (let i = 0; i < n; i++) ok[i] = !grey(clay, i) && !grey(d, i) ? 1 : 0;
  for (let pass = 0; pass < 3; pass++) {   // (the outermost ring of the painting is half ground: it is let go too)
    const edge = [];
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; if (ok[i] && !(ok[i - 1] && ok[i + 1] && ok[i - W] && ok[i + W])) edge.push(i); }
    for (const i of edge) ok[i] = 0;
  }
  let front = [];
  for (let i = 0; i < n; i++) if (ok[i]) front.push(i);
  while (front.length) {
    const next = [];
    for (const i of front) for (const j of [i % W ? i - 1 : -1, i % W < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < n && !ok[j]) { ok[j] = 1; d[j * 3] = d[i * 3]; d[j * 3 + 1] = d[i * 3 + 1]; d[j * 3 + 2] = d[i * 3 + 2]; next.push(j); }
    front = next;
  }
  await sharp(d, { raw: { width: W, height: H, channels: 3 } }).webp({ quality: 86 }).toFile(`public/combat/dragon3d/skin-${v}.webp`); console.log(v, 'ok');
}
await sharp('_data/skin/paint-horn.png').resize(1024, 512, { fit: 'fill' }).webp({ quality: 86 }).toFile('public/combat/dragon3d/skin-horn.webp'); console.log('horn ok');
