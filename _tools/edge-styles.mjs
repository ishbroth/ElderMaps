// BUILDINGS CUT BY A SQUARE'S EDGE are built in one style on both sides of it: the style of whichever square was PAINTED FIRST (the owner's rule). Where no neighbour is painted yet, this square is
// the first, so they are built in its own, and the neighbour takes that up when its turn comes.
// What the other half really looks like is SEEN, not assumed: each such building is cut out of the neighbour's own painting and its style read there (the neighbour may have painted that very house
// in a third people's style, one that had crept into it). Only if it cannot be read is the neighbour's district style taken.
// Returns the buildings of this square that must be painted in another style than its own: [{ s: style, pts: [[x, y] as shares of the picture] }]
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { TOWN } from './atlas-styles.mjs';
const UNIT = 1e5;
const inside = (x, y, r) => { let odd = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < ((r[j][0] - r[i][0]) * (y - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) odd = !odd; return odd; };
const merc = (lat) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));
export async function edgeStyles(pack, h, hoods, metro, bucket) {
  const own = h.style ?? 'imperial', UNITS = pack.u ?? UNIT;
  const near = hoods.filter((x) => x.id !== h.id && x.south < h.north + 0.003 && x.north > h.south - 0.003 && x.west < h.east + 0.003 && x.east > h.west - 0.003);
  const when = new Map();   // (the painted neighbours, and when each was painted)
  for (const x of near) { try { const r = await fetch(`${bucket}/${x.dir ?? `${metro}-${x.id}`}/meta.json?t=${Date.now()}`); if (r.ok) when.set(x.id, (await r.json()).stamp ?? (Date.parse(r.headers.get('last-modified') ?? '') || 0)); } catch { /* (taken as not painted) */ } }
  const out = [], cuts = [], top = merc(h.north), span = top - merc(h.south);
  for (const b of pack.bldg) {
    const ring = [];
    for (let i = 2, x = 0, y = 0; i + 1 < b.length; i += 2) { x += b[i]; y += b[i + 1]; ring.push([(x + pack.o[1]) / UNITS, (y + pack.o[0]) / UNITS]); }
    const xs = ring.map((p) => p[0]), ys = ring.map((p) => p[1]), [w, e, s, n] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    if (e <= h.west || w >= h.east || n <= h.south || s >= h.north) continue;   // (not in this square at all)
    if (w >= h.west && e <= h.east && s >= h.south && n <= h.north) continue;   // (wholly in it: not cut)
    const share = new Map();
    for (let i = 0; i < 12; i++) for (let j = 0; j < 12; j++) {
      const px = w + ((i + 0.5) / 12) * (e - w), py = s + ((j + 0.5) / 12) * (n - s);
      if (!inside(px, py, ring)) continue;
      const at = [h, ...near].find((q) => px >= q.west && px < q.east && py >= q.south && py < q.north);
      if (at) share.set(at, (share.get(at) ?? 0) + 1);
    }
    const by = [...share].sort((a, b2) => b2[1] - a[1]).map(([q]) => q);
    const owner = by.filter((q) => when.has(q.id)).sort((a, b2) => when.get(a.id) - when.get(b2.id))[0] ?? h;
    cuts.push({ ring, owner, style: owner?.style ?? own, painted: owner !== h && when.has(owner.id) });
  }
  const seen = await readPainted(cuts.filter((c) => c.painted), [...new Set([own, ...near.map((x) => x.style ?? 'imperial')])], metro, bucket);
  for (const c of cuts) {
    const style = seen.get(c) ?? c.style;
    if (style !== own) out.push({ s: style, pts: c.ring.map(([lng, lat]) => [+((lng - h.west) / (h.east - h.west)).toFixed(5), +((top - merc(lat)) / span).toFixed(5)]) });
  }
  return out;
}

const WORLD = 256 * 2 ** 18, wx = (lng) => ((lng + 180) / 360) * WORLD, wy = (lat) => (0.5 - merc(lat) / (2 * Math.PI)) * WORLD;

/** The half already painted next door, cut from that picture's own tiles with its footprint outlined (the walls and roof rise above it), 25 to a sheet, and read by the picture model. */
async function readPainted(cuts, styles, metro, bucket) {
  const found = new Map();
  if (!cuts.length) return found;
  const envFile = path.resolve(import.meta.dirname, '..', '.env.local');
  const key = process.env.GEMINI_API_KEY ?? (fs.existsSync(envFile) ? /^GEMINI_API_KEY\s*=\s*"?([^"\r\n]+)/m.exec(fs.readFileSync(envFile, 'utf8'))?.[1]?.trim() : null);
  if (!key) return found;
  const tiles = new Map(), tile = async (dir, x, y) => {
    const u = `${bucket}/${dir}/18/${x}/${y}.webp`;
    if (!tiles.has(u)) { try { const r = await fetch(u); tiles.set(u, r.ok ? await sharp(Buffer.from(await r.arrayBuffer())).png().toBuffer() : null); } catch { tiles.set(u, null); } }
    return tiles.get(u);
  };
  const CELL = 320, crops = [];
  for (const c of cuts.slice(0, 150)) {
    const o = c.owner, dir = o.dir ?? `${metro}-${o.id}`;
    // the part of the footprint that lies in the neighbour's square, with room round it and more above (where the building stands up)
    const pts = c.ring.map(([lng, lat]) => [wx(Math.min(o.east, Math.max(o.west, lng))), wy(Math.min(o.north, Math.max(o.south, lat)))]);
    const x0 = Math.floor(Math.min(...pts.map((p) => p[0])) - 14), x1 = Math.ceil(Math.max(...pts.map((p) => p[0])) + 14), y0 = Math.floor(Math.min(...pts.map((p) => p[1])) - 50), y1 = Math.ceil(Math.max(...pts.map((p) => p[1])) + 10);
    const w = x1 - x0, hh = y1 - y0; if (w < 8 || hh < 8 || w > 700 || hh > 700) continue;
    const comps = [];
    for (let tx = Math.floor(x0 / 256); tx <= Math.floor((x1 - 1) / 256); tx++) for (let ty = Math.floor(y0 / 256); ty <= Math.floor((y1 - 1) / 256); ty++) { const b = await tile(dir, tx, ty); if (b) comps.push({ b, tx, ty }); }
    if (!comps.length) continue;
    const gx = Math.floor(x0 / 256) * 256, gy = Math.floor(y0 / 256) * 256, gw = (Math.floor((x1 - 1) / 256) * 256 + 256) - gx, gh = (Math.floor((y1 - 1) / 256) * 256 + 256) - gy;
    const big = await sharp({ create: { width: gw, height: gh, channels: 4, background: '#000000' } }).composite(comps.map((k) => ({ input: k.b, left: k.tx * 256 - gx, top: k.ty * 256 - gy }))).png().toBuffer();
    const line = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${hh}"><polygon fill="none" stroke="#ff0000" stroke-width="1.5" points="${pts.map(([x, y]) => (x - x0).toFixed(1) + ',' + (y - y0).toFixed(1)).join(' ')}"/></svg>`;
    const cut = await sharp(big).extract({ left: x0 - gx, top: y0 - gy, width: w, height: hh }).composite([{ input: Buffer.from(line) }]).png().toBuffer();
    crops.push({ c, img: await sharp(cut).resize(CELL, CELL, { fit: 'contain', background: '#000000' }).png().toBuffer() });
  }
  const looks = styles.map((s) => `"${s}": ${(TOWN[s] ?? '').slice(0, 260)}`).join('\n');
  for (let i = 0; i < crops.length; i += 25) {
    const some = crops.slice(i, i + 25), rows = Math.ceil(some.length / 5);
    const sheet = await sharp({ create: { width: CELL * 5, height: CELL * rows, channels: 3, background: '#ffffff' } }).composite([
      ...some.map((k, n) => ({ input: k.img, left: (n % 5) * CELL, top: Math.floor(n / 5) * CELL })),
      { input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${CELL * 5}" height="${CELL * rows}">${some.map((k, n) => `<rect x="${(n % 5) * CELL}" y="${Math.floor(n / 5) * CELL}" width="${CELL}" height="${CELL}" fill="none" stroke="#fff" stroke-width="4"/><text x="${(n % 5) * CELL + 8}" y="${Math.floor(n / 5) * CELL + 30}" font-size="28" font-family="Arial" font-weight="bold" fill="#fff" stroke="#000" stroke-width="5" paint-order="stroke">${n + 1}</text>`).join('')}</svg>`), left: 0, top: 0 },
    ]).jpeg({ quality: 90 }).toBuffer();
    const ask = `Each numbered tile shows part of a painted fantasy town seen from above. In each, the RED OUTLINE marks the ground footprint of one building; its walls and roof rise above the outline. For each tile say which of these architectures THAT building is painted in, or "none" if no building can be made out there.\n${looks}\nAnswer as JSON only: [{"n": 1, "style": "..."}]`;
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent?key=${key}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ contents: [{ parts: [{ inlineData: { mimeType: 'image/jpeg', data: sheet.toString('base64') } }, { text: ask }] }], generationConfig: { responseMimeType: 'application/json', temperature: 0 } }) });
      if (!r.ok) continue;
      for (const a of JSON.parse((await r.json()).candidates[0].content.parts.map((p) => p.text ?? '').join(''))) { const k = some[a.n - 1]; if (k && styles.includes(a.style)) found.set(k.c, a.style); }
    } catch { /* (not read: the district's own style stands) */ }
  }
  console.log('EDGE halves read from the neighbours\' paintings', found.size, 'of', cuts.length);
  return found;
}
