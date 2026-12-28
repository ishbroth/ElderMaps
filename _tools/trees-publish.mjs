// The rustling leaves of a drawn neighbourhood: finds the trees painted in its picture (by their colour and leafiness, no AI and no cost), lifts the leaves of each one, in two
// scattered halves, and puts beside the picture in the bucket: rustle.json (where each painted tree is) and rustle.webp (its own leaves, to be stirred a pixel or so as a gust passes).
//   node _tools/trees-publish.mjs <dir> [dir ...]      --all (every drawn neighbourhood)      --look <dir> (a marked-up copy in _data/trees/, nothing uploaded)
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = path.resolve(import.meta.dirname, '..'), OUT = path.join(ROOT, '_data', 'trees');
const file = path.join(ROOT, '.env.local'), env = fs.existsSync(file) ? Object.fromEntries(fs.readFileSync(file, 'utf8').split(/\r?\n/).filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()])) : {};
const URL_ = process.env.VITE_SUPABASE_URL || env.VITE_SUPABASE_URL || 'https://spzkqfjdbzdbjemolhlx.supabase.co', KEY = process.env.SUPABASE_SERVICE_KEY || env.SUPABASE_SERVICE_KEY;
const PUB = `${URL_}/storage/v1/object/public/gazetteer/`;
const auth = KEY ? { apikey: KEY, ...(KEY.startsWith('sb_') ? {} : { Authorization: `Bearer ${KEY}` }) } : {};
/** An upload, tried again when the server is busy or the line drops (one lost tile used to fail a whole picture). */
const send = async (url, init) => { for (let i = 1; ; i++) { try { const r = await fetch(url, init); if (r.ok || i >= 4 || (r.status < 500 && r.status !== 429)) return r; } catch (e) { if (i >= 4) throw e; } await new Promise((s) => setTimeout(s, 3000 * i)); } };
const put = async (name, body, type) => { const r = await send(`${URL_}/storage/v1/object/gazetteer/${name}`, { method: 'POST', headers: { ...auth, 'Content-Type': type, 'x-upsert': 'true' }, body }); if (!r.ok) throw new Error(`upload ${name} ${r.status}`); };
/** Side of one tree's cut-out, in picture pixels; the most trees stirred in one picture; cut-outs across the sheet. */
const CUT = 24, MOST = 1200, COLS = 40;

/** The whole picture, put together from its closest tiles. */
async function picture(dir) {
  const r = await fetch(`${PUB}${dir}/meta.json?t=${Date.now()}`); if (!r.ok) throw new Error('no picture');
  const meta = await r.json(), z = meta.zoom, [x0, y0, x1, y1] = meta.tiles[z], W = (x1 - x0 + 1) * 256, H = (y1 - y0 + 1) * 256;
  const want = []; for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) want.push([x, y]);
  const got = [];
  for (let i = 0; i < want.length; i += 16) await Promise.all(want.slice(i, i + 16).map(async ([x, y]) => { const t = await fetch(`${PUB}${dir}/${z}/${x}/${y}.webp?t=${Date.now()}`); if (t.ok) got.push({ input: Buffer.from(await t.arrayBuffer()), left: (x - x0) * 256, top: (y - y0) * 256 }); }));
  if (got.length < want.length * 0.6) throw new Error('too many tiles missing');
  const { data } = await sharp({ create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite(got).raw().toBuffer({ resolveWithObject: true });
  return { data, W, H, z, x0, y0 };
}

/** Where the painted trees are: round patches that are mostly dark, broken-up green (a lawn is bright and smooth, water is blue). */
function find({ data, W, H }) {
  const leaf = new Uint8Array(W * H), lum = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) {
    const r = data[i * 4], g = data[i * 4 + 1], b = data[i * 4 + 2];
    lum[i] = 0.3 * r + 0.6 * g + 0.1 * b;
    leaf[i] = data[i * 4 + 3] > 200 && g >= r - 2 && g > b + 16 && g < 175 && g > 35 ? 1 : 0;
  }
  // running totals, so that any square is summed at once
  const sum = (src) => { const s = new Float64Array((W + 1) * (H + 1)); for (let y = 0; y < H; y++) { let row = 0; for (let x = 0; x < W; x++) { row += src[y * W + x]; s[(y + 1) * (W + 1) + x + 1] = s[y * (W + 1) + x + 1] + row; } } return (x, y, R) => { const a = x - R, b = y - R, c = x + R + 1, d = y + R + 1; return (s[d * (W + 1) + c] - s[b * (W + 1) + c] - s[d * (W + 1) + a] + s[b * (W + 1) + a]) / ((2 * R + 1) * (2 * R + 1)); }; };
  const lit = sum(leaf.map((v, i) => (v && data[i * 4 + 1] > 112 ? 1 : 0)));   // (leaves catch the light in flecks: a dark green window or shutter does not)
  const leaves = sum(leaf), l1 = sum(lum), l2 = sum(lum.map((v) => v * v));
  const found = [];
  for (let y = CUT; y < H - CUT; y += 3) for (let x = CUT; x < W - CUT; x += 3) {
    const f = leaves(x, y, 7); if (f < 0.62 || lit(x, y, 7) < 0.14) continue;
    const rough = Math.sqrt(Math.max(0, l2(x, y, 7) - l1(x, y, 7) ** 2)); if (rough < 11) continue;
    found.push({ x, y, score: f + Math.min(rough, 30) / 100, alone: f - leaves(x, y, 15) });
  }
  found.sort((a, b) => b.score - a.score);
  const trees = [];
  for (const p of found) { if (!trees.some((q) => (q.x - p.x) ** 2 + (q.y - p.y) ** 2 < 22 ** 2)) trees.push(p); if (trees.length >= MOST * 3) break; }
  return { trees, leaf };
}

/** The painted trees that will stir: an even scatter over the picture, the same every time. */
function choose(trees) {
  const hash = (p) => Math.abs(Math.sin(p.x * 12.9898 + p.y * 78.233) * 43758.5453) % 1;
  return [...trees].sort((a, b) => hash(a) - hash(b)).slice(0, MOST);
}

/** The leaves of each tree, exactly where they are painted, split into two scattered halves (small clumps), each to move its own way. A half is one row of cells, the other the row under it. */
async function leaves({ data, W }, leaf, trees) {
  const rows = Math.ceil(trees.length / COLS), sw = COLS * CUT, sheet = Buffer.alloc(sw * rows * 2 * CUT * 4);
  trees.forEach((p, k) => {
    for (let y = 0; y < CUT; y++) for (let x = 0; x < CUT; x++) {
      const sx = p.x - CUT / 2 + x, sy = p.y - CUT / 2 + y, i = sy * W + sx;
      const round = Math.max(0, Math.min(1, (CUT / 2 - 2 - Math.hypot(x + 0.5 - CUT / 2, y + 0.5 - CUT / 2)) / 4));
      if (!leaf[i] || !round) continue;
      // (only broken-up foliage stirs: smooth lawn round a tree is green too, and would show as sliding squares)
      let n = 0, a = 0, b = 0; for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const q = (i + dy * W + dx) * 4, l = 0.3 * data[q] + 0.6 * data[q + 1] + 0.1 * data[q + 2]; n++; a += l; b += l * l; }
      const rough = Math.sqrt(Math.max(0, b / n - (a / n) ** 2)), woody = Math.max(0, Math.min(1, (rough - 9) / 7));
      if (!woody) continue;
      // (clumps of 3 pixels, so that it reads as leaves turning and not as grain)
      const half = Math.abs(Math.sin(Math.floor(sx / 3) * 12.9898 + Math.floor(sy / 3) * 78.233) * 43758.5453) % 1 < 0.5 ? 0 : 1;
      const lift = half ? 0.95 : 1.15;   // (one half shows the pale side of the leaf, the other falls into shade)
      const o = ((Math.floor(k / COLS) * 2 + half) * CUT + y) * sw * 4 + ((k % COLS) * CUT + x) * 4;
      for (let c = 0; c < 3; c++) sheet[o + c] = Math.min(255, Math.round(data[i * 4 + c] * lift));
      sheet[o + 3] = Math.round(255 * round * woody);
    }
  });
  return sharp(sheet, { raw: { width: sw, height: rows * 2 * CUT, channels: 4 } }).webp({ quality: 88, alphaQuality: 80 }).toBuffer();
}

/** Never on a building: the walkers' own mask of where the buildings are (hide.png, 2 m a pixel, laid over the picture's bounds). */
async function offRoofs(dir, bounds, at) {
  const r = await fetch(`${PUB}${dir}/hide.png?t=${Date.now()}`); if (!r.ok) return at;
  const { data, info } = await sharp(Buffer.from(await r.arrayBuffer())).extractChannel(0).raw().toBuffer({ resolveWithObject: true });
  return at.filter(([la, lo]) => {
    const x = Math.floor(((lo - bounds.west) / (bounds.east - bounds.west)) * info.width), y = Math.floor(((bounds.north - la) / (bounds.north - bounds.south)) * info.height);
    return x < 0 || y < 0 || x >= info.width || y >= info.height || data[y * info.width + x] < 128;
  });
}

/** How green the leaves are: snow-laden or grey growth lifts out as shapeless lumps, so such a picture is left still. */
async function greenness(sheet) {
  const d = await sharp(sheet).ensureAlpha().raw().toBuffer(); let n = 0, sum = 0;
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 128) { n++; sum += d[i + 1] - d[i + 2]; }
  return n ? sum / n : 0;
}

export async function publishTrees(dir, look = false) {
  const pic = await picture(dir), { trees, leaf } = find(pic);
  fs.mkdirSync(OUT, { recursive: true });
  if (trees.length < 6) { console.log(dir, 'no trees to speak of'); return; }
  const bounds = (await (await fetch(`${PUB}${dir}/meta.json?t=${Date.now()}`)).json()).bounds, lat = bounds.south;
  const size = 256 * 2 ** pic.z;
  const ground = (p) => { const px = pic.x0 * 256 + p.x, py = pic.y0 * 256 + p.y; return [+((Math.atan(Math.sinh(Math.PI * (1 - (2 * py) / size))) * 180) / Math.PI).toFixed(6), +((px / size) * 360 - 180).toFixed(6), p]; };
  // (never on a building: a green roof does not rustle)
  const open = await offRoofs(dir, bounds, trees.map(ground));
  const chosen = choose(open.map((a) => a[2]));
  if (chosen.length < 6) { console.log(dir, 'no trees to speak of'); return; }
  const sheet = await leaves(pic, leaf, chosen), green = await greenness(sheet);
  if (green < 22) { console.log(dir, `left still: snowy or grey growth (${green.toFixed(0)})`); return; }
  // (how wide a cut-out is on the ground, in metres)
  const wide = +(CUT * (40075016.686 / size) * Math.cos((lat * Math.PI) / 180)).toFixed(2);
  const json = JSON.stringify({ wide, cut: CUT, cols: COLS, at: chosen.map((p) => ground(p).slice(0, 2)) });
  if (look) {
    fs.writeFileSync(path.join(OUT, dir + '-rustle.webp'), sheet);
    fs.writeFileSync(path.join(OUT, dir + '-rustle.json'), JSON.stringify({ wide, cut: CUT, cols: COLS, at: chosen.map((p) => [p.x, p.y]) }));
    fs.writeFileSync(path.join(OUT, dir + '-picture.png'), await sharp(pic.data, { raw: { width: pic.W, height: pic.H, channels: 4 } }).png().toBuffer());
    console.log(dir, 'green', green.toFixed(0), 'trees found', trees.length, 'stirring', chosen.length, 'picture', pic.W, 'x', pic.H); return;
  }
  await put(`${dir}/rustle.webp`, sheet, 'image/webp');
  await put(`${dir}/rustle.json`, json, 'application/json');
  console.log(dir, 'trees ready', chosen.length);
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.join(ROOT, '_tools', 'trees-publish.mjs')) {
  let dirs = process.argv.slice(2);
  const look = dirs[0] === '--look'; if (look) dirs = dirs.slice(1);
  if (dirs[0] === '--all') dirs = (await (await fetch(`${URL_}/storage/v1/object/list/gazetteer`, { method: 'POST', headers: { ...auth, 'Content-Type': 'application/json' }, body: JSON.stringify({ prefix: '', limit: 1000 }) })).json()).filter((x) => !x.id && !['hoods', 'status', 'borders'].includes(x.name) && !x.name.startsWith('example-')).map((x) => x.name);
  let failed = 0;
  for (const dir of dirs) { try { await publishTrees(dir, look); } catch (e) { failed++; console.log(dir, 'FAILED', String(e.message ?? e).slice(0, 120)); } }
  process.exitCode = failed ? 1 : 0;
}
