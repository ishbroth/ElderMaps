// Picks out the places a finished Gazetteer painting gives the little folk to go to: stalls, carts, fountains, wells, washing places, benches.
//   node _tools/find-spots.mjs <dir> [dir ...]     ->  _data/spots/<dir>.json  and  <dir>-marked.png (the painting with what was found ringed, to judge by eye)
// The painting is put together from its tiles in the bucket, cut into overlapping pieces, and each piece shown to a small vision model.
// File: { v: 1, spots: [[lat, lng, kind], ...] }   kind: index into KINDS
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const ROOT = path.resolve(import.meta.dirname, '..'), OUT = path.join(ROOT, '_data', 'spots');
const env = fs.existsSync(path.join(ROOT, '.env.local')) ? Object.fromEntries(fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').split('\n').filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim().replace(/"/g, '')])) : {};
const KEY = process.env.GEMINI_API_KEY || env.GEMINI_API_KEY, MODEL = process.env.SPOT_MODEL || 'gemini-3-flash-preview';
const BUCKET = `${(process.env.SUPABASE_URL || env.VITE_SUPABASE_URL || 'https://spzkqfjdbzdbjemolhlx.supabase.co').replace(/\/$/, '')}/storage/v1/object/public/gazetteer/`;
export const KINDS = ['stall', 'cart', 'fountain', 'well', 'washing', 'bench'];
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
async function ask(png) {
  for (let t = 0; t < 3; t++) {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, { method: 'POST', signal: AbortSignal.timeout(90000), headers: { 'Content-Type': 'application/json', 'x-goog-api-key': KEY },
      body: JSON.stringify({ contents: [{ parts: [{ text: PROMPT }, { inlineData: { mimeType: 'image/png', data: png.toString('base64') } }] }], generationConfig: { responseMimeType: 'application/json', temperature: 0, maxOutputTokens: 3000, mediaResolution: 'MEDIA_RESOLUTION_HIGH', thinkingConfig: { thinkingLevel: 'low' } } }) });
    const j = await r.json();
    if (!r.ok) { if (t === 2) throw new Error(`${r.status} ${j.error?.message}`); await new Promise((res) => setTimeout(res, 3000 * (t + 1))); continue; }
    tokensIn += j.usageMetadata?.promptTokenCount ?? 0; tokensOut += (j.usageMetadata?.candidatesTokenCount ?? 0) + (j.usageMetadata?.thoughtsTokenCount ?? 0);
    try { const list = JSON.parse(j.candidates[0].content.parts.map((p) => p.text ?? '').join('')); if (list.length <= 25) return list; } catch { /* a runaway or cut-off answer */ }
    if (t >= 1) return [];   // (a piece that twice answers with nonsense is left out)
  }
  return [];
}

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
  const n = 256 * 2 ** z, place = (f) => [(Math.atan(Math.sinh(Math.PI * (1 - (2 * (y0 * 256 + f.y)) / n))) * 180) / Math.PI, ((x0 * 256 + f.x) / n) * 360 - 180];
  const fr = await fetch(`${BUCKET}${dir}/folk.json?t=${Date.now()}`), hr = await fetch(`${BUCKET}${dir}/hide.png?t=${Date.now()}`);
  let keep = found;
  if (fr.ok) {
    const folk = await fr.json(), pts = [];
    for (const road of folk.roads) { let x = road[0], y = road[1]; pts.push([x, y]); for (let k = 2; k + 1 < road.length; k += 2) { const steps = Math.ceil(Math.hypot(road[k], road[k + 1]) / 8) || 1; for (let s = 1; s <= steps; s++) pts.push([x + (road[k] * s) / steps, y + (road[k + 1] * s) / steps]); x += road[k]; y += road[k + 1]; } }
    const lat0 = folk.o[0] / 1e5, cs = Math.cos((lat0 * Math.PI) / 180);
    keep = keep.filter((f) => { const [lat, lng] = place(f), x = lng * 1e5 - folk.o[1], y = lat * 1e5 - folk.o[0]; return pts.some((p) => Math.hypot((p[0] - x) * cs, p[1] - y) * 1.1132 < 45); });
  }
  const far = found.length - keep.length;
  if (hr.ok && !process.env.SPOT_NOHIDE) {
    const img = sharp(Buffer.from(await hr.arrayBuffer())), { data, info } = await img.greyscale().raw().toBuffer({ resolveWithObject: true });
    const lats = [place({ x: 0, y: 0 })[0], place({ x: 0, y: H })[0]], lngs = [place({ x: 0, y: 0 })[1], place({ x: W, y: 0 })[1]];
    const b = meta.bounds, S = b?.south ?? lats[1], Nn = b?.north ?? lats[0], Wl = b?.west ?? lngs[0], E = b?.east ?? lngs[1];
    keep = keep.filter((f) => { const [lat, lng] = place(f), px = Math.floor(((lng - Wl) / (E - Wl)) * info.width), py = Math.floor(((Nn - lat) / (Nn - S)) * info.height); return px < 0 || py < 0 || px >= info.width || py >= info.height || data[(py * info.width + px) * info.channels] < 140; });
  }
  const dropped = found.length - keep.length;
  found.length = 0; found.push(...keep);
  const spots = found.map((f) => { const [lat, lng] = place(f); return [+lat.toFixed(6), +lng.toFixed(6), f.k]; });
  fs.writeFileSync(path.join(OUT, dir + '.json'), JSON.stringify({ v: 1, spots }));
  const colours = ['#ff00ff', '#ffff00', '#00ffff', '#ffffff', '#ff8800', '#00ff00'];
  const rings = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${found.map((f) => `<circle cx="${f.x}" cy="${f.y}" r="${Math.max(f.w, f.h) / 2 + 12}" fill="none" stroke="${colours[f.k]}" stroke-width="9"/>`).join('')}</svg>`;
  await sharp(whole).composite([{ input: Buffer.from(rings) }]).png().toFile(path.join(OUT, dir + '-marked.png'));
  console.log(dir, `${W}x${H}`, pieces.length, 'pieces', found.length, 'spots', `(dropped ${far} far from streets, ${dropped - far} on buildings)`, JSON.stringify(Object.fromEntries(KINDS.map((k, i) => [k, found.filter((f) => f.k === i).length]))), `tokens ${tokensIn} in ${tokensOut} out`);
  tokensIn = 0; tokensOut = 0;
}
