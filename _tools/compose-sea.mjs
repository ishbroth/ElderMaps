// A square that is nearly all water, put together in layers so the painter never decides where anything is: each piece of land painted close up (kept only where it follows the map), every
// pier and sliver painted, the real bridges painted on their true lines. The sea is left see-through (it is painted by ocean.mjs). Nothing of the plain map drawing may remain in the result. The piers are painted together on one sheet, good pieces are kept between tries, and a square never costs more than LIMIT paintings.
//   node _tools/compose-sea.mjs <guide-shore.png> <out.png> <south> <west> <north> <east> <style>     also writes <out>-preview.jpg      (exit 75: painting service busy)
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import sharp from 'sharp';
import { seaUnder, worldOf } from './ocean.mjs';
import { bridgeLayer } from './bridge.mjs';
const ROOT = path.resolve(import.meta.dirname, '..');
const [shore, out, S, W_, N, E, style] = process.argv.slice(2);
const south = Number(S), west = Number(W_), north = Number(N), east = Number(E);
const stem = out.replace(/\.png$/, '');
const env = fs.existsSync(path.join(ROOT, '.env.local')) ? Object.fromEntries(fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').split(/\r?\n/).filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()])) : {};
const KEY = process.env.GEMINI_API_KEY || env.GEMINI_API_KEY;
const { width: W, height: H } = await sharp(shore).metadata();
const [x0, y0] = worldOf(north, west), M = (worldOf(north, east)[0] - x0) / ((east - west) * 111320 * Math.cos((north * Math.PI) / 180));
const flat = await sharp(shore).ensureAlpha().raw().toBuffer();
const alpha = Buffer.alloc(W * H); for (let i = 0; i < W * H; i++) alpha[i] = flat[i * 4 + 3];
const mask1 = (buf) => sharp(buf, { raw: { width: W, height: H, channels: 1 } });
const sea = await seaUnder({ W, H, x0: Math.floor(x0), y0: Math.floor(y0), M, land: alpha });
const seaPng = await sharp(sea, { raw: { width: W, height: H, channels: 4 } }).png().toBuffer();
const withSea = await sharp({ create: { width: W, height: H, channels: 3, background: '#3a6a7a' } }).composite([{ input: seaPng }, { input: shore }]).png().toBuffer();
const art = Buffer.alloc(W * H * 4);   // the painted land and bridges, see-through everywhere else
const done = new Uint8Array(W * H);
const put = (px, left, top, w, h, keep) => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (top + y) * W + left + x, a = keep(i, x, y); if (a > 0 && !done[i]) { for (let c = 0; c < 3; c++) art[i * 4 + c] = px[(y * w + x) * 4 + c]; art[i * 4 + 3] = a; done[i] = 1; } } };

// the most paintings one square may ever cost (the count is kept beside the pieces, over all the job's tries; a busy service is not counted)
const LIMIT = 8, tally = `${stem}-spent.txt`, spent = () => (fs.existsSync(tally) ? Number(fs.readFileSync(tally, 'utf8')) : 0);
const mayPaint = () => { if (spent() >= LIMIT) { console.log('FAILED: the limit of paintings for this square is reached'); process.exit(1); } };
const paid = () => fs.writeFileSync(tally, String(spent() + 1));

/** Connected pieces of a mask (at 1/20 size), biggest first, with their boxes. */
async function pieces(mask, min) {
  const G = 200, small = await mask1(mask).resize(G, G, { fit: 'fill' }).extractChannel(0).raw().toBuffer(), seen = new Uint8Array(G * G), found = [];
  for (let s = 0; s < G * G; s++) {
    if (seen[s] || small[s] < 12) continue;
    const q = [s]; seen[s] = 1; let a = G, b = 0, c = G, d = 0;
    for (let h = 0; h < q.length; h++) { const x = q[h] % G, y = (q[h] - x) / G; a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, y); d = Math.max(d, y);
      for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const X = x + dx, Y = y + dy, j = Y * G + X; if (X >= 0 && Y >= 0 && X < G && Y < G && !seen[j] && small[j] >= 12) { seen[j] = 1; q.push(j); } } }
    if (q.length >= min) found.push({ n: q.length, x0: a, x1: b, y0: c, y1: d });
  }
  return found.sort((a, b) => b.n - a.n).map((p) => {
    const side = Math.min(W, H, Math.max(Math.round(260 * M), Math.round((Math.max(p.x1 - p.x0, p.y1 - p.y0) + 3) * (W / G))));
    return { side, n: p.n, left: Math.max(0, Math.min(W - side, Math.round(((p.x0 + p.x1 + 1) / 2) * (W / G) - side / 2))), top: Math.max(0, Math.min(H - side, Math.round(((p.y0 + p.y1 + 1) / 2) * (H / G) - side / 2))) };
  });
}

// A PATCH OF LAND IN OPEN WATER IS PART OF THE NEIGHBOURHOOD BESIDE IT: each piece is built in the style of the nearest other square (NEARBY: that city's squares around this one, as JSON), else in this square's own
const NEARBY = JSON.parse(process.env.NEARBY || '[]').filter((h) => !(Math.abs(h.south - south) < 1e-4 && Math.abs(h.west - west) < 1e-4));
const styleOf = (p) => {
  const lat = north - ((p.top + p.side / 2) / H) * (north - south), lng = west + ((p.left + p.side / 2) / W) * (east - west), k = Math.cos((lat * Math.PI) / 180);
  const gap = (h) => Math.hypot(Math.max(h.south - lat, 0, lat - h.north), Math.max(h.west - lng, 0, lng - h.east) * k);
  return NEARBY.map((h) => [gap(h), h]).sort((a, b) => a[0] - b[0])[0]?.[1].style ?? style;
};

// 1. THE TOWN, each big piece of land close up
const big = (await pieces(alpha, 150)).slice(0, 4);
for (const [n, p] of big.entries()) {
  let ok = false;
  for (let t = 0; t < 3 && !ok; t++) {
    const guide = `${stem}-piece${n}-guide.png`, painted = `${stem}-piece${n}.png`;
    if (t) fs.rmSync(painted, { force: true });
    if (!fs.existsSync(painted)) {
      mayPaint();
      await sharp(withSea).extract({ left: p.left, top: p.top, width: p.side, height: p.side }).resize(2048, 2048).png().toFile(guide);
      const note = 'This is a close view of a waterfront. The sea in the guide stays open sea, exactly where it is drawn: build nothing on it. Paint the land, its streets, buildings, trees and piers exactly where and as large as the guide draws them.';
      const its = styleOf(p); console.log('town piece', n, 'is built', its);
      const r = spawnSync(process.execPath, ['_tools/atlas-ai-whole.mjs', guide, painted, its, '2K'], { cwd: ROOT, env: { ...process.env, BG: '#3a6a7a', NOTE: note, NOHULLS: '1', NEIGHBOURS: '', EXTRA_REF: '', EXTRA_OTHER: '', CREEP: '', ...(its === style ? {} : { EXAMPLE: '' }) }, encoding: 'utf8', timeout: 8 * 60000 });
      if (r.status === 75) process.exit(75);
      if (r.status !== 0) continue;
      paid();
    }
    const px = await sharp(painted).resize(p.side, p.side).ensureAlpha().raw().toBuffer();
    const cut = Buffer.from(px); for (let y = 0; y < p.side; y++) for (let x = 0; x < p.side; x++) cut[(y * p.side + x) * 4 + 3] = alpha[(p.top + y) * W + p.left + x];
    const lg = `${stem}-piece${n}-land-guide.png`, la = `${stem}-piece${n}-land.png`;
    await sharp(shore).extract({ left: p.left, top: p.top, width: p.side, height: p.side }).png().toFile(lg);
    await sharp(cut, { raw: { width: p.side, height: p.side, channels: 4 } }).png().toFile(la);
    const lay = spawnSync(process.execPath, ['_tools/layout-check.mjs', lg, la], { cwd: ROOT, encoding: 'utf8', timeout: 5 * 60000 });
    console.log('town piece', n, String(lay.stdout).trim().split('\n').pop());
    if (lay.status !== 0) { fs.rmSync(painted, { force: true }); continue; }
    put(px, p.left, p.top, p.side, p.side, (i) => alpha[i]); ok = true;
  }
  if (!ok) { console.log('FAILED: a piece of land would not paint'); process.exit(1); }
}

// (painting things alone, on a flat magenta sheet: only the things are taken, so their places and shapes stay the map's)
async function alone(sheet, size, prompt, keep) {
  const ref = fs.existsSync(`${stem}-piece0.png`) ? (await sharp(`${stem}-piece0.png`).resize(1024).png().toBuffer()).toString('base64') : null;
  let r, b64 = null;
  if (fs.existsSync(keep)) b64 = fs.readFileSync(keep).toString('base64');
  else {
    mayPaint();
    fs.writeFileSync(keep.replace(/\.png$/, '-sheet.png'), sheet);
    try { r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3-pro-image:generateContent', { method: 'POST', headers: { 'x-goog-api-key': KEY, 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(300000), body: JSON.stringify({ contents: [{ parts: [{ inlineData: { mimeType: 'image/png', data: sheet.toString('base64') } }, ...(ref ? [{ inlineData: { mimeType: 'image/png', data: ref } }] : []), { text: prompt + (ref ? ' The SECOND picture is only the style to match: its level of detail, linework, light and materials. Copy nothing of its layout.' : '') }] }], generationConfig: { responseModalities: ['IMAGE'], imageConfig: { aspectRatio: '1:1', imageSize: size > 2048 ? '4K' : '2K' } } }) }); } catch { process.exit(75); }
    if (r.status === 429 || r.status >= 500) process.exit(75);
    const part = (await r.json()).candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
    if (!part) return null;
    paid(); b64 = part.inlineData.data; fs.writeFileSync(keep, Buffer.from(b64, 'base64'));
  }
  const px = await sharp(Buffer.from(b64, 'base64')).resize(size, size, { fit: 'fill' }).ensureAlpha().raw().toBuffer();
  for (let i = 0; i < size * size; i++) { const o = i * 4, m = Math.min(px[o], px[o + 2]) - px[o + 1]; if (m > 40) { px[o + 3] = Math.round(255 * Math.max(0, 1 - (m - 40) / 100)); px[o] = Math.max(0, px[o] - m * 0.9); px[o + 2] = Math.max(0, px[o + 2] - m * 0.9); } }
  return px;
}

// 2. EVERY PIER AND SLIVER the town pieces did not cover
const rest = Buffer.alloc(W * H); let left_ = 0; for (let i = 0; i < W * H; i++) if (alpha[i] > 100 && !done[i]) { rest[i] = 255; left_++; }
if (left_) {
  const only = Buffer.from(flat); for (let i = 0; i < W * H; i++) only[i * 4 + 3] = rest[i];
  const onlyPng = await sharp(only, { raw: { width: W, height: H, channels: 4 } }).png().toBuffer();
  const stamp = (p) => {
    const todo = [];
    for (let y = p.top; y < p.top + p.side; y++) for (let x = p.left; x < p.left + p.side; x++) if (rest[y * W + x] && !done[y * W + x]) todo.push([x, y]);
    if (!todo.length) return true;
    if (todo.length > 600 * M * M) return false;   // (over about 600 square metres: painted properly)
    const step = Math.max(8, Math.round(6 * M));
    for (let r = step; r < W; r += step) for (let k = 0, n = Math.ceil((2 * Math.PI * r) / step); k < n; k++) {
      const dx = Math.round(r * Math.cos((2 * Math.PI * k) / n)), dy = Math.round(r * Math.sin((2 * Math.PI * k) / n));
      if (!todo.every(([x, y]) => x + dx >= 0 && y + dy >= 0 && x + dx < W && y + dy < H && done[(y + dy) * W + x + dx] && art[((y + dy) * W + x + dx) * 4 + 3] > 200)) continue;
      for (const [x, y] of todo) { const i = y * W + x, j = (y + dy) * W + x + dx; for (let c = 0; c < 3; c++) art[i * 4 + c] = art[j * 4 + c]; art[i * 4 + 3] = alpha[i]; }
      for (const [x, y] of todo) done[y * W + x] = 1;
      console.log('sliver filled from the painting', todo.length, 'px');
      return true;
    }
    return false;
  };
  // all the groups of piers side by side on ONE sheet, one painting for the lot; only those it misses go on a further sheet
  const needOf = (p) => { let n = 0; for (let y = p.top; y < p.top + p.side; y++) for (let x = p.left; x < p.left + p.side; x++) if (rest[y * W + x] && !done[y * W + x]) n++; return n; };
  const flatSheet = await sharp({ create: { width: W, height: H, channels: 4, background: '#ff00ff' } }).composite([{ input: onlyPng }]).png().toBuffer();
  let groups = (await pieces(rest, 1)).filter((p) => needOf(p));
  for (let t = 0; t < 3 && groups.length; t++) {
    const cols = Math.ceil(Math.sqrt(groups.length)), cell = Math.max(...groups.map((p) => p.side)), full = cols * cell, size = full <= 2048 ? 2048 : 4096;
    const cells = await Promise.all(groups.map(async (p, n) => ({ input: await sharp(flatSheet).extract({ left: p.left, top: p.top, width: p.side, height: p.side }).png().toBuffer(), left: (n % cols) * cell, top: Math.floor(n / cols) * cell })));
    const joined = await sharp({ create: { width: full, height: full, channels: 4, background: '#ff00ff' } }).composite(cells).png().toBuffer();
    const keep = `${stem}-works-${t}.png`;
    const got = await alone(await sharp(joined).resize(size, size).png().toBuffer(), size, 'Repaint the plain shapes in the FIRST picture as richly detailed harbour works of a fantasy port, seen from above at a slight angle: stone quays with cut blocks, timber piers with planks, posts, bollards, ropes, barrels, crates and lanterns, a little greenery where a shape is wide. Each shape keeps EXACTLY its place, outline and size, filled to its edges; the shapes are separate close views laid on one sheet, so give every one of them the same full detail. The flat magenta background stays flat magenta everywhere else.', keep);
    if (!got) continue;
    const sheetPx = await sharp(got, { raw: { width: size, height: size, channels: 4 } }).resize(full, full).raw().toBuffer();
    const missed = [];
    for (const [n, p] of groups.entries()) {
      const need = needOf(p); if (!need) continue;
      const px = await sharp(sheetPx, { raw: { width: full, height: full, channels: 4 } }).extract({ left: (n % cols) * cell, top: Math.floor(n / cols) * cell, width: p.side, height: p.side }).raw().toBuffer();
      let have = 0; for (let y = 0; y < p.side; y++) for (let x = 0; x < p.side; x++) { const i = (p.top + y) * W + p.left + x; if (rest[i] && !done[i] && px[(y * p.side + x) * 4 + 3] > 128) have++; }
      console.log('harbour works', n, 'covered', Math.round((have / need) * 100) + '%');
      if (have / need < 0.7) { missed.push(p); continue; }
      // (the few pixels of a shape the painting missed take the colour of the painting round them)
      const pre = Buffer.from(px); for (let i = 0; i < p.side * p.side; i++) if (pre[i * 4 + 3] < 128) pre[i * 4] = pre[i * 4 + 1] = pre[i * 4 + 2] = pre[i * 4 + 3] = 0; else pre[i * 4 + 3] = 255;
      const soft = await sharp(pre, { raw: { width: p.side, height: p.side, channels: 4 } }).blur(6).raw().toBuffer();
      for (let i = 0; i < p.side * p.side; i++) if (pre[i * 4 + 3] === 0) { const a = soft[i * 4 + 3]; for (let c = 0; c < 3; c++) px[i * 4 + c] = a > 4 ? Math.min(255, (soft[i * 4 + c] * 255) / a) : [122, 108, 90][c]; }
      put(px, p.left, p.top, p.side, p.side, (i) => (rest[i] ? alpha[i] : 0));
    }
    // (a tiny sliver is not worth a painting of its own: it takes its texture from the nearest painted ground of the same shape)
    groups = missed.filter((p) => !stamp(p));
    if (groups.length && t === 2) fs.rmSync(keep, { force: true });   // (a later try of the job paints the stragglers afresh)
  }
  if (groups.length) { console.log('FAILED: a pier would not paint'); process.exit(1); }
}
for (let i = 0; i < W * H; i++) if (alpha[i] > 100 && !done[i]) { console.log('FAILED: flat drawing would remain'); process.exit(1); }
// (the soft edge of the shore, where the map's outline is only partly land)
for (let i = 0; i < W * H; i++) if (!done[i] && alpha[i]) for (let j of [i - 1, i + 1, i - W, i + W, i - 2, i + 2, i - 2 * W, i + 2 * W]) if (done[j]) { for (let c = 0; c < 3; c++) art[i * 4 + c] = art[j * 4 + c]; art[i * 4 + 3] = alpha[i]; break; }

// 3. THE REAL BRIDGES, on their true lines and at their true width, painted in full detail
const bb = `${south - 0.003},${west - 0.003},${north + 0.003},${east + 0.003}`;
let ways = null;
for (let t = 0; t < 6 && !ways; t++) {
  const url = ['https://maps.mail.ru/osm/tools/overpass/api/interpreter', 'https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'][t % 3];
  try { const r = await fetch(url, { method: 'POST', body: 'data=' + encodeURIComponent(`[out:json][timeout:60];(way["bridge"]["bridge"!="no"]["highway"](${bb}););out geom;`), headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'atlas-sea/1.0' }, signal: AbortSignal.timeout(90000) }); const j = r.ok ? await r.json() : null; if (j && !j.remark) ways = j.elements.filter((e) => e.geometry); } catch { /* the next mirror */ }
}
if (!ways) process.exit(75);
const at = (p) => { const [x, y] = worldOf(p.lat, p.lon); return [x - x0, y - y0]; };
const over = ways.map((w) => w.geometry.map(at)).filter((p) => p.some(([x, y]) => x >= 0 && y >= 0 && x < W && y < H && alpha[Math.floor(y) * W + Math.floor(x)] < 100));
if (over.length) {
  const br = await bridgeLayer(over, W, H, M);
  for (let i = 0; i < W * H; i++) { const a = br[i * 4 + 3] / 255; if (!a) continue; for (let c = 0; c < 3; c++) art[i * 4 + c] = art[i * 4 + 3] ? art[i * 4 + c] * (1 - a) + br[i * 4 + c] * a : br[i * 4 + c]; art[i * 4 + 3] = Math.max(art[i * 4 + 3], br[i * 4 + 3]); }
}
await sharp(art, { raw: { width: W, height: H, channels: 4 } }).png().toFile(out);
// the preview: the sea, the bridge's shadow on it, and the painting
const artPng = await sharp(out).toBuffer();
const shadowA = await sharp(out).extractChannel(3).blur(3 * M).raw().toBuffer();
const shadow = Buffer.alloc(W * H * 4);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const fx = x - Math.round(10 * M), fy = y - Math.round(18 * M), i = (y * W + x) * 4; shadow[i] = 6; shadow[i + 1] = 24; shadow[i + 2] = 32; if (fx >= 0 && fy >= 0 && alpha[y * W + x] < 100) shadow[i + 3] = shadowA[fy * W + fx] * 0.4; }
const whole = await sharp({ create: { width: W, height: H, channels: 3, background: '#3a6a7a' } }).composite([{ input: seaPng }, { input: shadow, raw: { width: W, height: H, channels: 4 } }, { input: artPng }]).png().toBuffer();
await sharp(whole).resize(1600).jpeg({ quality: 90 }).toFile(`${stem}-preview.jpg`);
console.log('OK wrote', out, 'bridge ways', over.length);
