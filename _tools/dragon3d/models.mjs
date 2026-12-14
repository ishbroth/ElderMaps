// node _tools/dragon3d/models.mjs a.glb b.glb ... -> _data/dragon3d/models.png : each model from the side and from behind, wings level, to compare their legs and hips
import path from 'node:path';
import sharp from 'sharp';
import { open } from './run.mjs';
const ROOT = path.resolve(import.meta.dirname, '..', '..');
const files = process.argv.slice(2), cells = [];
for (const f of files) {
  const { snap, close } = await open('/_data/dragon3d/' + f, 400, '&hide=');
  cells.push(await snap({ yaw: Math.PI / 2, pitch: 0.05, scale: 1.25, flap: 0 }), await snap({ yaw: Math.PI, pitch: 0.3, scale: 1.25, flap: 0 }), await snap({ yaw: 0.9, pitch: 0.3, scale: 1.25, flap: 0 }));
  close();
}
await sharp({ create: { width: 1200, height: 400 * files.length, channels: 4, background: '#8fa7c4' } }).composite(cells.map((b, i) => ({ input: b, left: (i % 3) * 400, top: Math.floor(i / 3) * 400 }))).png().toFile(path.join(ROOT, '_data', 'dragon3d', 'models.png'));
process.exit(0);
