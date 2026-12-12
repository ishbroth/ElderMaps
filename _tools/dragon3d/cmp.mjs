import path from 'node:path';
import sharp from 'sharp';
import { open } from './run.mjs';
const out = [];
for (const m of ['/_data/dragon3d/trellis-model_file.glb', '/_data/dragon3d/dragon-2k.glb']) { const { snap, close } = await open(m, 640, '&hide=1,2,3,4,5'); out.push(await snap({ yaw: 1.1, pitch: 0.12, scale: 1.9, flap: -0.3, x: 0.1 }), await snap({ yaw: 0.35, pitch: 0.1, scale: 1.9, flap: -0.3 })); close(); }
await sharp({ create: { width: 1280, height: 1280, channels: 4, background: '#8fa7c4' } }).composite([0, 1, 2, 3].map((i) => ({ input: out[i], left: (i % 2) * 640, top: Math.floor(i / 2) * 640 }))).png().toFile(path.join(process.env.TEMP, 'tex-cmp.png'));
process.exit(0);
