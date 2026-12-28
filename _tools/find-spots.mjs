// Picks out the places a finished Viviograph painting gives the little folk to go to: stalls, carts, fountains, wells, washing places, benches.
//   node _tools/find-spots.mjs <dir> [dir ...]     ->  _data/spots/<dir>.json  and  <dir>-marked.png (the painting with what was found ringed, to judge by eye)
// The painting is put together from its tiles in the bucket, cut into overlapping pieces, and each piece shown to a small vision model.
// Each find is looked at a second time close up (houses thrown out, a couple left), and kept only if it can be reached from a street without crossing a building or water (by the map's shapes).
// Where little is left, park and square edges along the streets are added.
// File: { v: 1, spots: [[lat, lng, kind], ...] }   kind: index into KINDS, or -1 for a square
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const ROOT = path.resolve(import.meta.dirname, '..'), OUT = path.join(ROOT, '_data', 'spots');
const env = fs.existsSync(path.join(ROOT, '.env.local')) ? Object.fromEntries(fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').split('\n').filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim().replace(/"/g, '')])) : {};
const KEY = process.env.GEMINI_API_KEY || env.GEMINI_API_KEY, MODEL = process.env.SPOT_MODEL || 'gemini-3-flash-preview';
const BUCKET = `${(process.env.SUPABASE_URL || env.VITE_SUPABASE_URL || 'https://spzkqfjdbzdbjemolhlx.supabase.co').replace(/\/$/, '')}/storage/v1/object/public/gazetteer/`;
export const KINDS = ['stall', 'cart', 'fountain', 'well', 'washing', 'bench', 'door'];   // (door: a house or shop people call at; -1 in the file: an open square or park edge)
const PIECE = 1536, LAP = 128;
const PROMPT = `This is part of a painted bird's-eye map of a fantasy city. Find every piece of small street life standing on open ground:
- "stall": a market stall, booth, kiosk or parasol table selling goods (small awnings or canopies on the ground, far smaller than a house)
- "cart": a handcart or wagon
- "fountain": a fountain basin
- "well": a well
- "washing": a wash tub, wash basin or laundry line
- "bench": a bench people could sit on
Do NOT mark buildings, roofs, towers, trees, bushes, flower beds, statues, boats or anything on water. An awning fixed to a building is not a stall. A small structure with a tiled or slate roof is a building (a shed or an annex), never a stall: a stall has a cloth or plank canopy, or open goods. If there is none, return an empty list.
Return JSON only: [{"kind": "...", "box_2d": [ymin, xmin, ymax, xmax]}] with coordinates scaled 0 to 1000.`;

let tokensIn = 0, tokensOut = 0;
async function ask(png, prompt = PROMPT, limit = 25) {
  for (let t = 0; t < 3; t++) {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, { method: 'POST', signal: AbortSignal.timeout(90000), headers: { 'Content-Type': 'application/json', 'x-goog-api-key': KEY },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }, { inlineData: { mimeType: 'image/png', data: png.toString('base64') } }] }], generationConfig: { responseMimeType: 'application/json', temperature: 0, maxOutputTokens: 3000, mediaResolution: 'MEDIA_RESOLUTION_HIGH', thinkingConfig: { thinkingLevel: 'low' } } }) });
    const j = await r.json();
    if (!r.ok) { if (t === 2) throw new Error(`${r.status} ${j.error?.message}`); await new Promise((res) => setTimeout(res, 3000 * (t + 1))); continue; }
    tokensIn += j.usageMetadata?.promptTokenCount ?? 0; tokensOut += (j.usageMetadata?.candidatesTokenCount ?? 0) + (j.usageMetadata?.thoughtsTokenCount ?? 0);
    try { const list = JSON.parse(j.candidates[0].content.parts.map((p) => p.text ?? '').join('')); if (list.length <= limit) return list; } catch { /* a runaway or cut-off answer */ }
    if (t >= 1) return [];   // (a piece that twice answers with nonsense is left out)
  }
  return [];
}

const CHECK = `This sheet shows numbered close-ups cut from a painted bird's-eye map of a fantasy city. Each was thought to be street furniture, but many are really small houses or other things. For EVERY number, say what is at the middle of its close-up:
"stall" (market stall, booth or parasol selling goods: cloth or plank canopy, goods on show), "cart", "fountain", "well", "washing", "bench", "house" (any building, shed or annex, however small: it has walls and a solid roof of tile, slate, thatch or planks) or "other" (tree, bush, rock, statue, shadow, pavement, anything else). When in doubt between a stall and a house, say "house".
Return JSON only: [{"n": 1, "is": "..."}]`;
/** A second, closer look at what was found, twenty at a time: what is it really? */
async function verify(whole, found, W, H) {
  const CELL = 256, COLS = 5, what = new Array(found.length).fill(null);
  for (let from = 0; from < found.length; from += 20) {
    const group = found.slice(from, from + 20), parts = [];
    for (const [i, q] of group.entries()) {
      const side = Math.round(Math.min(Math.max(150, Math.max(q.w, q.h) * 2.2), W, H)), left = Math.round(Math.max(0, Math.min(W - side, q.x - side / 2))), top = Math.round(Math.max(0, Math.min(H - side, q.y - side / 2)));
      const pic = await sharp(whole).extract({ left, top, width: side, height: side }).resize(CELL, CELL).png().toBuffer();
      const x = (i % COLS) * (CELL + 8), y = Math.floor(i / COLS) * (CELL + 34);
      parts.push({ input: pic, left: x, top: y + 30 }, { input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${CELL}" height="30"><text x="6" y="23" font-size="24" font-family="sans-serif" fill="#fff">${i + 1}</text></svg>`), left: x, top: y });
    }
    const sheet = await sharp({ create: { width: COLS * (CELL + 8), height: Math.ceil(group.length / COLS) * (CELL + 34), channels: 4, background: '#222' } }).composite(parts).png().toBuffer();
    for (const a of await ask(sheet, CHECK, 40)) { const i = Number(a?.n) - 1; if (i >= 0 && i < group.length) what[from + i] = String(a.is); }
  }
  return what;
}
const inside = (x, y, p) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > y !== p[j][1] > y && x < ((p[j][0] - p[i][0]) * (y - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
const shape = (row, skip) => { const out = []; let x = 0, y = 0; for (let i = skip; i + 1 < row.length; i += 2) { x += row[i]; y += row[i + 1]; out.push([x, y]); } const xs = out.map((q) => q[0]), ys = out.map((q) => q[1]); return { p: out, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }; };
const inAny = (list, x, y) => list.some((b) => x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1 && inside(x, y, b.p));

fs.mkdirSync(OUT, { recursive: true });
for (const dir of process.argv.slice(2)) {
  const mr = await fetch(`${BUCKET}${dir}/meta.json`); if (!mr.ok) { console.log(dir, 'no picture'); continue; }
  const meta = await mr.json(), z = meta.zoom, [x0, y0, x1, y1] = meta.tiles[z], W = (x1 - x0 + 1) * 256, H = (y1 - y0 + 1) * 256, tiles = [];
  const all = []; for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) all.push([x, y]);
  for (let i = 0; i < all.length; i += 24) await Promise.all(all.slice(i, i + 24).map(async ([x, y]) => { const r = await fetch(`${BUCKET}${dir}/${z}/${x}/${y}.webp`); if (r.ok) tiles.push({ input: Buffer.from(await r.arrayBuffer()), left: (x - x0) * 256, top: (y - y0) * 256 }); }));
  const whole = await sharp({ create: { width: W, height: H, channels: 4, background: '#000' } }).composite(tiles).png().toBuffer();
  const pieces = [];
  for (let top = 0; top < H - LAP; top += PIECE - LAP) for (let left = 0; left < W - LAP; left += PIECE - LAP) pieces.push({ left, top, width: Math.min(PIECE, W - left), height: Math.min(PIECE, H - top) });
  const found = [];
  for (let i = 0; i < pieces.length; i += 4) await Promise.all(pieces.slice(i, i + 4).map(async (p) => {
    const cut = await sharp(whole).extract(p).png().toBuffer(), seen = await sharp(cut).removeAlpha().resize(64, 64, { fit: 'fill' }).greyscale().raw().toBuffer();
    if (seen.filter((g) => g > 12).length < seen.length * 0.15) return;   // (nothing but open sea or off the picture: not asked)
    const list = await ask(cut);
    for (const s of Array.isArray(list) ? list : []) {
      const k = KINDS.indexOf(s.kind), b = s.box_2d; if (k < 0 || !Array.isArray(b) || b.length !== 4) continue;
      const bw = ((b[3] - b[1]) / 1000) * p.width, bh = ((b[2] - b[0]) / 1000) * p.height; if (bw > Math.max(260, W * 0.09) || bh > Math.max(260, W * 0.09)) continue;   // (too big to be street furniture: a building)
      const cx = p.left + ((b[1] + b[3]) / 2000) * p.width, cy = p.top + ((b[0] + b[2]) / 2000) * p.height;
      if (!found.some((f) => Math.hypot(f.x - cx, f.y - cy) < 45)) found.push({ x: cx, y: cy, w: bw, h: bh, k });
    }
  }));
  const what = await verify(whole, found, W, H), houses = [], sure = [];
  found.forEach((q, i) => { const k = KINDS.indexOf(what[i] ?? KINDS[q.k]); if (k >= 0) sure.push({ ...q, k }); else if (what[i] === 'house') houses.push(q); });
  const notReal = found.length - sure.length;
  for (let i = 0; i < 2 && houses.length; i++) sure.push({ ...houses.splice(Math.floor(houses.length / 2), 1)[0], k: KINDS.indexOf('door') });
  const n = 256 * 2 ** z, place = (f) => [(Math.atan(Math.sinh(Math.PI * (1 - (2 * (y0 * 256 + f.y)) / n))) * 180) / Math.PI, ((x0 * 256 + f.x) / n) * 360 - 180];
  const fr = await fetch(`${BUCKET}${dir}/folk.json?t=${Date.now()}`);
  const packFile = path.join(ROOT, '_data', 'world-packs', dir + '.json'), pack = !process.env.SPOT_NOSHAPES && fs.existsSync(packFile) ? JSON.parse(fs.readFileSync(packFile, 'utf8')) : null;
  const houseShapes = pack ? pack.bldg.map((r) => shape(r, 2)) : [], water = pack ? pack.areas.filter((r) => r[0] === 5).map((r) => shape(r, 1)) : [], parks = pack ? pack.areas.filter((r) => r[0] === 1).map((r) => shape(r, 1)) : [];
  let keep = sure;
  const squares = [];
  if (fr.ok) {
    const folk = await fr.json(), pts = [];
    for (const road of folk.roads) { let x = road[0], y = road[1]; pts.push([x, y]); for (let k = 2; k + 1 < road.length; k += 2) { const steps = Math.ceil(Math.hypot(road[k], road[k + 1]) / 8) || 1; for (let s = 1; s <= steps; s++) pts.push([x + (road[k] * s) / steps, y + (road[k + 1] * s) / steps]); x += road[k]; y += road[k + 1]; } }
    const cs = Math.cos(((folk.o[0] / 1e5) * Math.PI) / 180), metres = (p, x, y) => Math.hypot((p[0] - x) * cs, p[1] - y) * 1.1132;
    const nearest = (x, y) => { let best = null, d = 1e9; for (const p of pts) { if (Math.abs(p[1] - y) > 60 || Math.abs(p[0] - x) > 90) continue; const m = metres(p, x, y); if (m < d) { d = m; best = p; } } return { p: best, d }; };
    // one can get to it from the street: within 45 m, and the straight way there crosses no building and no water
    keep = keep.filter((q) => {
      const [lat, lng] = place(q), x = lng * 1e5 - folk.o[1], y = lat * 1e5 - folk.o[0], at = nearest(x, y);
      if (!at.p || at.d >= 45) return false;
      if (!pack || q.k === KINDS.indexOf('door')) return true;
      const px = x + folk.o[1] - pack.o[1], py = y + folk.o[0] - pack.o[0], sx = at.p[0] + folk.o[1] - pack.o[1], sy = at.p[1] + folk.o[0] - pack.o[0];
      for (let k = 1; k <= 8; k++) { const t = (k / 8) * 0.85, mx = sx + (px - sx) * t, my = sy + (py - sy) * t; if (inAny(houseShapes, mx, my) || inAny(water, mx, my)) return false; }
      return true;
    });
    // open squares and park edges where streets pass them, when there is little else to walk to
    const want = Math.max(0, 25 - keep.length);
    if (want && pack) {
      // (the sea is see-through in the painting: a street point with clear picture, or mapped water, a few paces off is a quayside or a dock's landward end)
      const solid = await sharp({ create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite(tiles).extractChannel('alpha').raw().toBuffer();
      const [north, west] = place({ x: 0, y: 0 }), [south, east] = place({ x: W, y: H });
      const seaAt = (lat, lng) => { const x = Math.floor(((lng - west) / (east - west)) * W), y = Math.floor(((north - lat) / (north - south)) * H); return x >= 0 && y >= 0 && x < W && y < H && solid[y * W + x] < 30; };
      let quays = 0;
      const have = keep.map((q) => { const [lat, lng] = place(q); return [lng * 1e5 - folk.o[1], lat * 1e5 - folk.o[0]]; });
      const b = meta.bounds, seen = (lat, lng) => (b ? lat > b.south && lat < b.north && lng > b.west && lng < b.east : !seaAt(lat, lng));
      for (const p of pts.map((p) => ({ p, k: Math.random() })).sort((u, v) => u.k - v.k).map((e) => e.p)) {
        if (squares.length >= want) break;
        const px = p[0] + folk.o[1] - pack.o[1], py = p[1] + folk.o[0] - pack.o[0], lat = (p[1] + folk.o[0]) / 1e5, lng = (p[0] + folk.o[1]) / 1e5;
        if (!seen(lat, lng) || have.some((h) => metres(h, p[0], p[1]) < 90)) continue;
        const park = [[12, 0], [-12, 0], [0, 12], [0, -12]].some(([dx, dy]) => inAny(parks, px + dx, py + dy));
        const quay = !park && quays < 6 && [[30, 0], [-30, 0], [0, 25], [0, -25]].some(([dx, dy]) => inAny(water, px + dx, py + dy) || seaAt(lat + dy / 1e5, lng + dx / 1e5));
        if (!park && !quay) continue;
        if (quay) quays++;
        have.push(p); squares.push([+lat.toFixed(6), +lng.toFixed(6), -1]);
      }
    }
  }
  const dropped = found.length;
  found.length = 0; found.push(...keep);
  const spots = [...found.map((f) => { const [lat, lng] = place(f); return [+lat.toFixed(6), +lng.toFixed(6), f.k]; }), ...squares];
  fs.writeFileSync(path.join(OUT, dir + '.json'), JSON.stringify({ v: 1, spots }));
  const colours = ['#ff00ff', '#ffff00', '#00ffff', '#ffffff', '#ff8800', '#00ff00', '#ff0000'];
  const rings = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${found.map((f) => `<circle cx="${f.x}" cy="${f.y}" r="${Math.max(f.w, f.h) / 2 + 12}" fill="none" stroke="${colours[f.k]}" stroke-width="9"/>`).join('')}</svg>`;
  await sharp(whole).composite([{ input: Buffer.from(rings) }]).png().toFile(path.join(OUT, dir + '-marked.png'));
  console.log(dir, `${W}x${H}`, pieces.length, 'pieces', found.length, 'spots', `(${dropped} seen, ${notReal} not street furniture; ${squares.length} squares added)`, JSON.stringify(Object.fromEntries(KINDS.map((k, i) => [k, found.filter((f) => f.k === i).length]))), `tokens ${tokensIn} in ${tokensOut} out`);
  tokensIn = 0; tokensOut = 0;
}
