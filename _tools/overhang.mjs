// A LANDMARK DRAWN OVER A PUBLISHED PICTURE, free to reach past its square (Seattle's Space Needle stands at the north edge of downtown). The sprite is laid into the picture's own map tiles, adding
// tiles beyond the edge where it needs them; the picture's bounds stay as they are. What goes where is in _tools/overhangs.json: { "<dir>": { file, cx, bottom, height } }, cx and bottom as shares of
// the picture's width and height (its foot), height as a share of the picture's height.   node _tools/overhang.mjs <dir>     (DRY=1: only says which tiles)
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const ROOT = path.resolve(import.meta.dirname, '..'), dir = process.argv[2];
const o = JSON.parse(fs.readFileSync(path.join(ROOT, '_tools', 'overhangs.json'), 'utf8'))[dir];
if (!o) { console.log('OVERHANG none for', dir); process.exit(0); }
const key = process.env.SUPABASE_SERVICE_KEY || fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').match(/^SUPABASE_SERVICE_KEY\s*=\s*"?([^"\r\n]+)/m)[1].trim();
const URL_ = 'https://spzkqfjdbzdbjemolhlx.supabase.co', auth = { apikey: key, ...(key.startsWith('sb_') ? {} : { Authorization: `Bearer ${key}` }) };
const get = async (n) => { const r = await fetch(`${URL_}/storage/v1/object/public/gazetteer/${dir}/${n}?t=${Date.now()}`); if (r.ok) return Buffer.from(await r.arrayBuffer()); if (r.status === 400 || r.status === 404) return null; throw new Error(`${n}: ${r.status}`); };
const put = async (n, body, type) => { const r = await fetch(`${URL_}/storage/v1/object/gazetteer/${dir}/${n}`, { method: 'POST', headers: { ...auth, 'Content-Type': type, 'x-upsert': 'true', 'cache-control': 'max-age=3600' }, body }); if (!r.ok) throw new Error(`upload ${n}: ${r.status}`); };
const meta = JSON.parse(await get('meta.json')), b = meta.bounds, Z = meta.zoom, WORLD = 256 * 2 ** Z;
const wx = (lng) => ((lng + 180) / 360) * WORLD, wy = (lat) => { const s = Math.sin((lat * Math.PI) / 180); return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * WORLD; };
const W = wx(b.east) - wx(b.west), H = wy(b.south) - wy(b.north), src = path.join(ROOT, '_tools', 'overhangs', o.file), sm = await sharp(src).metadata();
const sh = o.height * H, sw = (sh * sm.width) / sm.height, left = wx(b.west) + o.cx * W - sw / 2, top = wy(b.north) + o.bottom * H - sh;
for (const z of Object.keys(meta.tiles).map(Number)) {
  const f = 2 ** (Z - z), w = Math.round(sw / f), h = Math.round(sh / f), l = Math.round(left / f), t = Math.round(top / f);
  const art = await sharp(src).resize(w, h, { fit: 'fill', kernel: 'lanczos3' }).png().toBuffer();
  const tx0 = Math.floor(l / 256), ty0 = Math.floor(t / 256), tx1 = Math.floor((l + w - 1) / 256), ty1 = Math.floor((t + h - 1) / 256);
  const sheet = await sharp({ create: { width: (tx1 - tx0 + 1) * 256, height: (ty1 - ty0 + 1) * 256, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite([{ input: art, left: l - tx0 * 256, top: t - ty0 * 256 }]).png().toBuffer();
  let n = 0;
  for (let x = tx0; x <= tx1; x++) for (let y = ty0; y <= ty1; y++) {
    const piece = await sharp(sheet).extract({ left: (x - tx0) * 256, top: (y - ty0) * 256, width: 256, height: 256 }).png().toBuffer();
    if ((await sharp(piece).stats()).channels[3].max < 9) continue;
    const have = await get(`${z}/${x}/${y}.webp`), base = have ?? { create: { width: 256, height: 256, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } };
    const out = await sharp(base).ensureAlpha().composite([{ input: piece }]).webp({ quality: 85, alphaQuality: 90 }).toBuffer();
    if (!process.env.DRY) await put(`${z}/${x}/${y}.webp`, out, 'image/webp');
    n++;
  }
  const [a, c, d, e] = meta.tiles[z];
  meta.tiles[z] = [Math.min(a, tx0), Math.min(c, ty0), Math.max(d, tx1), Math.max(e, ty1)];
  console.log('OVERHANG zoom', z, 'tiles', n);
}
if (!process.env.DRY) await put('meta.json', JSON.stringify({ ...meta, laid: Date.now() }), 'application/json');
console.log('OVERHANG laid on', dir);
