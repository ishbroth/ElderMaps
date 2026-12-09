// Four-corner floor detector. For every painted room picture it finds the painted floor's FOUR corners (left, back, right, front) independently, so floors that are not 2:1 or whose side corners sit at
// different heights are handled.   node _tools/floor4.mjs [style ...]   -> writes _data/house/floors2/table4.json (merged) and one contact sheet per style: _data/house/floors2/<style>.png
// Start: the picture's outline (its bottom edge is two straight lines to the bottom corner); then each corner is moved to where the colour changes most along the four floor edges (floor to wall at the back, floor to
// frame/edge at the front). Hand fixes live in _tools/floor4-fixes.json (key "style/room": [Lx,Ly,Bx,By,Rx,Ry,Fx,Fy]) and win over the detection.
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const OLD = JSON.parse(fs.readFileSync(new URL('../_data/house/floors2/old-table.json', import.meta.url), 'utf8'));
const ROOT = path.resolve(import.meta.dirname, '..');
export const ALL = ['hallway', 'living', 'bedroom', 'kitchen', 'dining', 'bathroom', 'study', 'laundry', 'entertainment', 'game', 'workshop', 'garden', 'entry'];
const OUT = path.join(ROOT, '_data', 'house', 'floors2'); fs.mkdirSync(OUT, { recursive: true });
const FIX_FILE = path.join(ROOT, '_tools', 'floor4-fixes.json');
const FIX = fs.existsSync(FIX_FILE) ? JSON.parse(fs.readFileSync(FIX_FILE, 'utf8')) : {};

async function load(file) {
  let { data, info } = await sharp(fs.readFileSync(file)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height, N = W * H;
  let tr = 0; for (let i = 0; i < N; i++) if (data[i * 4 + 3] < 128) tr++;
  const mask = new Uint8Array(N);
  if (tr / N > 0.05) { for (let i = 0; i < N; i++) mask[i] = data[i * 4 + 3] > 128 ? 1 : 0; }
  else { // no alpha: the background is the colour of the corners; flood it from the border
    const bg = [data[0], data[1], data[2]], seen = new Uint8Array(N), st = [];
    const near = (i) => Math.abs(data[i * 4] - bg[0]) + Math.abs(data[i * 4 + 1] - bg[1]) + Math.abs(data[i * 4 + 2] - bg[2]) < 30;
    for (let x = 0; x < W; x++) { st.push(x, (H - 1) * W + x); } for (let y = 0; y < H; y++) { st.push(y * W, y * W + W - 1); }
    while (st.length) { const i = st.pop(); if (seen[i] || !near(i)) continue; seen[i] = 1; const x = i % W, y = (i / W) | 0; if (x > 0) st.push(i - 1); if (x < W - 1) st.push(i + 1); if (y > 0) st.push(i - W); if (y < H - 1) st.push(i + W); }
    for (let i = 0; i < N; i++) mask[i] = seen[i] ? 0 : 1;
  }
  // grey picture (premultiplied on black) for gradients, three channels
  const rgb = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { const a = mask[i]; for (let c = 0; c < 3; c++) rgb[i * 3 + c] = a ? data[i * 4 + c] : 0; }
  return { W, H, mask, rgb, data };
}

function lowOf(P) { const low = new Int16Array(P.W).fill(-1); for (let x = 0; x < P.W; x++) for (let y = P.H - 1; y >= 0; y--) if (P.mask[y * P.W + x]) { low[x] = y; break; } return low; }

export async function detect(style, r) {
  const file = path.join(ROOT, 'public', 'house', style, `${r}.webp`);
  if (!fs.existsSync(file)) return null;
  const P = await load(file), { W, H } = P, low = lowOf(P);
  let xm = W >> 1, yb = -1;
  for (let x = xm - 150; x <= xm + 150; x++) if (low[x] > yb) { yb = low[x]; xm = x; }
  const med = (a) => { a.sort((p, q) => p - q); return a[a.length >> 1]; };
  const slope = (dir) => { const s = []; for (let d = 100; d < 380; d += 4) { const x = xm + dir * d; if (x < 0 || x >= W || low[x] < 0) continue; s.push((yb - low[x]) / d); } return s.length ? med(s) : 0.5; };
  const sl = slope(-1), sr = slope(1);
  const walk = (dir, s) => { let x = xm, miss = 0; for (;;) { const nx = x + dir; if (nx < 0 || nx >= W) break; const ok = low[nx] >= 0 && Math.abs(low[nx] - (yb - Math.abs(nx - xm) * s)) < 8; if (ok) { x = nx; miss = 0; } else { miss++; if (miss > 8) break; x = nx; } } return x - dir * miss; };
  const xl = walk(-1, sl), xr = walk(1, sr);
  const d0 = 0.025 * (xr - xl);
  let q = { L: [xl + 2 * d0, yb - sl * (xm - xl) - d0], B: [0, 0], R: [xr - 2 * d0, yb - sr * (xr - xm) - d0], F: [xm, yb - d0] };
  q.B = [q.L[0] + q.R[0] - q.F[0], q.L[1] + q.R[1] - q.F[1]];
  const okSil = xr - xl >= 760 && xr - xl <= 1010 && sl > 0.4 && sl < 0.66 && sr > 0.4 && sr < 0.66 && yb < H - 3 && yb > 600 && Math.abs((yb - sl * (xm - xl)) - (yb - sr * (xr - xm))) < 60;
  let how = 'sil';
  if (!okSil) { how = 'old'; const o = OLD[style + '/' + r] ?? OLD['nordic/' + r]; if (o) { const [a, b, y, k] = o, cx = (a + b) / 2, w = b - a; q = { L: [a, y], B: [cx, k], R: [b, y], F: [cx, y + w / 4] }; } else q = { L: [112, 560], B: [512, 360], R: [912, 560], F: [512, 760] }; }
  const init = JSON.parse(JSON.stringify(q));
  // blurred colour field sampler
  const px = (x, y) => { x = Math.max(0, Math.min(W - 1, Math.round(x))); y = Math.max(0, Math.min(H - 1, Math.round(y))); const i = (y * W + x) * 3; return [P.rgb[i], P.rgb[i + 1], P.rgb[i + 2]]; };
  const patch = (x, y, dy0) => { const s = [0, 0, 0]; let n = 0; for (let k = 0; k < 4; k++) for (let j = -1; j <= 1; j++) { const c = px(x + j, y + dy0 + (dy0 > 0 ? k : -k)); s[0] += c[0]; s[1] += c[1]; s[2] += c[2]; n++; } return s.map((v) => v / n); };
  const edge = (a, b, up) => { // up: the floor is above the edge (front edges); else below (back edges)
    let tot = 0, n = 0; const len = Math.hypot(b[0] - a[0], b[1] - a[1]), steps = Math.max(8, Math.round(len / 4));
    for (let i = 1; i < steps; i++) { const t = i / steps, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t; const p1 = patch(x, y, -3), p2 = patch(x, y, 3); tot += Math.min(110, Math.abs(p1[0] - p2[0]) + Math.abs(p1[1] - p2[1]) + Math.abs(p1[2] - p2[2])); n++; }
    return tot / n;
  };
  const score = (c) => {
    let s = edge(c.L, c.B) + edge(c.B, c.R) + edge(c.L, c.F) + edge(c.F, c.R);
    // keep it a believable floor: left of right, back above the sides, near a parallelogram, near the outline
    const par = Math.hypot(c.B[0] - (c.L[0] + c.R[0] - c.F[0]), c.B[1] - (c.L[1] + c.R[1] - c.F[1]));
    s -= 0.05 * Math.max(0, par - 25);
    s -= 0.25 * (Math.hypot(c.F[0] - init.F[0], c.F[1] - init.F[1]) + Math.hypot(c.L[0] - init.L[0], c.L[1] - init.L[1]) * 0.3 + Math.hypot(c.R[0] - init.R[0], c.R[1] - init.R[1]) * 0.3);
    if (c.B[1] >= Math.min(c.L[1], c.R[1]) - 40 || c.B[1] < 60) s -= 50;
    return s;
  };
  let best = score(q);
  for (const step of [16, 8, 4, 2, 1]) {
    for (let it = 0; it < 6; it++) {
      let moved = false;
      for (const k of ['B', 'L', 'R', 'F']) for (const ax of [0, 1]) for (const sg of [-1, 1]) {
        const c = JSON.parse(JSON.stringify(q)); c[k][ax] += sg * step;
        const s = score(c); if (s > best + 1e-6) { best = s; q = c; moved = true; }
      }
      if (!moved) break;
    }
  }
  return { r, W, H, q, init, best, how };
}

if (import.meta.url === 'file:///' + process.argv[1].replace(/\\/g, '/') || process.argv[1]?.endsWith('floor4.mjs')) {
  const all = fs.readdirSync(path.join(ROOT, 'public', 'house')).filter((d) => fs.existsSync(path.join(ROOT, 'public', 'house', d, 'living.webp')));
  const styles = process.argv.slice(2).length ? process.argv.slice(2) : all;
  const tpath = path.join(OUT, 'table4.json'); const table = fs.existsSync(tpath) ? JSON.parse(fs.readFileSync(tpath, 'utf8')) : {};
  for (const st of styles) {
    const tiles = [];
    for (const r of ALL) {
      const d = await detect(st, r); if (!d) continue;
      let c = [...d.q.L, ...d.q.B, ...d.q.R, ...d.q.F].map(Math.round);
      const hand = FIX[`${st}/${r}`]; if (hand) c = hand;
      table[`${st}/${r}`] = c;
      const Wt = 392, Hs = Math.round(d.H * Wt / d.W), k = Wt / d.W;
      const pt = (i) => `${c[i * 2]},${c[i * 2 + 1]}`;
      const svg = `<svg width="${Wt}" height="${Hs}" viewBox="0 0 ${d.W} ${d.H}" xmlns="http://www.w3.org/2000/svg"><polygon points="${pt(0)} ${pt(1)} ${pt(2)} ${pt(3)}" fill="none" stroke="${hand ? '#0ff' : d.how === 'old' ? '#ff0' : '#0f0'}" stroke-width="3"/>${[0, 1, 2, 3].map((i) => `<circle cx="${c[i * 2]}" cy="${c[i * 2 + 1]}" r="6" fill="#f00"/>`).join('')}<text x="20" y="70" font-size="64" fill="#fff" stroke="#000" stroke-width="2">${r}</text></svg>`;
      tiles.push(await sharp(await sharp(fs.readFileSync(path.join(ROOT, 'public', 'house', st, `${r}.webp`))).flatten({ background: '#6a2a6a' }).resize(Wt, Hs).png().toBuffer()).composite([{ input: Buffer.from(svg) }]).png().toBuffer());
    }
    const cols = 4, rowsN = Math.ceil(tiles.length / cols), h = 318;
    await sharp({ create: { width: 392 * cols, height: h * rowsN, channels: 3, background: '#000' } }).composite(tiles.map((input, i) => ({ input, left: (i % cols) * 392, top: Math.floor(i / cols) * h }))).png().toFile(path.join(OUT, `${st}.png`));
    console.log('sheet', st, tiles.length);
  }
  fs.writeFileSync(tpath, JSON.stringify(table));
}
