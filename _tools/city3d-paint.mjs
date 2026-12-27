// Painted buildings for the game-style city (test): each is a plain block model drawn from the game's own camera, painted over by the image
// model, cut out, and stored with where it stands, so the game can set it on the board as one flat picture.
//   node _tools/city3d-paint.mjs houses|towers [--cut]     (--cut recuts what was already painted, at no cost)
import fs from 'node:fs';
import sharp from 'sharp';
const [what, ...only] = process.argv.slice(2).filter((a) => a !== '--cut'), recut = process.argv.includes('--cut');
const env = Object.fromEntries(fs.readFileSync('.env.local', 'utf8').split(/\r?\n/).filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim().replace(/"/g, '')]));
const LEAN = 0.85, SIDE = 0.16, WORK = '_data/city3d/paint', OUT = 'public/city3d/hlaalu/painted', INDEX = `${OUT}/index.json`;
fs.mkdirSync(WORK, { recursive: true }); fs.mkdirSync(OUT, { recursive: true });

const rect = (x, y, w, d, z0, z1) => ({ p: [[x - w / 2, y - d / 2], [x + w / 2, y - d / 2], [x + w / 2, y + d / 2], [x - w / 2, y + d / 2]], z0, z1 });
const HOUSES = {
  cottage: ['a low one-storey house: one arched door between two flared buttresses, a raised curved parapet front', [rect(0, 0, 11, 8, 0, 5)]],
  twostorey: ['a two-storey house: arched door with buttresses and steps, two small green windows above, curved parapet', [rect(0, 0, 10, 8, 0, 9)]],
  manor: ['a small manor: a broad ground floor with a set-back upper pavilion lined with square recessed panels', [rect(0, 0, 14, 10, 0, 5), rect(0, 1, 8, 6, 5, 9)]],
  stair: ['a house with a solid stone outside stair climbing its left side to the roof, arched door in front', [rect(1.5, 0, 10, 8, 0, 8), rect(-4.5, -2.4, 2, 2.4, 0, 2), rect(-4.5, 0, 2, 2.4, 0, 4), rect(-4.5, 2.4, 2, 2.4, 0, 6)]],
  row: ['a long row of three attached shops: three arched doors, goods and jars by them, a cloth hanging sign, each with its own curved parapet', [rect(0, 0, 19, 7, 0, 5)]],
  windtower: ['a house with one tall square wind tower with dark slots near its top rising from the back left corner', [rect(0, 0, 11, 8, 0, 5), rect(-3.4, 2, 3.6, 3.6, 5, 13)]],
};

/** The model drawn as the game's camera sees it: ground from straight above, height leaning up the screen (and a little across). */
function draw(prisms, W, H, fill) {
  const scr = ([x, y], z) => [x + SIDE * z, y + LEAN * z];
  const all = prisms.flatMap((q) => q.p.flatMap((a) => [scr(a, q.z0), scr(a, q.z1)]));
  const xs = all.map((a) => a[0]), ys = all.map((a) => a[1]), box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  const s = Math.min((W * fill) / (box[2] - box[0]), (H * fill) / (box[3] - box[1])), ox = W / 2 - ((box[0] + box[2]) / 2) * s, oy = H / 2 + ((box[1] + box[3]) / 2) * s;
  const px = (a, z) => { const [X, Y] = scr(a, z); return `${(ox + X * s).toFixed(1)},${(oy - Y * s).toFixed(1)}`; };
  const depth = (p) => p.reduce((t, [x, y]) => t + x * SIDE + y * LEAN, 0) / p.length;
  let body = '';
  for (const q of [...prisms].sort((a, b) => a.z0 - b.z0 || depth(b.p) - depth(a.p))) {
    const walls = q.p.map((a, i) => [a, q.p[(i + 1) % q.p.length]]).filter(([a, b]) => (b[1] - a[1]) * SIDE - (b[0] - a[0]) * LEAN < 0).sort((m, n) => depth(n) - depth(m));
    for (const [a, b] of walls) { const front = Math.abs(b[0] - a[0]) > Math.abs(b[1] - a[1]); body += `<polygon points="${px(a, q.z0)} ${px(b, q.z0)} ${px(b, q.z1)} ${px(a, q.z1)}" fill="${front ? '#b4b4b4' : '#858585'}" stroke="#3a3a3a" stroke-width="3"/>`; }
    body += `<polygon points="${q.p.map((a) => px(a, q.z1)).join(' ')}" fill="#dedede" stroke="#3a3a3a" stroke-width="3"/>`;
  }
  return { body, s, ox, oy };
}
const svg = (W, H, body) => sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="100%" height="100%" fill="#ff00ff"/>${body}</svg>`)).png().toBuffer();

const STYLE = 'House Hlaalu in Balmora from the video game The Elder Scrolls III: Morrowind (an original painting in that architectural style): massive hand-smoothed ash stucco in warm grey-tan and sandy ochre, weathered and water-stained; raised curved parapet fronts; flared buttresses sweeping out beside deep arched doorways; heavy rounded stone mouldings; small round-topped windows of green glass; small iron lanterns; dark stone footing; flat roofs. No timber framing, no roof tiles, no domes, nothing medieval European';
const LOOK = 'Rich, deep, realistic hand-painted art as in a polished city-building game (not cartoon, not flat, not a repeated texture): real thickness to mouldings and buttresses, shadowed door and window recesses, warm afternoon light from the upper left, visible weathering, small touches on the flat roof (hatch, drain spouts, jars, a rug or drying cloth).';
const RULES = 'The grey model is seen by the game camera: straight down from above with height leaning up the screen, so the flat roof, the front wall (toward the bottom) and a sliver of the left wall show. Paint over it keeping EXACTLY the same outline, position, size, angle and proportions; do not turn it into a front view or an isometric view. Keep the background solid pure magenta (#ff00ff) everywhere outside the building: no ground, no street, no neighbours, no cast shadow, no text.';

async function paint(name, guide, text, size, refs = []) {
  const file = `${WORK}/${name}.png`;
  if (!recut) {
    const parts = [{ inlineData: { mimeType: 'image/png', data: guide.toString('base64') } }, ...refs.map((b) => ({ inlineData: { mimeType: 'image/png', data: b.toString('base64') } })), { text }];
    const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3-pro-image:generateContent', { method: 'POST', headers: { 'x-goog-api-key': env.GEMINI_API_KEY, 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(400000), body: JSON.stringify({ contents: [{ parts }], generationConfig: { responseModalities: ['IMAGE'], imageConfig: { aspectRatio: '1:1', imageSize: size } } }) });
    const part = (await r.json()).candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
    if (!part) throw new Error(`${name}: not painted (${r.status})`);
    fs.writeFileSync(file, Buffer.from(part.inlineData.data, 'base64'));
  }
  return fs.readFileSync(file);
}

/** Cuts the building out of its magenta. The model may have shifted or resized it, so the picture is matched back to the plain model: the same
 * width and the same foot. Says how far its proportions are off, and whether it ran off the picture. */
async function cut(name, painted, W, H, view, region, prisms, high) {
  const raw = await sharp(painted).resize(W, H, { fit: 'fill' }).extract(region).ensureAlpha().raw().toBuffer(), { width: w, height: h } = region;
  let x0 = w, y0 = h, x1 = 0, y1 = 0;
  for (let k = 0; k < w * h; k++) {
    const o = k * 4, mg = Math.min(raw[o], raw[o + 2]) - raw[o + 1], a = mg > 40 ? Math.round(255 * Math.max(0, 1 - (mg - 40) / 80)) : 255;
    if (mg > 0) { raw[o] = Math.max(0, raw[o] - mg * 0.8); raw[o + 2] = Math.max(0, raw[o + 2] - mg * 0.8); }
    raw[o + 3] = a;
    if (a > 128) { const x = k % w, y = Math.floor(k / w); if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1, out = Math.min(1, high / bh);
  await sharp(raw, { raw: { width: w, height: h, channels: 4 } }).extract({ left: x0, top: y0, width: bw, height: bh }).resize(Math.round(bw * out), Math.round(bh * out)).webp({ quality: 90 }).toFile(`${OUT}/${name}.webp`);
  // where it lies, in metres of screen about the model's own zero: left, right, bottom, top; and the foot of the front wall
  const pts = prisms.flatMap((q) => q.p.flatMap(([x, y]) => [[x + SIDE * q.z0, y + LEAN * q.z0], [x + SIDE * q.z1, y + LEAN * q.z1]]));
  const mx0 = Math.min(...pts.map((p) => p[0])), mx1 = Math.max(...pts.map((p) => p[0])), my0 = Math.min(...pts.map((p) => p[1])), my1 = Math.max(...pts.map((p) => p[1]));
  const tall = ((mx1 - mx0) * bh) / bw, foot = Math.min(...prisms.flatMap((q) => q.p.map((a) => a[1])));
  const index = fs.existsSync(INDEX) ? JSON.parse(fs.readFileSync(INDEX, 'utf8')) : {};
  index[name] = { l: +mx0.toFixed(2), r: +mx1.toFixed(2), b: +my0.toFixed(2), t: +(my0 + tall).toFixed(2), foot: +foot.toFixed(2) };
  fs.writeFileSync(INDEX, JSON.stringify(index, null, 1));
  console.log(name, 'height against width', Math.round((100 * tall) / (my1 - my0)) + '% of the model', x0 <= 1 || y0 <= 1 || x1 >= w - 2 || y1 >= h - 2 ? '(RUNS OFF THE PICTURE)' : '');
}

if (what === 'houses') {
  const N = 2048;
  const one = async (name) => {
    const [desc, prisms] = HOUSES[name], view = draw(prisms, N, N, name === 'windtower' ? 0.5 : 0.62), guide = await svg(N, N, view.body);
    const painted = await paint(`house-${name}`, guide, `${RULES} Leave a wide magenta margin on all four sides; do not enlarge the building. The building is ${desc}, of ${STYLE}. ${LOOK} The walls are warm sandy ochre over grey-tan ash.`, '2K');
    await cut(`house-${name}`, painted, N, N, view, { left: 0, top: 0, width: N, height: N }, prisms, 512);
  };
  const names = only.length ? only : Object.keys(HOUSES);
  for (const r of await Promise.allSettled(names.map(one))) if (r.status === 'rejected') console.log(r.reason.message);
} else if (what === 'towers') {
  // four real towers of the test block on one sheet, side by side
  const city = JSON.parse(fs.readFileSync('public/city3d/us-ca-san-diego-downtown.json', 'utf8')), N = 4096, C = N / 4;
  const mid = (p) => [p.reduce((a, q) => a + q[0], 0) / p.length, p.reduce((a, q) => a + q[1], 0) / p.length];
  const towers = city.bldg.map((b, i) => ({ b, i, c: mid(b.p) })).filter(({ b, c }) => b.h >= 45 && Math.abs(c[0] - 900) < 110 && Math.abs(c[1] - 1500) < 150).slice(0, 4);
  const views = towers.map(({ b, c }, k) => {
    let p = b.p.map(([x, y]) => [x - c[0], y - c[1]]);
    if (p.reduce((a, [x, y], i) => { const [u, v] = p[(i + 1) % p.length]; return a + x * v - u * y; }, 0) < 0) p.reverse();
    const prisms = [{ p, z0: 0, z1: b.h }], v = draw(prisms, C, N, 0.9);
    return { ...v, body: `<g transform="translate(${k * C},0)">${v.body}</g>`, ox: v.ox + k * C, prisms };
  });
  const guide = await svg(N, N, views.map((v) => v.body).join(''));
  const painted = await paint('towers-sheet', await sharp(guide).png().toBuffer(), `This picture holds FOUR separate grey tower models side by side. ${RULES} Paint each as a different great tower of ${STYLE}: stepped bands of heavy mouldings, tall buttress ribs, deep arched openings and balconies grouped unevenly (never an even grid of identical windows), and a crown with a curved parapet or small square wind towers. ${LOOK}`, '4K');
  // (the model does not keep to quarters: the towers are parted along the path from top to bottom that crosses the least paint)
  const full = await sharp(painted).resize(N, N, { fit: 'fill' }).removeAlpha().raw().toBuffer();
  const inked = (x, y) => { const o = (y * N + x) * 3; return Math.min(full[o], full[o + 2]) - full[o + 1] < 60 ? 1 : 0; };
  const seam = (at) => {
    const R = 360, n = 2 * R + 1, back = new Int8Array(n * N); let cost = new Float64Array(n);
    for (let y = 0; y < N; y++) { const next = new Float64Array(n); for (let i = 0; i < n; i++) { let best = cost[i], step = 0; for (let d = -3; d <= 3; d++) if (i + d >= 0 && i + d < n && cost[i + d] + Math.abs(d) * 0.05 < best) { best = cost[i + d] + Math.abs(d) * 0.05; step = d; } next[i] = best + inked(at - R + i, y) * 100 + Math.abs(i - R) * 0.0005; back[y * n + i] = step; } cost = next; }
    let i = cost.indexOf(Math.min(...cost)); const path = new Int32Array(N); for (let y = N - 1; y >= 0; y--) { path[y] = at - R + i; i += back[y * n + i]; } return path;
  };
  const seams = [new Int32Array(N), seam(C), seam(2 * C), seam(3 * C), new Int32Array(N).fill(N)];
  for (let k = 0; k < views.length; k++) {
    const own = Buffer.from(full);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (x < seams[k][y] || x >= seams[k + 1][y]) { const o = (y * N + x) * 3; own[o] = 255; own[o + 1] = 0; own[o + 2] = 255; }
    await cut(`tower-${towers[k].i}`, await sharp(own, { raw: { width: N, height: N, channels: 3 } }).png().toBuffer(), N, N, views[k], { left: 0, top: 0, width: N, height: N }, views[k].prisms, 1600);
  }
} else console.log('say houses or towers');
