// TRIAL (not used by the renderer): a picture for a square that is nearly all water, put together in layers so the painter never decides where anything is:
// a painted ocean filled into the sea the map says, surf along the real shore, the real bridges at their true size, and each piece of land painted close up (kept only if it follows the map).
//   node _tools/compose-sea.mjs <guide-shore.png> <bridges.json> <out.png> <style> [metres across=2000]
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import sharp from 'sharp';
const ROOT = path.resolve(import.meta.dirname, '..');
const [shore, bridgeF, out, style, across = '2000'] = process.argv.slice(2);
const DIR = path.dirname(out);
const env = Object.fromEntries(fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').split(/\r?\n/).filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]));
const { width: W, height: H } = await sharp(shore).metadata(), M = W / Number(across);   // (pixels to a metre)
const svg = (body, w = W, h = H) => Buffer.from(`<svg width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg">${body}</svg>`);

// 1. THE OCEAN: one painted patch of sea, mirrored so it repeats without a join, brought to the colour of the map's water
const seaF = path.join(DIR, 'ocean.png');
if (!fs.existsSync(seaF)) {
  const prompt = 'A patch of open sea seen straight from above, hand-painted in the soft realistic style of a fantasy game world map: deep blue-green water, long gentle swells, ripples, a few small white foam crests. Perfectly even from edge to edge, the same everywhere. NO land, NO rocks, NO boats, NO birds, NO text, NO horizon, NO sky.';
  const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3-pro-image:generateContent', { method: 'POST', headers: { 'x-goog-api-key': env.GEMINI_API_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { responseModalities: ['IMAGE'], imageConfig: { aspectRatio: '1:1', imageSize: '2K' } } }), signal: AbortSignal.timeout(300000) });
  const part = (await r.json()).candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
  if (!part) { console.log('no ocean painted'); process.exit(1); }
  await sharp(Buffer.from(part.inlineData.data, 'base64')).png().toFile(seaF);
}
const T = Math.round(700 * M), P = Math.round(330 * M), want = [58, 106, 122];
const src = await sharp(seaF).resize(T, T).removeAlpha().toColourspace('srgb').png().toBuffer();
const { channels } = await sharp(src).stats();
const sea = await sharp(src).linear([0.8, 0.8, 0.8], want.map((v, i) => v - channels[i].mean * 0.8)).removeAlpha().raw().toBuffer();
const sum = new Float32Array(W * H * 3), weight = new Float32Array(W * H);
let pick = 3; const roll = () => ((pick = (Math.imul(pick, 1664525) + 1013904223) >>> 0) / 4294967296);
const soft = Float32Array.from({ length: P }, (_, i) => Math.sin((Math.PI * (i + 0.5)) / P) ** 2);
for (let gy = -P / 2; gy < H; gy += P / 2) for (let gx = -P / 2; gx < W; gx += P / 2) {
  const ox = Math.floor(roll() * (T - P)), oy = Math.floor(roll() * (T - P)), px = Math.round(gx + (roll() - 0.5) * P * 0.2), py = Math.round(gy + (roll() - 0.5) * P * 0.2);
  for (let y = Math.max(0, -py); y < Math.min(P, H - py); y++) for (let x = Math.max(0, -px); x < Math.min(P, W - px); x++) {
    const i = (py + y) * W + px + x, j = ((oy + y) * T + ox + x) * 3, k = soft[x] * soft[y] + 1e-4;
    for (let c = 0; c < 3; c++) sum[i * 3 + c] += sea[j + c] * k;
    weight[i] += k;
  }
}
const ocean = Buffer.alloc(W * H * 3);
for (let i = 0; i < W * H; i++) for (let c = 0; c < 3; c++) ocean[i * 3 + c] = weight[i] ? sum[i * 3 + c] / weight[i] : want[c];

// 2. SHALLOWS AND SURF along the real shore
const alpha = await sharp(shore).ensureAlpha().extractChannel(3).raw().toBuffer();
const spread = async (m) => sharp(alpha, { raw: { width: W, height: H, channels: 1 } }).blur(Math.max(1, m * M)).extractChannel(0).raw().toBuffer();
const wide = await spread(28), near = await spread(5);
let seed = 11; const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
const nw = Math.ceil(W / (7 * M)), nh = Math.ceil(H / (7 * M));
const noise = await sharp(Buffer.from(Uint8Array.from({ length: nw * nh }, () => rnd() * 255)), { raw: { width: nw, height: nh, channels: 1 } }).resize(W, H, { fit: 'fill', kernel: 'cubic' }).extractChannel(0).raw().toBuffer();
for (let i = 0; i < W * H; i++) {
  const shallow = Math.min(1, wide[i] / 110) * 0.5, foam = Math.max(0, Math.min(1, (near[i] - 14) / 70)) * Math.max(0, Math.min(1, (noise[i] - 70) / 90)) * 0.85;
  for (let c = 0; c < 3; c++) { let v = ocean[i * 3 + c]; v += ([96, 164, 164][c] - v) * shallow; v += ([232, 244, 242][c] - v) * foam; ocean[i * 3 + c] = v; }
}
let base = await sharp(ocean, { raw: { width: W, height: H, channels: 3 } }).composite([{ input: shore }]).png().toBuffer();

// 3. THE LAND, each piece close up: kept only where it follows the map
const G = 200, small = await sharp(alpha, { raw: { width: W, height: H, channels: 1 } }).resize(G, G, { fit: 'fill' }).extractChannel(0).raw().toBuffer();
const seen = new Uint8Array(G * G), pieces = [];
for (let s = 0; s < G * G; s++) {
  if (seen[s] || small[s] < 100) continue;
  const q = [s]; seen[s] = 1; let x0 = G, x1 = 0, y0 = G, y1 = 0;
  for (let h = 0; h < q.length; h++) { const x = q[h] % G, y = (q[h] - x) / G; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const X = x + dx, Y = y + dy, j = Y * G + X; if (X >= 0 && Y >= 0 && X < G && Y < G && !seen[j] && small[j] >= 100) { seen[j] = 1; q.push(j); } } }
  if (q.length > 150) pieces.push({ n: q.length, x0, x1, y0, y1 });
}
const laid = [];
for (const [n, p] of pieces.sort((a, b) => b.n - a.n).slice(0, 3).entries()) {
  const side = Math.min(W, H, Math.round((Math.max(p.x1 - p.x0, p.y1 - p.y0) + 3) * (W / G)));
  const left = Math.max(0, Math.min(W - side, Math.round(((p.x0 + p.x1 + 1) / 2) * (W / G) - side / 2))), top = Math.max(0, Math.min(H - side, Math.round(((p.y0 + p.y1 + 1) / 2) * (H / G) - side / 2)));
  const guide = path.join(DIR, `piece${n}-guide.png`), art = path.join(DIR, `piece${n}.png`);
  if (!fs.existsSync(art)) await sharp(base).extract({ left, top, width: side, height: side }).resize(2048, 2048).png().toFile(guide);
  const note = 'This is a close view of a waterfront. The sea in the guide stays open sea, exactly where it is drawn: build nothing on it. Paint the land, its streets, buildings, trees and piers exactly where and as large as the guide draws them.';
  const r = fs.existsSync(art) ? { status: 0 } : spawnSync(process.execPath, ['_tools/atlas-ai-whole.mjs', guide, art, style, '2K'], { cwd: ROOT, env: { ...process.env, BG: '#3a6a7a', NOTE: note, NOHULLS: '1', NOMARKETS: '1', NEIGHBOURS: '', EXTRA_REF: '', EXTRA_OTHER: '', CREEP: '' }, encoding: 'utf8', timeout: 8 * 60000 });
  if (r.status !== 0 || !fs.existsSync(art)) { console.log('piece', n, 'not painted', String(r.stdout).slice(-100)); continue; }
  // (only the land of the piece is taken from the painting)
  const px = await sharp(art).resize(side, side).removeAlpha().raw().toBuffer();
  const rgba = Buffer.alloc(side * side * 4);
  for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) { const i = y * side + x; for (let c = 0; c < 3; c++) rgba[i * 4 + c] = px[i * 3 + c]; rgba[i * 4 + 3] = alpha[(top + y) * W + left + x]; }
  const landG = path.join(DIR, `piece${n}-land-guide.png`), landA = path.join(DIR, `piece${n}-land.png`);
  await sharp(shore).extract({ left, top, width: side, height: side }).png().toFile(landG);
  await sharp(rgba, { raw: { width: side, height: side, channels: 4 } }).png().toFile(landA);
  const lay = spawnSync(process.execPath, ['_tools/layout-check.mjs', landG, landA], { cwd: ROOT, encoding: 'utf8', timeout: 5 * 60000 });
  console.log('piece', n, String(lay.stdout).trim().split('\n').pop());
  if (lay.status !== 0) continue;
  laid.push({ input: await sharp(rgba, { raw: { width: side, height: side, channels: 4 } }).png().toBuffer(), left, top });
}
if (laid.length) base = await sharp(base).composite(laid).png().toBuffer();

// 4. THE REAL BRIDGES, at their true size: shadow on the water, the stone face with its arches, the deck
const { ways } = JSON.parse(fs.readFileSync(bridgeF, 'utf8'));
const over = ways.filter((b) => b.pts.some(([x, y]) => x >= 0 && y >= 0 && x < W && y < H && alpha[Math.floor(y) * W + Math.floor(x)] < 100));
const pts = (p, dx, dy) => p.map(([x, y]) => `${(x + dx).toFixed(1)},${(y + dy).toFixed(1)}`).join(' ');
const line = (p, dx, dy, colour, wide_) => `<polyline fill="none" stroke="${colour}" stroke-width="${wide_}" stroke-linejoin="round" points="${pts(p, dx, dy)}"/>`;
let shade = '', face = '', deck = '';
for (const b of over) {
  shade += line(b.pts, 14 * M, 26 * M, 'rgba(6,24,32,0.42)', 14 * M);
  for (let d = 2; d <= 16; d += 2) face += line(b.pts, 0, d * M, d > 13 ? '#5d5548' : '#8b806d', 13 * M);
  for (let i = 0; i + 1 < b.pts.length; i++) { const [ax, ay] = b.pts[i], [bx, by] = b.pts[i + 1], len = Math.hypot(bx - ax, by - ay); for (let d = 20 * M; d < len; d += 45 * M) face += `<ellipse cx="${ax + ((bx - ax) * d) / len}" cy="${ay + ((by - ay) * d) / len + 17 * M}" rx="${11 * M}" ry="${7 * M}" fill="#24424c"/>`; }
  deck += line(b.pts, 0, 0, '#7d715f', 17 * M) + line(b.pts, 0, 0, '#cdbd9c', 13 * M) + line(b.pts, 0, 0, '#b7a785', 1.2 * M);
}
base = await sharp(base).composite([{ input: svg(shade + face + deck) }]).png().toBuffer();
const solid = await sharp(svg(face + deck)).ensureAlpha().extractChannel(3).raw().toBuffer();

// 5. THE SEA FADES into the map's own water toward the edges of the square, so no square shows
const rgb = await sharp(base).removeAlpha().raw().toBuffer(), EDGE = 110 * M, fin = Buffer.alloc(W * H * 4);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = y * W + x, t = Math.min(1, Math.min(x, y, W - 1 - x, H - 1 - y) / EDGE);
  for (let c = 0; c < 3; c++) fin[i * 4 + c] = rgb[i * 3 + c];
  fin[i * 4 + 3] = Math.max(alpha[i], solid[i], Math.round(255 * t * t * (3 - 2 * t)));
}
await sharp(fin, { raw: { width: W, height: H, channels: 4 } }).png().toFile(out);
console.log('wrote', out, 'bridge ways over water', over.length, 'land pieces painted', laid.length, 'of', Math.min(3, pieces.length));
