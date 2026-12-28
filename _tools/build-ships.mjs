// The old sailing ships of a drawn neighbourhood's open water. Reads the published picture (what is see-through inside its bounds is sea), and where a good part of the square is water lays a few
// courses that pass through it: in from open water off the picture, across, and out again (the sea off the picture is found from the coastline, by atlas-shore.mjs), well off every shore, pier and
// bridge. Water with no way in or out gets slow loops instead. They are put beside the picture as gazetteer/<dir>/ships.json (empty where there is no room: so a repaint clears old ones).
// Nothing of the picture is touched; the game draws the ships (src/lib/ships.ts).
//   node _tools/build-ships.mjs <dir> [dir ...]      node _tools/build-ships.mjs --all      (DRY=1: nothing is uploaded)
import fs from 'node:fs';
import path from 'node:path';
import { seaAround } from './ocean.mjs';
import sharp from 'sharp';
const ROOT = path.resolve(import.meta.dirname, '..');
const file = path.join(ROOT, '.env.local'), env = fs.existsSync(file) ? Object.fromEntries(fs.readFileSync(file, 'utf8').split(/\r?\n/).filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()])) : {};
const URL_ = process.env.VITE_SUPABASE_URL || env.VITE_SUPABASE_URL || 'https://spzkqfjdbzdbjemolhlx.supabase.co', KEY = process.env.SUPABASE_SERVICE_KEY || env.SUPABASE_SERVICE_KEY, DRY = !!process.env.DRY;
if (!KEY && !DRY) { console.log('no SUPABASE_SERVICE_KEY'); process.exit(1); }
const auth = { apikey: KEY, ...(KEY?.startsWith('sb_') ? {} : { Authorization: `Bearer ${KEY}` }) };
const PUB = `${URL_}/storage/v1/object/public/gazetteer/`;
const MIN_SHARE = 0.3, CELL = 10 /* metres to a square of the working grid */, OFF_SHORE = 75, OFF_BRIDGE = 180, OFF_PIER = 70, AROUND = 700 /* how far off the picture the courses reach */, APART = 190;

async function bridges([s, w, n, e]) {
  const bb = `${s - 0.003},${w - 0.004},${n + 0.003},${e + 0.004}`;
  const q = `[out:json][timeout:60];(way["bridge"]["bridge"!="no"]["highway"](${bb});way["bridge"]["bridge"!="no"]["railway"](${bb});way["man_made"="bridge"](${bb});way["man_made"="pier"](${bb});way["historic"="ship"](${bb}););out geom;`;
  for (let t = 0; t < 6; t++) {
    const url = ['https://maps.mail.ru/osm/tools/overpass/api/interpreter', 'https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'][t % 3];
    try {
      const r = await fetch(url, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'atlas-ships/1.0' }, signal: AbortSignal.timeout(90000) });
      const j = r.ok ? await r.json() : null;
      if (j && !j.remark) return j.elements.filter((x) => x.geometry);
    } catch { /* the next mirror */ }
    await new Promise((z) => setTimeout(z, 6000));
  }
  throw new Error('bridges unknown: map servers busy');
}

/** RIVERS AND CITY LAKES: they are painted water (not see-through as the sea is), so their place is read from the map. Returns a grid of W x H squares, 1 on any body of water of 4 hectares or more
 *  (ponds and fountains are left still). `toGrid` turns a map point into grid squares. */
async function rivers([s, w, n, e], W, H, toGrid) {
  const bb = `${s},${w},${n},${e}`;
  const q = `[out:json][timeout:90];(way["natural"="water"](${bb});relation["natural"="water"](${bb});way["waterway"="riverbank"](${bb});relation["waterway"="riverbank"](${bb}););out geom;`;
  let els = null;
  for (let t = 0; t < 10 && !els; t++) {
    const url = ['https://maps.mail.ru/osm/tools/overpass/api/interpreter', 'https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'][t % 4];
    try {
      const r = await fetch(url, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'atlas-ships/1.0' }, signal: AbortSignal.timeout(100000) });
      const j = r.ok ? await r.json() : null;
      if (j && !j.remark) els = j.elements;
    } catch { /* the next mirror */ }
    if (!els) await new Promise((z) => setTimeout(z, 6000));
  }
  if (!els) throw new Error('rivers unknown: map servers busy');
  const wet = new Uint8Array(W * H);
  for (const el of els) {
    // (every edge of its outline and of its islands: a square inside an odd number of them is water)
    const lines = el.type === 'relation' ? (el.members ?? []).filter((m) => m.geometry).map((m) => m.geometry) : el.geometry ? [el.geometry] : [];
    const edges = lines.flatMap((g) => g.slice(1).map((p, i) => [toGrid(g[i]), toGrid(p)]));
    for (let y = 0; y < H; y++) {
      const cy = y + 0.5, xs = edges.filter(([a, b]) => (a[1] > cy) !== (b[1] > cy)).map(([a, b]) => a[0] + ((cy - a[1]) * (b[0] - a[0])) / (b[1] - a[1])).sort((p, r) => p - r);
      for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.max(0, Math.ceil(xs[i] - 0.5)); x <= Math.min(W - 1, Math.floor(xs[i + 1] - 0.5)); x++) wet[y * W + x] = 1;
    }
  }
  const seen = new Uint8Array(W * H);
  for (let i0 = 0; i0 < W * H; i0++) {
    if (!wet[i0] || seen[i0]) continue;
    const part = [i0]; seen[i0] = 1;
    for (let k = 0; k < part.length; k++) { const i = part[k], x = i % W; for (const j of [x ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < W * H && wet[j] && !seen[j]) { seen[j] = 1; part.push(j); } }
    if (part.length * CELL * CELL < 40000) for (const i of part) wet[i] = 0;
  }
  return wet;
}

/** The cheapest way over free squares from one square to another (cheap = well out in open water); null when they are not joined. */
function way(free, cost, W, H, from, to) {
  const best = new Float64Array(W * H).fill(Infinity), came = new Int32Array(W * H).fill(-1), heap = [[0, from]]; best[from] = 0;
  const push = (e) => { let i = heap.push(e) - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= e[0]) break; heap[i] = heap[p]; i = p; } heap[i] = e; };
  const pop = () => { const top = heap[0], e = heap.pop(); if (heap.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= e[0]) break; heap[i] = heap[c]; i = c; } heap[i] = e; } return top; };
  while (heap.length) {
    const [d, at] = pop(); if (d > best[at]) continue;
    if (at === to) { const out = [at]; for (let k = at; k !== from; k = came[k]) out.push(came[k]); return out.reverse(); }
    const x = at % W, y = (at - x) / W;
    for (const [dx, dy, len] of [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.41], [1, -1, 1.41], [-1, 1, 1.41], [-1, -1, 1.41]]) {
      const X = x + dx, Y = y + dy, j = Y * W + X; if (X < 0 || Y < 0 || X >= W || Y >= H || !free[j]) continue;
      const c = d + len * cost[j]; if (c < best[j]) { best[j] = c; came[j] = at; push([c, j]); }
    }
  }
  return null;
}

/** Distance (in grid squares) from every square to the nearest marked one. */
function distance(mark, W, H) {
  const d = new Float32Array(W * H).map((_, i) => (mark[i] ? 0 : 1e9));
  const near = (i, x, y, c) => { if (x >= 0 && y >= 0 && x < W && y < H && d[y * W + x] + c < d[i]) d[i] = d[y * W + x] + c; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; near(i, x - 1, y, 1); near(i, x, y - 1, 1); near(i, x - 1, y - 1, 1.41); near(i, x + 1, y - 1, 1.41); }
  for (let y = H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) { const i = y * W + x; near(i, x + 1, y, 1); near(i, x, y + 1, 1); near(i, x + 1, y + 1, 1.41); near(i, x - 1, y + 1, 1.41); }
  return d;
}

async function build(dir) {
  const mr = await fetch(`${PUB}${dir}/meta.json?t=${Date.now()}`); if (!mr.ok) return console.log(dir, 'skipped: no picture');
  const meta = await mr.json(), b = meta.bounds, z = meta.tiles['16'] ? 16 : meta.zoom, box = meta.tiles[String(z)] ?? [0, 0, -1, -1];
  const WORLD = 256 * 2 ** z, wx = (lng) => ((lng + 180) / 360) * WORLD, wy = (lat) => { const s = Math.sin((lat * Math.PI) / 180); return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * WORLD; };
  const latOf = (y) => (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / WORLD))) * 180) / Math.PI, lngOf = (x) => (x / WORLD) * 360 - 180;
  const tiles = new Map();
  await Promise.all(Array.from({ length: box[2] - box[0] + 1 }, (_, i) => box[0] + i).flatMap((tx) => Array.from({ length: box[3] - box[1] + 1 }, (_, j) => box[1] + j).map(async (ty) => {
    const r = await fetch(`${PUB}${dir}/${z}/${tx}/${ty}.webp?t=${Date.now()}`);
    if (r.ok) tiles.set(`${tx}:${ty}`, await sharp(Buffer.from(await r.arrayBuffer())).ensureAlpha().raw().toBuffer());
    else if (r.status !== 400 && r.status !== 404) throw new Error(`tile ${r.status}`);   // (a missing tile is open sea; any other trouble is not)
  })));
  const sm = await fetch(`${PUB}${dir}/sea.png?t=${Date.now()}`), mask = sm.ok ? await sharp(Buffer.from(await sm.arrayBuffer())).extractChannel(0).raw().toBuffer({ resolveWithObject: true }) : null, deep = 2 ** (18 - z), mx0 = Math.floor(wx(b.west) * deep), my0 = Math.floor(wy(b.north) * deep);
  const seaAt = (px, py) => { if (!mask) return false; const X = Math.floor(px * deep - mx0), Y = Math.floor(py * deep - my0); return X >= 0 && Y >= 0 && X < mask.info.width && Y < mask.info.height && mask.data[Y * mask.info.width + X] > 128; };
  const mpp = (40075016.686 * Math.cos((((b.south + b.north) / 2) * Math.PI) / 180)) / WORLD, k = CELL / mpp;
  const M = Math.round(AROUND / CELL), inW = Math.floor((wx(b.east) - wx(b.west)) / k), inH = Math.floor((wy(b.south) - wy(b.north)) / k), W = inW + 2 * M, H = inH + 2 * M, x0 = wx(b.west) - M * k, y0 = wy(b.north) - M * k;
  const inside = (x, y) => x >= M && y >= M && x < M + inW && y < M + inH;
  const water = new Uint8Array(W * H); let wet = 0;
  for (let y = M; y < M + inH; y++) for (let x = M; x < M + inW; x++) {
    let land = 0;
    for (const [fx, fy] of [[0.25, 0.25], [0.75, 0.25], [0.5, 0.5], [0.25, 0.75], [0.75, 0.75]]) {
      const px = Math.floor(x0 + (x + fx) * k), py = Math.floor(y0 + (y + fy) * k), t = tiles.get(`${Math.floor(px / 256)}:${Math.floor(py / 256)}`);
      if (t && t[((py % 256) * 256 + (px % 256)) * 4 + 3] > 100 && !seaAt(px, py)) land++;
    }
    if (!land) { water[y * W + x] = 1; wet++; }
  }
  // the rivers and lakes inside the picture, which the sea outline does not hold
  const inland = await rivers([b.south, b.west, b.north, b.east], W, H, (p) => [(wx(p.lon) - x0) / k, (wy(p.lat) - y0) / k]);
  let fresh = 0;
  for (let y = M; y < M + inH; y++) for (let x = M; x < M + inW; x++) { const i = y * W + x; if (water[i]) inland[i] = 0; else if (inland[i]) { water[i] = 1; fresh++; wet++; } }
  const share = wet / (inW * inH), ships = [], boats = [];
  if (share >= 0.08 || fresh * CELL * CELL >= 40000) {   // (little boats and ships calling at docks need only some water; ships merely passing need a good part of the square)
    const wide = [latOf(y0 + H * k), lngOf(x0), latOf(y0), lngOf(x0 + W * k)];
    const sea = await seaAround(wide, W, H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!inside(x, y)) water[y * W + x] = sea[y * W + x] < 40 ? 1 : 0;
    const span = new Uint8Array(W * H), pier = new Uint8Array(W * H);
    const shapes = await bridges(wide);
    for (const el of shapes) if (el.tags?.historic !== 'ship') for (let i = 0; i + 1 < el.geometry.length; i++) {
      const p = el.geometry[i], q = el.geometry[i + 1], ax = (wx(p.lon) - x0) / k, ay = (wy(p.lat) - y0) / k, bx = (wx(q.lon) - x0) / k, by = (wy(q.lat) - y0) / k, n = Math.ceil(Math.hypot(bx - ax, by - ay) * 2) + 1, onto = el.tags?.man_made === 'pier' ? pier : span;
      for (let s = 0; s <= n; s++) { const x = Math.round(ax + ((bx - ax) * s) / n), y = Math.round(ay + ((by - ay) * s) / n); if (x >= 0 && y >= 0 && x < W && y < H) onto[y * W + x] = 1; }
    }
    const shore = distance(water.map((v) => 1 - v), W, H), toSpan = distance(span, W, H), toPier = distance(pier, W, H);
  // (the waves' small copy of the sea, with the river water added in its own shade: the game lays smaller waves there)
  if (fresh * CELL * CELL >= 40000) {
    const open = (m, i) => m[i] && toSpan[i] * CELL >= 30;   // (no waves on a bridge)
    const N = 400, out = Buffer.alloc(N * N);
    const old = mask ? await sharp(Buffer.from(mask.data), { raw: { width: mask.info.width, height: mask.info.height, channels: mask.info.channels } }).extractChannel(0).resize(N, N, { fit: 'fill' }).raw().toBuffer() : null;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) out[y * N + x] = old && old[y * N + x] > 200 ? 255 : open(inland, (M + Math.floor(((y + 0.5) / N) * inH)) * W + M + Math.floor(((x + 0.5) / N) * inW)) ? 220 : 0;
    const png = await sharp(out, { raw: { width: N, height: N, channels: 1 } }).png({ compressionLevel: 9 }).toBuffer();
    if (DRY) { fs.mkdirSync(path.join(ROOT, '_data', 'ships'), { recursive: true }); fs.writeFileSync(path.join(ROOT, '_data', 'ships', dir + '-swell.png'), png); }
    else { const up = await fetch(`${URL_}/storage/v1/object/gazetteer/${dir}/swell.png`, { method: 'POST', headers: { ...auth, 'Content-Type': 'image/png', 'x-upsert': 'true' }, body: png }); if (!up.ok) throw new Error(`upload ${up.status}`); }
    console.log(dir, 'river and lake water', (fresh * CELL * CELL / 1e4).toFixed(0), 'hectares');
  }
    const free = new Uint8Array(W * H), cost = new Float32Array(W * H), heart = [], gates = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x; if (!water[i] || shore[i] * CELL < OFF_SHORE || toSpan[i] * CELL < OFF_BRIDGE || toPier[i] * CELL < OFF_PIER) continue;
      free[i] = 1; cost[i] = 1 + 6 * Math.max(0, 1 - (shore[i] * CELL - OFF_SHORE) / 250);
      if (inside(x, y)) heart.push(i); if (x === 0 || y === 0 || x === W - 1 || y === H - 1) gates.push(i);
    }
    const want = share < MIN_SHARE || heart.length * CELL * CELL < 40000 ? 0 : Math.max(1, Math.min(4, Math.round((heart.length * CELL * CELL) / 450000)));
    let seed = [...dir].reduce((a, c) => (Math.imul(a, 31) + c.charCodeAt(0)) >>> 0, 7); const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
    const pick = (list) => list[Math.floor(rnd() * list.length)], xy = (i) => [i % W, (i - (i % W)) / W];
    const clear = (x, y) => { const X = Math.round(x), Y = Math.round(y); return X >= 0 && Y >= 0 && X < W && Y < H && free[Y * W + X] === 1; };
    const lay = (pts, loop) => ships.push({ k: ships.length % 2 ? 'cog' : 'galleon', loop, v: +(6 + rnd() * 3).toFixed(1), o: +rnd().toFixed(3), p: pts.map(([x, y]) => [+latOf(y0 + y * k).toFixed(6), +lngOf(x0 + x * k).toFixed(6)]) });
    const used = cost.slice();   // (water already sailed costs more, so the courses spread out and a ship does not come back the way it went)
    const wear = (path_, by) => { for (const i of path_) { const [cx, cy] = xy(i); for (let y = Math.max(0, cy - 12); y <= Math.min(H - 1, cy + 12); y++) for (let x = Math.max(0, cx - 12); x <= Math.min(W - 1, cx + 12); x++) used[y * W + x] = Math.max(used[y * W + x], cost[y * W + x] + by); } };
    // PASSING THROUGH: in at one edge of the wider square, by way of a point on the picture, out at another
    for (let t = 0; t < want * 40 && ships.length < want && gates.length > 1; t++) {
      const from = pick(gates), mid = pick(heart), [fx, fy] = xy(from), far = gates.filter((g) => { const [gx, gy] = xy(g); return Math.hypot(gx - fx, gy - fy) * CELL > 500; }); if (!far.length) continue;
      const to = pick(far), first = way(free, used, W, H, from, mid); if (!first) continue;
      const before = used.slice(); wear(first.slice(0, -25), 8);
      const second = way(free, used, W, H, mid, to); used.set(before); if (!second) continue;
      const whole = [...first, ...second.slice(1)].map(xy);
      // the squares' zigzags smoothed away: points kept far apart and the corners cut over and over (closer together where a narrow channel will not take the wide turns)
      let pts = null;
      for (const step of [14, 9, 5]) {
        let p = whole.filter((_, i) => i % step === 0 || i === whole.length - 1);
        for (let r = 0; r < 4; r++) p = [p[0], ...p.slice(0, -1).flatMap((a, i) => { const c = p[i + 1]; return [[a[0] * 0.75 + c[0] * 0.25, a[1] * 0.75 + c[1] * 0.25], [a[0] * 0.25 + c[0] * 0.75, a[1] * 0.25 + c[1] * 0.75]]; }), p[p.length - 1]];
        p = p.filter((_, i) => i % 8 === 0 || i === p.length - 1);
        if (p.every(([x, y]) => clear(x, y))) { pts = p; break; }
      }
      if (!pts || pts.length < 12) continue;
      const sharpest = Math.min(...pts.slice(1, -1).map((p, i) => { const a = pts[Math.max(0, i - 2)], c = pts[Math.min(pts.length - 1, i + 4)]; const ux = p[0] - a[0], uy = p[1] - a[1], vx = c[0] - p[0], vy = c[1] - p[1]; return (ux * vx + uy * vy) / (Math.hypot(ux, uy) * Math.hypot(vx, vy) || 1); }));
      if (sharpest < -0.2 || pts.filter(([x, y]) => inside(x, y)).length < 6) continue;   // (no turning back on itself)
      lay(pts, false); wear([...first, ...second], 5);
    }
    // CALLING AT A DOCK: a pier with no ship of the map's own at it is put into, nose to its seaward end: in from open water, a while alongside, backed out, and away
    const wet_ = (x, y) => { const X = Math.round(x), Y = Math.round(y); return X >= 0 && Y >= 0 && X < W && Y < H && water[Y * W + X] === 1; };
    const grid = (p) => [(wx(p.lon) - x0) / k, (wy(p.lat) - y0) / k];
    const moored = shapes.filter((e) => e.tags?.historic === 'ship').flatMap((e) => e.geometry.map(grid));
    const calls = [];
    for (const el of shapes.filter((e) => e.tags?.man_made === 'pier')) {
      const pts = el.geometry.map(grid); if (pts.some(([x, y]) => moored.some(([mx, my]) => Math.hypot(mx - x, my - y) * CELL < 60))) continue;
      const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length, cy = pts.reduce((a, p) => a + p[1], 0) / pts.length;
      const off = ([x, y]) => (x >= 0 && y >= 0 && x < W && y < H ? shore[Math.round(y) * W + Math.round(x)] ?? 0 : 0);
      const far = Math.max(...pts.map(([x, y]) => Math.hypot(x - cx, y - cy))), end = pts.filter(([x, y]) => Math.hypot(x - cx, y - cy) > far * 0.85);
      // (the seaward end is the one with the most water beyond it)
      const tips = end.map((t) => { const l = Math.hypot(t[0] - cx, t[1] - cy) || 1, u = [(t[0] - cx) / l, (t[1] - cy) / l]; let n = 0; while (n < 45 && wet_(t[0] + u[0] * (n + 2), t[1] + u[1] * (n + 2))) n++; return { t, u, n }; }).sort((a, b) => b.n - a.n);
      const best = tips[0]; if (!best || best.n * CELL < 320 || far * CELL < 60 || !inside(Math.round(best.t[0]), Math.round(best.t[1]))) continue;
      // the sides of the end averaged, so that she comes in at the middle of it
      const same = end.filter((p) => Math.hypot(p[0] - best.t[0], p[1] - best.t[1]) * CELL < 70), tip = [same.reduce((a, p) => a + p[0], 0) / same.length, same.reduce((a, p) => a + p[1], 0) / same.length];
      const at = (m) => [tip[0] + best.u[0] * (m / CELL), tip[1] + best.u[1] * (m / CELL)];
      // (the whole of her, bow to stern and her beam either side, on open water: she never lies across another dock)
      const clearHull = () => { for (let m = 14; m <= 300; m += 8) for (const side of m <= 190 ? [-55, -28, 0, 28, 55] : [0]) { const [px, py] = at(m); if (!wet_(px - best.u[1] * (side / CELL), py + best.u[0] * (side / CELL))) return false; } return true; };
      if (!clearHull()) continue;
      calls.push({ far, berth: at(96), roads: at(300), off });
    }
    calls.sort((a, b) => b.far - a.far);
    let called = 0;
    for (const c of calls) {
      if (called >= 2 || gates.length < 2) break;
      const r = [Math.round(c.roads[0]), Math.round(c.roads[1])]; let near = null;
      for (let dy = -12; dy <= 12; dy++) for (let dx = -12; dx <= 12; dx++) { const x = r[0] + dx, y = r[1] + dy; if (clear(x, y) && (!near || Math.hypot(dx, dy) < near.d)) near = { i: y * W + x, d: Math.hypot(dx, dy) }; }
      if (!near) continue;
      for (let t = 0; t < 30; t++) {
        const from = pick(gates), to = pick(gates), a = way(free, used, W, H, from, near.i), z_ = a && way(free, used, W, H, near.i, to); if (!a || !z_) continue;
        const thin = (p) => p.map(xy).filter((_, i) => i % 9 === 0 || i === p.length - 1);
        const inbound = thin(a), outbound = thin(z_), pts = [...inbound, c.roads, c.berth, c.roads, ...outbound];
        ships.push({ k: 'cog', loop: false, v: 7, o: +rnd().toFixed(3), stop: inbound.length + 1, back: inbound.length + 2, wait: 40, p: pts.map(([x, y]) => [+latOf(y0 + y * k).toFixed(6), +lngOf(x0 + x * k).toFixed(6)]) });
        wear([...a, ...z_], 3); called++; break;
      }
    }
    // LITTLE BOATS about the docks: rowing boats and small sails that come out of nothing, potter a little way and are gone again
    const by = []; for (let y = M; y < M + inH; y++) for (let x = M; x < M + inW; x++) { const i = y * W + x; if (water[i] && ((toPier[i] * CELL < 90 && toPier[i] * CELL >= 20 && shore[i] * CELL >= 25) || (inland[i] && shore[i] * CELL >= 20 && toSpan[i] * CELL >= 40))) by.push([x, y]); }
    for (let t = 0; t < 1500 && boats.length < 14 && by.length; t++) {
      const [x, y] = pick(by), th = rnd() * Math.PI * 2, len = (35 + rnd() * 45) / CELL, end = [x + Math.cos(th) * len, y + Math.sin(th) * len * 0.5];
      if (![0.25, 0.5, 0.75, 1].every((s) => { const X = x + (end[0] - x) * s, Y = y + (end[1] - y) * s; return wet_(X, Y) && shore[Math.round(Y) * W + Math.round(X)] * CELL >= 20; })) continue;
      if (boats.some((q) => Math.hypot(q.g[0] - x, q.g[1] - y) * CELL < 110)) continue;
      boats.push({ g: [x, y], k: boats.length % 3 ? 'rowboat' : 'skiff', o: +rnd().toFixed(3), a: [+latOf(y0 + y * k).toFixed(6), +lngOf(x0 + x * k).toFixed(6)], b: [+latOf(y0 + end[1] * k).toFixed(6), +lngOf(x0 + end[0] * k).toFixed(6)] });
    }
    // water with no way in or out (or not enough courses through it): slow loops
    const taken = [];
    while (ships.length < want) {
      let best = null;
      for (let t = 0; t < 4000; t++) {
        const [cx, cy] = xy(pick(heart)), A = (60 + rnd() * 240) / CELL, B = A * (0.18 + rnd() * 0.4), turn = rnd() * Math.PI, sense = rnd() < 0.5 ? 1 : -1, pts = [];
        for (let i = 0; i < 48; i++) {
          const th = (sense * i * Math.PI * 2) / 48, x = cx + A * Math.cos(th) * Math.cos(turn) - B * Math.sin(th) * Math.sin(turn), y = cy + A * Math.cos(th) * Math.sin(turn) + B * Math.sin(th) * Math.cos(turn);
          if (!clear(x, y) || !inside(x, y) || taken.some((o) => o.some(([ox, oy]) => Math.hypot(ox - x, oy - y) * CELL < APART))) break;
          pts.push([x, y]);
        }
        if (pts.length === 48 && (!best || A + rnd() * 8 > best.A)) best = { A, pts };
      }
      if (!best || ships.some((c) => !c.loop)) break;   // (where ships pass through, no filling in with circling ones)
      taken.push(best.pts); lay(best.pts, true);
    }
  }
  console.log(dir, 'water', (share * 100).toFixed(0) + '%', 'ships', ships.length, ships.length ? `(${ships.filter((c) => !c.loop).length} passing through)` : '');
  console.log(dir, 'calling at docks', ships.filter((c) => c.stop).length, 'little boats', boats.length);
  const body = JSON.stringify({ v: 1, ships, boats: boats.map(({ g, ...q }) => q) });
  if (DRY) { fs.mkdirSync(path.join(ROOT, '_data', 'ships'), { recursive: true }); fs.writeFileSync(path.join(ROOT, '_data', 'ships', dir + '.json'), body); return; }
  const up = await fetch(`${URL_}/storage/v1/object/gazetteer/${dir}/ships.json`, { method: 'POST', headers: { ...auth, 'Content-Type': 'application/json', 'x-upsert': 'true' }, body });
  if (!up.ok) throw new Error(`upload ${up.status}`);
}

let dirs = process.argv.slice(2);
if (dirs[0] === '--all') dirs = (await (await fetch(`${URL_}/storage/v1/object/list/gazetteer`, { method: 'POST', headers: { ...auth, 'Content-Type': 'application/json' }, body: JSON.stringify({ prefix: '', limit: 1000 }) })).json()).filter((x) => !x.id && !['hoods', 'status', 'borders'].includes(x.name)).map((x) => x.name);
let failed = 0;
for (const dir of dirs) { try { await build(dir); } catch (e) { failed++; console.log(dir, 'FAILED', String(e.message ?? e).slice(0, 120)); } }
process.exit(failed ? 1 : 0);
