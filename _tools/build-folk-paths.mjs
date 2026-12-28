// The walking paths of the little folk of a Viviograph neighbourhood: its streets and footways (no motorways), from the shapes the picture was painted from (_data/world-packs/<dir>.json),
// as a small file kept beside the picture in the bucket (gazetteer/<dir>/folk.json). Nothing else of the picture is touched.
//   node _tools/build-folk-paths.mjs [dir ...]      (none = every pack whose dir is a painted cell in _tools/gazetteer-hand.json)
// File: { v: 1, o: [south, west] (1e-5 deg), roads: [[x0, y0, dx, dy, ...]] } with x = longitude, y = latitude, like the pack.
import fs from 'node:fs';
import path from 'node:path';
import { shifter } from './route-shift.mjs';
const ROOT = path.resolve(import.meta.dirname, '..'), OUT = path.join(ROOT, '_data', 'folk');
fs.mkdirSync(OUT, { recursive: true });
const hand = JSON.parse(fs.readFileSync(path.join(ROOT, '_tools', 'gazetteer-hand.json'), 'utf8'));
const cells = Object.values(hand).flat().filter((c) => c.dir);
const only = process.argv.slice(2);
// DOWN THE MIDDLE OF THE ROAD: the map lists every sidewalk as a path of its own beside its street (and paths straight through buildings); walkers on those hug one side of the painted road or climb the roofs.
// So they walk the streets' centre lines, and a footpath only where it goes somewhere of its own (a park, a quayside, a square): well away from every street and through no building.
function streetsFor(pack) {
  const kx = Math.cos(((pack.o[0] / 1e5) * Math.PI) / 180) * 1.11320, ky = 1.11320;   // metres in one unit (1e-5 deg)
  const line = (row, skip) => { const pts = []; let x = 0, y = 0; for (let i = skip; i + 1 < row.length; i += 2) { x += row[i]; y += row[i + 1]; pts.push([x, y]); } return pts; };
  const NEAR = 20, CELL = 100, grid = new Map(), cellsOf = (x0, y0, x1, y1) => { const out = []; for (let i = Math.floor(Math.min(x0, x1) / CELL) - 1; i <= Math.floor(Math.max(x0, x1) / CELL) + 1; i++) for (let j = Math.floor(Math.min(y0, y1) / CELL) - 1; j <= Math.floor(Math.max(y0, y1) / CELL) + 1; j++) out.push(i + ',' + j); return out; };
  const at = (k) => grid.get(k) ?? grid.set(k, { seg: [], bld: [] }).get(k);
  const streets = [], paths = [];
  for (const r of pack.roads) {
    const cls = r[0]; if (cls === 1 || cls === 6 || r.length < 5) continue;   // (no motorways, and none of the service lanes, parking aisles and tracks that run through the blocks)
    if (cls === 7) { paths.push(line(r, 1)); continue; }
    streets.push(r.slice(1));
    const p = line(r, 1); for (let i = 1; i < p.length; i++) for (const k of cellsOf(...p[i - 1], ...p[i])) at(k).seg.push([p[i - 1], p[i]]);
  }
  for (const b of pack.bldg) { const p = line(b, 2); if (p.length < 3) continue; const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]); for (const k of cellsOf(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys))) at(k).bld.push(p); }
  const clear = (x, y) => {
    const c = grid.get(Math.floor(x / CELL) + ',' + Math.floor(y / CELL)); if (!c) return true;
    for (const [[ax, ay], [bx, by]] of c.seg) { const dx = (bx - ax) * kx, dy = (by - ay) * ky, px = (x - ax) * kx, py = (y - ay) * ky, t = Math.max(0, Math.min(1, (px * dx + py * dy) / (dx * dx + dy * dy || 1))); if (Math.hypot(px - dx * t, py - dy * t) < NEAR) return false; }
    // (painted roofs stand up the picture, north of their footprints: a footpath just behind a building would show on its roof)
    for (const d of [0, 8, 16]) for (const p of c.bld) { const yy = y - d / ky; let inside = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > yy) !== (p[j][1] > yy) && x < ((p[j][0] - p[i][0]) * (yy - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) inside = !inside; if (inside) return false; }
    return true;
  };
  for (const p of paths) {
    let run = [], len = 0;
    const end = () => { if (run.length > 1 && len > 60) { const out = [run[0][0], run[0][1]]; for (let i = 1; i < run.length; i++) out.push(run[i][0] - run[i - 1][0], run[i][1] - run[i - 1][1]); streets.push(out); } run = []; len = 0; };
    for (let i = 1; i < p.length; i++) {
      const [ax, ay] = p[i - 1], [bx, by] = p[i], d = Math.hypot((bx - ax) * kx, (by - ay) * ky), n = Math.max(1, Math.ceil(d / 5));
      let ok = true; for (let k = 0; k <= n && ok; k++) ok = clear(ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n);
      if (!ok) { end(); continue; }
      if (!run.length) run.push(p[i - 1]); run.push(p[i]); len += d;
    }
    end();
  }
  return streets;
}

const dirs = (only.length ? only : cells.map((c) => c.dir)).filter((d) => fs.existsSync(path.join(ROOT, '_data', 'world-packs', d + '.json')));
for (const dir of dirs) {
  const pack = JSON.parse(fs.readFileSync(path.join(ROOT, '_data', 'world-packs', dir + '.json'), 'utf8'));
  const cell = cells.find((c) => c.dir === dir);
  // the streets as the painting shows them (align-routes.mjs), with a point every 30 m or so, so that they follow it all the way along
  const move = shifter(dir);
  const roads = streetsFor(pack).map((r) => {
    const pts = []; let x = 0, y = 0;
    for (let i = 0; i + 1 < r.length; i += 2) {
      const nx = x + r[i], ny = y + r[i + 1], n = i ? Math.max(1, Math.ceil(Math.hypot(r[i], r[i + 1]) * 1.11 / 30)) : 1;
      for (let k = 1; k <= n; k++) { const px = x + ((nx - x) * k) / n, py = y + ((ny - y) * k) / n, [la, lo] = move((pack.o[0] + py) / 1e5, (pack.o[1] + px) / 1e5); pts.push([Math.round(lo * 1e5 - pack.o[1]), Math.round(la * 1e5 - pack.o[0])]); }
      x = nx; y = ny;
    }
    return pts.flatMap(([px, py], i) => (i ? [px - pts[i - 1][0], py - pts[i - 1][1]] : [px, py]));
  });
  // thin out the points of long roads a little (every point is kept for short ones)
  const o = pack.o;
  const out = { v: 1, o, roads };
  if (cell) out.bounds = [cell.south, cell.west, cell.north, cell.east];
  fs.writeFileSync(path.join(OUT, dir + '.json'), JSON.stringify(out));
  console.log(dir, roads.length, 'roads', (fs.statSync(path.join(OUT, dir + '.json')).size / 1024).toFixed(0), 'KB');
}
