// Mends buildings the sea sliced flat in a PUBLISHED picture whose original painting is gone: each is found, the missing part alone is painted again, and it is laid into the map tiles
// (as overhang.mjs lays a landmark). The old tiles it touches are saved first.
//   node _tools/mend-towers.mjs <dir>             finds and paints; writes _data/mend/<dir>/ (patch.png, before.jpg, after.jpg); nothing is uploaded   (about 13 cents a building)
//   node _tools/mend-towers.mjs <dir> --publish   lays patch.png into the live tiles
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
sharp.cache(false);
const ROOT = path.resolve(import.meta.dirname, '..'), [dir, flag] = process.argv.slice(2), OUT = path.join(ROOT, '_data', 'mend', dir); fs.mkdirSync(OUT, { recursive: true });
const envOf = (n) => process.env[n] || fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').match(new RegExp('^' + n + '\\s*=\\s*"?([^"\\r\\n]+)', 'm'))[1].trim();
const key = envOf('SUPABASE_SERVICE_KEY'), G = envOf('GEMINI_API_KEY'), U = 'https://spzkqfjdbzdbjemolhlx.supabase.co';
const auth = { apikey: key, ...(key.startsWith('sb_') ? {} : { Authorization: `Bearer ${key}` }) };
const get = async (n) => { const r = await fetch(`${U}/storage/v1/object/public/gazetteer/${dir}/${n}?t=${Date.now()}`); return r.ok ? Buffer.from(await r.arrayBuffer()) : null; };
const put = async (n, body, type) => { const r = await fetch(`${U}/storage/v1/object/gazetteer/${dir}/${n}`, { method: 'POST', headers: { ...auth, 'Content-Type': type, 'x-upsert': 'true', 'cache-control': 'max-age=3600' }, body }); if (!r.ok) throw new Error(`upload ${n} ${r.status}`); };
const meta = JSON.parse(await get('meta.json')), Z = meta.zoom, [X0, Y0, X1, Y1] = meta.tiles[Z], W = (X1 - X0 + 1) * 256, H = (Y1 - Y0 + 1) * 256;
const clear = { r: 0, g: 0, b: 0, alpha: 0 };

if (flag === '--publish') {
  const patch = path.join(OUT, 'patch.png');
  for (const z of Object.keys(meta.tiles).map(Number)) {
    const f = 2 ** (Z - z), l = Math.floor((X0 * 256) / f), t = Math.floor((Y0 * 256) / f), w = Math.round(W / f), h = Math.round(H / f);
    const small = await sharp(patch).resize(w, h, { fit: 'fill' }).ensureAlpha().raw().toBuffer();
    let n = 0;
    for (let x = Math.floor(l / 256); x <= Math.floor((l + w - 1) / 256); x++) for (let y = Math.floor(t / 256); y <= Math.floor((t + h - 1) / 256); y++) {
      const piece = Buffer.alloc(256 * 256 * 4); let any = false;
      for (let j = 0; j < 256; j++) for (let i = 0; i < 256; i++) { const sx = x * 256 + i - l, sy = y * 256 + j - t; if (sx < 0 || sy < 0 || sx >= w || sy >= h) continue; const s = (sy * w + sx) * 4; if (small[s + 3] > 8) { small.copy(piece, (j * 256 + i) * 4, s, s + 4); any = true; } }
      if (!any) continue;
      const have = await get(`${z}/${x}/${y}.webp`); if (!have) continue;
      const saved = path.join(OUT, 'before-tiles', String(z), String(x), y + '.webp'); if (!fs.existsSync(saved)) { fs.mkdirSync(path.dirname(saved), { recursive: true }); fs.writeFileSync(saved, have); }
      await put(`${z}/${x}/${y}.webp`, await sharp(have).ensureAlpha().composite([{ input: piece, raw: { width: 256, height: 256, channels: 4 } }]).webp({ quality: 85, alphaQuality: 90 }).toBuffer(), 'image/webp'); n++;
    }
    console.log('zoom', z, 'tiles mended', n);
  }
  await put('meta.json', JSON.stringify({ ...meta, laid: Date.now() }), 'application/json');
  process.exit(0);
}

const comps = [];
for (let x = X0; x <= X1; x++) for (let y = Y0; y <= Y1; y++) { const t = await get(`${Z}/${x}/${y}.webp`); if (t) comps.push({ input: t, left: (x - X0) * 256, top: (y - Y0) * 256 }); }
const whole = await sharp({ create: { width: W, height: H, channels: 4, background: clear } }).composite(comps).png().toBuffer();
fs.writeFileSync(path.join(OUT, 'whole.png'), whole);
const askJson = async (img, text) => {
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent?key=${G}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ contents: [{ parts: [{ inlineData: { mimeType: 'image/jpeg', data: img.toString('base64') } }, { text }] }], generationConfig: { responseMimeType: 'application/json' } }) });
  return JSON.parse((await r.json()).candidates[0].content.parts.map((p) => p.text ?? '').join(''));
};
const boxes = process.env.BOXES ? JSON.parse(process.env.BOXES) : (await askJson(await sharp(whole).flatten({ background: '#225' }).resize(3072, 3072, { fit: 'inside' }).jpeg({ quality: 88 }).toBuffer(),
  'This is an aerial painted map. Some tall buildings and towers standing at the water have been SLICED OFF: their top or side ends in a hard, straight or ragged edge where the sea begins, as if a piece were missing. List every such cut-off building (only cut-off ones). Answer as JSON [{"box":[ymin,xmin,ymax,xmax]}] with coordinates 0-1000, each box around what remains of the building.')).map((b) => b.box);
console.log('cut buildings', boxes.length, JSON.stringify(boxes));
const layers = [];
for (const [k, [y0, x0, y1, x1, rise = 0.9]] of boxes.entries()) {   // (rise: how far above what remains a new top may reach, in box heights)
  const bl = (x0 / 1000) * W, bt = (y0 / 1000) * H, bw = ((x1 - x0) / 1000) * W, bh = ((y1 - y0) / 1000) * H;
  const side = Math.min(W, H, Math.round(Math.max(bw, bh) * 2.6)), left = Math.max(0, Math.min(W - side, Math.round(bl + bw / 2 - side / 2))), top = Math.max(0, Math.min(H - side, Math.round(bt + bh / 2 - bh * 0.4 - side / 2)));
  const crop = await sharp(whole).extract({ left, top, width: side, height: side }).flatten({ background: '#225' }).resize(1024, 1024).png().toBuffer();
  const had = process.env.REUSE && path.join(OUT, `crop-${k}-after.png`);
  const r = had && fs.existsSync(had) ? { json: async () => ({ candidates: [{ content: { parts: [{ inlineData: { data: fs.readFileSync(had).toString('base64') } }] } }] }) } : await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-3-pro-image:generateContent?key=${G}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ contents: [{ parts: [{ text: 'This is a piece of a painted map. The tall building or tower at the centre has been SLICED OFF where the water begins: part of it (usually the top) is missing. Paint the missing part so the building is complete and whole, in exactly the same architecture, stone, colours, angle and light, rising in front of the water. Change NOTHING else: the water, ground and every other building stay pixel for pixel where they are, same framing and scale.' + (process.env.EXTRA ? ' ' + process.env.EXTRA : '') }, { inlineData: { mimeType: 'image/png', data: crop.toString('base64') } }] }], generationConfig: { responseModalities: ['IMAGE'], imageConfig: { aspectRatio: '1:1', imageSize: '1K' } } }) });
  const img = (await r.json()).candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
  if (!img) { console.log(k, 'no picture'); continue; }
  const made = Buffer.from(img.inlineData.data, 'base64');
  fs.writeFileSync(path.join(OUT, `crop-${k}-before.png`), crop); fs.writeFileSync(path.join(OUT, `crop-${k}-after.png`), made);
  // only what was added: pixels that are water now and clearly something else in the new painting, near the building, hanging on to it
  const S = 1024, a = await sharp(crop).removeAlpha().blur(1.2).raw().toBuffer(), b = await sharp(made).resize(S, S).removeAlpha().blur(1.2).raw().toBuffer(), fine = await sharp(made).resize(S, S).removeAlpha().raw().toBuffer();
  const sc = S / side, ix0 = Math.max(0, Math.round((bl - left - bw * 0.25) * sc)), ix1 = Math.min(S, Math.round((bl - left + bw * 1.25) * sc)), iy0 = Math.max(0, Math.round((bt - top - bh * rise) * sc)), iy1 = Math.min(S, Math.round((bt - top + bh * 1.05) * sc));
  const water = (p, i) => p[i + 2] - p[i] > 22 && p[i + 2] >= p[i + 1] * 0.82;
  const m = new Uint8Array(S * S);
  for (let y = iy0; y < iy1; y++) for (let x = ix0; x < ix1; x++) { const i = (y * S + x) * 3; if (water(a, i) && !water(b, i) && Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 60) m[y * S + x] = 1; }
  // thin flecks (wave crests painted differently) go, and only pieces that touch the old building stay
  const thin = (src, keepAll) => { const o = new Uint8Array(S * S); for (let y = 2; y < S - 2; y++) for (let x = 2; x < S - 2; x++) { let n = 0; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) n += src[(y + dy) * S + x + dx]; o[y * S + x] = keepAll ? (n === 25 ? 1 : 0) : (n > 0 ? 1 : 0); } return o; };
  const solid = thin(thin(m, true), false);
  const seen = new Uint8Array(S * S), stack = [];
  for (let y = 3; y < S - 3; y++) for (let x = 3; x < S - 3; x++) if (solid[y * S + x] && [[4, 0], [-4, 0], [0, 4], [0, -4]].some(([dx, dy]) => { const i = ((y + dy) * S + x + dx) * 3; return !water(a, i) && !solid[(y + dy) * S + x + dx]; })) { seen[y * S + x] = 1; stack.push(y * S + x); }
  while (stack.length) { const p = stack.pop(); for (const q of [p - 1, p + 1, p - S, p + S]) if (q >= 0 && q < S * S && solid[q] && !seen[q]) { seen[q] = 1; stack.push(q); } }
  // (the line of foam along the old cut is closed over: grown a few pixels and shrunk back)
  { const R = 7, pass = (src, grow) => { const o = new Uint8Array(S * S); for (let y = R; y < S - R; y++) for (let x = R; x < S - R; x++) { let hit = !grow; for (let d = -R; d <= R; d++) { const v = src[(y + d) * S + x]; if (grow && v) { hit = true; break; } if (!grow && !v) { hit = false; break; } } o[y * S + x] = hit ? 1 : 0; } return o; };
    const closed = pass(pass(seen, true), false); for (let p = 0; p < S * S; p++) if (closed[p]) seen[p] = 1; }
  // (all between the highest and lowest added pixel of a column, and a little below, is taken from the new painting: the foam of the old cut goes with it)
  for (let x = 0; x < S; x++) { let hi = -1, lo = -1; for (let y = 0; y < S; y++) if (seen[y * S + x]) { if (hi < 0) hi = y; lo = y; } for (let y = hi; hi >= 0 && y <= Math.min(S - 1, lo + 22); y++) seen[y * S + x] = 1; }
  const rgba = Buffer.alloc(S * S * 4); let n = 0;
  for (let p = 0; p < S * S; p++) if (seen[p]) { rgba[p * 4] = fine[p * 3]; rgba[p * 4 + 1] = fine[p * 3 + 1]; rgba[p * 4 + 2] = fine[p * 3 + 2]; rgba[p * 4 + 3] = 255; n++; }
  console.log(k, 'pixels added', n);
  if (n > 300) layers.push({ input: await sharp(rgba, { raw: { width: S, height: S, channels: 4 } }).resize(side, side).png().toBuffer(), left, top });
}
const patch = await sharp({ create: { width: W, height: H, channels: 4, background: clear } }).composite(layers).png().toBuffer();
fs.writeFileSync(path.join(OUT, 'patch.png'), patch);
const mended = await sharp(whole).composite([{ input: patch }]).png().toBuffer();
for (const [name, pic] of [['before.jpg', whole], ['after.jpg', mended]]) await sharp(pic).flatten({ background: '#222' }).resize(1400, 1400, { fit: 'inside' }).jpeg({ quality: 88 }).toFile(path.join(OUT, name));
console.log('mended', layers.length, 'of', boxes.length);
