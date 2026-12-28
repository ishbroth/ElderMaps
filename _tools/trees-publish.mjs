// The swaying trees of a drawn neighbourhood: finds the trees painted in its picture (by their colour and leafiness, no AI and no cost), cuts a few of their own crowns out as small
// cut-outs, and puts beside the picture in the bucket: trees.json (where the living ones stand: beside painted ones) and trees.webp (the cut-outs, in the picture's own style).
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
/** Side of one cut-out, in picture pixels, and how many are cut from each picture. */
const CUT = 32, KINDS = 6, MOST = 700;

const merc = (lat) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));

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

/** A few of the picture's own crowns, each cut out round and soft, side by side. */
async function cutouts({ data, W }, leaf, trees) {
  const best = [...trees].sort((a, b) => b.alone - a.alone);
  const picks = []; for (const p of best) { if (!picks.some((q) => (q.x - p.x) ** 2 + (q.y - p.y) ** 2 < 300 ** 2)) picks.push(p); if (picks.length === KINDS) break; }
  for (let i = 0; picks.length < KINDS; i++) picks.push(best[i % best.length]);
  const sheet = Buffer.alloc(CUT * KINDS * CUT * 4);
  picks.forEach((p, k) => {
    for (let y = 0; y < CUT; y++) for (let x = 0; x < CUT; x++) {
      const sx = p.x - CUT / 2 + x, sy = p.y - CUT / 2 + y, i = sy * W + sx;
      // leaf, or the shade between leaves (leaf on most sides of it)
      let near = 0; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) near += leaf[i + dy * W + dx];
      const round = Math.max(0, Math.min(1, (CUT / 2 - 3 - Math.hypot(x + 0.5 - CUT / 2, y + 0.5 - CUT / 2)) / 3));
      const a = (leaf[i] ? 1 : Math.max(0, (near - 9) / 10)) * round, o = (y * CUT * KINDS + k * CUT + x) * 4;
      sheet[o] = data[i * 4]; sheet[o + 1] = data[i * 4 + 1]; sheet[o + 2] = data[i * 4 + 2]; sheet[o + 3] = Math.round(255 * Math.min(1, a));
    }
  });
  return sharp(sheet, { raw: { width: CUT * KINDS, height: CUT, channels: 4 } }).webp({ quality: 90, alphaQuality: 90 }).toBuffer();
}

/** The living trees: each stands just beside a painted one, on the side that has the most open green or ground. */
function stand({ data, W, z, x0, y0 }, leaf, trees) {
  // an even scatter over the picture, the same every time
  const hash = (p) => Math.abs(Math.sin(p.x * 12.9898 + p.y * 78.233) * 43758.5453) % 1;
  const chosen = [...trees].sort((a, b) => hash(a) - hash(b)).slice(0, Math.min(MOST, Math.ceil(trees.length / 2)));
  const size = 256 * 2 ** z;
  return chosen.flatMap((p) => {
    const h = hash(p), side = [[13, 3], [-13, 3], [6, 12], [-6, 12]].map(([dx, dy]) => { let n = 0; for (let j = -6; j <= 6; j += 3) for (let i = -6; i <= 6; i += 3) { const q = (p.y + dy + j) * W + p.x + dx + i; n += leaf[q] - (data[q * 4] > 188 && data[q * 4 + 1] > 170 ? 2 : 0); } return { dx, dy, n: n + h * 3 }; }).sort((a, b) => b.n - a.n)[0];
    const px = x0 * 256 + p.x + side.dx, py = y0 * 256 + p.y + side.dy + CUT / 2 - 4;   // (the foot of the tree)
    const lng = (px / size) * 360 - 180, lat = (Math.atan(Math.sinh(Math.PI * (1 - (2 * py) / size))) * 180) / Math.PI;
    return side.n < 4 ? [] : [[+lat.toFixed(6), +lng.toFixed(6), Math.floor(h * KINDS)]];   // (only where there is green or open ground to stand on: never on a roof)
  });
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

/** How green the cut-outs are: snow-laden or grey growth cuts out as shapeless lumps, so such a picture keeps its trees still. */
async function greenness(sheet) {
  const d = await sharp(sheet).ensureAlpha().raw().toBuffer(); let n = 0, sum = 0;
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 128) { n++; sum += d[i + 1] - d[i + 2]; }
  return n ? sum / n : 0;
}

export async function publishTrees(dir, look = false) {
  const pic = await picture(dir), { trees, leaf } = find(pic);
  fs.mkdirSync(OUT, { recursive: true });
  if (trees.length < 6) { console.log(dir, 'no trees to speak of'); return; }
  const sheet = await cutouts(pic, leaf, trees), green = await greenness(sheet);
  if (green < 22) { console.log(dir, `left still: snowy or grey growth (${green.toFixed(0)})`); return; }
  const bounds = (await (await fetch(`${PUB}${dir}/meta.json?t=${Date.now()}`)).json()).bounds, lat = bounds.south;
  const at = await offRoofs(dir, bounds, stand(pic, leaf, trees));
  // (how wide a cut-out is on the ground, in metres)
  const wide = +(CUT * (40075016.686 / (256 * 2 ** pic.z)) * Math.cos((lat * Math.PI) / 180)).toFixed(1);
  const json = JSON.stringify({ wide, kinds: KINDS, at });
  if (look) {
    const size = 256 * 2 ** pic.z, marks = at.map(([la, lo]) => { const x = ((lo + 180) / 360) * size - pic.x0 * 256, y = (0.5 - merc(la) / (2 * Math.PI)) * size - pic.y0 * 256; return `<circle cx="${x.toFixed(0)}" cy="${(y - 12).toFixed(0)}" r="12" fill="none" stroke="red" stroke-width="2"/>`; }).join('');
    const over = await sharp(pic.data, { raw: { width: pic.W, height: pic.H, channels: 4 } }).composite([{ input: Buffer.from(`<svg width="${pic.W}" height="${pic.H}" xmlns="http://www.w3.org/2000/svg">${marks}</svg>`), left: 0, top: 0 }]).png().toBuffer();
    fs.writeFileSync(path.join(OUT, dir + '-look.png'), over); fs.writeFileSync(path.join(OUT, dir + '-cuts.png'), await sharp(sheet).resize(CUT * KINDS * 6, CUT * 6, { kernel: 'nearest' }).flatten({ background: '#c060c0' }).png().toBuffer());
    console.log(dir, 'green', green.toFixed(0), 'trees found', trees.length, 'living', at.length, 'picture', pic.W, 'x', pic.H); return;
  }
  await put(`${dir}/trees.webp`, sheet, 'image/webp');
  await put(`${dir}/trees.json`, json, 'application/json');
  console.log(dir, 'trees ready', at.length);
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.join(ROOT, '_tools', 'trees-publish.mjs')) {
  let dirs = process.argv.slice(2);
  const look = dirs[0] === '--look'; if (look) dirs = dirs.slice(1);
  if (dirs[0] === '--all') dirs = (await (await fetch(`${URL_}/storage/v1/object/list/gazetteer`, { method: 'POST', headers: { ...auth, 'Content-Type': 'application/json' }, body: JSON.stringify({ prefix: '', limit: 1000 }) })).json()).filter((x) => !x.id && !['hoods', 'status', 'borders'].includes(x.name) && !x.name.startsWith('example-')).map((x) => x.name);
  let failed = 0;
  for (const dir of dirs) { try { await publishTrees(dir, look); } catch (e) { failed++; console.log(dir, 'FAILED', String(e.message ?? e).slice(0, 120)); } }
  process.exitCode = failed ? 1 : 0;
}
