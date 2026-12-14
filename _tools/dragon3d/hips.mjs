// node _tools/dragon3d/hips.mjs [extra query] -> _data/dragon3d/hips.png : the hips and hind legs close up, four angles
import path from 'node:path';
import sharp from 'sharp';
import { open } from './run.mjs';
const ROOT = path.resolve(import.meta.dirname, '..', '..');
const { snap, close } = await open('/_data/dragon3d/trellis-model_file.glb', 640, process.argv[2] || '&hide=1,2,3,4,5&fz=-0.13,0.0,0.34,0.07');
const cells = [];
for (const p of [{ yaw: -Math.PI / 2, x: 0.62, y: 0.2 }, { yaw: Math.PI / 2, x: -0.62, y: 0.2 }, { yaw: Math.PI, x: 0, y: 0.3 }, { yaw: -2.4, x: 0.4, y: 0.25, pitch: 0.2 }]) cells.push(await snap({ flap: -0.9, scale: 2.6, pitch: 0, ...p }));
await sharp({ create: { width: 1280, height: 1280, channels: 4, background: '#8fa7c4' } }).composite(cells.map((b, i) => ({ input: b, left: (i % 2) * 640, top: Math.floor(i / 2) * 640 }))).png().toFile(path.join(ROOT, '_data', 'dragon3d', 'hips.png'));
close(); process.exit(0);
