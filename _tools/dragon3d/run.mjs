// Drives render.html in headless Chrome: node _tools/dragon3d/run.mjs turntable [model.glb]   -> _data/dragon3d/turn/*.png and a contact sheet
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { launch, sleep } from 'file:///C:/Users/appli/StudioProjects/RadMaps/_tools/promo/rig.mjs';
const ROOT = path.resolve(import.meta.dirname, '..', '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.glb': 'model/gltf-binary', '.png': 'image/png', '.json': 'application/json' };
const ALLOWED = ['/_tools/dragon3d/', '/node_modules/three/', '/_data/dragon3d/'];
export function serve(port = 5411) {
  const srv = http.createServer((q, s) => {
    // (only what the renderer needs: its own page, three.js and the generated models: never the rest of the project, which holds the keys)
    const rel = decodeURIComponent(new URL(q.url, 'http://x').pathname);
    const f = path.join(ROOT, rel);
    if (!ALLOWED.some((a) => rel.startsWith(a)) || rel.includes('..') || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); s.end(); return; }
    s.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] ?? 'application/octet-stream' }); fs.createReadStream(f).pipe(s);
  }).listen(port, '127.0.0.1');
  return srv;
}
export async function open(model, size = 512, extra = '&hide=1,2,3,4,5') {
  const srv = serve();
  const r = await launch({ url: `http://localhost:5411/_tools/dragon3d/render.html?w=${size}&h=${size}${model ? '&model=' + encodeURIComponent(model) : ''}${extra}`, session: '', width: size, height: size, scale: 1, wait: 2500 });
  for (let i = 0; i < 60; i++) { if (await r.ev('window.__ready === true')) break; await sleep(500); }
  const snap = async (p, file) => { const d = await r.ev(`window.pose(${JSON.stringify(p)})`); const buf = Buffer.from(d.split(',')[1], 'base64'); if (file) fs.writeFileSync(file, buf); return buf; };
  return { r, snap, close: () => { r.close(); srv.close(); } };
}
if (process.argv[1] && process.argv[1].endsWith('run.mjs') && process.argv[2] === 'turntable') {
  const model = process.argv[3] || '/_data/dragon3d/trellis-model_file.glb';
  const out = path.join(ROOT, '_data', 'dragon3d', 'turn'); fs.mkdirSync(out, { recursive: true });
  const { r, snap, close } = await open(model, 400);
  console.log('info', await r.ev('JSON.stringify(window.__info)'));
  console.log('pieces', await r.ev('JSON.stringify(window.__info.pieces)'));
  const cells = [];
  const flaps = [-0.7, -0.35, 0, 0.35, 0.7];
  for (const [k, f] of flaps.entries()) cells.push(await snap({ yaw: 0, pitch: 0.1, flap: f }, path.join(out, `f${k}.png`)));
  for (const [k, f] of flaps.entries()) cells.push(await snap({ yaw: Math.PI / 2, pitch: 0.1, flap: f }, path.join(out, `g${k}.png`)));
  const sheet = await sharp({ create: { width: 2000, height: 800, channels: 4, background: '#3a3f55' } }).composite(await Promise.all(cells.map(async (b, i) => ({ input: b, left: (i % 5) * 400, top: Math.floor(i / 5) * 400 })))).png().toBuffer();
  fs.writeFileSync(path.join(ROOT, '_data', 'dragon3d', 'turntable.png'), sheet);
  close(); process.exit(0);
}

// node _tools/dragon3d/run.mjs circle [direction 1|-1] [frames]  -> a banked circling loop, the wings beating: _data/dragon3d/circle/f0000.png ... and circle.mp4 (on a sky colour, to look at)
if (process.argv[1] && process.argv[1].endsWith('run.mjs') && process.argv[2] === 'circle') {
  const dir = Number(process.argv[3] || 1), N = Number(process.argv[4] || 72);
  const out = path.join(ROOT, '_data', 'dragon3d', 'circle'); fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
  const { snap, close } = await open('/_data/dragon3d/trellis-model_file.glb', 512);
  for (let i = 0; i < N; i++) {
    const t = i / N, a = 2 * Math.PI * t * dir;
    // round a ring seen from slightly above: it goes out to the side and back, nearer and farther, and always faces the way it is going, leaning in toward the middle
    const R = 0.62, x = R * Math.sin(a), z = R * Math.cos(a) * 0.9;
    const yaw = Math.atan2(Math.cos(a) * dir, -Math.sin(a) * dir);
    await snap({ yaw: yaw - Math.PI / 2 + Math.PI / 2, pitch: 0.18, roll: -0.42 * dir, x, y: 0.05 * Math.sin(a * 2), z, scale: 0.36, flap: 0.55 * Math.sin(2 * Math.PI * t * 4) }, path.join(out, `f${String(i).padStart(4, '0')}.png`));
  }
  close();
  const { execFileSync } = await import('node:child_process');
  fs.writeFileSync(path.join(out, 'bg.txt'), '');
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', 'color=c=0x8fa7c4:s=512x512:r=30', '-framerate', '30', '-i', path.join(out, 'f%04d.png'), '-filter_complex', '[0][1]overlay=shortest=1,format=yuv420p', '-t', String(N / 30), '-c:v', 'libx264', '-crf', '20', path.join(ROOT, '_data', 'dragon3d', 'circle.mp4')], { stdio: 'inherit' });
  process.exit(0);
}

// node _tools/dragon3d/run.mjs moves [name ...]   -> _data/dragon3d/moves/<name>/f0000.png ..., mouth.json (the breath), and a contact sheet <name>.png for each:
//   circle  swoop  bite  breath  whip      (the opposite circle is the same frames turned over)
const ease = (a, b, t) => { const k = Math.min(1, Math.max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k); };
const MOVES = {
  circle: { n: 72, at: (t) => { const a = 2 * Math.PI * t, R = 0.62; return { x: R * Math.sin(a), y: 0.05 * Math.sin(a * 2), z: R * Math.cos(a) * 0.9, yaw: Math.atan2(Math.cos(a), -Math.sin(a)), pitch: 0.18, roll: -0.42, scale: 0.36, flap: 0.55 * Math.sin(2 * Math.PI * t * 4), tail: 0.15 * Math.sin(2 * Math.PI * t * 2) }; } },
  // comes in from the far circle, wings beating, to close and head-on, then flares (wings back, nose up) to strike and pulls away up
  swoop: { n: 72, at: (t) => { const k = ease(0, 0.72, t), up = ease(0.8, 1, t); return { x: 0.55 * (1 - k) * (1 - up), y: 0.45 * (1 - k) - 0.05 * k + 0.5 * up, z: 0, yaw: 1.1 * (1 - k) + 0.1 * k, pitch: 0.2 + 0.5 * ease(0.62, 0.78, t) - 0.7 * up, roll: -0.3 * (1 - k), scale: 0.3 + 0.62 * k - 0.4 * up, flap: 0.55 * Math.sin(2 * Math.PI * t * 5) * (1 - 0.7 * ease(0.6, 0.8, t)), neck: -0.25 * ease(0.62, 0.78, t) }; } },
  // the head strikes forward and down from a rear-back
  bite: { n: 30, at: (t) => { const s = Math.sin(Math.PI * Math.min(1, t)); return { x: 0, y: 0, z: 0, yaw: 0.12, pitch: 0.15, scale: 0.9, flap: 0.5 + 0.2 * Math.sin(2 * Math.PI * t * 2), neck: -0.3 * (1 - ease(0.2, 0.5, t)) + 0.55 * ease(0.3, 0.55, t) * (1 - ease(0.7, 1, t)), thrust: 0.22 * s * s, headYaw: 0.08 * s }; } },
  // rears back, then the head comes forward and down along the line of the breath
  breath: { n: 42, at: (t) => { const back = ease(0, 0.4, t), fwd = ease(0.45, 0.62, t), end = ease(0.85, 1, t); return { x: 0, y: -0.02, z: 0, yaw: 0.1, pitch: 0.1 - 0.25 * back + 0.35 * fwd, scale: 0.9, flap: 0.5 - 0.3 * back, neck: (-0.55 * back + 1.05 * fwd) * (1 - end), thrust: 0.12 * fwd * (1 - end) }; } },
  // turns its tail to lash: the body turns away and the tail swings across
  whip: { n: 36, at: (t) => { const turn = ease(0, 0.35, t) * (1 - ease(0.7, 1, t)); return { x: 0, y: 0, z: 0, yaw: 0.1 + 1.25 * turn, pitch: 0.12, scale: 0.9, flap: 0.5 + 0.25 * Math.sin(2 * Math.PI * t * 2), tail: -0.9 + 1.8 * ease(0.3, 0.6, t) - 0.9 * ease(0.8, 1, t) }; } },
};
if (process.argv[1] && process.argv[1].endsWith('run.mjs') && process.argv[2] === 'moves') {
  const names = process.argv.slice(3).length ? process.argv.slice(3) : Object.keys(MOVES);
  const { snap, r, close } = await open('/_data/dragon3d/trellis-model_file.glb', 512);
  for (const name of names) {
    const m = MOVES[name], dir = path.join(ROOT, '_data', 'dragon3d', 'moves', name); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
    const mouth = [];
    for (let i = 0; i < m.n; i++) { await snap(m.at(i / m.n), path.join(dir, `f${String(i).padStart(4, '0')}.png`)); mouth.push(await r.ev('window.mouth()')); }
    fs.writeFileSync(path.join(dir, 'mouth.json'), JSON.stringify(mouth));
    const pick = Array.from({ length: 8 }, (_, k) => Math.round((k * (m.n - 1)) / 7));
    const cells = await Promise.all(pick.map(async (i) => sharp(path.join(dir, `f${String(i).padStart(4, '0')}.png`)).flatten({ background: '#8fa7c4' }).resize(300, 300).png().toBuffer()));
    await sharp({ create: { width: 1200, height: 600, channels: 3, background: '#8fa7c4' } }).composite(cells.map((b, i) => ({ input: b, left: (i % 4) * 300, top: Math.floor(i / 4) * 300 }))).png().toFile(path.join(ROOT, '_data', 'dragon3d', 'moves', `${name}.png`));
    console.log('rendered', name, m.n);
  }
  close(); process.exit(0);
}

// node _tools/dragon3d/run.mjs close   -> _data/dragon3d/close-{before,after}.png: the same close-up with and without the added detail
if (process.argv[1] && process.argv[1].endsWith('run.mjs') && process.argv[2] === 'close') {
  const out = path.join(ROOT, '_data', 'dragon3d');
  const cells = [];
  for (const extra of ['&hide=1,2,3,4,5&detail=0', '&hide=1,2,3,4,5']) {
    const { snap, close } = await open('/_data/dragon3d/trellis-model_file.glb', 640, extra);
    cells.push(await snap({ yaw: 1.1, pitch: 0.12, scale: 1.7, flap: 0.3, x: 0.1 }), await snap({ yaw: 0.35, pitch: 0.1, scale: 1.7, flap: 0.3 }));
    close();
  }
  await sharp({ create: { width: 1280, height: 1280, channels: 4, background: '#8fa7c4' } }).composite([{ input: cells[0], left: 0, top: 0 }, { input: cells[1], left: 640, top: 0 }, { input: cells[2], left: 0, top: 640 }, { input: cells[3], left: 640, top: 640 }]).png().toFile(path.join(out, 'close.png'));
  process.exit(0);
}

// node _tools/dragon3d/run.mjs look  -> _data/dragon3d/look.png: side, front, three-quarter and from below, large
if (process.argv[1] && process.argv[1].endsWith('run.mjs') && process.argv[2] === 'look') {
  const { snap, close } = await open('/_data/dragon3d/trellis-model_file.glb', 640, process.argv[3] || '&hide=1,2,3,4,5');
  const cells = [];
  for (const p of [{ yaw: Math.PI / 2, pitch: 0, scale: 1.5 }, { yaw: 0, pitch: 0, scale: 1.3 }, { yaw: 0.8, pitch: 0.25, scale: 1.4 }, { yaw: Math.PI / 2, pitch: -0.5, scale: 1.4, flap: -0.6 }]) cells.push(await snap({ flap: -0.4, ...p }));
  await sharp({ create: { width: 1280, height: 1280, channels: 4, background: '#8fa7c4' } }).composite(cells.map((b, i) => ({ input: b, left: (i % 2) * 640, top: Math.floor(i / 2) * 640 }))).png().toFile(path.join(ROOT, '_data', 'dragon3d', 'look.png'));
  close(); process.exit(0);
}

// node _tools/dragon3d/run.mjs rear [model] [extra] -> _data/dragon3d/rear.png: the hips and legs, from the side, behind, below and three-quarters, large
if (process.argv[1] && process.argv[1].endsWith('run.mjs') && process.argv[2] === 'rear') {
  const { snap, close } = await open(process.argv[3] || '/_data/dragon3d/trellis-model_file.glb', 640, process.argv[4] || '&hide=1,2,3,4,5&fz=-0.13,0.0,0.34,0.07');
  const cells = [];
  for (const p of [{ yaw: Math.PI / 2, pitch: 0, scale: 2.2, x: -0.55 }, { yaw: Math.PI, pitch: 0.1, scale: 1.9, y: -0.1 }, { yaw: Math.PI / 2, pitch: -0.7, scale: 1.9, x: -0.4 }, { yaw: 2.4, pitch: 0.2, scale: 2.0, x: -0.3 }]) cells.push(await snap({ flap: -0.8, ...p }));
  await sharp({ create: { width: 1280, height: 1280, channels: 4, background: '#8fa7c4' } }).composite(cells.map((b, i) => ({ input: b, left: (i % 2) * 640, top: Math.floor(i / 2) * 640 }))).png().toFile(path.join(ROOT, '_data', 'dragon3d', 'rear.png'));
  close(); process.exit(0);
}
