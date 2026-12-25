// The old sailing ships of a drawn neighbourhood's open water. Reads the published picture (what is see-through inside its bounds is sea), and where a good part of the square is water lays a few
// courses that pass through it: in from open water off the picture, across, and out again (the sea off the picture is found from the coastline, by atlas-shore.mjs), well off every shore, pier and
// bridge. Water with no way in or out gets slow loops instead. They are put beside the picture as gazetteer/<dir>/ships.json (empty where there is no room: so a repaint clears old ones).
// Nothing of the picture is touched; the game draws the ships (src/lib/ships.ts).
//   node _tools/build-ships.mjs <dir> [dir ...]      node _tools/build-ships.mjs --all      (DRY=1: nothing is uploaded)
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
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
  const q = `[out:json][timeout:60];(way["bridge"]["bridge"!="no"]["highway"](${bb});way["bridge"]["bridge"!="no"]["railway"](${bb});way["man_made"="bridge"](${bb});way["man_made"="pier"](${bb}););out geom;`;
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

/** The sea of a wider square, from the coastline: a blank sheet is put through atlas-shore.mjs, and what it cuts away is sea. */
async function seaAround([s, w, n, e], W, H) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ships-')), Z = 16, WORLD = 256 * 2 ** Z, wx = (lng) => ((lng + 180) / 360) * WORLD, wy = (lat) => { const q = Math.sin((lat * Math.PI) / 180); return (0.5 - Math.log((1 + q) / (1 - q)) / (4 * Math.PI)) * WORLD; };
  try {
    const blank = path.join(tmp, 'blank.png'), out = path.join(tmp, 'sea.png');
    await sharp({ create: { width: Math.ceil(wx(e) - wx(w)), height: Math.ceil(wy(s) - wy(n)), channels: 4, background: '#888888' } }).png().toFile(blank);
    const r = spawnSync(process.execPath, ['_tools/atlas-shore.mjs', blank, String(s), String(w), String(n), String(e), String(Z), 'auto', '0', out], { cwd: ROOT, env: { ...process.env, SEA_MODE: 'auto', MAX_SEA: '1', COAST_W: '3' }, encoding: 'utf8', timeout: 6 * 60000 });
    if (r.status !== 0) throw new Error('the sea around is unknown: ' + String(r.stdout).trim().split('\n').pop());
    return await sharp(out).ensureAlpha().extractChannel(3).resize(W, H, { fit: 'fill' }).raw().toBuffer();
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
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
  const mpp = (40075016.686 * Math.cos((((b.south + b.north) / 2) * Math.PI) / 180)) / WORLD, k = CELL / mpp;
  const M = Math.round(AROUND / CELL), inW = Math.floor((wx(b.east) - wx(b.west)) / k), inH = Math.floor((wy(b.south) - wy(b.north)) / k), W = inW + 2 * M, H = inH + 2 * M, x0 = wx(b.west) - M * k, y0 = wy(b.north) - M * k;
  const inside = (x, y) => x >= M && y >= M && x < M + inW && y < M + inH;
  const water = new Uint8Array(W * H); let wet = 0;
  for (let y = M; y < M + inH; y++) for (let x = M; x < M + inW; x++) {
    let land = 0;
    for (const [fx, fy] of [[0.25, 0.25], [0.75, 0.25], [0.5, 0.5], [0.25, 0.75], [0.75, 0.75]]) {
      const px = Math.floor(x0 + (x + fx) * k), py = Math.floor(y0 + (y + fy) * k), t = tiles.get(`${Math.floor(px / 256)}:${Math.floor(py / 256)}`);
      if (t && t[((py % 256) * 256 + (px % 256)) * 4 + 3] > 100) land++;
    }
    if (!land) { water[y * W + x] = 1; wet++; }
  }
  const share = wet / (inW * inH), ships = [];
  if (share >= MIN_SHARE) {
    const wide = [latOf(y0 + H * k), lngOf(x0), latOf(y0), lngOf(x0 + W * k)];
    const sea = await seaAround(wide, W, H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!inside(x, y)) water[y * W + x] = sea[y * W + x] < 40 ? 1 : 0;
    const span = new Uint8Array(W * H), pier = new Uint8Array(W * H);
    for (const el of await bridges(wide)) for (let i = 0; i + 1 < el.geometry.length; i++) {
      const p = el.geometry[i], q = el.geometry[i + 1], ax = (wx(p.lon) - x0) / k, ay = (wy(p.lat) - y0) / k, bx = (wx(q.lon) - x0) / k, by = (wy(q.lat) - y0) / k, n = Math.ceil(Math.hypot(bx - ax, by - ay) * 2) + 1, onto = el.tags?.man_made === 'pier' ? pier : span;
      for (let s = 0; s <= n; s++) { const x = Math.round(ax + ((bx - ax) * s) / n), y = Math.round(ay + ((by - ay) * s) / n); if (x >= 0 && y >= 0 && x < W && y < H) onto[y * W + x] = 1; }
    }
    const shore = distance(water.map((v) => 1 - v), W, H), toSpan = distance(span, W, H), toPier = distance(pier, W, H);
    const free = new Uint8Array(W * H), cost = new Float32Array(W * H), heart = [], gates = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x; if (!water[i] || shore[i] * CELL < OFF_SHORE || toSpan[i] * CELL < OFF_BRIDGE || toPier[i] * CELL < OFF_PIER) continue;
      free[i] = 1; cost[i] = 1 + 6 * Math.max(0, 1 - (shore[i] * CELL - OFF_SHORE) / 250);
      if (inside(x, y)) heart.push(i); if (x === 0 || y === 0 || x === W - 1 || y === H - 1) gates.push(i);
    }
    const want = heart.length * CELL * CELL < 40000 ? 0 : Math.max(1, Math.min(4, Math.round((heart.length * CELL * CELL) / 450000)));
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
  const body = JSON.stringify({ v: 1, ships });
  if (DRY) { fs.mkdirSync(path.join(ROOT, '_data', 'ships'), { recursive: true }); fs.writeFileSync(path.join(ROOT, '_data', 'ships', dir + '.json'), body); return; }
  const up = await fetch(`${URL_}/storage/v1/object/gazetteer/${dir}/ships.json`, { method: 'POST', headers: { ...auth, 'Content-Type': 'application/json', 'x-upsert': 'true' }, body });
  if (!up.ok) throw new Error(`upload ${up.status}`);
}

let dirs = process.argv.slice(2);
if (dirs[0] === '--all') dirs = (await (await fetch(`${URL_}/storage/v1/object/list/gazetteer`, { method: 'POST', headers: { ...auth, 'Content-Type': 'application/json' }, body: JSON.stringify({ prefix: '', limit: 1000 }) })).json()).filter((x) => !x.id && !['hoods', 'status', 'borders'].includes(x.name)).map((x) => x.name);
let failed = 0;
for (const dir of dirs) { try { await build(dir); } catch (e) { failed++; console.log(dir, 'FAILED', String(e.message ?? e).slice(0, 120)); } }
process.exit(failed ? 1 : 0);
