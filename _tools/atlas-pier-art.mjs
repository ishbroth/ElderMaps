// Redoes only the PIERS and SHIPS of a finished Viviograph picture (everything else stays as it is).
//   node _tools/atlas-pier-art.mjs prep  <dir> S W N E      the guide of each cluster of piers/ships, drawn in 3D (a slab with sides, posts, hulls with masts), cut as square crops
//   node _tools/atlas-pier-art.mjs paint <dir> S W N E style [n]   paints each crop (paid: one 4K image-model call each, about $0.24)
//   node _tools/atlas-pier-art.mjs swap  <dir> S W N E      lays the new art over the picture, only inside the piers' and ships' own outlines
// Needs <dir>-guide.png (+ .piers.json from atlas-piers.mjs), <dir>-ai.png (the painting before its sea cut) and <dir>-guide.png.coast.json.
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { spawnSync } from 'node:child_process';
const [mode, dir, S, W, N, E, styleArg, only] = process.argv.slice(2);
const ROOT = path.resolve(import.meta.dirname, '..'), BK = path.join(ROOT, '_data', 'atlas-bake');
const south = Number(S), west = Number(W), north = Number(N), east = Number(E);
const Z = 18, WORLD = 256 * 2 ** Z;
const wx = (lng) => ((lng + 180) / 360) * WORLD;
const wy = (lat) => { const s = Math.sin((lat * Math.PI) / 180); return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * WORLD; };
const x0 = Math.floor(wx(west)), y0 = Math.floor(wy(north));
const P = (n) => path.join(BK, `${dir}-${n}`);
const px = (p) => [wx(p.lon) - x0, wy(p.lat) - y0];
const els = JSON.parse(fs.readFileSync(P('guide.png.piers.json'), 'utf8')).elements.filter((x) => x.geometry && x.geometry.length >= 2);
const isShip = (x) => x.tags?.historic === 'ship';
const closed = (g) => g.length >= 4 && g[0].lat === g[g.length - 1].lat && g[0].lon === g[g.length - 1].lon;
const M = 2;   // pixels to a metre at this zoom (about)
// ---- a pier or a ship as one drawing item, in picture pixels ----
const items = els.map((x) => {
  const pts = x.geometry.map(px);
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  return { id: x.id, ship: isShip(x), carrier: x.tags?.['ship:type'] === 'aircraft_carrier', closed: closed(x.geometry), pts, box, name: x.tags?.name ?? '' };
}).filter((it) => it.box[2] > -300 && it.box[3] > -300);
// ---- clusters: items within 90 m of each other form one picture ----
const near = (a, b) => !(a.box[0] > b.box[2] + 90 * M || b.box[0] > a.box[2] + 90 * M || a.box[1] > b.box[3] + 90 * M || b.box[1] > a.box[3] + 90 * M);
const parent = items.map((_, i) => i);
const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) if (near(items[i], items[j])) parent[find(i)] = find(j);
const groups = new Map();
items.forEach((it, i) => { const r = find(i); (groups.get(r) ?? groups.set(r, []).get(r)).push(it); });
const MARGIN = 150 * M;   // 150 m of water and shore round each cluster
const clusters = [...groups.values()].map((g) => {
  let [a, b, c, d] = [Math.min(...g.map((i) => i.box[0])) - MARGIN, Math.min(...g.map((i) => i.box[1])) - MARGIN, Math.max(...g.map((i) => i.box[2])) + MARGIN, Math.max(...g.map((i) => i.box[3])) + MARGIN];
  const side = Math.max(c - a, d - b, 700);
  const cx = (a + c) / 2, cy = (b + d) / 2;
  return { items: g, x: Math.round(cx - side / 2), y: Math.round(cy - side / 2), side: Math.round(side) };
}).filter((c) => c.items.length).sort((p, q) => p.y - q.y);
// merge clusters whose crops overlap a lot (so each pier is painted once, in one picture)
const merged = [];
for (const c of clusters) {
  const m = merged.find((o) => Math.min(o.x + o.side, c.x + c.side) - Math.max(o.x, c.x) > 0.5 * Math.min(o.side, c.side) && Math.min(o.y + o.side, c.y + c.side) - Math.max(o.y, c.y) > 0.5 * Math.min(o.side, c.side));
  if (m) { m.items.push(...c.items); const a = Math.min(m.x, c.x), b = Math.min(m.y, c.y), cc = Math.max(m.x + m.side, c.x + c.side), d = Math.max(m.y + m.side, c.y + c.side), side = Math.max(cc - a, d - b); m.x = a; m.y = b; m.side = side; } else merged.push({ ...c });
}
console.log('clusters:', merged.map((c, i) => `#${i + 1} ${c.items.length} items, ${c.side}px at (${c.x},${c.y})`).join(' | '));
// ---- the 3D drawing of the items (the same slight view from the side as the buildings: tall things rise up the picture) ----
const poly = (pts, dy = 0) => pts.map((p) => `${p[0].toFixed(1)},${(p[1] + dy).toFixed(1)}`).join(' ');
function centroid(pts) { return [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length]; }
function draw3d(it) {
  let svg = '';
  const H = 10;   // a pier deck stands about 2 m above the water: 10 px of side wall
  if (!it.ship) {
    const stroke = (c, w, dy) => `<polyline points="${poly(it.pts, dy)}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="butt"/>`;
    const fill = (c, dy, st) => `<polygon points="${poly(it.pts, dy)}" fill="${c}" stroke="${st ?? c}" stroke-width="2"/>`;
    if (it.closed) {
      svg += `<g opacity="0.35">${fill('#1b3a4a', 8)}</g>`;                                      // its shadow on the water
      for (let k = H; k >= 1; k -= 2) svg += fill('#5a4128', -k + H);                              // the side walls, stacked
      svg += fill('#a07e50', -H, '#6e5434');                                                       // the deck
      // posts under the front edge
      for (let i = 0; i + 1 < it.pts.length; i += 2) svg += `<rect x="${(it.pts[i][0] - 2).toFixed(1)}" y="${(it.pts[i][1] + 1).toFixed(1)}" width="4" height="9" fill="#3a2814"/>`;
      // a WIDE pier (a quay the width of a street or more) must not look like a ship's hull: plank lines along its length, mooring bollards along its edges, and a low terminal shed on it
      const bx = Math.min(...it.pts.map((p) => p[0])), bX = Math.max(...it.pts.map((p) => p[0])), by = Math.min(...it.pts.map((p) => p[1])), bY = Math.max(...it.pts.map((p) => p[1]));
      if (Math.min(bX - bx, bY - by) > 60) {
        const long = bX - bx >= bY - by;
        for (let t = 14; t < (long ? bY - by : bX - bx); t += 14) svg += long ? `<line x1="${bx.toFixed(1)}" y1="${(by + t - H).toFixed(1)}" x2="${bX.toFixed(1)}" y2="${(by + t - H).toFixed(1)}" stroke="#7d5f38" stroke-width="1.5"/>` : `<line x1="${(bx + t).toFixed(1)}" y1="${(by - H).toFixed(1)}" x2="${(bx + t).toFixed(1)}" y2="${(bY - H).toFixed(1)}" stroke="#7d5f38" stroke-width="1.5"/>`;
        for (let t = 20; t < (long ? bX - bx : bY - by) - 10; t += 46) svg += long ? `<circle cx="${(bx + t).toFixed(1)}" cy="${(by + 8 - H).toFixed(1)}" r="4" fill="#2c2c2c"/><circle cx="${(bx + t).toFixed(1)}" cy="${(bY - 8 - H).toFixed(1)}" r="4" fill="#2c2c2c"/>` : `<circle cx="${(bx + 8).toFixed(1)}" cy="${(by + t - H).toFixed(1)}" r="4" fill="#2c2c2c"/><circle cx="${(bX - 8).toFixed(1)}" cy="${(by + t - H).toFixed(1)}" r="4" fill="#2c2c2c"/>`;
        // (no shed on the wide piers: the painting took a box on a slab for a ship)
        // const sx = bx + (bX - bx) * (long ? 0.3 : 0.22), sX = bx + (bX - bx) * (long ? 0.7 : 0.78), sy = by + (bY - by) * (long ? 0.24 : 0.3), sY = by + (bY - by) * (long ? 0.76 : 0.7), sh = 18;
        // for (let k = sh; k >= 1; k -= 2) svg += `<rect x="${sx.toFixed(1)}" y="${(sy - H + sh - k).toFixed(1)}" width="${(sX - sx).toFixed(1)}" height="${(sY - sy).toFixed(1)}" fill="#c9b99a"/>`;
        // svg += `<rect x="${sx.toFixed(1)}" y="${(sy - H - sh).toFixed(1)}" width="${(sX - sx).toFixed(1)}" height="${(sY - sy).toFixed(1)}" fill="#b5503a" stroke="#6b2d1f" stroke-width="2"/>`;
      }
    } else {
      svg += `<g opacity="0.35">${stroke('#1b3a4a', 18, 8)}</g>`;
      for (let k = H; k >= 1; k -= 2) svg += stroke('#5a4128', 14, -k + H);
      svg += stroke('#a07e50', 14, -H);
      svg += stroke('#c4a06a', 3, -H);
    }
    return svg;
  }
  // a ship: its hull in its berth, its sides stacked up, its deck, and its masts standing up the picture
  const c = centroid(it.pts), SC = 1;   // (the hull is drawn at its full berth: the painting is told to scale the WHOLE ship to fit the space it and its pier are given, no fixed shrink)
  const pts = it.pts.map((p) => [c[0] + (p[0] - c[0]) * SC, c[1] + (p[1] - c[1]) * SC]);
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const L = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
  const hullH = Math.min(26, Math.max(10, L * 0.06));
  const side = it.carrier ? '#59606a' : '#4a3220', deck = it.carrier ? '#8d949c' : '#8a6a42';
  svg += `<g opacity="0.35"><polygon points="${poly(pts, 10)}" fill="#1b3a4a"/></g>`;
  for (let k = hullH; k >= 1; k -= 2) svg += `<polygon points="${poly(pts, -k + hullH)}" fill="${side}" stroke="${side}" stroke-width="1"/>`;
  svg += `<polygon points="${poly(pts, -hullH)}" fill="${deck}" stroke="#2c2c2c" stroke-width="2"/>`;
  const mastH = Math.min(150, L * 0.34), horiz = (Math.max(...xs) - Math.min(...xs)) >= (Math.max(...ys) - Math.min(...ys));
  const n = it.carrier ? 3 : L > 90 ? 3 : 2, x1 = Math.min(...xs), x2 = Math.max(...xs), y1 = Math.min(...ys), y2 = Math.max(...ys);
  for (let k = 0; k < n; k++) {
    const t = (k + 1) / (n + 1), mx = horiz ? x1 + (x2 - x1) * t : (x1 + x2) / 2, my = horiz ? (y1 + y2) / 2 - hullH : y1 + (y2 - y1) * t - hullH;
    svg += `<line x1="${mx.toFixed(1)}" y1="${my.toFixed(1)}" x2="${mx.toFixed(1)}" y2="${(my - mastH).toFixed(1)}" stroke="#2a1a0c" stroke-width="5"/>`;
    svg += `<line x1="${(mx - mastH * 0.28).toFixed(1)}" y1="${(my - mastH * 0.8).toFixed(1)}" x2="${(mx + mastH * 0.28).toFixed(1)}" y2="${(my - mastH * 0.8).toFixed(1)}" stroke="#2a1a0c" stroke-width="3"/>`;
  }
  return svg;
}
if (mode === 'prep') {
  // the guide without the flat piers: the sea cut again from the plain guide (the coast file has the outlines, so the piers' land is kept)
  const clean = P('guide-clean.png');
  const SEEDS = process.env.SEEDS ?? '';
  // (from a copy of the guide with its plain coast file, WITHOUT the outlines added for the piers and ships: those keep land colour round a ship, and a ship must lie on open water)
  const base = P('pier-base.png'); fs.copyFileSync(P('guide.png'), base);
  const cj = JSON.parse(fs.readFileSync(P('guide.png.coast.json'), 'utf8')); cj.elements = cj.elements.filter((x) => !x.synthetic); fs.writeFileSync(base + '.coast.json', JSON.stringify(cj));
  const r = spawnSync('node', ['_tools/atlas-shore.mjs', base, S, W, N, E, '18', SEEDS, '0', clean], { cwd: ROOT, encoding: 'utf8' });
  if (!fs.existsSync(clean)) { console.log('shore failed', (r.stdout + r.stderr).slice(-200)); process.exit(1); }
  const meta = await sharp(clean).metadata();
  const art = items.map(draw3d).join('');
  const overlay = Buffer.from(`<svg width="${meta.width}" height="${meta.height}" xmlns="http://www.w3.org/2000/svg">${art}</svg>`);
  const full = await sharp(clean).composite([{ input: overlay }]).png().toBuffer();
  fs.writeFileSync(P('pier-guide.png'), full);
  for (const [i, c] of merged.entries()) {
    const left = Math.max(0, Math.min(meta.width - 1, c.x)), top = Math.max(0, Math.min(meta.height - 1, c.y));
    const w = Math.min(c.side, meta.width - left), h = Math.min(c.side, meta.height - top);
    await sharp(full).extract({ left, top, width: w, height: h }).png().toFile(P(`pier-crop-${i + 1}.png`));
    await sharp(full).extract({ left, top, width: w, height: h }).flatten({ background: '#86bfcb' }).resize(700, 700, { fit: 'inside' }).jpeg({ quality: 82 }).toFile(path.join(BK, 'check', `${dir}-pier-guide-${i + 1}.jpg`));
    fs.writeFileSync(P(`pier-crop-${i + 1}.json`), JSON.stringify({ left, top, width: w, height: h, items: c.items.map((it) => it.id) }));
  }
  console.log('wrote', merged.length, 'crops');
}
