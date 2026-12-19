// Do all the styles' hallway pictures (public/house/<style>/hallway.webp) have the same shape?  The game cuts every hallway piece from them with one set of measures, so a picture whose floor or walls sit differently gives a ragged cut at an end or a turn.
//   node _tools/hallway-audit.mjs
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const H = path.join(path.resolve(import.meta.dirname, '..'), 'public', 'house');
const rows = [];
for (const st of fs.readdirSync(H)) {
  const f = path.join(H, st, 'hallway.webp'); if (!fs.existsSync(f)) continue;
  const { data, info } = await sharp(f).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, Hh = info.height; let x0 = W, x1 = 0, y0 = Hh, y1 = 0, n = 0;
  // the opaque area, and its left and right extremes on a few rows (the floor diamond's corners)
  const rowsEdge = {}; for (let y = 0; y < Hh; y += 1) { let l = -1, r = -1; for (let x = 0; x < W; x++) if (data[(y * W + x) * 4 + 3] > 128) { if (l < 0) l = x; r = x; } if (l >= 0) { rowsEdge[y] = [l, r]; if (l < x0) x0 = l; if (r > x1) x1 = r; if (y < y0) y0 = y; y1 = y; n += r - l; } }
  const midY = Math.round((y0 + y1) / 2);
  rows.push({ st, W, Hh, box: [x0, y0, x1, y1], fill: +(n / (W * Hh)).toFixed(3), mid: rowsEdge[midY] });
}
const med = (k) => rows.map((r) => r.box[k]).sort((a, b) => a - b)[Math.floor(rows.length / 2)];
const m = [0, 1, 2, 3].map(med);
for (const r of rows) console.log(r.st.padEnd(10), `${r.W}x${r.Hh}`, 'opaque box', r.box.join(','), 'fill', r.fill, Math.max(...r.box.map((v, i) => Math.abs(v - m[i]))) > 12 ? '  <-- differs from the usual (' + m.join(',') + ')' : '');
